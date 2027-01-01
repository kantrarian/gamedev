# Graphics levels: low, mid, high, extreme

Contents: choose, table, web and phone, detail by distance, keywords for extreme, settings menu.
Every level needs the same layout, mood and readable clues. Build at the chosen level first, then derive the others from it.

## Choose

Read the machine first (GPU, video memory, CPU, screen; on Windows `nvidia-smi` or `dxdiag`). Take the level the user names. If none is named, use **high** and say so. The numbers are starting points for a PC at 1080p; measure and correct them. For a browser game or a phone they are about ten times too high: use "Web and phone" below.

| | low | mid | high | extreme |
|---|---|---|---|---|
| Target | integrated or old GPU, 30-60 fps | 6 GB card, 60 fps | 8 GB card, 60 fps | newest cards, or photo mode |
| Frame time to stay under | 16.7-33 ms | 16.7 ms | 16.7 ms | 16.7 ms with upscaling |
| Triangles drawn | under 1 M | 1-3 M | 3-8 M | 8 M+ with virtual geometry or strict LOD |
| Textures | 512-1k | 1k | 2k | 4k near, 2k far |
| Bounced light, fixed room | baked, small map | baked + reflection probe | baked, fine map + probes | baked, finest map, ray traced reflections |
| Bounced light, changing scene | ambient probes | probes + reflection probes | live: SDFGI, Lumen or screen-space | ray traced GI or path tracing |
| Shadows (map size for all cascades together; some engines, such as Unity HDRP, ask for the size of one) | 1 cascade, 1024, hard | 2, 2048, small filter | 4, 4096, soft | 4+, 8192, contact hardening or ray traced |
| Ambient occlusion | none or baked | half size | GTAO | ray traced or GTAO full size |
| Reflections | one probe | probes | screen-space + probes | ray traced or planar, full size |
| Fog | distance fog | height fog | volumetric | volumetric, high resolution, all lights |
| Plants | 30 %, short range | 65 % | 100 % | 150 %, wind on all, long range |
| Materials | albedo, normal | + roughness, AO | + detail maps, parallax, wetness | + layered, subsurface, clear coat, displacement |
| Anti-aliasing | FXAA | MSAA 2x or TAA | TAA, upscaler at quality, or MSAA 2x + FXAA (the Godot preset) | DLAA, native AA or supersampling |
| Post | tonemap | + bloom, grading | + depth of field, motion blur option | + physical camera, lens effects as events |

Baked light is **not** a low setting. A fixed room keeps its bake at every level; only map size, shadows and screen effects differ. When live bounce is switched off for low and mid, something has to take its place (a bake, probes, or a designed ambient colour), or the room turns black there. Look at the low picture too.

## Web and phone

Four levels that were built and measured in one three.js strategy game (`web.md` says on what). Budget, then the heaviest view measured. Build the **phone level first** and let the desktop add to it; a ladder designed from the top never held on integrated graphics (20 ms at its top level, and it only stepped down).

| | lite | phone | desk | high |
|---|---|---|---|---|
| For | weak phone, software GPU | touch devices, the default there | laptop, the default there | discrete card, only when chosen |
| Frame time to stay under | 33.3 ms | 16.7 ms | 16.7 ms | 16.7 ms |
| Pixel ratio cap, and pixels at most | 1.0, 1.0 M | 1.5, 1.6 M | 2, 4 M | 2, 8.3 M |
| Draw calls | 90, measured 65 | 160, 83 | 350, 140 | 600, 170 |
| Triangles drawn, shadow pass included | 150 k, 150 k | 350 k, 234 k | 1.2 M, 419 k | 2.5 M, 527 k |
| CPU in the frame | 12 ms | 8 ms | 6 ms | 6 ms |
| GPU memory, estimated | 48 MB, 18 | 96 MB, 40 | 192 MB, 67 | 320 MB, 176 (319 at pixel ratio 2) |
| Shadows | contact and ground shadows only | one map, 1024, near views | 2048 | 4096, figures cast too |
| Anti-aliasing | none | none | FXAA in the last pass | MSAA 4 (2 above 4.2 M pixels) |
| Post | none, tone map in the material | bloom at half size, one full pass | the same | the same |
| Point lights | 0 | 0 | 4 | 6 |
| Particles, trees | 30 %, 30 % as far meshes | 60 %, 65 % | 100 % | 100 % |
| Figures drawn: near, mid, far | 0, 800, 4000 | 400, 2000, 6000 | 1200, 6000, 20 000 | 2000, 10 000, 26 000 |
| Frame rate | cap 30 | the app asks the phone for 60 | display | display |
| Measured cost of a frame | 3.5-6.4 ms, Pixel 9 Pro XL | 5.9-9.1 ms, same phone | 7.4-15.5 ms, Iris Xe; slowest 1 % up to 25.8, over | 1.1-4.5 ms, RTX 4070 Laptop; 3.7-6.2 at pixel ratio 2 |

Caps per thing that held at the phone level (triangles): settlement 900, 1800 or 3000 by size, its far block 320, three draw calls; soldier 220 to 320 near and 64 to 90 mid; hero 2500; small site 600; far tree 8, near tree 20 (8 read as a diamond). Shader programs 70 at most (33 on the desktop, 51 on the phone). First-person budgets from "Detail by distance" do not apply to a view from above.

- **Choose the start level by device**, not from the top: touch gives phone, a software GPU gives lite, else desk. The top level is never chosen automatically.
- **Ladder**: down when about one frame in five misses its slot; up after 20 s without a missed frame, because vsync hides the headroom and trying is the only test. A level left twice is not tried a third time. Do not count the first 4 s of a scene. Pre-warm a neighbour level only when a step is coming (`web.md`); warmed blindly it cost every match on the phone one frame of 155 ms.
- What the ladder did in a second game: on the phone it chose the phone level and did not move in 120 s. It does **not** step down a machine whose frames are 12 to 21 ms when its line is 22.5, and stepping down would not have helped there (the 2D canvas above was the cost, `web.md`). It does not see frames made on time and shown late. "Automatic" chosen after a level picked by hand takes the device's level at once, not after 20 s a step.
- lite is a finished look without any post pass, not phone with things missing. Look at it.
- A level is never lowered silently to fit a budget. At pixel ratio 2 the top level was 340 MB against 320; it stayed listed as over until fewer MSAA samples were measured and shown to look the same.
- Only one phone, a top one, was measured. With its main thread slowed 2x the phone level is at its edge and with 4x far over: expect a mid-range phone to settle at lite. That is an estimate.
- **Set the budgets again from the first real phone run.** A second game (a space map, 12 000 ship marks in 3 draw calls) started from 120 draw calls, 300 k triangles and 80 MB at the phone level, measured 21 to 43 calls and 33 k triangles, and set 80, 120 k and 48 MB; lite 60, 80 k and 16 MB. Shader programs: 60 at most, 31 in use.

## Detail by distance

- **LOD0** within arm's reach: bevels, screws, threads, stitching. **LOD1** about half, **LOD2** a quarter, then **impostor** or nothing.
- Switch when the error is below one pixel, not at a fixed distance. Fade or dither the switch.
- What the player holds or talks to gets the largest budget: weapon and hands 30-100 k triangles, main character 50-150 k, room prop 1-10 k, background prop under 1 k.

## Keywords for extreme

- Light: **path tracing**, **ReSTIR DI / GI**, **ray traced reflections, shadows, ambient occlusion**, **Lumen hardware ray tracing**, **radiance cache**, **DDGI**, **surfels**, **ray reconstruction / denoiser**, **many-light sampling (MegaLights)**, **area lights (LTC)**, **caustics**, **emissive geometry as light**, **reference path tracer** to compare against, **spectral or energy-conserving BRDF**.
- Geometry: **Nanite / virtual geometry**, **mesh shaders, meshlets**, **displacement / micro-mesh**, **photogrammetry scans**, **high-to-low normal baking**, **strand hair / groom**, **weighted normals**, **sub-pixel detail**, **cluster acceleration structures (RTX Mega Geometry)**, **opacity micromaps** for foliage.
- Surface: **multi-layer materials (Substrate, OpenPBR)**, **subsurface scattering profile**, **dual-lobe specular**, **thin-film iridescence**, **anisotropy**, **sheen**, **clear coat with own normal**, **micro-detail normals**, **virtual textures**, **UDIM**, **trim and decal layers**, **parallax occlusion with self shadow**.
- People: **facial capture**, **wrinkle maps**, **eye refraction and caustic**, **peach fuzz**, **light transmission through strand hair**, **muscle and cloth simulation**, **motion matching**.
- Air and water: **froxel volumetrics**, **volumetric clouds**, **atmospheric scattering**, **FFT ocean**, **water caustics**, **interactive ripples**, **fluid simulation**, **GPU particles with lighting**.
- Image: **physical camera units**, **AgX / ACES 2**, **HDR output**, **bokeh depth of field**, **per-object motion blur**, **DLAA**, **temporal super resolution**, **film halation**, **neural rendering** (fast changing; faces can turn uncanny, so keep the original look as the authority).

Extreme does not repair weak basics: composition, one clear key light, true scale and good roughness come first.

## Settings menu

Offer: preset (low to extreme, custom), upscaler and its mode, sharpness, frame generation, resolution, window mode, vertical sync, frame limit, and one option per row of the table. Show only what this machine and engine support. Changing one option turns the preset into "custom". For Godot 4 start from `scripts/godot/graphics_settings.gd`; it leaves baked light alone. On a phone add the frame rate: automatic (60), 30, and the display's full rate. Upscaler facts: `references/optimization.md`.
