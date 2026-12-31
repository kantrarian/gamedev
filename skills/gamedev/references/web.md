# Web and phone: browser games, three.js, Android WebView

Contents: what was tested, capture, frame time in a browser, three.js, shaders that broke, post and bloom, context loss, the 2D canvas above, build, Android, what one phone measured, not tested.
Bold words are the terms to search for.
Levels and budgets for phones: "Web and phone" in `quality-levels.md`. A 3D renderer for a 2D game: `to-3d.md`.

## What was tested

Two games on three.js 0.188, all art built by code: an arena with a fixed camera, and a strategy map with a free camera, Android first.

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

## Frame time in a browser

| Number | What it says | Where it lies |
|---|---|---|
| gaps between animation frames, vsync on (**paced**) | the frame fits its slot | gaps are whole display periods whatever a frame costs: 4.2 ms in headless Chrome on a 240 Hz laptop, 8.3 on a 120 Hz phone |
| gaps with vsync off (`--disable-gpu-vsync --disable-frame-rate-limit`) | the main thread's pace | the browser does not wait for the GPU: 0.2 ms gaps on frames that cost 5 ms, and 0.3 to 7 s of frames queued behind |
| **synced** cost: the frame, then a read-back of one pixel | CPU and GPU of one frame | the read-back itself can wait. On the laptop the old renderer with 6 draw calls "cost" 11 to 16 ms by it. On the phone it waits one refresh: two levels read 15.7 and 15.4 ms. Not usable there |
| time inside the frame callback | CPU | misses the browser's own raster of 2D canvases after the frame |
| **cost probe** (phone): the render issued 1, 3 and 6 times in one frame, one read-back; the slope | GPU side of one render, no vsync and no host wait in it | not the 2D layers above |
| frames as shown (`dumpsys SurfaceFlinger --timestats`) | what the player got | nothing about headroom |

- The script judges as the project's tool did: median = the larger of the median synced cost and the mean gap, slowest 1 % of the synced cost. Measure the cheapest scene of the game as the floor of the method.
- When a scene is over, time the **old renderer in the same browser**. What it breaks too was there before; it is still over, and it is reported apart.
- **Final numbers from the release build**, never from a dev server.
- **CPU throttle** (`Emulation.setCPUThrottlingRate`, 4x or 6x) slows the main thread only. As a stand-in for a phone it was far off: the laptop proxy said 12 to 20 ms and "over" where the real phone costs 6 to 9 ms, and two runs of one build differed by up to 37 ms in the slowest 1 %. Use it to find CPU faults, not to promise a phone.
- **Noise.** Two runs of one build differed by 4 ms (13.2 and 17.3). On one afternoon the laptop ran at two speeds (10.8 and 19.3 ms, same build): then only new, old, new, old back to back counts.
- One long frame decides the slowest 1 %. In a scene with an effect the script saw one frame of 400 to 500 ms in two runs of three; the project lists that scene's tail as an open fault. Run twice before blaming a change.
- The first seconds of a new scene cost more (shaders, builds: single frames of 15 to 57 ms on the phone). An automatic quality ladder must not count them; here it waits 4 s.
- **`EXT_disjoint_timer_query_webgl2`** gives GPU time where the browser has it. It read high for light scenes when paced (the GPU clocks down).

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
- **Draw when something moved.** Paused with a still camera: every second frame. Do not take the simulation tick for "the picture changed": armies move between ticks, and a quiet scene ran at 15 a second under a cap of 30.

## Shaders that broke

| Fault | Cause | Rule |
|---|---|---|
| context lost on Iris Xe (D3D11), **empty** info log | a constant array indexed by a varying, next to an array-texture read, in the fragment shader | no `const float t[N]` tables there; put the values into a texture or a vertex attribute. A lost context without a log: bisect the last shader edit |
| noise in straight-edged blocks on the phone (Mali) | a float hash (`fract(sin(...))` kind): neighbours stepped by up to 197 of 255 where 10 was meant | an **integer hash**: 8 to 9 on the same probe. `float(n >> 16) / 65535.0` gave a constant on that GPU; mask and multiply |
| freeze of 60 to 150 ms at the first shot, 0.3 s at a level change | first use compiles the program | **warm up**: `renderer.compile(scene, camera)` with the scene target bound, on the first drawn frame, again after a level change and a restored context; draw each effect once, hidden. Left over: 25 to 95 ms once |
| hitch when the quality ladder changes level | the other level's programs are new | **pre-warm** the neighbour levels, one every 45 frames, about 0.1 s of main thread each |
| forests black | the stock Khronos neutral tone map takes 0.04 off every channel | keep its shoulder, drop the toe |
| mist and tint far too strong | mixed in linear light with values picked by eye in a 2D canvas | convert sRGB colours first; mix washes in display or square-root space |

After any shader edit: one shot on the real GPU, one on SwiftShader, and read the console. Phone compilers are stricter: test there in the first week, not the last.

## Post and bloom

- **One full-screen pass.** Bright pass at half size, two more scale-downs, then scene, bloom, grade, tone map, output and FXAA in one pass. A stock composer chain was three full passes and eleven bloom targets. On the phone the passes alone, with nothing drawn, are 1.6 to 2.3 ms of a 3.8 to 5.0 ms render.
- **MSAA on the HDR target** was a third of a 20 ms frame on the Iris Xe. None at the phone levels; 4 samples at `high`, 2 above 4.2 million pixels.
- A half-float target needs **`EXT_color_buffer_float`**: check it, else 8 bit with bloom off (8-bit bloom washes out).
- **FXAA** at stock thresholds smeared a painted land. Used: threshold `max(0.09, 0.22 * brightest)`, search 3 texels.
- **Bloom threshold 1.0, and lit surfaces never pass it.** Only glow and particles do. Bend lit ground over below 1 (snow in the sun reached 1.15).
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
- Touches: `adb shell input tap` and `swipe` are Android's own. Two fingers only through DevTools touch events. Pictures: `adb exec-out screencap -p`.
- Heat and memory: `dumpsys battery`, `dumpsys thermalservice`, `dumpsys meminfo`. Display rate in force: `dumpsys display`.
- One tool at a time on the phone. Start and stop only the own app. Remove every forward and reverse, and put changed system settings back.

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

## Not tested

Any other phone, a mid-range GPU, a 60 or 90 Hz screen, 4 GB of memory, iOS, Safari, Firefox. A run longer than five minutes. A human hand on the screen. `fixed_shots.mjs` drives a desktop Chrome only: it was not run against a phone, and the synced cost is not usable there (table above).
