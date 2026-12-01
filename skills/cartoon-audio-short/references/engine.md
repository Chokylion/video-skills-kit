# Engine reference (Look v4, 2026-11-16)

Read this when you edit `kit/engine/*`, chase a render problem, or need a switch or a cost number. Shot recipes are in
`shot-library.md`, lights in `lighting.md`, characters in `characters.md`, sets and props in `models.md`.

## Files

| File | What it holds |
|---|---|
| `engine/main.js` | renderer, picture sizes, world plugin, cards + card pool, passes, lamps, glow, reflections, captions, `window.renderFrame(f)` |
| `engine/shade.js` | two-tone world shading, card shading (pillow normal), ink mask + composite, tone map + grade, `emissive` / `metal` / `glass`, `ENV` |
| `engine/post.js` | lens blur, bloom chain (glow), crossfade |
| `engine/motion.js` | easing, camera keys (`camRun`), orbit grammar, blinks, `poseAt`, `squash`, `gesture`, `makeShots` |
| `engine/build.js` | `Batch`, `bake`, sight lines, vegetation, houses, `lightPool`, `contact` |
| `engine/paint.js` | canvas painters (HD planks, stone, facades, clouds …) |
| `engine/geo.js` | geometry kit: `rbox`, `cushion`, `lathe`, `cyl`, `tube`, `cable`, `extrude`, `rrect`, `wall`, `ribbon`, `sidePanel`, `roundBox` |
| `engine/props.js`, `boards.js` | prop library and diegetic screens (see `models.md`) |
| `engine/life.js` | wind, particles, `swing`, `spin` |
| `engine/glb.js` | `loadGLB` (real models, CC0 only) |
| `engine/face.js` | face rig (values, presets, `faceAt`, `faceRig`) |
| `example/modern/cast.js` | the modern cast (`personFront`, `personBack`, fx cards) with the v4 hooks |
| `engine/roman.js` | the soldier cast (`romanFront`) |
| `vendor/jsm/` | three r160 addons: RoundedBoxGeometry, GLTFLoader, BufferGeometryUtils (import map in `index.html`) |

`toon.js` in a project = `toonbase.js + face.js + <cast file>` (one module scope). Rebuild after any cast edit:
`cat web/toonbase.js web/face.js web/cast.js > web/toon.js`.

Engine files are copied into every project, so a kit change never touches a finished episode.

## One frame, pass by pass

`window.renderFrame(f)` → `renderPicture` (one layer, or two on a crossfade frame) → `renderLayer`:

1. state: light preset, camera, `LIFE.frame(f)`, `world.state`, lamps, sun + shadow camera, reflection probe, cards
2. shadow maps + colour (MSAA, half-float, internal size)
3. normal + depth (materials swapped; cards = silhouette at their depth; `ndSkip` meshes hidden)
4. ink: quarter-size edge map → ink mask → ink composite (+ flash)
5. glow: half-size scene with everything black except `userData.glow` materials → blur chain
6. lens blur + glow + wide halo + Neutral tone map + grade → an sRGB target at internal size
7. resolve (once per frame): internal → output size, camera motion blur, sharpen, film → the canvas
8. captions, drawn last at output size

## Picture size

| Hash key | Meaning | Default |
|---|---|---|
| `res=` | output width (height = 16/9 × width) | 1080 |
| `rs=` | internal scale: every pass renders at output × rs | 2 at 1080, 1.5 at 1440, 1 at 2160 |
| `msaa=` | colour-pass samples | 2 at rs 2, else 4 |
| `ssj=` | jittered pictures averaged per frame | 1 at rs ≥ 1.5, 4 at rs 1 |

Design units: captions, ink widths, lens sizes and film sizes are written in 1080×1920 pixels and scaled by the engine
(`PX` = output px per design px, `IPX` = internal px per design px). Never hard-code 1080 in new engine code.

Presets worth knowing:
- default (`rs 2`, 1 pass): sharpest, one pass of everything.
- `#rs=1.5&ssj=2`: steadier on sets full of thin lines (cables, railings), ~1.7 GB.
- `#rs=1.5`: fast previews. `#off=ss2`: the v3 pipeline (rs 1, 4 jitter passes) for A/B.
- `#res=1440` or `#res=2160`: a bigger master for one episode. Frames and render time grow with the pixel count.

## Switches

Combine with commas: `HASH='#off=film,mb&rs=1.5' node render.mjs …`.

| `#off=` | Turns off |
|---|---|
| `ss2` | true supersampling (back to rs 1 + 4 jitter passes) |
| `ss` | jitter averaging (one picture) |
| `sharp` | sharpen in the resolve pass |
| `a2c` | soft card edges (alpha to coverage) |
| `cardn` | pillow-normal card light (back to painted 45° light) |
| `proxy` | light-facing shadow proxy of cards |
| `mb` | camera motion blur |
| `soft` | 4096 PCF shadows with `shadowSoft` (back to 2048 PCF-soft) |
| `glow2` | emissive-mask glow (back to the brightness threshold) |
| `lamps` | the lamp pool |
| `env` | reflection probes |
| `inkskip` | the ink edge map (same picture, slower) |
| `ink4` | the v4 ink loop |
| `film`, `bloom`, `lens2`, `xfade`, `clouds`, `sky5`, `fit` | as in v3 |

| `#on=` | Turns on |
|---|---|
| `prof` | per-pass timing (`node prof2.mjs "a-b" [hash]`) |
| `cardnormal` | draw cards as their pillow normal |
| `lenspre`, `fit` | as in v3 |

Tuning keys: `#ink=concaveGain:0,widthNear:5` (any `inkDefaults` key), `#inkaa=1.5`, `#bev=w:0.012,w2:0.05,k:1.6,v:0.45`.
Debug views: `HASH='#e'` (ink only), `HASH='#nd'` (normal + depth).

## Measured on this PC (i5-10310U, Intel UHD, d3d11, 16 Nov 2026)

Render time per frame, without the JPEG encode (+0.1-0.2 s):

| Shot | v3 | v4 default |
|---|---|---|
| wide interior, no DOF | ~250 ms | 277 ms |
| tunnel, walking card | ~300 ms | 301 ms |
| DOF close-up, card redrawn every frame | ~390 ms | ~570 ms |
| orbit with DOF + motion blur | n/a | ~790 ms |

Per pass at rs 2 (wide shot): shadow + colour 82, normal + depth 9, ink 92, ink composite 16, glow 14, lens + grade 35,
resolve 27 ms.

Chromium working set: v3 1.2 GB; v4 rs 2 / MSAA 2 2.0 GB; rs 2 / MSAA 4 2.3 GB; rs 1.5 1.7-1.8 GB. Budget: 2.5 GB.

Memory ladder if a render is killed for memory: default → `#rs=1.5&ssj=2` → `#rs=1.5` → close other apps.

## Rules that keep it fast

- In a full-screen shader, read textures with `textureLod(tex, uv, 0.)` when the read sits inside an `if` or a loop that
  may be skipped. With `texture2D` the HLSL compiler must flatten the branch and every unused path runs (the resolve pass
  cost 376 ms instead of 30 ms before this was fixed).
- The ink mask returns early wherever the quarter-size edge map is empty. Output is identical (checked pixel for pixel).
- A card texture is redrawn only when its key changes. Put sway, bob and squash on the actor (`roll`, `y`, `sq`), not in the
  drawing options. `MEM=1 node render.mjs …` prints the number of card redraws.
- Lamps: the pool is sized once from the story's presets. Never add or remove lights per shot (every lit shader recompiles).
- One page, one render at a time; commands ≤ 280 s with `RESUME=1`; encodes in the background.

## Gotchas

- `#include <fog_vertex>` / `<fog_fragment>` go on their own lines. The final pass writes `linearToOutputTexel(...)`.
- The normal + depth pass swaps materials per mesh. A mesh that moves in its vertex shader needs its own
  `userData.nd` material that moves the same way (`LIFE.wind` does this), or the ink stays behind.
- Lines and Points are not swapped: use thin meshes.
- Ink ignores samples on cards and outside the frame (v3 drew a halo round card legs on slanted floors).
- r160: `alphaToCoverage` only switches the GL state on; `cardShade` writes the sharpened alpha itself.
- r160: PCF-soft shadows ignore `shadow.radius`; the engine uses `PCFShadowMap`.
- r160: the shadow pass copies `map` and `alphaTest` from the object's material onto a custom depth material and draws a
  `FrontSide` caster with its back faces. A shadow-only mesh therefore needs its own DoubleSide material with the map.
- Bloom / glow input is linear HDR; the Neutral tone map rolls very bright emissives toward white (k 2-2.5 keeps colour).
- `world.js` is optional (its 404 is expected). `build` may be async.
- Painted lit windows do not glow: use emissive quads.
- Never two surfaces in one plane, and no thin slab ends sticking out: both draw dashed, crawling ink.

## Tools

| Tool | Use |
|---|---|
| `render.mjs <out> "a-b" [step] [quality]` | frames (JPEG quality 1.0 default); env `ANGLE=d3d11 RESUME=1 HASH= WEB= MEM=1` |
| `stage.mjs [out = stills/stage] [all \| id,id]` | **the stage check** (SKILL 4.3): per shot a sheet with the plan (north up, actors, camera path, lens wedges at start / middle / end) and those three frames with the pixels that show nothing in magenta. Prints `nothing %` (limit 45) and `open %` (limit 25: share of the width with no set behind the subject). Exit 2 = a shot failed. Results in `work/stage.json` |
| `prof2.mjs "a-b" [hash]` | ms per pass; `prof.mjs "a-b" hash1 hash2 …` compares configurations |
| `crops.py out.jpg --a dirA --b dirB --crops f0040:330,560 …` | 1:1 before / after crop sheet |
| `strip.py out.jpg first n x y size zoom dir…` | consecutive-frame strip (flicker, light steps) |
| `flick.py dirA dirB first last` | temporal flicker number (second difference) |
| `cast_sheet.mjs spec.json out.png` | expression / pose / turn sheets straight from the cast (no 3D) |
| `tts_en.py script.json` | English (any Edge voice) narration → `vo/voice.wav` + `src/lines.json` |
| `lines2js.py src/lines.json vo/voice.wav web` | `lines.js` + `mouth.js` (`MOUTH`, and `TALK` per speaker) |
| `rep.mjs file patch.txt` | exact-string patcher for long one-line code |
| `stills.mjs`, `shots.mjs`, `short_qa.py`, `sbs_sheet.py`, `mix.py`, `master.py`, `finish.sh` | as before |

How the stage check sees (`main.js`, "stage tools"): `window.bgStats(f)` renders the frame, then a 54×96 normal + depth pass
and classes every pixel as nothing (no geometry, or set beyond the preset's `fogFar`), ground (< 0.3 m over the floor), set,
or card. `window.stageSheet(i)` adds the plan: an orthographic view from above (cards hidden). Light, fog colour, DOF and
captions do not affect it. Shot fields it reads: `open: 'reason'` (open on purpose), `ground` (floor height of that set, if
not the world's), `planCut` (metres over the floor at which the plan slices the set; it finds a ceiling over the subject by
itself and then cuts just above the lens). It samples 6 frames inside each end of a shot to stay clear of crossfades.
Pieces with `userData.ndSkip` (particles, glass panes, X-ray shells, glow planes) count as nothing: they carry no ink
either, and a wall of glass needs something behind it anyway.

## Captions (drawn last, sharp, at output size)

`capsAt(f)` returns a list of `{ kind, text, k, out, y, size, … }` in 1080×1920 design pixels. Font: **Mitr** (Cadson Demak,
OFL; `web/fonts/`), 600 for English and soft text, 700 for the rest. The owner found Leelawadee UI ugly; it is only the
fallback. If the owner dislikes the text again, render a sheet of fonts / styles on one frame and let them pick.

| Kind | Look | Use |
|---|---|---|
| `soft` | white Mitr 600, soft shadow, faint dark haze behind it, optional `note` / `en` line, fades in and drifts 14 px | serious, eerie, documentary tones; the default since the dream series |
| `chip` | small dark translucent pill | place, time, a label |
| `ai` | tiny label top right ("คอนเทนต์สร้างด้วย AI" / "AI-generated") | every frame when the owner asks for an AI label |
| `word`, `box`, `tag`, `pill` | big outlined punch word, comic callout with a `tail`, name chip, hook line | comedy only |

Keep text inside y 150-1650 and off faces. Every key number, name and punchline gets designed text; the biggest numbers also
become objects in the world (a counter, an LED display).

## Flicker check (before every long render)

The owner's complaint that started this: "the buildings have glare that blinks on and off".

- Never two surfaces in one plane: any backing box, trim or decal sits ≥ 3-5 cm off the surface it backs; windows and
  emissive quads ≥ 3 cm in front of a wall. No thin slab whose end face sticks out (a 5 cm shutter end draws dashed ink).
- Render 12 consecutive frames of every slow shot that shows buildings, wires or flickering lights and look at
  `strip.py` crops; `flick.py` gives a number to compare two versions. Stable painted gradients are fine; a pattern that
  changes frame to frame means coplanar faces, a too-fine texture, or a sliver of geometry.
- Sets full of thin lines: `#rs=1.5&ssj=2` is steadier than the default.

## Export

- Frames: JPEG quality 1.0 (`render.mjs` default). Master: `finish.sh` (H.264 CRF 15, aq-mode 3, AAC 192k, −14 LUFS,
  true peak ≤ −1.5 dBTP). Run encodes in the background: `-preset slow` on a 2-minute film takes > 10 min, and a killed
  encode leaves "moov atom not found".
- Site copy (phones): `-preset slow -crf 20 -maxrate 6M -bufsize 12M`; add `-tune grain` only when film grain > 0.02.
  With heavy grain a master runs ~60 Mbps; without it ~15-25 Mbps.
- Film look (`story.filmAt(f) → { grain, vig, ca, halo }`): chromatic fringe and grain cost sharpness and bitrate. v4
  defaults: `ca` 0, `grain` ≤ 0.012, `halo` replaced by the glow pass's wide halo. Keep grain ≈ 0 on flat black cards.
  Grain is added in display space (the resolve pass is linear, sRGB comes after it). The first v4 build added it in linear
  light: at 0.008 a night shot boiled in the darks, the hair lost its detail and the master ran 42 Mbps instead of 15
  (truck-v4, 16 Nov). After any film change, look at a 1:1 crop of the darkest area.

## Small tricks

- Mirror: the mirror is an opening into a shallow mirrored room behind the wall; the reflection is a front card at the
  mirrored position, the real person a `personBack` card in the foreground.
- Lying down: `roll: -Math.PI / 2` plus a `yaw` that cancels the turn toward the lens.
- Phone / laptop glow on a face: a point lamp (I 4-8, `dist` 2.5) at the screen, plus the emissive screen itself.
- Water ceiling: two drifting transparent ripple planes + additive caustics on the floor.
