# A 3D presentation for a 2D or 2.5D game

Contents: what stays, camera, layers, fallback ladder, order of work, parallel work, the top-down trap, what carries the look, light, checks, when the check is the fault, what stayed worse.
Bold words are the terms to search for.

From two browser games given a three.js renderer (a fixed arena; a strategy map with a free camera, phone first). Numbers are theirs. Engine facts: `web.md`. Budgets: "Web and phone" in `quality-levels.md`. Start values: `recipes.md`.

The user asked for 3D, not for another style. Keep the style of the 2D art; ask before going realistic.

## What stays

- **The simulation is not touched.** The renderer only reads it. Held by tests: the sim folder is byte-identical to the original, it imports neither renderer, and the **world hash** after 1800 ticks is the same drawn in 2D, drawn in 3D with the camera pushed about, not drawn, and headless.
- Looks get their own random numbers. Never draw from the sim's.
- **The old renderer stays** behind a switch (`?r=2d`): it is the fallback, and the "before" of every comparison.
- First: fixed-camera shots of the 2D game, and a written list of what must survive (what tells the sides apart, the colour code, the signs, the charm).

## Camera

- **Slave the 3D camera to the existing projection.** Input, picking, labels and tests hang on the old camera maths. Write the 3D camera as two matrices derived from it each frame; no `lookAt`, no new controls.
- **Parity test**, before anything is drawn: random poses times points, both projections, in plain arithmetic. Here 1500 poses x 40 points, worst 3e-12 px.
- Then on the GPU: light one point in the scene, find it in the picture. Worst 0.51 CSS px at pixel ratios 1 to 2.6 and after resizes.
- A clamp or other non-linear step in the old projection cannot be a matrix. Test that it only happens off screen, and say where it does not.
- The same URL must give the same camera under both renderers, or before and after show two views.
- **Picking**: a model is taller than its ground disc. A second disc at half the model's height took presses on the middle of a model from 72 of 74 to 74 of 74. A press on a figure that stands in front of a town belongs to the figure.
- Rings, hints and tutorial marks sized for the sprite end up inside the model: size them from what the model stands on.

## Layers

- **Text, numbers, bars and plates stay on a 2D canvas above**, placed by the same camera. Anchor them to the model: plate under its near edge, lines over its top.
- **Fog of war has to hold in 3D.** By picture: move or change every hidden thing, the picture may not change by one pixel (45 and 120 hidden things, 0 pixels). Run a control beside it, a moved visible thing must change the picture, or the check proves nothing.
- Effects of things out of sight are dropped at the renderer's door.

## Fallback ladder

The reason is always shown. A silent fallback looked like "the 3D does not work" to the user while every tool passed.

| Case | What the player gets |
|---|---|
| no WebGL 2 | a page with the cause and the cure |
| software GPU | the old renderer and a notice |
| context refused or lost for good, or the 3D stage throws | the old renderer and a notice |
| `?r=3d` forced | 3D or the fault on screen, no fallback |

Which renderer is live stands in the page title, in the settings and in `window.__renderer`. Clear an old fault when 3D starts again.

## Order of work

1. **One contract file**, read first by everyone: axes (sim x, y, height to world x, up, z), units, model origin on the ground, which way is forward, the scale rule, frame limit and budgets per level.
2. Camera slave, land, light, and **the old sprites drawn on top of the new land**. Checkpoint: the 2D game on a 3D map, everything aligned, playable.
3. **Complete fallback content for every kind of thing**: a neutral town, a mannequin, plain figures, effects that stay 2D. The game is whole in 3D on day one, and a half-built pack is always playable.
4. Registries (below), a gallery page per kind, budgets enforced by the builder and by a test.
5. Content, in parallel. Then one integrator; then art review, play by real input, the speed pass, the build on the device.

Measure a real phone at step 2, not at step 5. Here it came late, and the laptop stand-in had been wrong the whole time (`web.md`).

## Parallel work

- **Adding content never edits a shared file.** Registries find packs by folder (`import.meta.glob('./*/index.ts', { eager: true })`); a pack overrides parts of the complete fallback. Ten themes in one game and fourteen packages in the other were built side by side without a merge conflict.
- Changes to the contract while content is built: additive only. What a pack needs from a shared file goes into its hand-back as a request; the integrator wires it. (Here: calls that were declared and never made, found at integration.)
- **Gallery pages**, driven by the URL (`?view=settlements&kit=orc&zoom=far`), with a ready flag and the triangle count of each model against its cap. Every pack is shot there before it is seen in a match.
- **Builder, then critic.** A second pass by someone who did not build it found faults in every pack. It answers three things: was the hand-back true, what is worse than the 2D, what was not looked at.
- One GPU browser at a time, one build folder: see "Rules" in `SKILL.md`.

## The top-down trap

A model seen from straight above is a roof. The 2D sprite was drawn from the side and reads at once. Every reviewer found it, for every pack.

| What | Tested value |
|---|---|
| **opening tilt** | 0.82 rad from straight down (the 2D opened at 0.62). Tilt follows zoom: 0.58 far out, 0.82 in the middle band, 1.02 close |
| **lean** | everything that stands is sheared away from the eye, so that a height covers at least sin(1.02 rad) of its length on screen. The ground plan does not move. 1.02 was chosen by eye; nothing else was compared |
| **chart sprites** | in the flat map view the 2D sprites stay and the models are hidden. Both at once is a double image |
| **minimum size** | 1.55 x the footprint while a town is under 64 px, true size from 190 px, 1.22 x close up. Trees 1.34 x their 2D size: seen from above, a model is foreshortened where the card was not |
| **massing LOD** | far towns are one merged block mesh, 320 triangles at most. Full builds from zoom 0.52 on the phone, 0.34 on the desktop (+54 draw calls, +28 000 triangles). The swap shows on the desktop |
| far figures | the 2D atlas as cards under 9 px on screen |
| owner colour | put it where the camera looks: plume, deck cloth, roof ridge, banner cloth with normals to the sky. From above, a shield on the side shows none |
| flat tops | a dark walk with pale teeth on every tower top, at no extra triangles |

## What carries the look

- **PBR is barely visible at game distance.** In the arena game it cost five work packages and 5 % of GPU time for a picture 2 to 5 % brighter; detail maps are gone in the mipmaps. It shows close up and in portraits.
- A flat-faced box of gold reads as yellow paint: a metal needs a gradient. **Round or bevel** what is metal, 12 sides or more; "no box with a metal surface".
- Pattern strengths tuned on a swatch board were too strong on models (weave as halftone): 0.3 to 0.5 held.
- Metals take the colour of the sky, and a pale sky washes out saturated colour. **Owner colour is game information**: keep it out of the reflections (rough, wrapped light: 0.34 + 0.66 n.l, 6 % self-light).
- At distance the look is: silhouette, value, owner colour, one key light, a contact shadow under everything, an ink line. The sprites kept winning on the **ink line**: no outline was built (an inverted hull doubles the triangles).
- **Measure before changing the light.** "The models look washed out" was wrong: sunlit roof red was (155, 88, 73) against the sprite's (141, 81, 58). The colour was there; the outline was not.
- Say for which zoom band a piece of work is, and judge it there, on a phone-sized picture.

## Light

Does the land or the sun change during a match? Here no, so by "Baked or live" in `graphics.md`:

- **Bake the land's light once per match**, at every level: one RGBA8 map at two texels a cell holding sun visibility (24-step march, soft edge), sky visibility (8 directions) and the ground normal. 29 to 62 ms for 135 x 90 cells, 113 to 142 ms for 250 x 165, on a laptop; 0.19 to 0.66 MB. Report it with the frame time.
- Take the painted shading out of the land picture when the light comes in, or it counts twice.
- One live shadow map for what stands and moves. Trees never move: ground shadows, see `recipes.md`.
- A bake made faster in Node (13 %) was slower in the browser: it runs once, cold.

## Checks

- Beside the 2D, same URL, both renderers: `scripts/web/fixed_shots.mjs` twice, then `compare.py`. Give each thing a verdict: better, equal or worse than its sprite. Report the worse ones.
- **40 px, greyscale**: `python scripts/grid.py out.jpg shot.png before after --crop x,y,w,h --small 40 --grey`. Each side still has to be told from the others by shape and value. Here all nine passed; the nearest pairs were named in the report.
- Owner colour in three tints, one of them pale.
- Hash, fog by picture, picking back from projected points, ten restarts without growth, context loss, the one-file build opened from disk.
- A fault of the original that the 3D version does not copy is reported as a change, not hidden in the diff.

## When the check is the fault

Three camera-parity "failures" of 1.0 to 2.7 px and two red play checks were the measurement. Look at the cut-out before fixing the game.

| The check | What it really measured | Fix |
|---|---|---|
| find a lit point by its colour | the colour is lopsided over a shore or a roof | the difference of two pictures, with and without the light |
| two pictures of a paused match | sea and clouds still moved | stop the loop, draw both on one clock value |
| centre of a bright flash | the bloom halo sits on coarse mip grids, up to 1 px off | a light under the bloom threshold |
| the same, in a wood | trees beside the point were lit too: 1.02 px, 0.08 without them | probe on open ground |
| "a moved army changes the picture" | the army fell into two cells, each under the cell threshold | judge the whole picture as well |

## What stayed worse than the 2D

So that the next report is honest about the same things: three of eight peoples read worse than their sprites close up; no ink line on models; the HUD of the 2D game covers half of a phone screen in landscape and its buttons are under touch size; a visible swap between block and full town on the desktop.
