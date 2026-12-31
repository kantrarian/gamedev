# Objects, weapons and reference pictures

Contents: scan or build, all by code, reference pictures, reading a reference, hard surface, weapons, hands.

## Scan or build

For a **realistic** look, furniture and props from bevelled boxes always look like bevelled boxes. Look for a scan first.

| Take a scan (CC0) | Build by code |
|---|---|
| furniture, plants, vases, dishes, fruit, frames, baskets, rocks, trees | walls, floor, ceiling, beams, skirting, windows, doors |
| cloth surfaces, floors, plaster as texture sets | curtains, rugs, cables, books in numbers, paper, lamp shades |

- Sources: **Poly Haven** (models, textures, skies) and **ambientCG**, both CC0. If the site cannot be reached, search GitHub for a CC0 copy, check that it names the source and licence of each file, and pin the commit.
- Stylised, low poly, voxel and pixel games, and games that ship no asset files: do not mix scans in. Build in the style of the game, see "All by code" below.
- **Measure every scan** after loading: size in metres, where the front points, where the origin is, triangle count. Scale it to a real size (a chair of 1.26 m is too tall).
- One texture density for all: 2k for what stands near, 1k for the rest. Above about 20 k triangles for a small prop: reduce it or make a LOD.
- Tie them together: a common palette, similar wear, one light. Change tint and saturation of the scans before adding more of them.
- Parts of a set can be used one by one (one cup, one pillow, a single book).
- Write each file with source and licence into the credits.

## All by code

For a stylised game that ships no asset files. Tested in two three.js games (ten themes of units; eight peoples with towns, troops and heroes); `web.md` has the engine side.

- **A part builder**: boxes, bevelled boxes, cylinders, lathes and extrusions merged into **one mesh per material class**, colour and surface (roughness, metal, pattern) per vertex. Instances share the geometry. A model is then one to three draw calls.
- **Silhouette first, under a cap.** Build the outline (main hall, towers, wall), then add the smallest things until the triangle cap is reached, and take back what does not fit. Caps that held: `quality-levels.md`, "Web and phone". A cap checked only by review was broken by every pack.
- Save triangles where it cannot show: shafts open under a roof, four walls without a floor, flat panels for doors and panes. Spend them on the outline: an 8-triangle tree crown read as a green diamond, 20 as a tree.
- **Each side gets one shape nobody else has** (spire, cone tent, ring wall, giant tree), then its own value. Colour alone does not tell sides apart at 40 px. Use the 2D art as the reference picture, same angle, side by side.
- A second, far model of each thing: blocks of 320 triangles. Match their size and value to the full model, or the swap shows (it did).
- **Name the surface with the colour.** Palettes as pairs of base colour and surface from the first model on. Materials tagged afterwards by matching colours left gaps.
- **A gallery page per kind**, driven by the URL, with every variant in a row, the triangle count against the cap, and a swatch board of every surface under the game's light. Build it before the first model.
- Compound looks (a hero from head, garb, gear): a key made of the part names; build again only when the key changes, in slices of about 1 ms a frame.
- Not tested: characters with skinned skeletons. Figures here were rigid parts swung in the vertex shader.

## Reference pictures

- The user's picture is the first authority. Compare the result with it side by side, same angle and light.
- To find more: `python scripts/fetch_refs.py OUT "pistol" "oil lamp" --count 6`. It takes only **CC0 and public domain** and writes `SOURCES.md`. Look at the results and delete what does not fit; search results contain junk.
- Good free sources: Poly Haven and ambientCG (CC0 textures, models, skies), Openverse with the licence filter, museum open access collections (CC0).
- Pictures for looking at are not assets. Do not ship a picture or trace a logo. Maker's names, marks and serial numbers of real products are left out; use an own design in the same class.

## Reading a reference

Write down before modelling: overall proportions (length to height), the three main shapes, where edges are sharp and where round, each material with colour, roughness and metalness, what is worn, where the light comes from. Then build large to small.

## Hard surface

- **Side profile first**: trace the silhouette as a polygon, extrude it, chamfer every edge, round the corners. This beats stacked boxes at once.
- Then cuts and layers: **panel lines**, **serrations**, **screws and pins**, **knurling / checkering** as normal map, **bevel highlights**.
- Two or three materials that differ clearly: brushed steel (metal 1, directional roughness), coated frame (dark, rough), rubber or polymer (metal 0).
- **Edge wear**, finger marks in roughness, dust in recesses. Metal needs something to reflect: a studio or room sky, never an empty one.
- **Blued steel**, **parkerised**, **brushed**, **polished edge**: the finish is a thin coat, so wear shows in colour and roughness, almost not in height. Bright metal only where parts rub or are touched: muzzle, slide rails, safety, magazine lips.
- Visible scratches are smoother than the surface; micro scratches raise roughness. **Proof marks and engraving** in the normal map (invented text only), **oil film**, **micro dust**.
- A gun outdoors needs a **local reflection probe**. Without it the frame mirrors open sky and shines blue in a forest.
- Watch for clipped highlights: a lamp near the mirror angle turns steel into a white patch. Move the lamp.

## Weapons in games

Parts that move are separate objects: slide or bolt, magazine, trigger, hammer, safety. Set each pivot where the real axis is. Motion: `references/animation.md`.

**Silhouette first.** A weapon has to read as one from the player's view within a second. If the source model is an unusual type and people ask "what is that", change the shape: slide to the muzzle, front sight on the slide, rear sight at its back end. Moving groups of points in a script is enough, and CC0 allows it.

## Hands

Best: a rigged hand with a licence that allows use. The MakeHuman base mesh and its rig are CC0 and have full finger bones; cut the forearm and hand out, subdivide once or twice, push it out by a millimetre for a glove.

- **Contact solver** for natural grips: turn the gun into a **signed distance field**, then solve wrist and finger angles by least squares: no point inside the gun, finger pads and palm touch, fingertips near chosen targets, angles inside human limits. Works for grip, magazine and slide.
- Glove detail: **stitched seams**, two materials (knit back, suede palm), **knuckle pads**, small **bending wrinkles** at the joints, dirt on the contact areas. Strong stripes look like a zebra; keep wrinkles low.
- All points of one ring around the wrist share the same **skin weight**, or the cuff tears when the arm bends.
- Sleeves run on past the elbow, so that no open end is seen.

By code only: capsules joined by **smooth minimum** and turned into one skin (**signed distance field**, **surface nets**), never loose capsules. Gloves hide most faults. Fingers must touch the object without entering it.
