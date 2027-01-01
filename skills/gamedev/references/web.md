# Web and phone: browser games, three.js, Android WebView

Contents: what was tested, capture, frame time in a browser, three.js, shaders that broke, post and bloom, context loss, the 2D canvas above, build, Android, driving a phone without harm, what one phone measured, not tested.
Bold words are the terms to search for.
Levels and budgets for phones: "Web and phone" in `quality-levels.md`. A 3D renderer for a 2D game: `to-3d.md`.

## What was tested

Three games on three.js 0.188, all art built by code: an arena with a fixed camera, a strategy map with a free camera, and a space strategy map with up to 12 000 ship marks. The last two Android first. "The space game" below is the third.

| Machine | Used for |
|---|---|
| laptop, Intel Iris Xe, headless Chrome | `desk` numbers and pictures |
| same laptop, RTX 4070 Laptop | `high` numbers |
| Pixel 9 Pro XL (Mali-G715, 120 Hz, Android 16), WebView 159 in an APK, and Chrome | every phone number |

Every number below is from these. Other phones, other browsers, iOS and a 60 or 90 Hz phone: **not tested**.

## Capture

`scripts/web/fixed_shots.mjs`, usage at its top. What the game has to offer:

- **State from the URL**: seed, time, camera, pause (`?seed=7&t=180&zoom=2&pause=1`). A deterministic game is then one URL away from the same state, also after the renderer changed.
- **A ready flag**: `window.__ready = true` on the first frame drawn with warm shaders. Without it the shot is a guess.
- **Which renderer drew it**: `window.__renderer`, and the reason of a fallback. A silent fallback hid a total failure twice: the user saw "still 2D" while every tool passed. Put the renderer and the build name in the page title too.
- Counters where a tool can read them (`window.__info`: draw calls, triangles, level, GPU name).

Rules that came from faults:

- **One GPU browser at a time** on a machine, held by a lock file. Parallel headless Chrome instances crashed the GPU process of the user's own Chrome; WebGL was gone there until Chrome was restarted (`chrome://gpu`). Four parallel shot tools also just timed out.
- Headless Chrome takes the **integrated GPU** on a laptop with two; `--force_high_performance_gpu` takes the other. Print the GPU's name with every number.
- **SwiftShader** (`--use-angle=swiftshader`) gives the same pixels on every machine and about 8 frames a second: pictures and function only.
- A phone picture needs **device emulation** (width, height, pixel ratio, mobile, touch). A narrow window is not a phone: headless Chrome on Windows lays out nothing under about 500 px.
- Tools start **their own server** on a free port. The dev server gets a fixed port with `strictPort`, a different one for the original game and its copy. Two servers on one port: the user looked at the old build.
- Git Bash rewrites an argument that starts with `/` into `C:/Program Files/Git/...`: pass whole URLs, or repair it in the tool.
- **Noise first.** Same view twice, measured: paused 0.00 of 255; match running 0.9 to 2.2 of 255 and 2 to 5 % of pixels; match running under the script's fixed clock 0.00 to 0.01 in 4 views of 5 (the fifth starts an effect from a timer: 1.9).
- When the renderer changed, every pixel changed (40 to 97 % here): the numbers say nothing. Use the sheets and judge what can still be told apart and clicked.
- **Pin the level in the URL** of every shot: an automatic ladder stepped down inside a run. Two renderers compared at one state must stand at the **same tick**: pairs one tick apart showed a different world.
- A state that takes a whole match to reach (the end card) held the browser lock for over ten minutes. Give it a URL scene.

## Frame time in a browser

| Number | What it says | Where it lies |
|---|---|---|
| gaps between animation frames, vsync on (**paced**) | the frame fits its slot | gaps are whole display periods whatever a frame costs: 4.2 ms in headless Chrome on a 240 Hz laptop, 8.3 on a 120 Hz phone |
| gaps with vsync off (`--disable-gpu-vsync --disable-frame-rate-limit`) | the main thread's pace | the browser does not wait for the GPU: 0.2 ms gaps on frames that cost 5 ms, and 0.3 to 7 s of frames queued behind |
| **synced** cost: the frame, then a read-back of one pixel | CPU and GPU of one frame | the read-back itself can wait. On the laptop the old renderer with 6 draw calls "cost" 11 to 16 ms by it. On the phone it waits one refresh: two levels read 15.7 and 15.4 ms. Not usable there |
| time inside the frame callback | CPU | misses the browser's own raster of 2D canvases after the frame |
| **cost probe** (phone): the render issued 1, 3 and 6 times in one frame, one read-back; the slope | GPU side of one render, no vsync and no host wait in it | not the 2D layers above (it read 0.6 to 1.2 ms where they cost 4.7 to 5.5). Near the sum of stages that run side by side. And the extra renders can change the game: see below |
| **saturation** (phone): the whole frame issued k times per animation frame, nothing read back; count what the display got | what the pipeline delivers: while k issues make every slot, one costs at most slot / k; after that 1000 / (shown a second x k) | coarse: it resolved about 0.2 ms here |
| frames as shown (`dumpsys SurfaceFlinger --timestats`) | what the player got | nothing about headroom |

- The script judges as the project's tool did: median = the larger of the median synced cost and the mean gap, slowest 1 % of the synced cost. Measure the cheapest scene of the game as the floor of the method.
- When a scene is over, time the **old renderer in the same browser**. What it breaks too was there before; it is still over, and it is reported apart.
- **Final numbers from the release build**, never from a dev server.
- **CPU throttle** (`Emulation.setCPUThrottlingRate`, 4x or 6x) slows the main thread only. As a stand-in for a phone it was far off: the laptop proxy said 12 to 20 ms and "over" where the real phone costs 6 to 9 ms, and two runs of one build differed by up to 37 ms in the slowest 1 %. Use it to find CPU faults, not to promise a phone.
- **Noise.** Two runs of one build differed by 4 ms (13.2 and 17.3). On one afternoon the laptop ran at two speeds (10.8 and 19.3 ms, same build): then only new, old, new, old back to back counts.
- One long frame decides the slowest 1 %. In a scene with an effect the script saw one frame of 400 to 500 ms in two runs of three; the project lists that scene's tail as an open fault. Run twice before blaming a change.
- The first seconds of a new scene cost more (shaders, builds: single frames of 15 to 57 ms on the phone). An automatic quality ladder must not count them; here it waits 4 s.
- **`EXT_disjoint_timer_query_webgl2`** gives GPU time where the browser has it. It read high for light scenes when paced (the GPU clocks down). The Mali phone has none.
- **Check that the probe's three points lie on a line.** In the space game they did not (8.9, 15.4, 45.6 ms): a second render without the 2D draw between was a frame in which nobody asked for the standing effects, so they were freed, and the next frame built and compiled them again. The probe read 6.8 to 12.5 ms for frames that cost 3.5 to 5.4. Two steps reported the inflated number.
- **Saturation, measured**: the heaviest scene drawn twice a frame still made every 60 Hz slot, so a whole frame is under 8.3 ms; from the saturated rows 3.9 to 5.9. Issue only the map k times and the 2D layer once, then without the 2D layer: the difference is that layer's true cost.
- **Name the slow frames.** Record for every frame each layer's time and the count of programs and geometries. Six frames of 16 to 23 ms all read "+1 program, +1 geometry" while the total stood still: one freed, one made.
- On a laptop whose headless display ran at 120 to 240 Hz the synced read-back of an **empty** scene was 8.3 ms. There the probe and the delivered gaps were judged, two runs a row.

## three.js

- Read `renderer.info.render.calls` and `.triangles`; set `renderer.info.autoReset = false` when there are own passes. The script counts at the WebGL calls and needs none of it.
- **Leak check**: restart the match ten times. Textures and programs have to stay flat, geometries may wobble by a few. `EffectComposer.dispose()` does not dispose its passes.
- **Draw calls were the cost, not triangles** (arena game, laptop): about 2000 calls to 415 by batching took the main thread from 15-16 ms to 6.5-7.5 ms. The shadow pass doubles every call.
- **Instance data through one float texture.** Per-instance vertex buffers meant about 520 `bufferSubData` calls a frame: 17 ms on the Intel driver. One `DataTexture` (RGBA, float, nearest), read in the vertex shader with `texelFetch` at `gl_InstanceID + base`. Draw one point through it at start-up and read it back; keep an attribute path for a device where that fails (same picture: 0.01 of 255).
- **Send only the rows in use.** The whole texture every frame (1.18 MB) cost 6.7 ms inside `texSubImage2D` on the Iris Xe; 85 KB did not. Frame 17.7 to 15.5 ms.
- **Crowds**: one rigid mesh per kind, limbs swung in the vertex shader by a per-vertex limb id, light per vertex, far figures as cards and one figure standing for several. Six armies on the largest map: 71 calls, 231 k triangles, 7.4 ms a frame on the phone.
- **Merge what never moves**: trees merged per chunk are one call a chunk; instanced, one per chunk, kind and shape.
- **PBR on shared materials**: `MeshStandardMaterial` with vertex colours, patched in `onBeforeCompile`; roughness, metal and a detail pattern ride per vertex in four bytes, so one material serves every model. The patch replaces strings of the library's shader: pin the three.js version and check at start-up that every string was found.
- **Never add or remove a light while playing**: every lit shader compiles again. Keep a fixed pool.
- **Slice builds.** A town built in one frame took 5 to 9 ms (21 ms on a slowed CPU), an avatar 18 ms. At about 1.4 ms a frame the worst frame was the last merge: 2 to 8 ms on the phone.
- **Enforce triangle caps in the builder**: build the silhouette first, then add the smallest things until the cap; take a part back if it does not fit. 29 520 states of nine kits, none over. Caps that held on a phone are in `quality-levels.md`.
- **Do not draw what the shader throws away**: 42 to 70 % of the land's triangles lay under an opaque sea.
- 0.188: no `PCFSoftShadowMap`; `PCFShadowMap` with `shadow.radius = 2.5`, bias -0.0006 was used.
- **Viewport rounding at a fractional pixel ratio.** At 997 CSS px and ratio 1.5 three.js makes the canvas `floor(1495.5)` wide and the viewport `round(1495.5)`: the picture stood up to 0.55 CSS px right of the 2D layer above, growing to the right. Size the buffer yourself in whole pixels and give three.js a pixel ratio of 1: 0.55 to 0.14 px.
- **A program dies with the last material that uses it**, and the next use compiles it again (7 to 14 ms in the render call on the phone). An effect mesh nobody asks for is **parked** (out of the scene, kept 120 s), not freed; one hidden one-vertex mesh per program keeps it alive for the level. Programs compiled while playing: 6 in 20 s to 0.
- **Build ahead what comes into sight.** A capital ship built in the frame it was first seen: 11 to 14 ms. Now built hidden, one every 6 frames from the start, kept two minutes after it leaves sight. Only from what is public (who plays which side), never from fogged state.
- **A pool draws only its slots in use.** New items take the lowest free slot; one live particle had drawn the whole capacity (31 456 to 18 576 triangles in one phone scene).
- A transparent, two-sided **built-in** material is drawn in two passes and re-keyed before each (18 KB of garbage a frame): `forceSinglePass` where the picture is the same (additive, no depth write: 1 of 255). A `ShaderMaterial` is single pass already. Setting the flag by blend mode for all of them switched that off and made it worse.
- GLSL that does not link **throws nothing**: the mesh is just missing, and the shot tool exits 0. three.js keeps the program's diagnostics: read them every 20 frames or so and fail loudly.
- **Draw when something moved.** Paused with a still camera: every second frame. Do not take the simulation tick for "the picture changed": armies move between ticks, and a quiet scene ran at 15 a second under a cap of 30.

## Shaders that broke

| Fault | Cause | Rule |
|---|---|---|
| context lost on Iris Xe (D3D11), **empty** info log | a constant array indexed by a varying, next to an array-texture read, in the fragment shader | no `const float t[N]` tables there; put the values into a texture or a vertex attribute. A lost context without a log: bisect the last shader edit |
| noise in straight-edged blocks on the phone (Mali) | a float hash (`fract(sin(...))` kind): neighbours stepped by up to 197 of 255 where 10 was meant | an **integer hash**: 8 to 9 on the same probe. `float(n >> 16) / 65535.0` gave a constant on that GPU; mask and multiply |
| freeze of 60 to 150 ms at the first shot, 0.3 s at a level change | first use compiles the program | **warm up**: `renderer.compile(scene, camera)` with the scene target bound, on the first drawn frame, again after a level change and a restored context; draw each effect once, hidden. Left over: 25 to 95 ms once |
| still 12 to 21 ms at the first effect, nothing compiled in that frame | `compile()` is not a draw: the phone's driver finishes a program at its first draw | one extra render into the scene target with everything hidden made visible and every empty instanced draw given one instance; clear it, then draw the real frame. Packs get a hook to bring their standing meshes into that frame |
| hitch when the quality ladder changes level | the other level's programs are new | **pre-warm** a neighbour level, about 0.1 s of main thread, **only when a step is coming**: down from a third of the way to a step down, up within 6 s of a climb and never above the device's ceiling. Warmed blindly (45 and 90 frames in) it put one 155 ms frame into every match on the phone and held 58 programs of 60. After: no such frame, 31 held |
| forests black | the stock Khronos neutral tone map takes 0.04 off every channel | keep its shoulder, drop the toe |
| mist and tint far too strong | mixed in linear light with values picked by eye in a 2D canvas | convert sRGB colours first; mix washes in display or square-root space. An alpha taken from the 2D canvas is a display alpha: a^2.2. Line strengths copied as linear opacities were 2 to 3 times too bright (0.14 to 0.055 held) |
| every soft glow ends in a rim | fragments under 0.004 linear were discarded: a step of 7 to 12 of 255 on black | take the cut off the falloff (`a -= 0.004; if (a <= 0.0) discard;`), and take the 2D bell through the display curve (`pow(x, 2.2)`). A lower cut (0.0003) gave the same picture and 2.4 times the blended area |

After any shader edit: one shot on the real GPU, one on SwiftShader, and read the console. Phone compilers are stricter: test there in the first week, not the last.

## Post and bloom

- **One full-screen pass.** Bright pass at half size, two more scale-downs, then scene, bloom, grade, tone map, output and FXAA in one pass. A stock composer chain was three full passes and eleven bloom targets. On the phone the passes alone, with nothing drawn, are 1.6 to 2.3 ms of a 3.8 to 5.0 ms render.
- **MSAA on the HDR target** was a third of a 20 ms frame on the Iris Xe. None at the phone levels; 4 samples at `high`, 2 above 4.2 million pixels.
- A half-float target needs **`EXT_color_buffer_float`**: check it, else 8 bit with bloom off (8-bit bloom washes out).
- **FXAA** at stock thresholds smeared a painted land. Used: threshold `max(0.09, 0.22 * brightest)`, search 3 texels.
- **Bloom threshold 1.0, and lit surfaces never pass it.** Only glow and particles do. Bend lit ground over below 1 (snow in the sun reached 1.15).
- **Post must not move a colour that is information.** Checked with unlit swatches of every owner colour read back from the picture (OKLab, 0.02 allowed): a bloom knee from 0.82 put a halo round yellow, cyan and white; a vignette of 0.1 took a patch near the edge 0.039 off; a tone-map shoulder from 0.76 would bend a yellow at 0.99. Held: knee from the threshold 1.0 to 1.6, vignette 0, tone map the identity up to 1.0. Worst 0.0000 at three levels.
- Bloom on the phone, measured by switching it off in the URL: 0.3 to 1.6 ms. It stayed.
- **Additive budget.** Stacked explosions clip to a white patch. Cap what flashes may add at one place and time: here strength 1.6 per cell of 96 world units per quarter second, and 0.45 for a full-screen flash. It covers flashes, not particles; two effects still white out a town for a few tenths of a second.
- Skip the bloom draws while nothing glows: with the hidden sea bed thrown away, 8 % on the laptop's land scenes. Declaring the scene target's depth unused after the scene pass (`invalidateFramebuffer`) is meant for tile-based phone GPUs; its gain on the phone was inside the noise.

## Context loss

Normal on a phone (app in the background, memory pressure) and after a GPU crash.

- `webglcontextlost`: `preventDefault()`, stop drawing. `webglcontextrestored`: **drop** the old render targets without disposing them, build again, warm up again.
- Not restored within 3 s: the fallback renderer takes over, with a notice.
- One renderer for the life of the app. About eight remounts and Chrome dropped the oldest context; give a context back (`WEBGL_lose_context`) when its canvas leaves the page.
- Tested with `WEBGL_lose_context` on the desktop and in the APK: same picture after the restore (0 pixels). A loss made by Android itself was not seen.

## The 2D canvas above

A HUD or label canvas over the WebGL canvas is rastered by the browser **after** the frame, outside every frame timer.

- Measured with vsync off: 7 ms of a 10 ms frame. Dashed lines 2.4, path strokes 2.1, text 2.0, 210 small rectangles 1.6.
- Dashes with square ends cost half of round ones. In the arena game about 1100 small strokes and fills a frame cost 13 ms; stamping cached sprites (`drawImage`) fixed it. Caching labels as pictures was estimated at 2 ms and not done.
- Switch the canvas off once to see its share (`overlay.draw = () => {}`).

The space game (about 700 canvas calls in the heaviest frame, 670 of them labels), by saturation:

- **It was the largest cost of a frame on both machines.** Phone: 4.7 to 5.5 ms against 2.5 for the 3D map. Iris Xe at 1600 x 900: a frame every 16.3 ms with it, 5.0 without, 4.9 with it alone over an empty scene. The two together cost more than their sum; the old renderer paid 3 ms for the same canvas.
- A lower graphics level does not cure that: the phone level in the same window was 14.6 ms against 15.4 to 16.8.
- **By kind of call**, phone, 20 and 100 calls a frame. Free within 0.5 ms: `fillRect`, filled shapes, `fillText`, `strokeText`, lines with butt or square ends, a circle stroked as a closed path. Costly: round line ends (1.2 to 1.7 ms for 20), an open arc, round joins, any dash (square ends did not help there), a gradient stroke. On the Iris Xe dashes with a marching offset were the worst: 23 to 27 ms for 100, 4.4 standing still.
- **No single kind was the cost.** No dashes, no round ends, no text: each moved the phone by under 5 %. Parts measured alone (labels 2.8, beacons 2.3, fields 1.5, links 1.4 ms) add up to more than the whole 5.5: a share is paid once a frame by whoever draws first.
- Tried and dropped: a software canvas (`willReadFrequently`): 16.8 to 14.6 ms in one scene, 10.0 to 14.3 in another.
- Not done: labels as cached sprites. It is a rewrite of drawing code the old renderer shares.

## Build

- **One-file build**: no dynamic `import()`, no workers, no wasm, `import.meta.glob` only with `eager`. It opens over `file://`; check that with a tool.
- **Size**: 2.28 MB, 0.71 MB gzip (strategy game, eight peoples); 2.6 and 0.8 (arena, ten themes). Mostly three.js and modelling code. The 2D game was 1.0 MB. Report it before and after.
- A module with `import.meta.glob` cannot be loaded by a Node test: keep registries in their own files.
- Vite reloading the module that owns the renderer reuses the old canvas: dispose in `import.meta.hot.dispose`, or switch reloading off for that entry.

## Android (WebView, Capacitor)

| Thing | What was done |
|---|---|
| app id | a new one (`...game3d`), so it installs **beside** the original and cannot touch its saved data |
| screen | landscape locked, system bars hidden (sticky immersive), `FLAG_KEEP_SCREEN_ON` |
| text zoom | pinned to 100 %: the system font scale otherwise breaks a HUD laid out in pixels |
| oldest WebView | `minWebViewVersion`; an older one gets an "update" page, not a broken game |
| **display rate** | the page asks the app for it: `preferredRefreshRate` of the window, 60 at the phone level, 30 at the lowest. See "Frame limit" in `SKILL.md` |
| release key | read from a properties file outside the repository; none is made by a tool |

Driving it from the PC, all over **adb**:

- Chrome on the phone: serve the build on the PC, `adb reverse tcp:PORT tcp:PORT`, then `adb forward tcp:P localabstract:chrome_devtools_remote` and connect puppeteer to it.
- The APK: `localabstract:webview_devtools_remote_<pid>`. **Debug builds only**; a release build has no socket, so measure on the debug build.
- Touches: `adb shell input tap` and `swipe` are Android's own. Two fingers only through DevTools touch events. Android's own select lists: find the rows with `uiautomator dump /dev/tty`, which writes nothing to the phone.
- Pictures: `adb exec-out screencap -p`. DevTools' own screenshot of a WebView leaves the canvases out.
- Heat and memory: `dumpsys battery`, `dumpsys thermalservice`, `dumpsys meminfo`. Display rate in force: `dumpsys display` (`mActiveRenderFrameRate`), and what the window asked: `preferredRefreshRate` in `dumpsys window`. `dumpsys gfxinfo` counts janky frames of the window: print it, do not judge the game by it.
- **Safe insets: measure them in the app**, `env(safe-area-inset-*)`, and let a URL parameter set them for desktop shots. A layout was built against an assumed `48,0,0,21`; the phone said `67,0,0,0`, and `0,0,67,0` in the other landscape turn (immersive: nothing at top or bottom).
- Keep the APK from a **clean** build: an incremental one was 5.80 MB against 5.42 with the same content, and clean builds repeated byte for byte.

## Driving a phone without harm

Each line is a fault that happened.

- **A locked phone measures nothing, and says so nowhere.** `adb install` answers `Success` on a phone locked with a PIN. Three steps in a row handed back "built, installed, phone not measured", and every phone budget in them was another game's. Before the first step: `adb shell dumpsys window`, and `isKeyguardShowing=true` means stop and **ask the user to unlock it**. A tool may wake the screen (`input keyevent KEYCODE_WAKEUP`) and put away a swipe lock (`wm dismiss-keyguard`); at a PIN it exits non-zero with the reason.
- **Keep the screen awake for the whole run**: `settings put global stay_on_while_plugged_in 3`, set once by whoever owns the run, old value written down (0 here) and put back at the end. No tool writes it.
- **Never start the app with `adb shell monkey`.** It freezes and thaws the display rotation, which writes `accelerometer_rotation` and `user_rotation`: auto-rotate was found changed. Use `am start -a android.intent.action.MAIN -c android.intent.category.LAUNCHER -n <id>/.MainActivity`.
- **A WebView writes its storage to disk seconds after the page did.** A tool that put the stored settings back, read them from the page and stopped the app left the wrong value on the phone, twice. Prove it across a stop and a start; wait before stopping.
- Read the system settings a tool could touch and the list of packages at its start, and compare at its end. Install only the own package.
- One tool at a time on the phone, held by its own lock file. Start and stop only the own app. Remove every forward and reverse.
- **The other landscape turn cannot be made from a desk.** A `sensorLandscape` app keeps the side the display had when it came to the front; `user_rotation` moved it only when another app that follows that setting was in front, and a WebView refuses `screen.orientation.lock`. Emulate that turn with its insets, print SKIP on the device and report it as not checked.
- A measuring tool brings things to the front (Chrome, the home screen). Say what the phone shows at the end.

## What one phone measured

Pixel 9 Pro XL, APK, release build, the level called `phone` (pixel ratio capped at 1.5, one 1024 shadow map, bloom, no anti-aliasing).

| | |
|---|---|
| cost of a frame, 11 scenes | 5.9 to 9.1 ms: about half CPU, half GPU |
| against 16.7 ms | inside, with half to spare |
| against 8.3 ms (120 Hz) | at or over the edge in 7 scenes of 11 |
| uncapped on the 120 Hz screen | 100 to 122 frames a second, 9 to 97 late frames of 500 to 600, battery 37.1 to 38.2 C in five minutes |
| a cap of 60 by skipping every second frame | worse than no cap: 45 % of frames came 8 or 24 ms apart |
| the app asks for a 60 Hz display | 61 to 62.5 a second, slowest 1 % 16 ms, 10 late frames in five minutes, battery 37.1 to 36.4 C |
| lowest level at a 30 Hz display | cost 3.5 to 6.4 ms, 0 to 2 late frames of 150 |
| Chrome on the phone, lowest level | no way to ask for a rate: 30 held by skipping, up to 12 late of 151 |
| heaviest view | 83 draw calls, 234 k triangles |
| memory | the game's own estimate 40 MB; the app process 391 MB, 242 of it graphics. An estimate of buffers is no guide to what a phone holds |
| first frame of the largest map | 3.8 to 6.8 s |
| main thread slowed 2x / 4x (an estimate of a mid-range phone) | 9.7 to 14.4 ms / 22 to 67 ms at `phone`; the lowest level 5 to 12 / 12 to 18 ms |

The space game on the same phone, debug APK packed from the release build, level `phone` (1.0 million pixels, bloom, 12 000 ship marks):

| | |
|---|---|
| cost of a frame, 9 scenes, by the probe | 3.1 to 5.2 ms; by saturation the whole frame 3.9 to 5.9 |
| frames as shown, 60 Hz asked | 16.7 / 16.8 ms (median / slowest 1 %); late 0 to 3 of about 727, the effect storm 4 |
| the lowest level, 30 Hz asked | 33.3 / 33.4 ms; late 0 or 1 of about 363 |
| at the display's 120 Hz | late frames under 1 % in 6 scenes of 9; 1.1, 2.4 and 3.8 % in the three heaviest. The main thread, not the GPU: three maps fit one 8.3 ms slot. So the app asks for 60 |
| Chrome on the phone, same build | 120 a second, 0 late of about 730 in all four scenes run: its own GPU process, and cores clocked up by the 120 Hz display |
| five minutes of the heaviest scene | 60.0 to 60.1 a second in every half minute, 26 of 17 778 late, thermal status 0, battery 30.9 to 31.2 C (it started warm), app process 329 to 331 MB against an estimate of 21.7 |
| heaviest view | 41 draw calls, 34 000 triangles, 31 to 32 programs |
| first frame | 0.5 to 2.8 s |
| a three-minute match by `adb shell input` | 21 of 21 drags launched a fleet, 60.0 a second, 15 janky of 10 942 |
| 9 000 against 12 000 ship marks | no difference (2.33 against 2.27 to 2.36 ms a map) |
| hiding all additive effects, or all planet surfaces | under the 0.2 ms the method resolves |

- **The phone clocks its cores by load**: the same frame was 3.9 ms of main thread at 120 Hz and 5.5 at 60. A DevTools throttle of 4x therefore read 9.8 ms, about twice the real pace, not four times.
- At that 4x the phone level lost 12 to 18 % of frames in the two heaviest scenes and held 60 in a mid game; the lowest level held 30 in all. An estimate of a mid-range CPU. Nothing slows the GPU or the canvas raster.
- **An automatic ladder that counts its own frame gaps does not see frames made on time and shown late**: at 4x it drew 60 a second and the display got 55; it did not step down. At 6x it stepped down once after 6 s and stayed.
- Left: single frames of 18 to 26 ms when a capital ship's break-up is built in the frame it dies.

## Not tested

Any other phone, a mid-range GPU, a 60 or 90 Hz screen, 4 GB of memory, iOS, Safari, Firefox. A run longer than five minutes, a soak from cold or unplugged. A human hand on the screen: every touch was a tool's, and exact. The other landscape turn on the device. A signed release build on a phone. `fixed_shots.mjs` drives a desktop Chrome only: it was not run against a phone, and the synced cost is not usable there (table above).
