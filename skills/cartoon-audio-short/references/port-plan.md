# Port plan: bridge reference look -> cartoon-audio-short engine

Reference: `~/claude-animated-shorts/templates/bridge/*.ts` (Remotion + R3F + postprocessing, three r16x).
Ours: `kit/engine/main.js` (three r160 ES module, one Playwright page, SwiftShader CPU WebGL, 3-10 s/frame),
plus `glass-shard-ep01/web/` (point light, caption overlay, 7 interior sets, `personFront` modern cast).

**Decision: do not switch to Remotion.** Each Remotion bundle copies `public/` (1.3 GB), and the R3F/postprocessing
stack adds a lot of memory. Every reference technique below is plain GLSL or Canvas2D, so it ports into our
`onBeforeCompile` / full-screen-pass setup. Checked against our vendored `lib/three.module.js` (REVISION 160):
- the `lights_fragment_begin` shadow line that `shade.ts` LFB patches is **byte-identical** in r160, so the patch applies as-is;
- `geometryNormal` / `geometryViewDir` exist, and the Lambert `vec3 outgoingLight = reflectedLight.directDiffuse + ...` line exists (cardshade hook);
- `THREE.NeutralToneMapping` does **not** exist in r160 (added later), so the PBR-Neutral curve has to be ported as GLSL;
- `scipy` is **not installed** on this PC, so the audio ports must use numpy only.

Cost notes assume 1080x1920, SwiftShader, one worker. The current GPU/RAM budget is about 66 MB MSAA colour RT
+ 17 MB resolve + 17 MB `rtNd` + 17 MB `rtInk` + 16 MB shadow map. Each card costs **~22 MB** (1200x2000 canvas, texture and mips).

---

## Status (2026-11-11): all 27 items done

Items 1-10 = look v2 (2026-11-10). Items 11-26 = look v3, ported in the order below; 27 (ducking) is opt-in only (`mix.py --duck`).
Costs MEASURED with `render.mjs MEM=1` (Chromium working set, all processes) on `~/shorts/_kit_test` (soldier example) and
`~/shorts/_kit_test/night` (night street / X-ray / city map test), d3d11 unless marked; d3d11 times are dominated by the
~0.25 s JPEG encode, so small GPU costs sit inside the noise (±0.02 s/f).

| order | # | feature | where | default | measured cost |
|---|---|---|---|---|---|
| 1 | 13 | camera grammar: camRun keys {f,dur,cut,s(f)}, glide, pushK (+punch), dolly, zoom, rolled, kickAt/applyKick (image-px), keyEnd, flash4, makeShots | motion.js | opt-in (camFromKeys unchanged) | 0 (pure JS; unit-tested) |
| 2 | 14 | blinks: lidAt 0.5-2.3 s gaps, 4 f lid, blink across swaps, LEAD 2 f, loll | motion.js | blinkAt = lidAt | 0 |
| 3 | 25 | crossfades: layersAt + withShot, two sRGB layer targets, mix | post.js makeXfade, main.js renderFrame | only if story exports layersAt | +0.05 s per crossfade frame, +39 MB (made on first use) |
| 4 | 24 | bloom, emissive only: threshold on brightest channel 1.7, 6-level mip chain from 540x960, radius .6, ADD .5 | post.js makeBloom | off unless L.bloom / window.BLOOM | d3d11 ±0; SwiftShader +0.51 s/f (+10 %); +11 MB |
| 5 | 12 | lens blur v2: occlusion rule, near-field 32 taps to maxCoC 24, nearScale 1.2; 16-tap pre-pass opt-in | post.js LENS_GLSL, makeLensPre | v2 on (`#off=lens2` = old) ; pre off | v2: d3d11 ±0, SwiftShader +0.26 s/f (+5 %), 0 MB; pre: +0.12-0.15 s/f, +22 MB |
| 6 | 15 | sky: 5 stops by elevation (SKY5 day/golden/dawn/night) + HDR sun disc + additive halo | main.js sky, shade.js SKY5 | only with L.sky5 / L.sunSprite | 0 s, ~0.3 MB (2 textures) |
| 7 | 16 | painted clouds cloudHD, palette per light (day/golden/night) | paint.js, main.js | ON (old sprites: `#off=clouds`) | -6 MB vs the old sprites, ±0 s |
| 8 | 17 | HD painters: jit, wrapX/wrap2, blotch, grain, nail, planksHD, beamHD, stoneHD, roofHD, grassHD, facadeHD, waterMarks, sun textures; hdStats() | paint.js | opt-in (new exports) | 5.6 MB per 1024² texture (with mips) + its CPU canvas; facades ~10 MB per unique front+side |
| 9 | 23 | shadow fit: Rr = clamp(dist·1.15+7, 12, 95) (≥30 golden), sun 220 m, near 20 / far 480, normalBias·Rr/12 | main.js placeSun | when the preset has no shadowExt (or `#on=fit`) | 0 (0.38 vs 0.39 s/f) |
| 10 | 21 | sight-line culling + foreground framing props | build.js sightLines, inTheWay, foregrounds | opt-in | build time only, 0 per frame |
| 11 | 18 | static batching (own merge, no BufferGeometryUtils) | build.js Batch | opt-in | colour pass 543 → 97 draw calls (24-house street), +22 MB merged geometry, ±0 s on d3d11 |
| 12 | 19/20/22 | lobed vegetation + leaf texture, houses with relief (plinth, cornice, sills, hoods, step, chimney), metal() Phong two-tone (keepSun) | build.js addVeg/house, shade.js metal | opt-in | test street with 24 houses + 16 trees: +250 MB (24 unique facade combos: share styles / heights) |
| 13 | 11 | linear master: own BS.1770, ONE gain, 4x true-peak limiter (3 ms look-ahead, 80 ms release), -14 LUFS / -1.5 dBTP | tools/master.py, finish.sh | ON (ffmpeg fallback) | 160 s stereo mix: 47 s (one pass + 1 iteration) |
| 13 | 26 | K-weighted per-event SFX loudness (≤ -6 LU vs voice), beds integrated, distance low-pass + reverb send, per-shot level table; numpy-only dsp/sfx_gen/sfx/music/instruments/timeline + cues.md | tools/audio/*, mix.py --sfx events | `--sfx rms` stays the default | 20 s test: music 7 s, SFX 3 s to synthesize |
| - | 27 | ducking under speech | mix.py --duck -3 --words … | OFF | - |

Also added (not in the table, found while verifying): `xrayMaterial()` fresnel shell, `B.lightPool()` practical pools, the
contact-pool ground fix (`a.y - ground < 0.15`; the old `a.y < 0.15` never fired for cards on a deck), QA tools `shots.mjs`,
`stills.mjs`, `short_qa.py` (streams frames: the reference loaded the whole film as float32, ~3.4 GB for 2:45), `sbs_sheet.py`,
`render.mjs MEM=1`.

---

## 0. Summary table

| # | Feature | Ref file | Our target | Cost | Prio |
|---|---------|----------|-----------|------|------|
| 1 | Two-tone world shading (soft terminator, coloured shade, lift, sky-facing, sat) | shade.ts | `toon()`/`texM()` in main.js -> new `engine/shade.js` | ~0 MB, +5-10 % frag | **P1** |
| 2 | Lit character cards (tint, shadow floor, side gradient, warm rim) | cardshade.ts | `class Card` in main.js | ~0 MB, small | **P1** |
| 3 | Per-camera painted light angle on drawings (`light2D`) | cast.ts | `drawActors()` + story `actorsAt` | 0 | **P1** |
| 4 | Camera-relative sun frozen per shot (`shotSun`) | world.ts | `placeSun()` / `lightFor()` | 0 | **P1** |
| 5 | Light preset fields (lit/shade/lift/charTint/...) | lights.ts | story.js `LIGHTS` | 0 | **P1** |
| 6 | PBR-Neutral tone map + `untone()` for sky/fog/water | shade.ts / Bridge.tsx | DOF (final) pass + `applyLight()` | 0 | **P1** |
| 7 | Fitted grade: 7-knot curve, 3-zone sat, split tone, vignette | grade.ts | final pass (`dofScene`) | ~0 | **P1** |
| 8 | Ink: 2nd-difference depth, log-distance width, AA, gamma blend, fog tint | ink.ts | `inkScene` + new mask pass | +8 MB, +0.3-1 s/f | **P1** |
| 9 | Multiply contact blob + day sun tail, card shadows only at golden | cast.ts/cardshade.ts | `Card.blob`, `drawActors()` | ~0 | **P1** |
| 10 | Card canvas pool + resolution tiers by distance | cast.ts `Pool`/`tier` | `class Card`, `getCard()` | **-100..-400 MB** | **P1** (RAM) |
| 11 | Linear master: measured gain + true-peak limiter (no dynamic loudnorm) | mix.py/dsp.py | kit `tools/finish.sh` (+ mix.py) | ~0 | **P1** |
| 12 | Lens blur: occlusion rule, near-field spread, 16-tap pre-pass, maxCoC | lensblur.ts | `dofScene` | +17 MB, +40-130 % DOF | P2 |
| 13 | Camera grammar: `pushK`, `dolly`/`zoom`, `cut` keys, scaled kicks | story.ts | motion.js | 0 | P2 |
| 14 | Blinks with random gaps + blink across expression swap, 2 f lead | cast.ts `lidAt` | motion.js `blinkAt` | 0 | P2 |
| 15 | Sky 5-stop elevation gradient, sun disc + additive halo sprite | world.ts | sky shader in main.js | 1 MB | P2 |
| 16 | 3-tone painted clouds per light palette (`cloudHD`) | paint.ts | clouds block in main.js | +11-22 MB | P2 |
| 17 | HD painters: `jit`, seamless `wrapX`, lips, nails, seams, blotches | paint.ts | paint.js | +5 MB/tex at 1024 | P2 |
| 18 | Static `Batch` merge per material | build.ts | world section of main.js | lower CPU, -draw calls | P2 (speed) |
| 19 | Lobed cartoon vegetation + painted leaf textures | build.ts `addVeg` | `cypress()`/`pine()` | small | P2 |
| 20 | House relief (plinth, cornice, sills, hoods, step, chimney cap) + `facadeHD` | build.ts/paint.ts | `house()` | small | P2 |
| 21 | Sight-line culling of props (`inTheWay`) + foreground framing props | build.ts/story.ts | world build + story | 0 | P2 |
| 22 | Phong iron/steel with masked specular | world.ts | `M.iron`, `M.bronze` | 0 | P2 |
| 23 | Shadow fit radius from camera distance, bias scaled | world.ts | `placeSun()` | 0 | P2 |
| 24 | Bloom for emissive (>1.0) only | Bridge.tsx | new pass | +25 MB, +0.5 s/f | P2 (interiors) |
| 25 | Crossfade layers between shots | story.ts `layersAt` | `renderFrame` | 2x render on xfade frames | P2 |
| 26 | K-weighted LUFS levels, per-event SFX loudness, distance LPF/reverb | sfx.py/dsp.py | mix.py / audio.py | ~0 | P2 |
| 27 | Ducking under speech | mix.py `duck_db` | **do not port by default** (conflicts with SKILL.md rule) | - | opt-in only |

Recommended order: 5 -> 1 -> 6 -> 2 -> 3 -> 4 -> 9 -> 7 -> 8 -> 10 -> 11. Re-render the stills sheet after every two items.
Items 1, 2, 6 and 7 interact (tone map plus grade plus lit values above 1), so tune them together.

---

## 1. Two-tone world shading (shade.ts) — P1

**(1) What it does.** It replaces our `MeshToonMaterial` with its 2-texel gradient (90/255 -> hard grey band plus hemisphere fill).
Each world material gets `albedo x mix(shadeCol, litCol, sunTerm)`, where `sunTerm = shadowVisibility x smoothstep(0, uTerm, N.L)`.
The result is a soft painted terminator, blue-violet shade instead of grey, warm lit colour above 1, slightly brighter up-facing faces,
an optional warm bounce, and an albedo saturation knob. Sun visibility comes from three's own shadow loop (LFB), so nothing is computed twice.

**(2) Key code.**
```glsl
float ndl = max(dot(geometryNormal, sunV), 0.0);
float sunTerm = sunVis * smoothstep(0.0, uTerm, ndl);            // uTerm day .2, golden .07
float skyK = mix(uSideK, 1.0, 0.5 + 0.5*dot(geometryNormal, upV)); // uSideK .84/.82
vec3 lit = uLitCol * mix(1.0, ndl, uLambert);                    // uLambert .35
reflectedLight.directDiffuse = alb*(mix(uShadeCol, lit, sunTerm)*skyK + uBounce*facing*(1-N.up)*(1-sunTerm))
                             + uShadeLift*LIFT_K*(1.0-sunTerm);
reflectedLight.indirectDiffuse = vec3(0.0);
```
LFB patch (verified against r160): replace `directLight.color *= ( directLight.visible && receiveShadow ) ? getShadow(` with
`sunVis = (...) ? getShadow(` and append `directLight.color *= sunVis;`. Prepend `float sunVis = 1.0;` and use cache key `"twoTone5_"+liftK`.

**(3) Port.**
- New `engine/shade.js`: copy `TONE`, `CHAR`, `LFB`, `TWO_TONE`, `twoTone(m, liftK)`, `untone()`, `neutral()`. Strip the types.
- main.js `toon = (opts) => twoTone(new THREE.MeshLambertMaterial(opts))`. `texM()`, `M.*`, `M.banner`, `M.helmIn/Out` all go through it.
  Keep `side`/`alphaTest` options. Keep `grad` only if a project explicitly wants hard toon bands.
- `applyLight(L)` sets `TONE.uLitCol/uShadeCol/uShadeLift/uLambert/uSideK/uTerm/uBounce/uSat` from L (see section 5).
  Set `hemi.intensity` only for unpatched materials.
- **Interior and point-light caveat (glass-shard).** `TWO_TONE` overwrites `directDiffuse`, which would silently delete our
  `PointLight pt` contribution. Port fix: split LFB at `#if ( NUM_DIR_LIGHTS > 0 ) && defined( RE_Direct )` and, in that segment
  only, remove the `RE_Direct( directLight, ... );` call, so `directDiffuse` holds point and spot light only after the loops. Then
  `reflectedLight.directDiffuse = alb*(two-tone) + reflectedLight.directDiffuse * uPtK;` with `uPtK` around 1.
  Interiors with no real sun: give the preset a weak sun (it still drives terminator side and shadows) and set
  `shade` to around `[0.45,0.47,0.62]` so shade is not black once hemi is gone.
- Ink normal pass (`ndMat`) and water are unaffected.
- The river `waterMat` is a ShaderMaterial. Leave it, or later port the reference water (Lambert + LFB, shade where `sunVis` is 0).

**(4) Cost.** No memory. About +5-10 % fragment cost on world pixels (one smoothstep and a few mixes, cheaper than the toon texture lookup it replaces).

**(5) P1.** This is the single biggest step toward the reference look.

## 2. Lit character cards (cardshade.ts) — P1

**(1) What it does.** Our cards are `MeshBasicMaterial`, unlit, with a hand-picked per-shot `tint`. They ignore sun, shadows and
point lights, so they read as pasted on. `cardShade()` turns a Lambert card into:
- scene-tinted, luminance-normalised (`tintK /= pow(lum, uNorm)`, so faces keep the same value in day and golden light);
- **receives shadows** but only dims to a bright floor (`mix(uCharShade≈.86, 1, sunVis)`);
- a soft **side gradient toward the real sun** computed per UV zone (head `uv.y>.6`: `min(charGrad*5.5,.4)`, torso `bodyGrad*1.6`), with a lavender far side (`sideTint`);
- +5 % top light on the head when the sun is high, +4 % lift on the sun edge;
- golden only: **inner warm rim** about 2 px on the sun-facing silhouette. It tests whether the texel 2 px toward the sun is outside the alpha, then checks that the texel about 16 units inward is skin or thick torso, and adds `vec3(.95,.52,.16)*rim`.

**(2) Key values.** `GRAD_K 5.5`, `GRAD_KB 1.6`, `TINT_K .55`, `uNorm .7`, `uGain 1.03`, `uPx = renderHeight/1920` (set in `mesh.onBeforeRender`).
Hooks: `#include <common>` -> DECL, `#include <lights_fragment_begin>` -> `float sunVis=1.0;`+LFB,
the outgoingLight line -> CARD. Cache key `"card9"`.
UV zones assume the 600x1000 design card, chin at v .58, head centre v .69. Our cards use the **same 600x1000 design space and soles at y 975**, so the constants port unchanged.

**(3) Port.** In `engine/shade.js` add `cardShade(m)`. In main.js `class Card`:
`this.mat = cardShade(new THREE.MeshLambertMaterial({ map: this.t, alphaTest: 0.5, side: THREE.DoubleSide }))`, with
`this.mesh.receiveShadow = true` and `this.mesh.onBeforeRender = (r)=>{ CHAR_K.uPx.value = 1920/1920; }` (the height is fixed at 1080x1920, so a constant works).
- Keep a second `MeshBasicMaterial` (current one) for `a.alpha < 1` fades and for fx cards. In `drawActors()` pick `mesh.material = (a.alpha ?? 1) < 1 || a.fx ? basic : lit`.
  Glass-shard sets `transparent=true` every frame, which forces sorting. Use the lit opaque alphaTest path when alpha is 1.
- Remove the per-shot `tint` hand-tuning from story `actorsAt`. Tint now comes from `L.charTint`. Keep `a.tint` as an optional multiplier on `mat.color`.
- `applyLight` sets `CHAR.uCharTint/uCharShade/uGrad/uBodyGrad/uSideTint` from L.
- Point light in interiors: add `#if NUM_POINT_LIGHTS > 0` and `outgoingLight += diffuseColor.rgb * pointLights[0].color * getDistanceAttenuation(...) * uPtK * 0.35;` with the card normal treated as facing the camera, so a lamp warms faces.
- `cardNd` (the ink mask) is unchanged. Our nd pass still writes rgb 0 + depth for cards.

**(4) Cost.** 0 MB. Small fragment cost (4 extra texture taps for the rim, only where `warm>0`).

**(5) P1.**

## 3. Drawing light angle follows the sun on screen (cast.ts `light2D`) — P1

**(1)** The painted crescents (`shadedFill`/`gradFill`) and thick-thin `inkRing` weight come from `opts.light`. Ours is always the default
`rad(-120)` (`romanFront`, `personFront`), so the painted shade can contradict the 3D sun. The reference computes the canvas angle
from the sun direction in camera space, quantised to 45 degrees so the canvas cache stays small. It mirrors the angle for flipped cards.
**(2)** `sx = SUN.dot(cam.right)*(mirror?-1:1), sy = -SUN.y; light = round(atan2(sy,sx)/(PI/4))*(PI/4)`.
**(3)** In `renderFrame`, after `placeSun`, compute `ctx.light` from `tmpV` (sun dir) and camera matrix column 0. Call `actorsAt(f, T, ctx)`.
In story.js `R()`/`P()` helpers, add `light: ctx.light` into opts. It is part of the key through `JSON.stringify(o)`, so the cache redraws only on a 45-degree change.
`flip` cards: `light = PI - light`.
**(4)** 0. **(5) P1** (makes item 2 coherent).

## 4. Camera-relative sun frozen per shot (world.ts `shotSun`) — P1

**(1)** Our `placeSun()` uses a world azimuth per light preset, so screen-side lighting jumps arbitrarily between shots.
The reference defines `az` relative to the shot's **mean view direction** (0 = backlight, +90 = screen right, 180 = from behind the camera) and caches it per shot.
**(2)** `fx,fz = mean normalised (look-pos).xz over the shot (step 3 f)`; `hx = fx cos az - fz sin az; hz = fz cos az + fx sin az; v = (hx cos el, sin el, hz cos el)`.
Per-shot override `{ sunAz, sunEl }` on the SHOT entry.
**(3)** main.js: `const sunCache = new Map(); function shotSun(S, L)` iterates `camAt(f)` for `f` in `S.a..S.b`. `placeSun(L, focus, dir)` uses it.
Sky `skyU.sunDir` uses the same dir. Day az 75 / el 48 and golden az 6 / el 7 are good defaults.
Interiors keep world-fixed az if the window is a set piece (`S.sunWorld = true`).
**(4)** About 100 `camAt` calls once per shot. **(5) P1.**

## 5. Light preset schema (lights.ts) — P1

**(1)** One preset drives world two-tone, cards, blobs, sky and fog. Field names match the other items.
**(2)** day: `lit [1.58,1.5,1.33] shade [.3,.29,.36] lift [.05,.06,.11] lambert .35 sideK .84 term .2 charTint [1,.94,.92] charShade .86 charGrad .07 bodyGrad .2 sideTint [.92,.90,.96] blob [.62,.58,.58] actorShadow false fog #b8d0ec 25..300 sunCol #fff3e0 sunI 2.8 bias -.00025 normalBias .015`.
golden: `az 6 el 7 lit [1.5,.68,.24] shade [.15,.15,.3] lift [.04,.06,.17] term .07 charTint [1,.78,.56] charShade .88 charGrad .1 bodyGrad .25 sideTint [.85,.80,.95] actorShadow true fog #efb489 50..380 sunCol #ffab5e sunI 5.5`.
`LOOK.sat` day 1.08 / golden 1.1; `bounce` golden [.04,.02,0].
**(3)** story.js `LIGHTS`: add these fields next to the existing ones (`sky, ground, hemi, skyTop, skyHor, sat, gain, vig, pt` stay). `applyLight()` copies them into `TONE`/`CHAR`.
Glass-shard interiors (ct, er, ward, night, desk) need their own lit/shade values. Start from `lit≈[1.25,1.22,1.18] shade≈[.45,.47,.62] lift≈[.04,.05,.09]`, and tint `lit` with `pt.col` for lamp-lit sets.
**(4)** 0. **(5) P1.**

## 6. Tone map (PBR Neutral) + `untone()` — P1

**(1)** The reference renders in linear HDR (lit above 1) and ends with Neutral tone mapping, which rolls off highlights without hue shifts.
Sky, fog and water colours are written as `untone(target)`, so they land exactly on the measured screen colours.
We use `NoToneMapping`, so lit values above 1 would clip.
**(2)** CPU `neutral()` is in shade.ts: toe `x<.08 ? x-6.25x² : .04`, shoulder `S=.76`, `np = 1-d²/(peak+d-S)`, desaturate `g = 1-1/(.15(peak-np)+1)`.
**(3)** GLSL copy of `neutral()` in the final pass (`dofScene` fragment) before the grade (section 7):
`col = neutral(acc/wsum); col = grade(col); gl_FragColor = linearToOutputTexel(vec4(col,1))`.
In `applyLight()`, set `skyU.top/hor`, `scene.fog.color` and the `waterU` colours via `untone(hex)`. It is a 60-iteration CPU loop, so cache it per light name.
Glass-shard glow materials (`toneMapped:false` screens) then need values about 1.2-2 to stay bright, or a flag to skip the curve.
Captions are drawn after this, so they are unaffected.
**(4)** About 20 ALU per pixel. **(5) P1.**

## 7. Grade (grade.ts vs our sat/gain/lift/vignette) — P1

**(1)** Ours is a linear-space saturation, gain/lift and radial vignette inside the ink shader. The reference grades **display-referred values**:
monotone cubic Hermite RGB curve through 7 knots (x = 0, .1, .25, .5, .75, .9, 1), saturation split by luma zone (shadow, mid, highlight),
zero-luma split-tone offsets per zone (BT.709 Cb/Cr basis), elliptical vignette `1 - k*smoothstep(r0,1,r)`, and an `amount` blend.
**(2)** Presets used in the final film:
`GRADE_DAY2  ky [0,.1,.28,.6,.835,.945,1] sat [1,1.05,1] tintS [.01,.002] tintH [.006,0] vig [.12,.45]`;
`GRADE_GOLDEN2 ky [0,.09,.245,.54,.8,.93,1] sat [1,1.12,1.15] tintS [.02,.002] tintH [-.012,.006] vig [.2,.4]`.
Zone weights: `wS = 1-smoothstep(0,.55,y)`, `wH = smoothstep(.45,1,y)`. Chroma basis `E_CB=[0,-.18733,1.8556]`, `E_CR=[1.5748,-.46813,0]`.
Tangents come from `monoTangents()` (Fritsch-Carlson), computed on the CPU.
**(3)** Copy `frag` functions `gradeEncode/Decode/Hermite/Curve` plus the `mainImage` body into the `dofScene` fragment as `vec3 grade(vec3 lin)`.
Uniforms `gKy[7], gKm[7], gSat, gTS, gTM, gTH, gVig, gAmt` go in `dofU`. Add `engine/grade.js` with `GRADES`, `monoTangents`, `tintRGB`, and `gradeFor(dofU, L.grade)`.
Story presets reference a grade name (`grade:'day'`).
Remove `sat/gain/lift/vig` from `inkScene`. Keep `flash` there, or move it after the grade.
Night and interior grades for glass-shard: start from DAY2 with `tintS [.03,-.005]` (cool shadows) and `vig [.3,.4]`.
**(4)** About 40 ALU per pixel. **(5) P1.**

## 8. Ink (ink.ts vs our `edgeAt`) — P1

**(1) What ours does worse.**
- The depth test is a first difference with relative threshold `(ds-d)/d > .006..02`. On ground planes at grazing angles this fires false lines, which is why we fade by distance.
- 16 fixed taps at radius `2.5*clamp(7/d,.62,1.25)` give a binary edge per direction, no anti-aliasing (the nd RT has no MSAA), and lines about 1.5-3 px.
- Ink is linear-blended `mix(c, #030203, e)`, which reads about 30 % thinner than Canvas2D card lines.
- No fog tint, so far lines punch through haze.

The reference:
- signed **second difference of 1/z** along x, y and two diagonals, at steps 1..RMAX (exactly 0 on any plane, so no grazing false lines), near side only;
- **continuous coverage** `cw = clamp(w+.5-d,0,1)`, so there is no width popping;
- width by log distance (5.1 px at 6 m -> 3.3 px at 90 m), far opacity .95, fade 150-450 m;
- creases where normals exceed 35-50 degrees at the same depth, concave folds x0.7;
- 3x3 tent filter on the mask (AA), blending in gamma 2.2 space, ink tinted toward fog colour x0.3 beyond 60 m.

**(2)** `depthLo .01 depthHi .03 widthNear 5.1 widthFar 3.3 distNear 6 distFar 90 creaseScale .8 angleLo 35 angleHi 50 concaveGain .7 color #030303`.
```glsl
float s = (1.0/z1 + 1.0/z2 - 2.0*Wc)/Wc;  eD = max(eD, smoothstep(depthLo, depthHi, -s)*cw);
...
gl_FragColor = vec4(pow(mix(g, pow(inkC, vec3(1./2.2)), a), vec3(2.2)), c.a);   // gamma-space blend
```
**(3) Port (keep our nd contract).**
- Our `rtNd` already holds view normal (rgb·.5+.5) and **linear view depth in alpha**, so no depth texture or `perspectiveDepthToViewZ` is needed. Use `zc = texture(nd).a`.
- Treat `rgb==0 && a>0` (cards) as "skip", the same as today. This keeps our one-pass card exclusion, which is better than the reference's extra main-depth test.
- Sky (`a==0`) counts as z = 1e4 in the 1/z test.
- `viewPos()` for concave detection needs `p00/p11` from `camera.projectionMatrix` (elements 0 and 5).
- New `maskScene` (fragment = MASK_FRAG adapted) renders into `rtMask` (UnsignedByte RGBA, Nearest), output `(ink, fogK)`.
- `inkScene` becomes the composite: tent filter over `rtMask` plus gamma blend plus fog-tinted ink. Uniforms: `fogCol` from `scene.fog.color`, `fogRange`.
- `RMAX 6` is enough at 1080 (5.1 px + .5). The reference's 9 is for 1440. Keep the `break` when `cw<=0 && ch<=0`.
- HalfFloat depth in alpha has about 11-bit mantissa (0.05 % relative), which is fine for `depthLo .01`.

**(4) Cost.** +8.3 MB (`rtMask`). Up to 4 x 6 x 2 = 48 depth taps plus about 48 normal taps per inked-candidate pixel (vs our 16), with early break.
Expect +0.3-1.0 s/frame on SwiftShader. Measure with `render.mjs` on 5 stills.
**(5) P1.** Thicker, anti-aliased black world lines are the second most visible difference.

## 9. Contact blobs, sun tail, card shadow policy (cast.ts `blob`, cardshade `blobMaterial`) — P1

**(1)** Ours: alpha-blended radial blob `P.radial('20,14,30',.6)` under every grounded card, while cards always `castShadow`.
A flat plane's shadow thins to a line when the sun is near the card plane. Reference:
- **multiply** blending (`blendSrc Zero, blendDst SrcColor`) of a white-surround texture, so it darkens the ground colour without grey haze;
- a tight blue-violet **contact pool** (`fxContact`, colour day `[.2,.21,.33]` / golden `[.24,.2,.33]`);
- on day shots a soft **tail away from the sun** (`fxShadow` 128x256, length `clamp(1.6/tan(el),.5,2.4)`, colour `[.42,.44,.62]`, rotated to `atan2(-ox,-oz)`);
- real card shadows only when `L.actorShadow` (golden);
- blob textures have **no mipmaps** (`generateMipmaps=false, LinearFilter`), otherwise they fade at grazing views.

**(2)** `blobMaterial`: `CustomBlending, AddEquation, ZeroFactor, SrcColorFactor, depthWrite false, polygonOffset -2/-2, fog false, toneMapped false`.
Contact size `w .52s, h .4s`. Tail `w .72s`. `hexOf(c,k)` encodes the linear ratio to sRGB.
**(3)** `fxContact`/`fxShadow` are already in our `toonbase.js` (vendored toon.ts), so no drawing code needs porting.
In `class Card`, make `blob` use `blobMaterial` with an `fxContact` canvas texture (128², cached by colour) and add a second `tail` mesh.
`drawActors(list, cam, sunDir, L)` places and rotates both, and sets `c.mesh.castShadow = a.shadow ?? L.actorShadow`.
Set `ndSkip` on both.
**(4)** 2 tiny textures per colour, about 0. **(5) P1.**

## 10. Card canvas pool + distance tiers (cast.ts `Pool`, `tier`) — P1 (memory)

**(1)** Ours: every `Card` owns a 1200x2000 canvas and texture (~22 MB with mips in SwiftShader system RAM).
Ten cards cost about 220 MB, and crowds are impossible within 6 GB. Reference:
- `tier(d)` picks the canvas size by camera distance: `<3.2 m 1800x3000 (k 3.0)`, `<6.5 1080x1800`, `<16 480x800`, else `240x400`;
- the `Pool` shares one canvas per distinct key (marching extras reuse drawings) and recycles same-size entries;
- `anisotropy 8`.

**(2)** See `Pool.req/flush` in cast.ts (about 40 lines).
**(3)** Replace `class Card { draw(key, fn) }` with `pool.req(key, w, h, k, fn)`. Card meshes keep `mat.map = entry.tex`. Call `pool.flush()` before render in `renderFrame`.
At 1080 output, cap the top tier at 1200x2000 (our current size; 1800x3000 is for 1440 output).
Card keys must include the tier (`${w}x${h}|key`).
`customDepthMaterial.map` must be rebound too (cast.ts `Actor.bind`).
**(4)** Typical shot: about 2 close cards (2x22 MB) + N far cards (0.5-3 MB each), so **100-400 MB saved** in crowd shots. Canvas draw time drops for far cards.
**(5) P1** given the 6 GB constraint.

## 11. Audio master: linear gain + true-peak limiter — P1

**(1)** The kit `tools/finish.sh` runs **single-pass `loudnorm=I=-14:TP=-1.5:LRA=7`**. Without measured_* values, loudnorm falls back to *dynamic* mode
(an AGC that rides levels), which breaks SKILL.md's rule "only one linear gain plus a peak limiter". Glass-shard already fixed this in
`finish_linear.sh` (measure with ebur128, then `volume=GdB,alimiter=limit=0.891`), but the kit does not have the fix.
The reference does it in Python: integrated BS.1770 (K-weighted, -70/-10 gates), 4x-oversampled true-peak detection,
3 ms look-ahead min-filter limiter with 80 ms release, iterated to ±0.02 LU, ceiling -1.2 dBTP.
**(2)** mix.py `limiter(x, ceil_db=-1.2, look=0.003, rel=0.08)`; `TARGET_LUFS -15` (ours -14 for Shorts is fine).
**(3)** Copy `glass-shard-ep01/finish_linear.sh` over `kit/tools/finish.sh`. Fix its alimiter to true-peak headroom with `limit=0.87` (-1.2 dBFS), because `alimiter` is sample-peak and AAC adds about 0.5 dB.
Optional: numpy-only `true_peak()` via FFT 4x resample in mix.py for the QA print (no scipy on this PC).
**(4)** 0. **(5) P1.**

---

## 12. Lens blur (lensblur.ts vs our 48-tap `dofScene`) — P2

**(1)** Ours: one 48-tap Vogel gather, weight `smoothstep(r*c0-1.5, r*c0+.5, cs+.5)`, near CoC `min(-k*cinf*near, cinf*1.4)`. Problems:
- 48 taps over a 13-16 px radius leave visible ghost copies of edges;
- a blurred **foreground cannot spread** over sharper pixels behind it (hard-edged near objects);
- no maxCoC clamp.

The reference has three fixes:
- (a) occlusion rule `if (ds > d0) rs = min(rs, R)`, so the background never bleeds over nearer pixels;
- (b) near-field gather of 32 taps out to maxCoC, taking only samples in front (`ds < d0*.97`), weighted by coverage `cov += w*M²/rs²`;
- (c) a 16-tap pre-pass at 0.287 R plus the main pass at 0.958 R, giving a smooth disc (1024 effective taps). `maxCoC 24`, `nearScale 1.2`.

**(3)** Rule (a) is one line in our loop, so take it now (P1-cheap). Near-field (b): add a second loop to `dofScene`, skipped when `cinf<.5`.
Pre-pass (c): `rtPre` (HalfFloat 17 MB) between `rtInk` and screen. Do it only if ghosting shows in stills.
**(4)** (a) free. (b) +32 taps only on DOF shots. (c) +16 taps and +17 MB. **(5) P2** (rule (a) can be done immediately).

## 13. Camera grammar helpers (story.ts) — P2

- `pushK(f, f0, rate, punch, n)` gives an exponential push-in (0.15-0.35 %/f, punch about 0.6 %/f for 35 f with 8 f soft edges). Ours creeps fov linearly (`c.fov *= 1 - creep*(f-f0)*.15`), which is unbounded and fov-only.
- `dolly(pos, look, k)` slides toward the look point. `zoom(pos, look, fov, k)` handles lenses next to walls (tan-correct). `rolled(s, roll)`.
- Key list `{ f, dur, cut, s(f) }`, where every key is a function of f, so framings can track moving subjects (`Fz(id,f)`). `glide` is a symmetric smootherstep. Glides are centred on the beat (start `dur/2` early).
- `kickAt` flips sign every frame and decays `(1-n/7)^1.5`. Magnitude is in **image pixels**: `m = (3/640)*tan(fov/2)*L*a`, roll `a*.004`.
  Ours adds `s*3` world units to `look`, so the same kick is violent in close-ups and invisible in wides. **Port the scaling at least.**
- `keyEnd()` picks billboard view per key, not per frame (avoids pops).
- DOF table entries ramp with the camera glide they share f/dur with.

**Port:** add `pushK, dolly, zoom, rolled, kickAt` to `motion.js`. Keep `camFromKeys` (ours has splines and easing, which is better) and allow `k.s` as a function.
**Cost** 0. **P2** (kick scaling is a 3-line fix, do it with P1).

## 14. Blink and expression timing (cast.ts `lidAt`, `LEAD`) — P2

Our `blinkAt` is periodic (fixed per-seed period 38-68 f), which reads mechanical. The reference uses gaps of 0.5-2.3 s
(`s += round(15 + 54*hash(i*31+n))`), a 4-frame `[.5,1,1,.5]` lid, and a **blink across every expression swap** (the shut frames hide the face change).
Expression changes lead the word by 2 frames.
Port `lidAt(t, seed, swaps)` into motion.js. story.js passes swap times. 0 cost. P2.

## 15. Sky gradient + sun disc/halo (world.ts) — P2

5 colour stops by elevation (`c[i]` at `e = [0,3,8,16,40]` degrees, smoothstep between), tone-map-inverted.
A sun disc sprite (1.7 degrees, colour `(6,4.4,2.4)` so it blooms) and an additive halo sprite (24 degrees, two Gaussians .25/.6) appear on golden shots only.
Day stops `#b8d0ec #9cbfea #6a9fe0 #4f8cdb #3373cc`; golden `#ffc47c #f7ae78 #e8967c #c4848e #8a6f8a`.
Port into our sky `ShaderMaterial` (`skyU.c0..c4, e`). Halo is one 256² texture. P2.

## 16. Painted clouds (paint.ts `cloudHD`) — P2

Three blurred lobe layers (shade silhouette, mid offset up, lit crown offset up-left at `blur 6/8/10`), a flat soft bottom via `destination-in`, and a separate palette per light
(day `#fbf8f1/#e1e5f3/#c3cbe9`, golden `#ffd2a8/#f2a08f/#a98fc4`) instead of tinting white. Ours is one flat `fxCloud`.
Use 4 textures per light at **512x256** (not 1024x512) to keep about 3 MB total. P2.

## 17. HD texture painters (paint.ts) — P2

Techniques worth porting into our `paint.js` (keep our functions, add these helpers):
- `jit(r, hex, dv=.1, dh=5, ds=.15)`: per-tile HSL jitter that breaks tiling (stones, bricks, boards);
- `wrapX`/`wrap2`: seamless repeat for marks crossing tile edges (our planks/stone show seams at repeat boundaries);
- `blotch()`: soft radial tone drift ±2 L*;
- `grain()`: long wood grain, wrapped;
- `nail()` with a catch-light;
- board **sunlit lip** (`rgba(255,238,200,.35)` 3 px) and shaded lip gradient;
- seams drawn last with a 12 px core and a 3 px soft rim, so they survive mips.

**Memory:** the reference uses 2048² canvases (16 MB + mips = 21 MB each). Cap ours at **1024²** (5.6 MB). Use 2048 only for the one hero surface a close-up sits on. P2.

## 18. Static batching (build.ts `Batch`) — P2 (speed)

Merge all static pieces per material into one mesh (`mergeGeometries`, `matrixAutoUpdate=false`).
In our engine this also cuts the per-mesh `swapForNd()` traverse cost and CPU draw-call overhead in SwiftShader.
`BufferGeometryUtils` is in `three/examples/jsm`. Vendor `utils/BufferGeometryUtils.js` (r160) into `web/lib/`.
Keep animated meshes (columns, braces, banner, helmet, sets toggled by `visible`) out of the batch, or batch per set.
Glass-shard: one Batch per interior set group. P2.

## 19. Cartoon vegetation (build.ts `addVeg`, `leafTex`) — P2

Canopies are clusters of smooth spheres (centre lobe + ring of 4-5 + top lobe), with a tapered open cylinder trunk and a rounded-box hedge.
`leafTex` is 256x128: light crown, darker belly, and 46 low-contrast leaf-clump arcs.
The two-tone terminator gives each lobe a lit cap, and smooth normals give clean ink silhouettes and lobe folds.
It replaces our single-sphere `cypress()`/`pine()`. Use detail `q = 0/1/2` by distance (sphere segments 20/14/10). P2.

## 20. House relief + painted facades (build.ts `house`/`houseDetail`, paint.ts `facadeHD`) — P2

Real 3D trim: plinth, cornice, sills and lintel hoods aligned to the painted window grid (`n = floor(len/2.2)` per floor, floor 2.8 m, sill 0.9 m), door step and hood, chimney cap and pot.
Gabled roof quads with painted `roofHD`. Facade texture at 72 px/m (cap 2048).
Wall palette avoids near-neutral albedos (they turn lilac under the blue-violet shade). Use warm cream, ochre or brick.
Replaces our box + 4-sided cone roof + black window boxes. P2.

## 21. Sight-line culling + foreground props (build.ts `inTheWay`, story.ts `FOREGROUND`) — P2

`sightLines()` samples every shot's camera (5 rays: centre, ±.6 x, ±.6 y). `house()`/`prop()` skip anything blocking a ray (core ray only for small props).
`FOREGROUND` entries place framing objects at 0.3-0.5x the focus distance, covering 10-25 % of one frame edge, visible only inside their shot, which gives DOF depth.
Port as `inTheWay()` in main.js world build (needs `camAt` at build time, which is fine because it is pure). P2.

## 22. Metal (world.ts) — P2

`twoTone(new MeshPhongMaterial({ color:'#3d414c', specular:'#8a8a8a', shininess:60 }), 0.15)`: a coloured navy dark (never black) with one soft highlight, specular masked by the shadow. Use it for `M.iron`, `M.bronze` and the helmet.

## 23. Shadow fit (world.ts) — P2

`Rr = clamp(dist*1.15+7, 12, 95)` (golden ≥30), `near 20, far 480`, `normalBias = L.normalBias*(Rr/12)`.
Ours uses `shadowExt` per preset or shot by hand. Keep the 2048 map. 4096 would cost 64 MB and a lot of SwiftShader time.

## 24. Bloom (emissive only) — P2

`luminanceThreshold 1.0`, mip chain from 540x960, ADD blend, intensity .5.
Useful for glass-shard screens and lamps. On SwiftShader, a 5-level downsample and upsample chain is about +0.5 s/frame and about 25 MB.
Cheaper alternative: draw a soft additive halo sprite at each lamp or screen (like the sun halo).

## 25. Crossfades between places (story.ts `layersAt`) — P2

6-8 frame crossfade at place or time changes, plus a 4-frame white flash `[1,.75,.45,.2]`.
In our engine: on xfade frames render shot A to `rtA` and shot B to the screen pass, then mix in the final pass. That is 2x cost on about 8 frames per transition and +17 MB.

## 26. Audio levels detail (sfx.py, dsp.py) — P2

- Measure levels **K-weighted** (BS.1770 integrated, momentary max for events) instead of plain gated RMS. Music bass reads too quiet under RMS and too loud to the ear.
  Port `kfilt` as FFT magnitude filtering (numpy only; energy measurement does not need phase). Keep the user's rule of **music -6 LU vs voice**.
- Per-event SFX level: each cue's *max momentary* loudness set to `naive - 6 LU` relative to voice. Ambience beds use integrated loudness, not reduced.
  This replaces whole-stem scaling, where one loud hit sets the level for everything.
- Distance to camera adds a low-pass and more reverb send (`make_ir` + `convolve_st`; FFT convolution is numpy-friendly).
- Report table per shot: voice, music and sfx LUFS, speech margin median and p10. Handy for QA.

## 27. Ducking — do NOT port by default

Reference: `DUCK_DB -3`, keyed from words.json spans (`pre .08 post .12 att .07 rel .45`), plus per-section `MUSIC_TARGET` LU and `DIPS`.
SKILL.md says explicitly: *"Use no ducking or compression that would change this ratio."* If the user ever wants it, add it as `mix.py --duck` (opt-in), default off.

---

## Keep (ours is better or required)

- **Playwright single-page renderer** (`render.mjs`): one Chromium, SwiftShader, `RESUME=1`, deterministic `renderFrame(f)`. No 1.3 GB bundle copies. Keep it, and keep ONE worker.
- **One nd pass** (normal rgb + linear depth alpha + cards as rgb 0/depth). It feeds ink exclusion **and** DOF depth for cards in one render. The reference needs a world-only pass, a depth texture and a main-depth test. Keep the contract and swap only the edge kernel (item 8).
- **MSAA 4 colour RT** (HalfFloat), the same as the reference.
- **motion.js**: Catmull-Rom spline camera paths, `back`/`anticip`/`spring` easings, `idle()` breathing and sway, `walk()`. The reference has none of these.
- **Glass-shard additions**: point light per preset (`L.pt`, flicker in `lightFor`), interior set switching (`SETS[k].visible`), live screen canvases (`screens.js`), the 2D **caption pill overlay** drawn after the post chain (sharp and ungraded, which is correct; keep it after the new tone map and grade), and the `personFront` modern cast.
  Item 1's point-light fix is required so the lamps survive two-tone.
- **Level-locked mix rule** (music and SFX at 50 % of voice, no ducking) and glass-shard's `finish_linear.sh`.
- Card key caching (redraw only on key change). The pool (item 10) keeps this semantics.

## Verification per step

1. `node render.mjs stills/pN "<mid-frame of each shot>"` then `python sheet.py`. Compare against the previous sheet and a reference still (`templates/scripts/sbs_sheet.py` works as-is with PIL).
2. Watch s/frame (printed by render.mjs) and Chromium RSS in Task Manager. Budget: under 2.5 GB RSS, under 12 s/frame.
3. Audio: `ffmpeg -af ebur128=peak=true` shows I ≈ -14 and peak ≤ -1. `mix.py` prints music/SFX vs voice at -6 (±0.5).

---

# Look v4 (16 Nov 2026): the owner's own definition of 2.5D

Not a port: these items come from the owner ("the camera can slide from north to east while the character turns along with
the camera … smooth glare, lighting, better face expression, higher resolution") and from surveying lemo-opuscar, chonimate
and cartoon-3d-short (`combine.md`). Built and measured in `~/shorts/_v4` (dev project; `work/PROGRESS.md` is the log,
`stills/pN/` hold the gate sheets). All 27 earlier items stay as they are unless a line below says otherwise.

| # | Item | Status | Measured |
|---|---|---|---|
| 28 | True supersampling: every pass once at output × `rs` (default 2), resolve pass shrinks + sharpens + film; `#res`, `#rs`, `#msaa`, `#ssj` | done | same picture as v3 within 0.6 / 255; 2.0 GB at rs 2 / MSAA 2 |
| 29 | Card textures by projected size (300-4000 px), LRU pool 320 MB, alpha-to-coverage edges, anisotropy 2 | done | close-up heads no longer upscaled; crossfades stop redrawing |
| 30 | Ink: widths in design px, edge filter 1.5 px, depth-edge strength from the full step, no ink from card / off-frame samples | done | removes the halo round card legs and the frame-edge line of v3 |
| 31 | Ink skip: quarter-size edge map + dilation, early return in the mask | done | pixel-identical; ink mask 225 → 45-100 ms |
| 32 | Resolve / film pass reads with `textureLod` (HLSL was flattening every branch) | done | 376 → 30 ms |
| 33 | Orbit grammar: `AZ`, `orbit`, `orbitRun`, `orbitMix`, `truck`, `crane`, `follow`, `track`, `pivot` glides | done | |
| 34 | Cards lit in the shader: baked pillow map (wide + narrow), fixed top light in the drawing | done | 3 redraws in a 96-frame orbit (was a repaint per 45° step) |
| 35 | Light-facing shadow proxy for cards + shadow look-up lifted past it; contact pool turns with the card; actor `turn`, `sq` | done | |
| 36 | Camera motion blur in the resolve pass (depth re-projection), auto above 0.25-0.5°/f | done | orbit shot ~790 ms |
| 37 | Face rig: values, 26 presets, `faceMix`, `faceAt` (wind-up, overshoot, darts), white eyes, `turnK`, marks, `talk` mouth | done | all v3 faces reproduced |
| 38 | Arm pose blending, `poseAt`, `squash`, `gesture`, walk arm swing; per-speaker lip tracks (`TALK`) | done | |
| 39 | Glow v2: emissive-mask pass, no threshold, wide halo (replaces the film halo ring) | done | 14-21 ms |
| 40 | Lamp pool (spots + points, shadow spots first, key lamp for card proxies) | done | |
| 41 | Sun shadows: 4096 PCF with `shadowSoft` (cm); `shadeLo`; `STORY.INK` wiring | done | |
| 42 | Reflections for `metal()` / new `glass()`: one baked 128 px cube per set + preset (`probe`) | done | no per-frame cost |
| 43 | `B.contact` decals; `B.bake` props into a Batch | done | |
| 44 | `geo.js` geometry kit; `props.js` + `boards.js` prop library | done | see `models.md` |
| 45 | `life.js`: wind (with matching ink), particles, swing / spin, cloud drift; `glb.js` loader | done | no CC0 model shipped |
| 46 | Lens taps halved at rs ≥ 1.5 with a per-pixel rotated spiral | done | 443 → 115 ms on DOF shots |
| 47 | Tools: `prof.mjs`, `prof2.mjs`, `crops.py`, `strip.py`, `flick.py`, `cast_sheet.mjs`, `tts_en.py`, `rep.mjs`; `lines2js.py` TALK | done | |
| - | Not done (optional in the plan): glare streak, light shafts, glossy floor, height fog, leader-line labels | open | |

Costs at rs 2 on this PC (render only): wide 277 ms, tunnel 301 ms, DOF close-up ~570 ms, orbit with DOF + motion blur
~790 ms; v3 was ~250 / ~300 / ~390 ms. JPEG encode +110-200 ms per frame either way.
