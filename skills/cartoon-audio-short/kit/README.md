# cartoon-short-kit (2.5D, Look v4)

Audio in, finished vertical cartoon short out. Flat cartoon characters that always face the lens, in an inked, lit 3D world
the camera moves around (three.js r160 in one headless Chromium page, no Remotion), with a synthesized music bed and SFX at
50 % of the voice. The how-to is `../SKILL.md`; the details are in `../references/` (start with `engine.md`).

- `engine/`
  - `main.js` renderer and passes · `shade.js` shading, cards, ink, grade, `emissive` / `metal` / `glass` · `post.js` lens, glow, crossfade
  - `motion.js` cameras (pushes, **orbits**, crane, truck), blinks, `poseAt`, `squash`, `gesture`
  - `geo.js` geometry kit · `props.js` (+ `props_home.js`, `props_street.js`) 42 props · `boards.js` screens and signs
  - `life.js` wind, particles · `glb.js` real models · `build.js` batching, `bake`, `contact`, vegetation, houses · `paint.js` painters
  - `face.js` face rig · `roman.js` soldier cast · `index.html` (import map for `vendor/jsm`) · `cast_sheet.html`
- `example/truck/` **the worked v4 example** (14 s, 5 shots, English voice, a whole project: script, voice, layout, set,
  story, sound). Start modern stories from it: `new_project.py <dir> --from example/truck`; read its README.md first
- `example/modern/cast.js` the modern cast with the v4 hooks (copy it to `web/cast.js` for a modern story)
- `example/soldier/` "The Soldier Who Never Left" (story.js + audio.py) · `example/glass/` the Thai interior episode (older engine copy)
- `tools/` new_project.py, render.mjs, **stage.mjs** (the stage check: no blank backgrounds), stills.mjs, shots.mjs, cast_sheet.mjs, prof.mjs, prof2.mjs, crops.py, strip.py, flick.py,
  cat_sheet.py, tts_en.py, lines2js.py, timing.py, mix.py, master.py, finish.sh, short_qa.py, sbs_sheet.py, sheet.py, rep.mjs;
  `tools/audio/` numpy-only sound kit
- `vendor/` three.module.js (r160), `jsm/` (RoundedBoxGeometry, GLTFLoader, BufferGeometryUtils, r160), toon.ts

Quick start (Windows): `python tools/new_project.py ~/shorts/my-short --from example/truck`, then
`ANGLE=d3d11 node stage.mjs` and `ANGLE=d3d11 node stills.mjs stills/a auto`.
Also on this PC: `~/shorts/truck-v4` (the project the published `truck-1` clip was rendered from) and `~/shorts/_v4`
(the dev project: `web_t/` orbit / lamp / flicker test story, `web_c/` prop catalog, `work/PROGRESS.md` build log).

Built on github.com/mromidev/claude-animated-shorts (MIT): toon.ts, the look values and many ported techniques (see each
file header and `vendor/LICENSE-claude-animated-shorts`). Ideas from LemoLab lemo-opuscar and sloemo diorama (both MIT):
see `../references/combine.md`.
