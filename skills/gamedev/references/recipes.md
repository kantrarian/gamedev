# Recipes: complaint to exact settings

Contents: how to use, flat outdoor scene, sun rays, static room (baked), changing room (live), plastic weapon, calm lake, forest too slow, sun shadows too slow (HDRP), stiff reload, weak axe or melee swing, floaty jump and weak hits, blurry pixel art, flat 2D scene, and for a map seen from above in three.js: painted tabletop map, trees without shadow, empty sea, weak fire or impact, selection rings on hills, space map with owner colours.

## How to use

- Starting values, not final ones. Set them, take the fixed-camera picture, then change one value at a time.
- **Tested** values come from scenes built and looked at in Godot 4.8 (Forward+) or Unity 6000.6 HDRP, metres as unit. The five recipes before the last are three.js 0.188, one strategy map in its own world units (a soldier is 11 tall, a map 1200 to 6200 across), colours linear unless sRGB is said. The last is a second game on the same version. **Starting point** values were not tested in this skill: say so in the report.
- Look at the scene first. If it already has a deliberate mood, take the ratios (key to fill, near to far), not the colours.
- Property names are those of the versions above. Check them in the installed version.

## Flat outdoor scene

Usual fault: white sun from above, strong even ambient light, no haze.

| Godot 4 (tested, forest and lake by day) | Value |
|---|---|
| sun pitch, colour, energy | -28 to -36 degrees, (1.0, 0.86, 0.62), 2.3 |
| background | HDRI sky, energy 0.9 |
| ambient | source sky, sky contribution 0.85, energy 1.15 |
| tonemap | ACES, exposure 0.92 |
| SSAO / SSIL / glow | intensity 2.5 / on / intensity 0.35 |
| depth fog | density 0.007 in forest, 0.004 over open water, sky affect 0.15 |
| volumetric fog | density 0.009 in forest, 0.004 over open water, anisotropy 0.4 |
| adjustment | contrast 1.06, saturation 1.08 |

Too grey: halve both fog densities before touching contrast. Still flat: turn the sun so that it comes from the side of the main view, not from behind the camera.

## Sun rays, low morning sun

| | Godot 4 (tested) | Unity HDRP (tested) |
|---|---|---|
| sun height | about 11 degrees | same |
| sun colour, strength | (1.0, 0.86, 0.68), energy 3.0 | same colour, 9.4 lux with fixed exposure -1.25 |
| sun size | angular distance 0.55 | angular diameter 0.55 |
| sun in fog | volumetric fog energy 2.6 | volumetric dimmer 2.6 |
| fog amount | volumetric density 0.0026, length 90 | mean free path 330, base height 6, maximum height 60, depth extent 100 |
| fog anisotropy | 0.55 | 0.55 |
| tonemap | AgX, exposure 1.45, contrast 1.08, saturation 1.12 | ACES, contrast 4, saturation 4 |
| ambient occlusion | radius 0.8, intensity 2.2 | radius 1.2, intensity 1.2 |
| contact shadow | no switch; shadow bias 0.02, normal bias 1.6 | length 0.12, maximum distance 40 |

The low density is on purpose: strong sun energy in thin fog gives rays, dense fog gives a grey veil. Rays need blockers. Where the visible trees do not break the light, add shadow-only trunks out of view. Still no visible ray: additive **light shaft cards** in the sun direction.

## Static room: dark, flat or slow

For a room whose walls and lamps do not change. Godot 4, **starting point**: the bake itself was run in 4.8, the values were not tuned by eye. Steps: `scripts/godot/bake_lightmaps/`.

| | Value |
|---|---|
| LightmapGI | quality High, bounces 3, directional on, denoiser on |
| map detail | 0.04 m per texel; 0.1 for the quick test bake |
| sun | bake mode **Dynamic** (direct light live, bounce baked), angular distance 0.5 |
| fixed lamps | bake mode **Static**, size 0.05 or more |
| fill lamps, SDFGI, SSIL | **off**: the bake does their work |
| ReflectionProbe | size of the room, box projection, interior, update once, ambient disabled |
| SSAO | radius 0.5, intensity 1 to 1.5; the bake already darkens corners |
| volumetric fog | off, unless the sun rays are wanted; it stays a live cost |
| exposure | set it **after** the bake |

- No graphics card for the bake: **Blender Cycles on the processor** does the same work (`pip install bpy`). Tested on two cores: a room of 450 k triangles, one 2048 map, 48 samples and a denoiser took 14 minutes. Join the room, give it a second UV set, bake diffuse light **without colour**, once for indirect light and once for direct light with the sun hidden, add both, and multiply by the albedo in the shader. Dense small props (plants, dishes, books) take one light value per vertex in place of a map.
- The colour of walls and floor tints everything through the bounces. If the whole room turns orange or red, take saturation out of the wall and the lamp before touching the grading.
- Too dark: more bounces or a paler wall first, then exposure. No new fill lamp.
- Window light too weak: the sky lights the room through the opening; raise the sky energy of the bake.

## Changing room: dark or flat

Only when lamps, walls or the time of day change while playing. Otherwise use the static room above: this one pays for its light in every frame.

Godot 4, tested with one window and one lamp:

- Sun through the window: energy 3.2, colour (1.0, 0.8, 0.55), shadow distance 20.
- Lamp: OmniLight, energy 1.7, colour (1.0, 0.66, 0.34), range 4.5, size 0.05, shadow on.
- Cool fill near the window: energy 1.0, colour (0.6, 0.72, 1.0), range 4, no shadow.
- Ambient: a colour, not the sky: (0.3, 0.34, 0.45), energy 0.5.
- SDFGI minimum cell size 0.08, energy 1.2. SSAO radius 0.5, intensity 3.0. SSIL on.
- Volumetric fog density 0.025, length 5. Glow 0.3, threshold 1.1. ACES, exposure 1.3.

The warm lamp against the cool fill does most of the work. Too dark: raise exposure before ambient, because ambient removes the shape.

## Plastic weapon or prop

Godot 4, tested on a pistol close-up:

- Reflections from a studio HDRI, even when the visible background is a plain dark colour. Ambient energy 0.6.
- Key: SpotLight about 0.9 m away, energy 2.6, size 0.06, **specular 0.12**. A higher specular gave a white patch on the steel.
- Small object, small radius: SSAO radius 0.02, SSIL radius 0.1, shadow bias 0.01. Room values show nothing at this size.
- Outdoors: a local reflection probe at the player, held layer left out. Without it the metal turns sky blue.
- Metal 1 or 0 only. Bring slide and frame to a similar dark albedo (about 0.22) before adding wear.

## Calm lake

Unity HDRP water, tested: type pool, ripple wind 1.2, chaos 0.9, smoothness 0.97 near and 0.93 far, scattering colour (0.010, 0.026, 0.020), refraction colour (0.10, 0.20, 0.16), absorption distance 1.6, ambient scattering 0.15. Reflection by a planar probe at 1024 with atmospheric scattering off.

Own shader (Godot 4, tested): body colour (0.010, 0.022, 0.018), absorption per metre (1.15, 0.62, 0.80) for red, green and blue, fresnel `0.02 + 0.98 * pow(1 - facing, 5)`, three scrolling normal layers at scales 0.055, 0.17 and 0.61. Fade the first 3 cm of depth at the shore.

The colour is much darker than expected. The blue comes from the reflection.

## Forest too slow

Tested in Godot 4: 12.0 M to 3.3 M triangles, 10.1 to 7.5 ms.

1. Split each MultiMesh into cells of about 9 m, so that cells behind the camera are skipped. With several LOD meshes use 3 m near and 12 m far.
2. Far tree mesh from about 30 m.
3. Grass and small plants: no shadow casting, `visibility_range_end` where fog or size hides them.
4. Sun shadow distance 80 at most; end it where fog hides the shadows.

## Sun shadows too slow (Unity HDRP)

Tested at 1600x900, 38.9 ms to 18.2 ms without visible loss:

- Sun shadow resolution 4096 to **2048**. The number is per cascade.
- Four cascades, maximum distance 110, splits 0.012, 0.10, 0.40. The short first one keeps the held object sharp.
- Fog quality high to **medium**, denoising both.

## Stiff reload or weapon motion

Keys set a target pose, springs follow it, impacts add velocity. Tested, in metres and degrees:

| Spring | stiffness | damping |
|---|---|---|
| position | 1500 | 44 |
| rotation | 1100 | 34 |
| camera shake | 420 | 22 |

    velocity += ((target - value) * stiffness - velocity * damping) * dt
    value += velocity * dt

All three have a damping ratio of about 0.55, so they overshoot once and settle. Heavier gun: lower the stiffness and use `damping = 1.1 * sqrt(stiffness)`. Use small fixed steps, or the feel changes with the frame rate.

Impulses, added once at the event:

| Event | position (m/s) | rotation (degrees/s) | camera (degrees/s) |
|---|---|---|---|
| magazine seats | up 0.62 | pitch 230, roll 60 | pitch 26, roll 8 |
| slide pulled | back 0.22 | pitch -70 | none |
| slide hits its stop | forward 0.5 | pitch -190, yaw 30 | pitch -22, yaw 6 |

The camera shake is multiplied by 0.35 before it turns the camera. Slide travel forward: 45 ms, accelerating. Breathing never stops: 0.8 mm sideways and 1.4 mm up at two different rates. Whole reload: about 2.8 s.

## Weak axe or melee swing

Starting points, not tested here. Tune by playing.

| Phase | Time | What moves |
|---|---|---|
| answer | the same frame as the press, always below 100 ms | hands and shoulder already pull back |
| wind-up | 0.25-0.35 s for a heavy axe, 0.10-0.15 s for a light weapon | slow at the end, the head of the axe comes last |
| strike | 0.12-0.16 s | speeds up all the way into the hit, no slowing before it |
| hit | one frame | damage, sound, chips, mark and camera kick on this **one animation event** |
| recovery | 0.35-0.50 s | settle past the rest pose and back; **buffer** a new press during its second half |

- **Hit stop** as in "Floaty jump, weak hits" below. It is separate from the next line.
- Chopping wood only: the blade stays **stuck** for about 0.3 s, then a short pull with its own sound. Never in combat, there it feels like lost control.
- A miss gets no hit stop, no kick and a longer follow-through.
- Turn around the shoulder and the lower hand, not the centre of the axe. The upper hand slides down the handle during the strike.
- Impulse at the hit through the springs of "Stiff reload or weapon motion" above, against the direction of the swing.

## Floaty jump, weak hits

Starting points, not tested here. Tune by playing.

- Gravity while falling 1.5 to 2 times gravity while rising; cut the upward speed by half when the button is released early.
- Coyote time 80-120 ms, jump buffer 100-150 ms.
- Hit stop 40-60 ms for a light hit, 80-120 ms for a heavy one. Attacker and target stop, not the interface.
- Screen shake 100-200 ms, falling to zero, with an off switch.

## Blurry pixel art

- Godot 4: `rendering/textures/canvas_textures/default_texture_filter` = Nearest; stretch mode `viewport`, scale mode `integer`; base size 320x180 or 640x360.
- Unity: filter mode Point, compression None, mipmaps off, one Pixels Per Unit for all sprites, **Pixel Perfect Camera** with a 320x180 or 640x360 reference.
- 320x180 fills 1280x720, 1920x1080 and 4K by whole numbers.

## Flat 2D scene

Tested at 320x180, dusk:

- Sky in six bands from cool to warm: (38, 30, 74), (66, 42, 98), (112, 58, 112), (176, 82, 110), (228, 124, 98), (248, 180, 112), with a dithered line at each border.
- Three ridges behind the level, far to near: (146, 84, 122), (98, 62, 108), (56, 44, 82). Far ones close to the sky colour, near ones dark.
- Foreground silhouettes (14, 12, 28) at the bottom edge and in the corners.
- Glow as two or three flat circles, not a blur: radius 24, 15 and 8 with alpha 0.05, 0.08 and 0.14.
- Contact shadow under each actor: two pixels high, black, alpha 0.35.
- Top edge of a platform one light pixel, sides and bottom one dark pixel.

## Painted tabletop map (three.js)

A map seen from above with painted, flat-coloured land and cartoon models. Tested on one strategy map. Usual fault after adding light: grey rock turns brown, forests go black, everything is paler than the 2D picture.

| | Value |
|---|---|
| sun | `DirectionalLight`, colour (1.0, 0.91, 0.74), intensity 3.7, from the side, 40 degrees up |
| sky fill | `HemisphereLight`, sky (0.62, 0.72, 0.86), ground (0.5, 0.42, 0.32), intensity 1.45 |
| test of the pair | a flat sunlit patch must come back in its painted colour within a few per cent |
| tone map | Khronos neutral **without its toe**, exposure 1.0. The stock curve turned the dark forest greens black |
| land light | baked once (`to-3d.md`). The sun on the land as a hillshade: relief drawn up 1.8 x, never under 0.26 |
| baked mountain shadow | keeps 30 % of the sun. With none, shadows read as dirt from above |
| cloud shadows | take 35 % off the sun, not off the picture. 55 % was murky |
| mist in low ground | 0.18 where the 2D picture used 0.3: a mix toward a pale colour is much stronger in linear light |
| sun shadow map | `PCFShadowMap`, radius 2.5, bias -0.0006, 1024 on a phone and 2048 on a laptop, fitted to the view and snapped to whole texels |
| bloom | threshold 1.0; lit ground bent over below 1 (snow reached 1.15) |
| anti-aliasing | FXAA with threshold `max(0.09, 0.22 * brightest)`, search 3 texels. Stock values smear painted grain |

Tried and dropped: sun colour (1.0, 0.86, 0.62) from the Godot table above (rock went brown); plain N.L with the relief doubled (every east slope black).

## Trees and towns without shadow (three.js)

Trees never move and the sun does not either, so no shadow map: one soft dark ellipse on the ground per tree. Tested.

- One instanced draw call for all of them, 2 triangles each, lying on the slope.
- Drawn out away from the sun by about tree height x 0.55 x (flat part of the sun direction / its height).
- Strength 0.54 (0.46 was too faint on forest floor), fading from 18 % of the radius to the rim. Weaker inside a baked mountain shadow, none on land never seen.
- Under every settlement the same as one instanced contact shadow; under soldiers a blob of 0.46.
- Cost: one shader program, 4 draw calls on the test map. On the lowest level leave them out when the whole map is in view; they broke its triangle budget by 2000.

## Empty sea, pale bar at the horizon (three.js)

Tested. The sea was a third to a half of the frame.

- Far water fades to one **horizon colour**, sRGB (0.20, 0.33, 0.41), and the clear colour behind the sheet is the same. The end of the sheet then cannot be seen. Fading to the land's haze gave a grey sea (saturation 0.39 where the 2D had 0.58).
- Fresnel toward the sky colour: 0.18 at most. More goes grey.
- Short drifting wavelets gathered where the swell stands high; swell and mottling at twice the first contrast. Long streaks read as scratches.
- One broad soft sun path. A sharp highlight (power 90) on normals from screen-space slopes gave white dashes all over the water.
- 12 noise reads a pixel, with an integer hash (`web.md`). The sheet is a grid, not two huge triangles.

## Weak fire or impact (three.js)

Tested, each beside the flat 2D effect it replaced. The usual first try is a small orange smudge hidden among the roofs.

- **Fire field**: the ground itself, a disc draped on the land, dark where burnt, a heat wash strongest inside the edge (0.07 + 0.27) and a clear red edge line, because the edge is the rule of the game. On it 16 fires, each a lathed teardrop (96 triangles) with a yellow heart in an orange coat. 2 draw calls a field.
- Flame bodies are **86 % paint and 14 % light**. Sixteen behind one another stay orange and do not clip to white.
- **Impact**: the fireball starts above the roofs, and a column of fire goes straight up for 0.34 s: the one shape that says "hit" from across the map. Then chips, smoke and the scorch.
- **Scorch** on the ground: 0.85 of the strike radius, full darkness for the first 45 % of 5.5 s. At 0.62 it lay hidden inside the walls.
- **Capture**: dust and fronts start at the walls (about 2 radii), a pillar of light for 1.2 s. Started at the centre it was under the model.
- Shock fronts draped on the land break up behind hills. Not solved.
- Flashes go through the additive budget (`web.md`); a full-screen flash 0.45 at most.

## Selection rings on hills (three.js)

Tested. A flat ring sinks into slopes, and the radii of the 2D game fall inside the 3D walls.

- **Drape** the ring: geometry on the land's heights, rebuilt only when its shape changes. One shader draws up to four lines a mark.
- Radius = the larger of the 2D radius and the model's wall radius x 1.06 (selection), 1.15 (danger), 1.25 (highlight), nested in that order.
- Widen the line by the measured foreshortening (up to 3 x for rings, 2.2 x for paths), so it keeps its pixel width at any tilt.
- A dark ink edge on every line, or pale colours vanish on sand, snow and sea. Dashes under about 6 px melt into an even line.
- Draw each mark **twice**: once normally, once fainter where something stands in front. In a wood at a low tilt the ring was not visible at all before.
- A range disc as a wash at the rim that fades out 24 % of the radius in. A filled disc greyed the sea and tinted every tree inside.
- 2 draw calls a mark, 150 to 770 triangles; 2 to 6 marks in a normal view.

## Space map with owner colours (three.js)

A strategy map in space: dark ground, worlds as balls, thousands of ships a few pixels wide, ten sides told apart by hue. Tested on one game, each value beside its 2D picture, on a laptop and one phone. Usual faults of the first try: the backdrop is as loud as a side, shading eats the hue of small things, every glow has a rim.

| | Value |
|---|---|
| star | direction 38 degrees up, colour (1.0, 0.96, 0.90), intensity 3.3, ambient (0.10, 0.13, 0.20). Starting values, not tuned |
| tone map, bloom, vignette | identity up to 1.0; bloom threshold 1.0, knee to 1.6; vignette 0. An unlit owner swatch then comes back exact (`web.md`) |
| owner colour on a model | 62 % unlit, 38 % diffuse, no specular; a level plate is the palette value; a face that points down gets 0.7 |
| a model's ambient | a third of the scene's blue. With all of it, neutral greys read slate blue |
| world, lit side | from 26 px of radius (full by 44): `0.56 + 0.44 n.l`, limb `0.7 + 0.3 sqrt(n.v)`. Below that `0.8 + 0.2 n.l`: a token |
| world, owner's share of the colour | 0.97 small, falling to 0.75 between 14 and 36 px; night side never under 0.62 when far |
| nobody's world | 0.8 toward grey under 22 px, 0.5 from 60 px. A blue gas giant read as the blue side's |
| number on a world | a soft dark box under the figures, 0.13 linear luminance at most; contrast 4.5 to 1 at least (worst measured 5.06). A hard-edged well read as a slit |
| city lights | from 26 px, 2 % of cells. At 14 px and 3.5 % they read as dirt |
| station round a world | 0.24 x the world's radius. At 0.2 it was 11 px at the closest zoom |
| galaxy plane | about half the 2D strength, baked into a texture once (16 noise taps a pixel, live, cost 1.8 ms of a 3.6 ms frame on a laptop) |
| grid lines and stems | 0.055 and 0.20 / 0.13 where the 2D used 0.14 and 0.46 / 0.30 |
| nebula | a flat field of lumps, never a shaded ball; two kinds differ in the shape of the lip (one whole, one scalloped), not in hue alone |
| the star seen from below | disc 0.30 degrees of radius. At 0.78 it stood among the worlds as one more white world |
| glows and flashes | the 2D bell through `pow(x, 2.2)`, cut at 0.004 with the cut taken off (`web.md`) |
| wake behind a fleet | 1.35 x the 2D strength: added in linear light over a lit backdrop it was weaker |
| ships at a tilt | lean 0.75 (`to-3d.md`) |
| capital ship | pale plates (45 % toward white) with the owner's colour as accent: at full livery it vanished over its own world. Colour on the belly too: from below it was a black shape. Size on screen: `to-3d.md` |

Tried and dropped: galaxy plane at 0.62 with the 2D's knots (as loud as a side); softer dust (calm on the phone, one brown shape on the desktop); a torus as a home world's dressing (read as one more chart ring from above).
