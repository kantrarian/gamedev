#!/usr/bin/env node
// Fixed-camera screenshots and frame times of a browser game (WebGL, three.js, canvas).
// Headless Chrome through puppeteer-core, which is taken from the game's own node_modules:
// run this from the game's folder (npm i -D puppeteer-core). Chrome: the installed one, or CHROME_PATH.
//
//   node fixed_shots.mjs --shots shots.json --out shots/before --serve dist
//   node fixed_shots.mjs --shots shots.json --out shots/after  --base http://127.0.0.1:5173 --timing none
//
// The game sets its state from the URL and says when the picture is final:
//   3D shot: {"name":"home","url":"/?seed=7&t=180&zoom=2&pause=1","width":1600,"height":900}
//   phone:   {"name":"home_phone","url":"/?seed=7&t=180","phone":"landscape"}      (915x412 CSS px, DPR 2.625, touch)
//   File:    {"shots":[...], "warmup_frames":120, "timed_frames":300,
//             "ready":"window.__ready === true", "expect":"window.__renderer === '3d'", "clock":"fixed"}
// Shot keys: name, url, width, height, dpr, mobile, phone (portrait|landscape), wait_ms, setup (JS, may await),
//   cpu_throttle (4 = a slower main thread while timing), timed (false = picture only), ready, expect, clock.
//   pos, rot, fov, zoom (the Unity and Godot keys) are handed to window.__shot(shot) if the page has one.
// File keys: shots, warmup_frames, timed_frames, base, and the defaults ready, expect, error, clock, width,
//   height, dpr, wait_ms, cpu_throttle.
//   ready   JS that turns true when the picture is final. Default window.__ready === true. No flag: the shot fails,
//           because a picture taken after a guessed wait is a guess.
//   expect  JS that must be true, e.g. that the 3D renderer drew it and not a silent fallback.
//   clock   "fixed": time stands still until ready, then moves 1/60 s a frame for warmup_frames, then stands
//           still for the picture. Two runs then give the same pixels. Timers (setTimeout) still run on real time,
//           and a game that waits on the clock before it is ready never gets there: pause it by its URL instead.
//
// Options:
//   --serve <dir>     serve a built game (dist/) on a free port. Time a release build, never a dev server
//   --base <url>      a server that already runs. In Git Bash give the whole URL: a bare "/x" is rewritten
//   --timing both|synced|paced|none    default both. Pictures are never taken in a timed load
//   --gpu default|high|software        high asks for the discrete card; software is SwiftShader: the same
//                     pixels on every machine, for pictures and function only, so no frame times are taken
//   --throttle <n>    CPU throttle for every shot      --only <regex>   shots by name
//   --lock <file>     default <temp>/gamedev-browser.lock. ONE GPU browser at a time on a machine: the script
//                     waits while a live process holds the file. Give all tools of a project the same file
//   --seconds <n>     least time measured per shot, default 3 as in the Unity and Godot scripts
//   --timeout <ms>    per load, default 90000
// A console error, a thrown error, a failed request or an HTTP 400+ fails the shot; the exit code is then 1.
//
// timings.csv (read by compare.py and grid.py): name,median_ms,worst_ms,triangles,draw_calls,slow1_ms and then
//   cpu_ms,gap_ms,paced_ms,paced_slow1_ms,mode,gpu. slow1_ms is the slowest 1 %, it shows a stutter the median hides.
// How the time is taken, and why:
//   synced  a second browser with vsync and the frame-rate limit off. Such a browser does not wait for the GPU, so
//           the gaps between its frames are far too short (gap_ms). So every frame is followed by a read-back of
//           one pixel, which makes the GPU finish it: CPU and GPU of one frame together.
//           median_ms = the larger of the median synced cost and the mean gap; slow1_ms = of the synced cost.
//           The read-back itself can wait on some machines: measure the game's cheapest scene as the floor.
//   paced   vsync on: gaps are multiples of the display period whatever a frame costs (paced_ms). It says that
//           the frame fits its slot, not what it costs. cpu_ms is the time inside the animation-frame callbacks.
//           In 3 s one frame of 30 ms decides slow1_ms; the three slowest are printed. A hitch that does not come
//           again in a second run, or with --seconds 10, was the machine.
//   A 2D canvas game has nothing to read back: its numbers are gaps only (mode "gaps").
//   The page's clock has steps of 0.1 ms. A shot with timed:false has no row, and compare.py --limit names it.
//   A game that sets its level by the device (?q=desk here) or caps its own rate needs both fixed in the URL.
// Triangles and draw calls are counted at the WebGL calls of one frame: shadow and post passes are in them
// (multi-draw extensions are not counted).
// The GPU's name is in every row. A phone viewport on a PC shows a phone's layout, never its speed.
// Tested: Chrome on Windows, a three.js game, a hand-written WebGL 2 game, a 2D canvas page. Not tested: other
// systems and browsers, a phone (see references/web.md for adb), pages that draw in a worker or an iframe.
import { createServer } from 'node:http';
import { existsSync, mkdirSync, readFileSync, rmSync, statSync, writeFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { tmpdir } from 'node:os';
import { dirname, extname, join, resolve } from 'node:path';
import { pathToFileURL } from 'node:url';

const MIN_SECONDS = 3; // a fast game draws 300 frames too quickly to show a stutter
const SETTLE_MS = 1500; // the driver finishes compiling shaders on its own threads: not in the timed part
const PHONE = { width: 412, height: 915, dpr: 2.625 };
const SHOT_KEYS = ['name', 'url', 'width', 'height', 'dpr', 'mobile', 'phone', 'wait_ms', 'setup', 'cpu_throttle', 'timed', 'ready', 'expect', 'clock', 'pos', 'rot', 'fov', 'zoom'];
const FILE_KEYS = ['shots', 'warmup_frames', 'timed_frames', 'base', 'ready', 'expect', 'error', 'clock', 'width', 'height', 'dpr', 'wait_ms', 'cpu_throttle'];
const TYPES = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.mjs': 'text/javascript; charset=utf-8', '.css': 'text/css; charset=utf-8', '.json': 'application/json', '.png': 'image/png', '.jpg': 'image/jpeg', '.webp': 'image/webp', '.svg': 'image/svg+xml', '.ico': 'image/x-icon', '.wasm': 'application/wasm', '.woff2': 'font/woff2', '.ogg': 'audio/ogg', '.mp3': 'audio/mpeg', '.wav': 'audio/wav' };

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const fail = (text, code = 2) => {
  console.error(text);
  process.exit(code);
};

function args(argv) {
  const out = {};
  for (let i = 0; i < argv.length; i++) {
    if (!argv[i].startsWith('--')) fail(`unknown argument ${argv[i]}`);
    out[argv[i].slice(2)] = argv[i + 1] && !argv[i + 1].startsWith('--') ? argv[++i] : true;
  }
  return out;
}

async function puppeteer() {
  const require = createRequire(pathToFileURL(join(process.cwd(), 'x.js')));
  for (const name of ['puppeteer-core', 'puppeteer']) {
    try {
      const mod = await import(pathToFileURL(require.resolve(name)).href);
      return mod.default ?? mod;
    } catch {
      /* try the next */
    }
  }
  fail('puppeteer-core not found from this folder. Run from the game folder: npm i -D puppeteer-core');
}

function chrome() {
  const found = [
    process.env.CHROME_PATH,
    'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe',
    'C:\\Program Files (x86)\\Google\\Chrome\\Application\\chrome.exe',
    'C:\\Program Files (x86)\\Microsoft\\Edge\\Application\\msedge.exe',
    '/usr/bin/google-chrome',
    '/usr/bin/chromium',
    '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',
  ].find((p) => p && existsSync(p));
  return found ?? fail('Chrome not found. Set CHROME_PATH.');
}

function alive(pid) {
  try {
    process.kill(pid, 0);
    return true;
  } catch {
    return false;
  }
}

/**
 * One GPU browser at a time: take the lock file, our pid inside, give it back at exit.
 * The file is made by exclusive create. Read-then-write let two tools that started together both "hold" it, and
 * an empty file (made, pid not yet written) was taken for a dead holder's: a young empty lock is waited for.
 */
async function takeLock(file) {
  mkdirSync(dirname(file), { recursive: true });
  let said = false;
  for (const until = Date.now() + 600000; ; ) {
    try {
      writeFileSync(file, String(process.pid), { flag: 'wx' });
      break;
    } catch (e) {
      if (e.code !== 'EEXIST' && e.code !== 'EPERM' && e.code !== 'EBUSY') throw e;
    }
    let text = null;
    let age = 0;
    try {
      text = readFileSync(file, 'utf8').trim();
      age = Date.now() - statSync(file).mtimeMs;
    } catch {
      /* gone, or being written: look again */
    }
    const holder = Number(text) || 0;
    if (holder === process.pid) break;
    if (Date.now() > until) fail(`pid ${holder} still holds ${file}`, 1);
    if (text !== null && (holder ? !alive(holder) : age > 5000)) {
      // A dead holder's lock, or an empty one nobody filled in: remove it only if it is still that same file.
      try {
        if (readFileSync(file, 'utf8').trim() === text) rmSync(file, { force: true });
      } catch {
        /* gone */
      }
      await sleep(50 + Math.random() * 100);
      continue;
    }
    if (holder && !said) {
      console.log(`[lock] waiting for pid ${holder}: one GPU browser at a time`);
      said = true;
    }
    await sleep(holder ? 1500 : 100);
  }
  process.on('exit', () => {
    try {
      if (Number(readFileSync(file, 'utf8').trim()) === process.pid) rmSync(file, { force: true });
    } catch {
      /* already gone */
    }
  });
}

async function serve(dir) {
  if (!existsSync(join(dir, 'index.html'))) fail(`${dir} has no index.html: build the game first`);
  const server = createServer((req, res) => {
    let file = join(dir, decodeURIComponent(new URL(req.url, 'http://x').pathname));
    try {
      if (!file.startsWith(dir)) throw new Error('outside');
      if (statSync(file).isDirectory()) file = join(file, 'index.html');
      res.writeHead(200, { 'content-type': TYPES[extname(file)] ?? 'application/octet-stream', 'cache-control': 'no-store' });
      res.end(readFileSync(file));
    } catch {
      res.writeHead(404).end('not found');
    }
  });
  await new Promise((r) => server.listen(0, '127.0.0.1', r));
  return { base: `http://127.0.0.1:${server.address().port}`, close: () => new Promise((r) => server.close(r)) };
}

/**
 * Runs in the page before any of its scripts. Every animation-frame callback goes through one real frame of ours,
 * so the time inside them, the gap between frames and a read-back after them can be taken; WebGL contexts are noted
 * as they are made; with a fixed clock, performance.now, Date.now and the frame's time stamp are ours.
 */
function probe(fixed) {
  if (window.__fs) return;
  const real = performance.now.bind(performance);
  const realDate = Date.now.bind(Date);
  const raf = window.requestAnimationFrame.bind(window);
  const S = (window.__fs = { gl: [], mode: 'idle', gaps: [], cpu: [], work: [], frames: 0, clock: fixed ? 'hold' : 'real', vnow: real(), steps: 0, count: 0, calls: 0, tris: 0 });
  const date0 = realDate() - S.vnow;
  performance.now = () => (S.clock === 'real' ? real() : S.vnow);
  Date.now = () => (S.clock === 'real' ? realDate() : Math.round(date0 + S.vnow));

  const getContext = HTMLCanvasElement.prototype.getContext;
  HTMLCanvasElement.prototype.getContext = function (type, ...rest) {
    const ctx = getContext.call(this, type, ...rest);
    if (ctx && /webgl/.test(String(type)) && !S.gl.includes(ctx)) S.gl.push(ctx);
    return ctx;
  };
  const live = () => S.gl.filter((g) => !g.isContextLost() && g.canvas.isConnected !== false).sort((a, b) => b.canvas.width * b.canvas.height - a.canvas.width * a.canvas.height);

  // one pixel read back from the largest WebGL canvas: the GPU has to finish the frame first
  const pixel = new Uint8Array(4);
  const sync = () => {
    const gl = live()[0];
    if (!gl) return false;
    const two = typeof WebGL2RenderingContext !== 'undefined' && gl instanceof WebGL2RenderingContext;
    const target = two ? gl.READ_FRAMEBUFFER : gl.FRAMEBUFFER;
    const bound = gl.getParameter(two ? gl.READ_FRAMEBUFFER_BINDING : gl.FRAMEBUFFER_BINDING);
    const pack = two ? gl.getParameter(gl.PIXEL_PACK_BUFFER_BINDING) : null;
    if (pack) gl.bindBuffer(gl.PIXEL_PACK_BUFFER, null);
    if (bound) gl.bindFramebuffer(target, null);
    gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, pixel);
    if (bound) gl.bindFramebuffer(target, bound);
    if (pack) gl.bindBuffer(gl.PIXEL_PACK_BUFFER, pack);
    return true;
  };
  S.sync = sync;

  // draw calls and triangles of one frame, counted at the WebGL calls, only while asked for
  const tris = (mode, n, copies) => (mode === 4 ? Math.floor(n / 3) : mode === 5 || mode === 6 ? Math.max(0, n - 2) : 0) * copies;
  const WRAPS = { drawArrays: (a) => tris(a[0], a[2], 1), drawElements: (a) => tris(a[0], a[1], 1), drawArraysInstanced: (a) => tris(a[0], a[2], a[3]), drawElementsInstanced: (a) => tris(a[0], a[1], a[4]), drawRangeElements: (a) => tris(a[0], a[3], 1) };
  let frame = { calls: 0, tris: 0 };
  const wrap = (on) => {
    for (const gl of S.gl) {
      for (const name of Object.keys(WRAPS)) {
        if (typeof gl[name] !== 'function') continue;
        if (!on) delete gl[name];
        else {
          const inner = Object.getPrototypeOf(gl)[name];
          gl[name] = function (...a) {
            frame.calls++;
            frame.tris += WRAPS[name](a);
            return inner.apply(this, a);
          };
        }
      }
    }
  };

  let list = [];
  let asked = false;
  let id = 0;
  let last = 0;
  const run = (stamp) => {
    asked = false;
    if (S.clock === 'step') {
      S.vnow += 1000 / 60;
      if (--S.steps <= 0) S.clock = 'hold';
    }
    const now = list;
    list = [];
    if (S.count > 0) frame = { calls: 0, tris: 0 };
    const t0 = real();
    for (const entry of now) {
      try {
        entry.cb(S.clock === 'real' ? stamp : S.vnow);
      } catch (e) {
        setTimeout(() => {
          throw e;
        });
      }
    }
    if (!now.length) return;
    const t1 = real();
    S.frames++;
    if (S.count > 0) {
      if (frame.calls >= S.calls) [S.calls, S.tris] = [frame.calls, frame.tris];
      if (--S.count === 0) wrap(false);
    }
    if (S.mode !== 'idle') {
      if (last) S.gaps.push(t0 - last);
      if (S.mode === 'synced' && sync()) S.work.push(real() - t0);
      else S.cpu.push(t1 - t0);
      const w = S.want;
      if (S.cpu.length + S.work.length >= w.frames && real() - w.t0 >= w.ms) {
        S.mode = 'idle';
        w.done({ gaps: S.gaps, cpu: S.cpu, work: S.work, ms: real() - w.t0 });
      }
    }
    last = t0;
  };
  window.requestAnimationFrame = (cb) => {
    list.push({ id: ++id, cb });
    if (!asked) {
      asked = true;
      raf(run);
    }
    return id;
  };
  window.cancelAnimationFrame = (h) => {
    list = list.filter((e) => e.id !== h);
  };

  S.measure = (mode, frames, ms) =>
    new Promise((done) => {
      S.gaps = [];
      S.cpu = [];
      S.work = [];
      last = 0;
      S.want = { frames, ms, done, t0: real() };
      S.mode = mode;
    });
  S.frameCount = (n) => {
    S.calls = S.tris = 0;
    S.count = n;
    wrap(true);
  };
  S.step = (n) => {
    S.steps = n;
    S.clock = 'step';
  };
}

const median = (a) => (a.length ? a[Math.floor(a.length / 2)] : NaN);
/** 1 % of the measured time is spent in frames that take this long or longer (as the Unity and Godot scripts). */
function slowest(sorted) {
  let left = sorted.reduce((s, t) => s + t, 0) / 100;
  for (let i = sorted.length - 1; i > 0; i--) {
    left -= sorted[i];
    if (left <= 0) return sorted[i];
  }
  return sorted[0] ?? NaN;
}
const sorted = (a) => [...a].sort((x, y) => x - y);
const f2 = (v) => (Number.isFinite(v) ? v.toFixed(2) : '');

const flags = args(process.argv.slice(2));
if (!flags.shots || !flags.out) fail('usage: node fixed_shots.mjs --shots shots.json --out <dir> (--serve <dir> | --base <url>) [--timing both|synced|paced|none] [--gpu default|high|software] [--throttle n] [--only regex] [--seconds n] [--lock file]');
const plan = JSON.parse(readFileSync(resolve(flags.shots), 'utf8'));
for (const key of Object.keys(plan)) if (!FILE_KEYS.includes(key)) fail(`fixed_shots: unknown key ${key}`);
if (!Array.isArray(plan.shots) || !plan.shots.length) fail('fixed_shots: no shots');
for (const s of plan.shots) {
  for (const key of Object.keys(s)) if (!SHOT_KEYS.includes(key)) fail(`fixed_shots: unknown key ${key} in shot ${s.name}`);
  if (!s.name || !/^[\w.-]+$/.test(s.name)) fail(`fixed_shots: a shot needs a name of letters, digits, _ . -  (${s.name})`);
  if (!s.url) fail(`fixed_shots: shot ${s.name} has no url`);
}
const only = flags.only ? new RegExp(flags.only) : null;
const shots = plan.shots.filter((s) => !only || only.test(s.name));
const out = resolve(flags.out);
const gpuMode = flags.gpu ?? 'default';
let timing = flags.timing ?? 'both';
if (!['both', 'synced', 'paced', 'none'].includes(timing)) fail(`--timing ${timing}?`);
if (gpuMode === 'software' && timing !== 'none') {
  console.log('[timing] off: a software renderer says nothing about speed');
  timing = 'none';
}
const warmup = Number(plan.warmup_frames ?? 120);
const timed = Number(plan.timed_frames ?? 300);
const timeout = Number(flags.timeout ?? 90000);
const MIN_MS = 1000 * Number(flags.seconds ?? MIN_SECONDS);

const pptr = await puppeteer();
await takeLock(resolve(flags.lock ?? join(tmpdir(), 'gamedev-browser.lock')));
const server = flags.serve ? await serve(resolve(flags.serve)) : null;
const base = (server?.base ?? flags.base ?? plan.base ?? '').replace(/\/$/, '');
if (!base && shots.some((s) => !/^(https?|file):/.test(s.url))) fail('give --serve <dir> or --base <url>');
mkdirSync(out, { recursive: true });

const view = (s) => {
  const phone = s.phone ? (s.phone === 'landscape' ? { width: PHONE.height, height: PHONE.width, dpr: PHONE.dpr } : PHONE) : null;
  const mobile = Boolean(s.mobile ?? phone);
  const width = Number(s.width ?? phone?.width ?? plan.width ?? 1600);
  const height = Number(s.height ?? phone?.height ?? plan.height ?? 900);
  return { width, height, deviceScaleFactor: Number(s.dpr ?? phone?.dpr ?? plan.dpr ?? 1), isMobile: mobile, hasTouch: mobile, isLandscape: width > height };
};
const rows = new Map(shots.map((s) => [s.name, { name: s.name }]));
const failed = new Set();
let gpuName = '';

async function browse(flatout, work) {
  const browser = await pptr.launch({
    executablePath: chrome(),
    headless: true,
    args: [
      '--window-size=1600,900', '--hide-scrollbars', '--mute-audio', '--no-first-run', '--autoplay-policy=no-user-gesture-required', '--ignore-gpu-blocklist', '--enable-webgl',
      ...(gpuMode === 'software' ? ['--enable-unsafe-swiftshader', '--use-angle=swiftshader', '--use-gl=angle'] : ['--use-angle=default', '--enable-gpu']),
      ...(gpuMode === 'high' ? ['--force_high_performance_gpu'] : []),
      ...(flatout ? ['--disable-gpu-vsync', '--disable-frame-rate-limit'] : []),
    ],
  });
  try {
    const page = await browser.newPage();
    const faults = [];
    // ("Failed to load resource" comes again below, with its URL)
    page.on('console', (m) => m.type() === 'error' && !/^Failed to load resource/.test(m.text()) && faults.push(`console.error: ${m.text()}`));
    page.on('pageerror', (e) => faults.push(`page error: ${e.message}`));
    page.on('requestfailed', (r) => !/favicon/.test(r.url()) && faults.push(`request failed: ${r.url()} ${r.failure()?.errorText ?? ''}`));
    page.on('response', (r) => r.status() >= 400 && !/favicon/.test(r.url()) && faults.push(`HTTP ${r.status()} ${r.url()}`));
    gpuName = await page.evaluate(() => {
      const gl = document.createElement('canvas').getContext('webgl2') ?? document.createElement('canvas').getContext('webgl');
      if (!gl) return 'no WebGL';
      const ext = gl.getExtension('WEBGL_debug_renderer_info');
      const name = ext ? gl.getParameter(ext.UNMASKED_RENDERER_WEBGL) : 'unknown';
      gl.getExtension('WEBGL_lose_context')?.loseContext();
      return String(name);
    });
    console.log(`[gpu] ${gpuName}${flatout ? '  (vsync off)' : ''}`);
    const cdp = await page.createCDPSession();
    let script = null;
    /** Load one shot until its ready flag. Returns the reason it is bad, or ''. */
    const load = async (s, fixed) => {
      if (script) await page.removeScriptToEvaluateOnNewDocument(script.identifier);
      script = await page.evaluateOnNewDocument(probe, fixed);
      await page.setViewport(view(s));
      await cdp.send('Emulation.setCPUThrottlingRate', { rate: 1 });
      await page.goto('about:blank'); // a fresh document: the same URL twice must not come from the page's memory
      faults.length = 0;
      const error = s.error ?? plan.error ?? 'window.__error';
      const ready = s.ready ?? plan.ready ?? 'window.__ready === true';
      try {
        await page.goto(/^(https?|file):/.test(s.url) ? s.url : base + s.url, { waitUntil: 'load', timeout });
        await page.waitForFunction(`(() => { try { return Boolean((${error}) || (${ready})); } catch { return false; } })()`, { timeout, polling: 100 });
      } catch (e) {
        return `not ready within ${timeout} ms (${ready}): ${e.message.split('\n')[0]}`;
      }
      const thrown = await page.evaluate(`(() => { try { return ${error}; } catch { return null; } })()`);
      if (thrown) return `the page reports ${String(thrown).slice(0, 300)}`;
      if (s.pos && (await page.evaluate((shot) => (typeof window.__shot === 'function' ? (window.__shot(shot), false) : true), s))) return 'pos given, but the page has no window.__shot(shot)';
      if (s.setup) {
        const result = await page.evaluate(`(async () => { ${s.setup} })()`).catch((e) => ({ setupError: e.message }));
        if (result?.setupError) return `setup threw: ${result.setupError}`;
        if (result !== undefined && result !== null) console.log(`  [setup] ${typeof result === 'string' ? result : JSON.stringify(result)}`);
      }
      const expect = s.expect ?? plan.expect;
      if (expect && !(await page.evaluate(`Boolean(${expect})`).catch(() => false))) return `expect is false: ${expect}`;
      return '';
    };
    const note = (s, bad) => {
      const all = [bad, ...faults].filter(Boolean);
      if (all.length) failed.add(s.name);
      for (const f of all) console.log(`  [FAIL] ${s.name}: ${String(f).slice(0, 400)}`);
      return all.length > 0;
    };
    await work({ page, cdp, load, note });
  } finally {
    await browser.close();
  }
}

/** Time the loaded page. Returns sorted lists, or null when the page draws no animation frames. */
async function measure(page, mode, ms, frames = timed) {
  const got = await Promise.race([
    page.evaluate((mode, frames, ms) => window.__fs.measure(mode, frames, ms), mode, frames, ms),
    sleep(ms + 20000).then(() => null),
  ]);
  return got && { gaps: sorted(got.gaps), cpu: sorted(got.cpu), work: sorted(got.work), mean: got.ms / Math.max(1, got.gaps.length) };
}
async function timedLoad(s, kit, mode) {
  const { page, cdp, load, note } = kit;
  if (note(s, await load(s, false))) return null;
  await sleep(SETTLE_MS);
  await cdp.send('Emulation.setCPUThrottlingRate', { rate: Number(flags.throttle ?? s.cpu_throttle ?? plan.cpu_throttle ?? 1) });
  await page.evaluate((n) => new Promise((done) => { let left = n; const tick = () => (--left > 0 ? requestAnimationFrame(tick) : done()); requestAnimationFrame(tick); }), Math.min(warmup, 600));
  const free = await measure(page, 'free', mode === 'synced' ? MIN_MS / 2 : MIN_MS);
  if (!free) {
    console.log(`  [time] ${s.name}: the page draws no animation frames, not timed`);
    return null;
  }
  let synced = null;
  let backlog = 0;
  if (mode === 'synced') {
    // the free half may have left the GPU frames behind: let it catch up, unmeasured
    backlog = await page.evaluate(() => { const t = performance.now(); window.__fs.sync(); return performance.now() - t; });
    await measure(page, 'synced', 0, 8); // the first synced frames still carry what was queued: not counted
    synced = await measure(page, 'synced', MIN_MS);
  }
  await page.evaluate(() => window.__fs.frameCount(12));
  await sleep(500);
  const counts = await page.evaluate(() => ({ calls: window.__fs.calls, tris: window.__fs.tris }));
  await cdp.send('Emulation.setCPUThrottlingRate', { rate: 1 });
  note(s, '');
  return { free, synced, backlog, counts };
}

try {
  // 1. pictures, and the paced times, in a browser as a player has it
  await browse(false, async (kit) => {
    for (const s of shots) {
      const t0 = Date.now();
      const fixed = (s.clock ?? plan.clock) === 'fixed';
      let bad = await kit.load(s, fixed);
      if (!bad) {
        if (fixed) {
          await kit.page.evaluate((n) => window.__fs.step(n), warmup);
          await kit.page.waitForFunction(() => window.__fs.clock === 'hold', { timeout: 60000 }).catch(() => (bad = 'the fixed clock did not finish its frames: the page stopped drawing'));
          await kit.page.evaluate(() => new Promise((done) => requestAnimationFrame(() => requestAnimationFrame(done)))); // one frame drawn on the held clock
        }
        await sleep(Number(s.wait_ms ?? plan.wait_ms ?? (fixed ? 0 : 400)));
      }
      await kit.page.screenshot({ path: join(out, `${s.name}.png`), type: 'png' }).catch((e) => (bad = bad || `no screenshot: ${e.message}`));
      const v = view(s);
      const wrong = kit.note(s, bad);
      console.log(`[${wrong ? 'FAIL' : 'shot'}] ${s.name}.png ${v.width}x${v.height}@${v.deviceScaleFactor} ${((Date.now() - t0) / 1000).toFixed(1)} s`);
      if (wrong || s.timed === false || (timing !== 'both' && timing !== 'paced')) continue;
      const t = await timedLoad(s, kit, 'paced');
      if (!t) continue;
      const row = rows.get(s.name);
      Object.assign(row, { cpu: median(t.free.cpu), paced: median(t.free.gaps), pacedSlow: slowest(t.free.gaps), pacedWorst: t.free.gaps.at(-1), calls: t.counts.calls, tris: t.counts.tris });
      console.log(`  [paced]  ${s.name}: gaps ${f2(row.paced)} / ${f2(row.pacedSlow)} ms, cpu ${f2(row.cpu)} ms, ${t.counts.calls} calls, ${t.counts.tris} triangles`);
    }
  });
  // 2. the cost of a frame, in a browser that does not wait for the display
  if (timing === 'both' || timing === 'synced') {
    await browse(true, async (kit) => {
      for (const s of shots) {
        if (failed.has(s.name) || s.timed === false) continue;
        const t = await timedLoad(s, kit, 'synced');
        if (!t) continue;
        const row = rows.get(s.name);
        const work = t.synced?.work ?? [];
        Object.assign(row, { gap: median(t.free.gaps), calls: row.calls ?? t.counts.calls, tris: row.tris ?? t.counts.tris, cpu: row.cpu ?? median(t.free.cpu) });
        if (work.length) Object.assign(row, { mode: 'synced', median: Math.max(median(work), t.free.mean), slow1: slowest(work), worst: work.at(-1) });
        else Object.assign(row, { mode: 'gaps', median: Math.max(median(t.free.gaps), t.free.mean), slow1: slowest(t.free.gaps), worst: t.free.gaps.at(-1) });
        const top = (work.length ? work : t.free.gaps).slice(-3).reverse().map((v) => v.toFixed(1)).join(', ');
        console.log(`  [${row.mode}] ${s.name}: ${f2(row.median)} / ${f2(row.slow1)} ms (median / slowest 1 %), slowest frames ${top}, raw gaps ${f2(row.gap)} ms, GPU backlog ${f2(t.backlog)} ms`);
      }
    });
  }
} finally {
  await server?.close();
}

if (timing !== 'none') {
  const csv = ['name,median_ms,worst_ms,triangles,draw_calls,slow1_ms,cpu_ms,gap_ms,paced_ms,paced_slow1_ms,mode,gpu'];
  for (const r of rows.values()) {
    if (r.median === undefined && r.paced === undefined) continue;
    // paced only: the gaps are all there is. They say the frame fits its slot, not what it costs.
    const m = r.median !== undefined ? r : { ...r, mode: 'paced', median: r.paced, slow1: r.pacedSlow, worst: r.pacedWorst };
    csv.push([m.name, f2(m.median), f2(m.worst), m.tris ?? 0, m.calls ?? 0, f2(m.slow1), f2(m.cpu), f2(m.gap), f2(m.paced), f2(m.pacedSlow), m.mode, `"${gpuName.replace(/"/g, "'")}"`].join(','));
  }
  writeFileSync(join(out, 'timings.csv'), csv.join('\n') + '\n');
  console.log(`[timings] ${csv.length - 1} rows -> ${join(out, 'timings.csv')}`);
}
if (failed.size) fail(`[fixed_shots] ${failed.size} of ${shots.length} shots failed: ${[...failed].join(', ')}`, 1);
console.log(`[fixed_shots] ${shots.length} shots -> ${out}`);
