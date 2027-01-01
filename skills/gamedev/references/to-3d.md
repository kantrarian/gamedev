# A 3D presentation for a 2D or 2.5D game

Contents: what stays, camera, layers, fog of war, fallback ladder, order of work, parallel work, after an interruption, the top-down trap, things a few pixels wide, what carries the look, light, checks, when the check is the fault, what stayed worse.
Bold words are the terms to search for.

From three browser games given a three.js renderer (a fixed arena; a strategy map with a free camera, phone first; a space strategy map where most things are a few pixels wide, phone first: "the space game"). Numbers are theirs. Engine facts: `web.md`. Budgets: "Web and phone" in `quality-levels.md`. Start values: `recipes.md`.

The user asked for 3D, not for another style. Keep the style of the 2D art; ask before going realistic.

## What stays

- **The simulation is not touched.** The renderer only reads it. Held by tests: the sim folder is byte-identical to the original, it imports neither renderer, and the **world hash** after 1800 ticks is the same drawn in 2D, drawn in 3D with the camera pushed about, not drawn, and headless.
- Looks get their own random numbers. Never draw from the sim's.
- **The old renderer stays** behind a switch (`?r=2d`): it is the fallback, and the "before" of every comparison.
- First: fixed-camera shots of the 2D game, and a written list of what must survive (what tells the sides apart, the colour code, the signs, the charm).

## Camera

- **Slave the 3D camera to the existing projection.** Input, picking, labels and tests hang on the old camera maths. Write the 3D camera as two matrices derived from it each frame; no `lookAt`, no new controls.
- **Parity test**, before anything is drawn: random poses times points, both projections, in plain arithmetic. Here 1500 poses x 40 points, worst 3e-12 px.
- Then on the GPU: light one point in the scene, find it in the picture. Worst 0.51 CSS px at pixel ratios 1 to 2.6 and after resizes. In the space game 0.55 px of it was three.js rounding the viewport ("Viewport rounding" in `web.md`): 0.14 to 0.20 px after.
- A clamp or other non-linear step in the old projection cannot be a matrix. Test that it only happens off screen, and say where it does not. Test it with the camera **anywhere**, not at the map's centre: the centre-only test passed, while 15 of 200 000 random poses put a map corner under the clamp on screen, up to 30 % off. No real object was ever there (0 in 504 000 poses): left, and said.
- The same URL must give the same camera under both renderers, or before and after show two views.
- **Picking**: a model is taller than its ground disc. A second disc at half the model's height took presses on the middle of a model from 72 of 74 to 74 of 74. A press on a figure that stands in front of a town belongs to the figure.
- Rings, hints and tutorial marks sized for the sprite end up inside the model: size them from what the model stands on.

## Layers

- **Text, numbers, bars and plates stay on a 2D canvas above**, placed by the same camera. Anchor them to the model: plate under its near edge, lines over its top.
- **One answer per effect.** The 2D layer asks the 3D side for every ring, beam and field it is about to draw: taken, and the 2D stroke is skipped; declined, and it is drawn as before. Count taken and declined per kind in a scripted match (here 9 kinds, taken in all but 2 of about 3 200 calls), and look at the 2D canvas alone under both renderers. Anything drawn by both is a double image.
- Chart rings round a ball lay over everything in orbit. Decide their depth per fragment: in front of their own ball, behind everything else near it.

## Fog of war

It has to hold in 3D, and a 3D renderer wants more of the world than the 2D one drew.

- **One gate.** One module reads the simulation and hands the renderer a view of what this player may see, with its own memory of things seen earlier. Nothing else under the renderer imports the world (a test reads the imports). Content packs get the view and their cue, nothing more.
- **By picture, with a control**: change every hidden thing, the picture may not change by one pixel (up to 66 unseen worlds and 51 hidden fleets: 0 pixels). A moved visible thing must change it (48 to 753 pixels), or the check proves nothing.
- **The picture test proves only what its scene holds.** Its scene had no hidden flagship, so that rule held "by construction". Print how many hidden things of each kind were changed.
- **Stricter, the audit**: capture the view, change every number of every hidden thing, capture again. Equal field by field, and the canvas pixel for pixel; leaks off screen and under a pixel count too. Then let the match run: nothing hidden for 45 frames may be in the view. Seven scenes, 56 of 56.
- **Read every field for "live".** Two leaks, neither in a hidden thing's position: a world known by hearsay showed what was claimed there out of sight (the memory read live fields each frame; 1 155 pixels, found by picture), and an enemy's research showed as six turrets round each of his known worlds (the gate took them from his live profile; found by reading, then a failing test: expected 0, got 110). A hostile side's stats come from what is public until the viewer has seen them used.
- The old renderer had the first leak too. Not copying it is reported as a change.
- Effects of things out of sight are dropped at the gate. Building a model ahead from the match's public setup is no leak; drawing it is the gate's call.

## Fallback ladder

The reason is always shown. A silent fallback looked like "the 3D does not work" to the user while every tool passed.

| Case | What the player gets |
|---|---|
| no WebGL 2 | a page with the cause and the cure |
| software GPU | the old renderer and a notice |
| context refused or lost for good, or the 3D stage throws | the old renderer and a notice |
| `?r=3d` forced | 3D or the fault on screen, no fallback |
| the script throws while it loads (one file, static imports) | a ten-line inline guard in the page shows "could not start" and the message. Before it: a dark page, and tools waiting two minutes |
| one content pack fails (throws in any call, a model over its cap, GLSL that does not link, a factory that returns nothing) | that pack's keys go back to the fallback content; the pack is listed as failed where tools read it. Fifteen broken packs tried: the page stayed 3D |

Which renderer is live stands in the page title, in the settings and in `window.__renderer`. Clear an old fault when 3D starts again.

## Order of work

1. **One contract file**, read first by everyone: axes (sim x, y, height to world x, up, z), units, model origin on the ground, which way is forward, the scale rule, frame limit and budgets per level.
2. Camera slave, land, light, and **the old sprites drawn on top of the new land**. Checkpoint: the 2D game on a 3D map, everything aligned, playable.
3. **Complete fallback content for every kind of thing**: a neutral town, a mannequin, plain figures, effects that stay 2D. The game is whole in 3D on day one, and a half-built pack is always playable.
4. Registries (below), a gallery page per kind, budgets enforced by the builder and by a test.
5. Content, in parallel. Then one integrator; then art review, play by real input, the speed pass, the build on the device.

Measure a real phone at step 2, not at step 5. Here it came late, and the laptop stand-in had been wrong the whole time (`web.md`). In the space game the phone was attached from the first day and **locked**: three steps passed with nothing measured on it ("Driving a phone without harm" in `web.md`). Its first real numbers cut the budgets (120 draw calls and 300 k triangles down to 80 and 120 k) and showed the assumed screen insets were wrong.

**The phone HUD is a package of its own from the start**, with numbers it must meet: "Mobile and touch" in `design.md`. Left to the end in the second game, it stayed the worst thing on the phone.

## Parallel work

- **Adding content never edits a shared file.** Registries find packs by folder (`import.meta.glob('./*/index.ts', { eager: true })`); a pack overrides parts of the complete fallback. Ten themes in one game and fourteen packages in the other were built side by side without a merge conflict.
- Changes to the contract while content is built: additive only. What a pack needs from a shared file goes into its hand-back as a request; the integrator wires it. (Here: calls that were declared and never made, found at integration.)
- **Gallery pages**, driven by the URL (`?view=settlements&kit=orc&zoom=far`), with a ready flag and the triangle count of each model against its cap. Every pack is shot there before it is seen in a match.
- **Builder, then critic.** A second pass by someone who did not build it found faults in every pack. It answers three things: was the hand-back true, what is worse than the 2D, what was not looked at.
- **Each package runs alone.** Every tool takes the package's key: page, build, type check and tests then load only its packs over the fallback. In the space game a sibling's half-saved file failed the whole project's test run for all twelve packages until then. The whole-project test, build and release are the integrator's commands.
- The same switch with no pack gives the fallback alone: the package's "before" in 3D, and the other side of its frame-time pair.
- A tool that finds a failed pack says so and fails. Before that, tools measured the fallback under the pack's name.
- A hand-back states what was **not seen on the phone**. A package may assume nothing about the device that nobody measured (the insets).
- One GPU browser at a time, one build folder: see "Rules" in `SKILL.md`. Take the lock by exclusive create: an empty lock file, made and not yet written, was read as a dead holder and two tools ran at once.

## After an interruption

Nine of twelve packages were cut off in the middle and resumed by new agents. What they found:

- **The code was further than the proof.** In all nine the files compiled and passed their tests; missing were the hand-back, the final pictures and numbers, and the checks that queue for the browser (one check script had stopped at its first wait for the lock).
- **Pictures older than the code**: one set was shot five minutes before the last source edit. Compare file times; shoot again.
- So, on resume: type check, tests, look for a stale lock, then every picture and number again from the same cameras, then judge. Write "what I found on resume" into the hand-back, and which checks ran before the last edit.
- Seven of the nine then named faults from the fresh pictures, one to five a package, most of them "worse than the 2D". Resume as a critic, not as a finisher.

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
| **flat things at a tilt** (ships) | they lie in the plane, so the tilt thins them: 54 to 70 % of the 2D mark's pixels at the opening tilt, 45 % from below. Each hull is turned three quarters of the way toward the eye about the view's level axis (lean 0.75); place, heading and formation do not move. Ink against the 2D at the tilt: 98 to 111 % on the desktop, 91 to 100 % on the phone. 0.6 gave 97 and 90 |
| the one large unit | a capital ship had half the mass of its 2D glyph and was lost at play zoom: drawn 1.3 x at 1.3 px a world unit, growing to 1.75 x at 0.6 px and under, with the 2D's backing glow under it |

## Things a few pixels wide

In the space game a ship is 3 to 5 px at play zoom and a world is a token under its number. Form does not read there. What reads is **ink and count**: how many pixels of the owner's colour, how bright, how many marks.

- **Measure ink against the 2D** from the same camera: pixels of the owner's hue x their mean brightness, in a fixed region. Belts of real hulls started at 84 to 91 % of the 2D marks from above and 52 to 63 % at the opening tilt, and read as a loss though every model was better close up. After the lean and the light fix: 113 to 125 % from above.
- The far band **is the 2D silhouette**, facing the eye: 12 000 in 3 draw calls. Models start where they cover enough pixels to differ.
- **Check that a detail band is ever reached.** The near band began at 14 px; a ship in a belt is 13.9 px at the closest zoom. Eight of thirteen closest-zoom pictures drew no near hull at all.
- A level plate in the owner's colour comes back as **the palette value**, not 0.855 of it; a face that points down gets a fill of 0.7. Neutral greys (glass, gun metal) turned blue under a cool ambient, and blue pixels on a red hull read as another side: made warm and dark.
- **Sides are told apart by hue at 10 to 18 px**: closest pair of ten owners at least 0.15 in OKLab, measured on the disc. Shading a small ball costs that distance (0.145 at 18 px). So the owner's share of the colour falls with size (0.97 small, 0.75 by 36 px) and ball shading starts at 26 px of radius (`recipes.md`).
- A thing nobody owns that has a player's hue (a blue gas giant) is grey while it is small.
- The ink steps at a band change (far to mid: 4 to 21 % less). Not cured; the swaps are cuts.
- **Say the limit before content is built**: at the phone's play zoom the verdict stayed "equal" for worlds and ships. The gain there was legibility, the large units and the effects; the models win from about 26 px up.

## What carries the look

- **PBR is barely visible at game distance.** In the arena game it cost five work packages and 5 % of GPU time for a picture 2 to 5 % brighter; detail maps are gone in the mipmaps. It shows close up and in portraits.
- A flat-faced box of gold reads as yellow paint: a metal needs a gradient. **Round or bevel** what is metal, 12 sides or more; "no box with a metal surface".
- Pattern strengths tuned on a swatch board were too strong on models (weave as halftone): 0.3 to 0.5 held.
- Metals take the colour of the sky, and a pale sky washes out saturated colour. **Owner colour is game information**: keep it out of the reflections (rough, wrapped light: 0.34 + 0.66 n.l, 6 % self-light).
- At distance the look is: silhouette, value, owner colour, one key light, a contact shadow under everything, an ink line. The sprites kept winning on the **ink line**: no outline was built (an inverted hull doubles the triangles).
- **Measure before changing the light.** "The models look washed out" was wrong: sunlit roof red was (155, 88, 73) against the sprite's (141, 81, 58). The colour was there; the outline was not.
- Say for which zoom band a piece of work is, and judge it there, on a phone-sized picture.
- **The backdrop must lose to every side's colour.** Measured: a fleet of each hue on each kind of ground, its OKLab distance from the ground as a share of the same hue's in empty space. Weakest pairs 57 to 62 % at the start; a backdrop change is held to that number (orange on dust 59 to 69 %). Colour in the galaxy cost the blue side 5 points on a blue arm. A vignette and a low bloom knee move unlit owner colours too ("Post and bloom" in `web.md`).
- A cloud drawn as a shaded ball with a limb is a planet. Flat profile, lumps with clear space between, no light from one side. It stayed the weakest thing in the picture.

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
- Hash, fog by picture and by audit, picking back from projected points, ten restarts without growth, context loss, the one-file build opened from disk.
- **Play it by real input**: "Testing" in `design.md`. Seven faults in the space game were found only that way.
- A last pass by someone who takes nothing on trust still found two faults after five steps of checks: a fog leak and the rim on every glow.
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
| find a lit point over a bright world | the additive dot clipped: a channel went down where the probe was added (0.98 px) | a dot that **replaces** a share of the pixel, drawn once black and once white; compare those two pictures. Worst 0.20 px over 85 points |
| a round 3 px point, unblended | its centre snaps to whole pixels: 0.5 px at pixel ratio 1 | a soft 7 px dot whose brightness falls from its true centre: 0.13 to 0.15 px |
| a frame cost of 6.8 to 12.5 ms | the probe's extra renders made the game free and rebuild meshes | "Frame time in a browser" in `web.md` |
| "an order lands 8.65 px from the pointer" | the check aimed outside the map, and the game rightly pulled the order back to the edge | aim inside; a fix written on that reading was taken out again |
| a label in the 2D picture and not in the 3D one | two real-time runs a few ticks apart | one tick for both |

## What stayed worse than the 2D

So that the next report is honest about the same things: three of eight peoples read worse than their sprites close up; no ink line on models; the HUD of the 2D game covers half of a phone screen in landscape and its buttons are under touch size; a visible swap between block and full town on the desktop.

The space game: the backdrop is mixed (owner hues read better; darker and less colourful than the 2D, dust blotchy close up); worlds and ships gain little at the phone's play zoom; the viewer's own aura is the loudest mark on the phone; labels pile up over a contested world; the desktop level is over its frame limit on integrated graphics because of the 2D canvas above; nobody played a match by hand. Its phone HUD, built as a package, is a win: 7.8 % of the screen blocked against 35.1 %.
