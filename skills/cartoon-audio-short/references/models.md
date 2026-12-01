# Models reference (Look v4): geometry kit, props, real models, living sets

The owner asked to improve "all 3D models". Before v4 a set was plain boxes and paper-thin planes, rebuilt in every project.
Now: shapes with rounded edges (`geo.js`), a shared prop library (`props.js`), walls with thickness and real openings, and
small motion that keeps a set alive (`life.js`). The look stays inked and flat-coloured.

## Rules for every set

1. **No bare box wider than 0.3 m** in any medium or close shot. Use `G.rbox` (radius 1-4 cm, 3 segments), `G.cushion` for
   soft things, `G.cyl` / `G.lathe` for round things, `G.extrude(G.rrect(...))` for plates.
2. **Walls have thickness** (`G.wall(w, h, t, holes)`) with real door and window openings, a dark or lit room behind them,
   frames in the openings, skirting / cornice / pilaster trim.
3. **Nothing coplanar.** Every panel, decal, screen or trim sits ≥ 3 cm proud of (or behind) what it is on. Touching parts
   overlap by 1-2 cm instead of sharing a face.
4. **No thin slab ends showing.** A thin panel's edge is sunk into a frame, or is ≥ 3 cm thick and rounded. (A 5 cm shutter
   end in the dream mall drew dashed ink that crawled.)
5. **Dress it:** ≥ 5 small props and 2 wall items per interior; a street gets lamp posts, poles + cables, bins, signs. The
   hero prop of a shot has ≥ 6 parts. Use a contact decal (`B.contact`) under everything that stands on a floor.
6. **Texture density:** ≥ 1 texel per internal pixel on surfaces within ~4 m of a medium / close lens: paint those at scale
   1.0 (2048²), the rest at 0.5. `stills.mjs` prints `P.hdStats()`; keep textures under ~400 MB.
7. **Batch what does not move:** `B.bake(batch, prop)`; one `Batch` per set group. Glowing, glass and pivot parts stay meshes.
8. Check new sets in ink-only view (`HASH='#e'`): one clean outline per object.
9. **Build for every lens, and close the set** (the owner, 16 Nov 2026: "think where you place the character and generate
   the map that way, so it is not blank"). Start from the stage map (SKILL 4.3), finish with `node stage.mjs` passing.

## Closing a set (no blank backgrounds)

The first truck scene had two shop rows and an open road: the orbit, the close-up and the dawn crane all looked down the
street to an empty horizon. What closes each kind of place:

| Place | Near (0-3 m) | Middle (3-15 m) | Far (15 m +) | Closes the axis |
|---|---|---|---|---|
| Street | bins, bags, cones, a post | both building rows, vehicles, trees | taller blocks behind the rows | a cross row at BOTH ends (T-junction) or a bend |
| Room | furniture edge, a lamp | all four walls with openings, wall items | what the window shows (a lit backdrop, a facing wall) | the walls and a ceiling |
| Corridor, tunnel, pool hall | a door frame, a rail | side walls with rhythm (doors, lamps, tiles) | the end wall, a lit doorway, a turn | the end wall at both ends |
| Park, field, coast | a bench, a bush, a rock | trees, a fence, a hut | a tree line, hills, a far town | the ring of trees / hills all round |
| Diagram or X-ray stage | the labelled part | the machine | a backdrop: grid walls, a horizon glow, floating panels | or `open: 'dark studio'` in `SHOTS` |

Rules of thumb:
- Dress the place for **360° round every spot a character stands on** when a shot orbits there; for a fixed shot, dress its
  view plus 30° each side (small camera changes come later).
- The far layer is cheap: plain `G.rbox` blocks with one painted window texture, in their own `Batch` built with
  `{ cast: false }`. A tall row at the end of a street must not cast (at sunrise it shades the whole road).
- Leave **10-25 % sky** outdoors: the far layer is taller than the near rows, not a wall round the world.
- Put dark ground under the whole block, 3 cm below the road, wider than the far layer: the plan must have no hole.

The pattern (from `kit/example/truck/web/street.js`):
```js
// two rows along the street, then a cross row at each end: [x, z, ry, near]
const units = []; for (const s of [1, -1]) for (let z = -34; z <= 18; z += 4) units.push([s * 7.05, z, s > 0 ? -Math.PI / 2 : Math.PI / 2, Math.abs(z - 4) < 13]);
for (let x = -10; x <= 10; x += 4) units.push([x, -38.6, 0, false], [x, 22.6, Math.PI, false]);
const far = new Batch();                                   // cross rows + far layer: no shadows
units.forEach(([ux, uz, ury, near], n) => { const u = unit(n, near); put(u, ux, 0, uz, ury); bake(n < 28 ? bat : far, u); });
const tower = (x, z, w, h, k) => far.add(G.rbox(w, h, 8, 0.08, 2, 12), skyM[k % 3], M4(x, h / 2, z));   // 12-18 m tall, 9-13 m behind the rows
far.add(new THREE.PlaneGeometry(130, 140).rotateX(-Math.PI / 2), toon({ color: '#3c3e48' }), M4(0, -0.03, -8));
far.build(g, { cast: false });
```
`near` units carry the detail (shutters, awnings, signs, window frames); far ones are the same wall with a plain panel.

## Geometry kit (`K.G`, `engine/geo.js`)

All return a BufferGeometry in metres with normals and world-scaled UVs (`t` = metres per texture tile).

| Function | Gives |
|---|---|
| `rbox(w, h, d, r = .02, seg = 3, t)` | box with rounded edges, centred |
| `cushion(w, h, d, k = .92)` | pillow / mattress / seat pad |
| `cyl(r, h, { bevel, seg, top })` | cylinder on y 0..h with bevelled rims (`top` = top radius for a taper) |
| `lathe([[r, y], …], seg)` | solid of revolution: shades, cones, cups, bollards, bowls |
| `tube([[x, y, z], …], r, { seg })` | pipe / handle / rail / arm along a smooth curve |
| `cable(a, b, sag, r)` | hanging wire between two points |
| `extrude(outline, depth, { bevel, holes })`, `rrect(w, h, r)` | a flat outline pushed out, with a small bevel; rounded-rectangle outline |
| `wall(w, h, t, [{ x, y, w, h }])` | thick wall standing on y 0, front face at z = +t/2, with openings (`y: 0` = a door) |
| `ribbon(profile, x0, x1)`, `sidePanel(profile, t, x)`, `roundBox(w, h, z0, z1, r)` | bent panels, silhouette plates, bodies rounded on 4 long edges |
| `uvWorld(g, t)`, `onFloor(g)` | re-project UVs in metres, sit a shape on y 0 |

## Prop library (`engine/props.js`, `engine/boards.js`)

`import { PROPS } from './props.js'` then `const bed = PROPS.bed(K, { w: 1.6, duvet: '#5a6a9a' })`. Every builder returns
a `THREE.Group` whose origin is the centre of its footprint on the floor (wall-hung props: their own centre, back at z 0),
front toward +z. Moving parts are pivots in `group.userData.parts` (`lid`, `leaf`, `rotor`, `curtain` …). Lamps carry
`userData.lamp` (bulb position for a matching `lamps` entry in the light preset) and `userData.bulb`; screens carry
`userData.screen` (a `board`: `screen.set(value)` redraws only when the value changes).

| Group | Builders (options → `parts`) |
|---|---|
| Home | `bed` (w, l, wood, sheet, duvet → duvet) · `nightstand` · `desk` (w, d) · `chair` (color → seat) · `sofa` (w, color) · `shelf` (w, h, seed: books) · `wardrobe` (→ doorL, doorR) · `door` (w, h → leaf) · `windowFrame` (w, h, curtains → curtainL, curtainR) · `rug` |
| Lamps | `deskLamp` (→ arm1, arm2, head) · `floorLamp` · `pendant` (drop) · `lampPost` (h, reach): all carry `userData.lamp` + `userData.bulb` |
| Fittings | `ceilingFan` (→ rotor) · `acUnit` (→ flap) · `fridge` (→ door) · `wallClock` (→ hour, minute) · `mirror` |
| Devices | `laptop` (open → lid) · `phone` (stand) · `monitor` · `tv` (wall, ch): all carry `userData.screen` |
| Bathroom | `sink` · `toilet` (→ lid) |
| Public | `bench` (len) · `planter` · `lockers` (n) · `railing` (len, h) · `stairs` (n, w, rise, run) · `signPost` (text) · `vending` |
| Street | `wheelieBin` (color → lid) · `trashBags` (n, seed) · `cone` · `car` (color → wheels) · `powerPole` (`userData.tips` for `G.cable`) · `shutter` (w, h, open → curtain) · `awning` (w, d, color) · `crate` · `curbStone` (len) · `rock` (s, seed) |

42 builders in `props_home.js` and `props_street.js`; `props.js` is the index (`PROPS`, `CATALOG`). Shared helpers for
writing a new one: `mat(K, kind, color)` / `T(K, color)` (cached materials), `put(K, parent, geo, mat, x, y, z, { rx, ry, rz, glow, skip })`,
`pivot(parent, x, y, z)`, `bulb(K, parent, geo, x, y, z, col, k)`, `rnd(seed)`, `tint(hex, k)`.

`boards.js`: `board(parent, w, h, pxPerMetre, painter, { k, glow, x, y, z, ry })` and painters `ledDraw(col, bg)`,
`laptopDraw`, `phoneDraw`, `tvDraw`, `signDraw({ bg, fg })`. A glowing board feeds the glow pass (`mat.userData.glow`).

See every prop: `~/shorts/_v4/stills/p5_cat_a.jpg`, `p5_cat_b.jpg`, `p5_cat_c.jpg` (three-quarter views; `web_c/` is the catalog scene,
re-render it after adding a prop: `WEB=$(pwd)/web_c node render.mjs stills/catalog "0-83"`, then `python cat_sheet.py`).

## Real models (second tier)

`glb.js`: `await loadGLB(K, url, { h, colors, yaw, smooth })` loads a .glb, turns its materials into two-tone toon
materials, scales it to height `h` and stands it on y 0. `world.js` `build` may be async. CC0 only, ≤ ~3 per episode, files
and sources in `web/assets/models/SOURCES.md`. Where models come from (Blender MCP, Node fetch): `combine.md`.

## Living sets (`K.LIFE`, `engine/life.js`)

Everything is a pure function of the frame (the engine calls `LIFE.frame(f)`), so stills and resumed renders match.

| Call | Use |
|---|---|
| `LIFE.wind(group, { amp, freq, y0, span })` | leaves, hedges, flags, curtains sway. Works on batched meshes; call once after `batch.build`. The ink follows (it installs a matching normal + depth material) |
| `LIFE.particles(parent, { kind, box, n, size, color, alpha })` | `dust` (in a lamp beam), `rain`, `snow`, `leaves`, `steam`. One instanced draw call, no ink, no shadows |
| `LIFE.spin(obj, f, rpm, axis)`, `LIFE.swing(f, period, amp, phase)` | fans, wheels; hanging signs, lamps |
| clouds | drift by themselves (`cloudDrift` in the light preset) |
| pivots from `worldAt(f)` | doors, lids, shutters, blades, laptop lids: ease 0..1 values in the story, apply them in `world.state` |

## A set, start to finish (pattern)

```js
import { PROPS as PR } from './props.js'; import { Batch, bake, contact } from './build.js';
export const probe = (S) => [0, 1.6, 0];                       // reflections for metal + glass
export function build(K) { const g = new K.THREE.Group(), bat = new Batch(), put = (o, x, y, z, ry = 0) => { o.position.set(x, y, z); o.rotation.y = ry; g.add(o); return o; };
  K.add(K.G.wall(4, 2.6, 0.12, [{ x: 1, y: 0.9, w: 1.2, h: 1.2 }]), K.toon({ color: '#8c9ab4' }), 0, 0, -2, g);   // back wall with a window opening
  put(PR.windowFrame(K, { w: 1.2, h: 1.2, curtains: '#3a4a78' }), 1, 1.5, -1.95);
  const bed = put(PR.bed(K, {}), -0.4, 0, -0.9); bake(bat, bed);                                                    // static: into the batch
  U.lamp = put(PR.deskLamp(K, {}), 0.95, 0.55, -1.7);                                                               // keep: it has a bulb and pivots
  bat.build(g); K.scene.add(g); }
// story.js: lamps: [{ kind: 'spot', pos: lampWorldPos, to: [...], I: 28, shadow: true }]
```
