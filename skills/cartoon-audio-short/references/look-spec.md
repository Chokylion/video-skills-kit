# Look spec: micro-motion, light, shadow, detail (measured from the reference study)

Condensed from `claude-animated-shorts/references/` (github.com/mromidev/claude-animated-shorts, MIT) (STYLE_BIBLE.md + reports/*.md).
Every number below comes from those reports; where a report gives none, this file says "not measured".
Private study: take rules and numbers only, never trace the reference's characters, props or shots.

> **House overrides (Look v4, 16 Nov 2026).** This file records the reference look. Where the owner asked for something
> else, the owner wins. Their definition of 2.5D: the camera moves round the character, the card always faces the lens,
> light is smooth, faces act, the picture is sharp. So, on purpose, v4 differs from the numbers below in these places:
> - **Orbits and arcs are allowed** (the reference cuts big reframes): 30-90° round a locked subject, with camera motion blur.
> - **Expressions blend** over ~4 frames with a small overshoot (the reference swaps in one frame); blinks still cover the change.
> - **Cards are lit in the shader** (pillow normal: smooth side shading, lamp rims), not by a painted 45°-step crescent.
> - **Shadows have a softness** (`shadowSoft` in cm, 4096 map); **lamps cast character shadows**.
> - **Reflections on metal and glass** only (one baked cube per set). Still no ambient occlusion, no HDRI, no rim lines.
> - **Small squash and stretch** on cards (≤ 8 % in wide shots, ≤ 3 % in close-ups) for startles and landings.
> - **A held card may sway**: a sine `roll` of about 0.012 rad on the actor. The "no idle loops, no hand-held float" rule
>   below still holds for the camera and for everything else.
> - **Glow** comes from tagged emissive materials, not from a brightness threshold.
> - Output is rendered at 2× and shrunk to 1080×1920.
> Details: `lighting.md`, `characters.md`, `engine.md`.

**Units.** `px720` = pixels at the reference size 720x1280; multiply by **1.5** for our 1080x1920.
`f` = frame at 30 fps. `sigma720` = Gaussian blur sigma at 720p; blur-disc radius at 1080p ≈ **3 × sigma720**.
Output: 1080x1920, 30 fps, flat 2D card characters in an inked three.js world.

**The one thing to understand first** (motion.md §0): the reference feels alive because the CAMERA never stops,
blinks are frequent, and every acting change lands just before its word. It does NOT use idle loops, breathing,
hand-held float, line boil, squash/stretch or smears. "Micro-motion" here = camera creep + blinks + timed beats +
bouncy planted walks + frame-alternating impact kicks. Do not add wobble to fake life.

---

## 1. Motion & micro-motion (source: reports/motion.md, STYLE_BIBLE.md)

### 1.1 Camera, always moving
| Measure | Reference target |
|---|---|
| Frame classes | hold (< 0.3 px720/f) **10 %** (1-27); drift (0.3-2) **24 %** (4-38); move (≥ 2) **65 %** (34-94) |
| Median speed / p90 | 3.6 px720/f (1.3-12.9) / 16.9 (9.7-29.4) |
| Moves per 10 s | **6.0** (2.9-8) |
| Move shape | symmetric ease-in-out: **~10 f in, ~10 f out, ~23 f total**; 62 % symmetric, 18 % ease-out, 20 % ease-in; speed at ±10 f from peak = 0.6 × peak |
| Move peak speed | median **13.7 px720/f** (p25 5.9, p75 24.6, p90 36); keep peak ≤ 25 px720/f |
| Size of one move | ~101 px720, zoom ~23 % |
| Strong moves (peak ≥ 25) | attack 8 f, release 7 f; e.g. 1 → 38 px720/f in 16 f, 12 f plateau, 13 f release |
| Bigger reframes | > half a frame width (> 360 px720) or > 40 % zoom → **hard cut**, not a fly |
| Ease function | smootherstep `x³(x(6x−15)+10)`; peak = 1.875 × distance / dur, so **dur ≥ 0.075 × distance(px720)**; glide `dur` 18-40 f |

**Creep on every hold (the main "alive" cue).** Quiet frames push in: zoom active in 70 % of quiet frames, 83 % of
those push IN. Rate median **0.14 %/f**, p75 0.34, p90 0.70. Implementation: dolly toward the look point by
`rate` per frame, `rate` **0.0015-0.0035** on every hold; **0.006 for ~35 f** on punch words (reference emphasis
push-ins: median 35 f, +22 %, 0.61 %/f; slow ones < 0.3 %/f last ~25 f, +3.7 %). Replace lateral drift with push-in.
Push-ins outnumber pull-outs 336:180. Stop the push at an impact.

**Roll.** 3.2 roll moves per 10 s, median **3.6° over 18 f** (p75 8.1°, p90 17.5°). Emphasis keys: roll
±0.06-0.14 rad (3.6-8°) with dur ≥ 18 f; calm keys ±0.02-0.06 rad. (depth.md: dutch tilt only 2 % of frames;
keep held dutch ≤ 0.05 rad on at most 2-3 shots.)

**Hand-held float: none** (residual 0.08 px720). Delete any sine float.

**Impact shake ("kick").** Image offset **flips sign every frame** (15 Hz), ~**3 px720** (≈ 5 px720/f), roll
±0.1-0.35° (recipe ±0.23° per unit), **gone in 6-8 f** (recipe 7 f, envelope `(1 − n/7)^1.5`). The push-in stops at
the hit. Never a slow sine wobble.

**Whip pans.** 0.45 per minute; 45-93 px720/f for 7-25 f, 2-3 f ramp up/down, **always with strong directional
motion blur** (12-tap blur along camera velocity × 0.5 shutter). No blur → no whip; use a cut.

**Special moves.** Snap zoom 0.4 → 5.9 %/f (+38 % in 14 f). Crane pull-back up to −4.6 %/f, ~45 f speeding up,
~60 f slowing down.

**Transitions** (STYLE_BIBLE): hard cuts 0-1 per video in 12/20 videos; prefer continuous moves that follow an
object between subjects, a blurred whip, a fly-through (window/porthole), or a **6-8 f crossfade** when changing
place. 4-frame flash effects. depth.md: whole-frame blur pulses (sigma720 3.6-5) of 0.3-1 s at some cuts; **no
focus pulls inside shots**.

**Crowd beats.** Formations stand still while a crane/truck move supplies the motion.

### 1.2 Characters
| Item | Rule |
|---|---|
| Drawing rate | **on ones**: a moving character changes every frame; no 2s/3s holds. Static characters pixel-identical. |
| Idle in holds | **none** (frozen to 0.01-0.8 px over 32 f). Only acting idles, e.g. head loll **12° in 9 f, hold 20 f, back in 9 f** (reference 10-15° in 8-10 f, hold ~20 f). |
| Extras | frozen except on cue (no nonstop waving/hopping). |
| Blinks | gaps **0.5-2.3 s** (typ. 0.5-1.5 s; e.g. 7 blinks in 4 s, 6 in 4 s); each **4 f: half / shut / shut / half** (lid 0.5, 1, 1, 0.5); **a blink across every expression swap** (shut frames hide the swap). |
| Reaction timing | expression/action change lands **0-3 f BEFORE the word onset** (use LEAD = 2 f). Swaps are instant (1 frame). |
| Mouth (talking) | smooth shapes on ones (line, rect with teeth, open with tongue, wide); r ≈ 0.47 with voice RMS; mouth leads by 0-1 f. |
| Walk step | **9-12 f per step** (2.5-3.3 steps/s); stroll recipe 2.4 steps/s (25 f cycle); march option 2.6 steps/s (11.5 f/step). |
| Body bob (p-p) | **3-7 % of height**, lowest at contact (recipe: march 5 %, stroll 3 %). |
| Lean | **1° at passing → 5-7° forward at contact**, in phase with the bob (recipe `4 + 3·cos(2·2π·phase)`). |
| Legs | big stride, thigh ±35-45°, knee rises until thigh nearly level at passing (high-knee strut). |
| Feet | **planted**: stance foot ≤ 1.1 px/f relative to ground (ground moving 7.2 px/f). Stride must match speed (no skating). Soft blue-grey contact shadow under the foot. |
| Anticipation / impact | jump: 2-3 f crouch. Strike: ~3-4 f wind-up, **~6-7 f HELD at the top, 1-frame strike** on the word onset, impact flash + **4-5 f ring/burst**. No overshoot frames. |
| Turns | 1-4 f with face features sliding round the head; front→back ~2 f; back→front can be a 1-frame swap. Choose billboard front/side view **per camera key, not per frame**, so nothing pops mid-glide. |
| Squash/stretch, smears, line boil | **none** (boil amplitude 0). |

### 1.3 Timing per beat (pace)
- Voice 3.5-4.1 words/s (median 3.7), word gaps > 0.25 s total < 1 s per video; voice starts frame 1-4 (STYLE_BIBLE).
- ~6 camera moves per 10 s → roughly one glide or push accent every ~1.7 s; every sentence illustrated literally.
- Acting beats: 0-3 f before the word; impacts on the word onset; emphasis push 0.6 %/f for ~35 f on punch words.

---

## 2. Lighting (source: reports/lighting.md, reports/depth.md §6.5)

**Model.** Every world material gets stylised **two-tone** shading: `albedo × mix(shadeCol, litCol, sunTerm)`,
`sunTerm = shadowVisibility × smoothstep(0, term, N·L)`. Light intensities alone cannot produce the reference
shadow colours. The sun is **camera-relative and frozen per shot** (az measured from the shot camera's forward axis:
0 = straight ahead/backlight, 90 = screen right, 180 = behind camera).

### 2.1 Presets (lighting.md §9.1; lit/shade/lift are linear RGB multipliers)
| Field | DAY | GOLDEN / SUNSET |
|---|---|---|
| sun az / el | **75° / 48°** (side-back from screen right; ref day az ~50-70°) | **15° / 9°** (backlit, sun just off frame edge; ref 10/15 sunset frames backlit, az 0-40°, el ~3-15°) |
| lit | [1.54, 1.47, 1.35] | [1.42, 0.79, 0.48] |
| shade | [0.80, 0.71, 0.83] | [0.176, 0.206, 0.72] |
| lift (shade only) | [0, 0, 0] | [0.035, 0.03, 0.075] |
| lambert / sideK / term | 0.35 / 0.82 / 0.2 | 0.35 / 0.82 / 0.07 |
| sun colour / intensity | #fff3e0 / 2.3 | #ffab5e / 5.5 |
| hemi sky / ground / I | #dcecff / #b49a78 / 0.9 | #b9a4e0 / #7a5a6a / 0.5 |
| sky top / horizon | #4284d3 / #c9cdee, curve [0.0, 0.5, 0.6] | #443876 / #ffd08a, curve [0.05, 0.6, 1.0] |
| fog colour / near / far | #b0c0e8 / 25 / 420 m | #f4c68c / 20 / 360 m |
| sun disc | none | #ffd9a0 |
| char tint / shade floor | [1.0, 0.94, 0.92] / 0.86 (peach skin: [1.0, 0.97, 0.96]) | [1.0, 0.78, 0.56] / 0.88 (peach skin: [1.0, 0.88, 0.76]) |
| char head grad / body grad / far-side tint | 0.07 / 0.2 / [0.92, 0.90, 0.96] | 0.1 / 0.25 / [0.85, 0.80, 0.95] |
| contact blob multiply | [0.62, 0.58, 0.58] | [0.75, 0.74, 0.9] |
| cards cast shadows? | **no** (blobs only) | **yes**, long silhouettes + light blob |
| shadow bias / normalBias | −0.00025 / 0.015·Rr/12 | −0.0006 / 0.03·Rr/12 |

Per-shot override `sunAz`/`sunEl` allowed when a facade must be front-lit (e.g. town wide az 120).
Frontal-soft key (az ~150-170, el 50-60) is also measured in the reference for facade shots (7/20 day frames).

### 2.2 Night / interior / practicals (measured, no preset written in the reports)
- Night: blue/violet ambient, warm windows and street lamps; night fog violet **#877aea**; shade under a warm lamp
  per channel (.47, .51, .91). Moon heads tint lavender **#b1ace7** / #edd9f7.
- Interiors: sun shaft from a window (dusty edge 48 px720); a window light pattern can **cross the face**; a sun
  patch on a wall is a colour replacement (yellow patch on green wall, B ×4.85). Warm lamp heads #fcdfbd / #fbdeb5;
  window light #d9b5e7.
- Glows (px720 from brightest point; core / r50 / r10; core colour / glow colour):
  street lamp 4-8 / 12 / 18-42 (#ffeac8 / #e1baac); lit window 8 / 34 / 114 (#f2d7a4 / #e9bf8a);
  paper lantern 24 / 42 / 46 (#fac777 / #efb56a); moon 10-20 / 30-38 / 64-144 (#e6eef7 / #bdd4f7);
  wall sconce 32 / 68 / 204 (#f5efe9 / #e7c8a4); bare bulb 10-30 / 18-34 / 66-78 (#e0d4c5);
  candle 6 / 42 / 174 (#fef7f0 / #e8b57e); setting sun 90 / **188** (#e6cfc3 / #e5c195); low sun 58 / 94 / 164.
- Sunset sun glow r50 ≈ 13-26 % of frame width at the frame edge.

### 2.3 Time-of-day story arc (STYLE_BIBLE)
Lighting changes with story beats: **noon → sunset → night-blue for the explanation**. Light pools (window light)
also tint the characters.

### 2.4 Specular / rim
- Specular only on metal (one soft broad highlight); wood, ground, characters: none.
  Iron: Phong #2c2f36→ use #4b5468 base (textures.md), specular #8a8a8a shininess 60; steel #9aa3b3 / #b0b0b0 / 45.
- **No rim lines** on heads (rim ratio 1.02-1.04). Sunset backlight reads as bloom + haze around silhouettes.

---

## 3. Shadows & contact (source: reports/lighting.md §3-4, §9.4-9.7; grade.md §6)

| Rule | Value |
|---|---|
| Day cast shadow, same surface shade/lit | Y **0.49-0.52** on wood (0.37-0.65 overall); per channel R .54-.56, G .46-.50, B .47-.50: keeps the surface hue, sat +.02-.13 (warm on wood, green on grass, bluish only on grey metal) |
| Sunset cast shadow | Y **0.15-0.27**; violet-blue replacement colour, B ratio **1.35-3.04** (e.g. sand #db9044 → #5b5173); hue 240-260° |
| Grade-report final-frame view | lit/shadow linear ratio **2.8-4.4:1** (median ~3.5 day, ~4 golden); shadow L* 42-55 day, ~35 golden, b* −20..−30 (e.g. #6a6d92, #7481b8, #5e6474; golden #514d74). Never brown/black. |
| Deep form shadow (turned-away side) | can reach Y .07 (mast) — only on form, not on cast shadows |
| In-focus shadow edge (10-90 %) | **3-12 px720** (0.4-1.7 % of frame width). Keep a crisp PCF soft shadow map (4096); softness elsewhere comes from DOF, not a big light. No PCSS. |
| Long golden shadows | at el 9° a 2 m card throws ~13 m: shadow camera radius ≥ 14-16 m in golden shots |
| Character contact blob (day) | soft ellipse **0.7 × 1.1 m**, offset **0.25 m away from the sun**, long axis along the shadow; multiply Y ≈ .59 (ref .52-.74); soft rim = outer 28 % of radius (~10-14 px720 in a medium shot; ref edge 3-12). characters.md alt: 0.5 W × 0.06 W, alpha 0.3, blurred. |
| Interiors | often no character shadow at all |
| AO | **none**: no SSAO look. Contact = ink line + cast/blob shadow. Small props: short ramp (bowl 25 % darker, back to 90 % in 8 px720; boardwalk 11 px720). Do not add SSAO. |
| Characters receive shadow | yes, but dim only to 0.86-0.88 (charShade); receive light patterns (window stripe over face) |

---

## 4. Depth (source: reports/depth.md)

**DOF (thin lens, `CoC = cInf·|1 − focus/d|`, near side ×1.2, max 24 px@1080).**
- On in **~1/3 of shots** (CU 42 %, MS 21 %, FS 18 %, WS 24 %, inserts 46 %); chosen beats, mostly intimate CU/MS,
  inserts, foreground-framed shots. Establishing/wide/most full shots sharp.
- When on, background sigma720: **CU 4.2, MS 4.0, FS 2.7, WS 1.9** → `cInf` at 1080: **12-14 px (CU/MS/inserts),
  ~10, 8 (FS), 5 (WS)**; 16 for extreme boot/insert CU. Never below sigma720 1.2 (~4 px radius) when "on";
  if too soft, halve before turning off.
- Focus on the subject's eyes. Blur saturates within ~3× focus distance. Sharp baseline edge sigma720 0.33.
- Ramp DOF with camera moves (same dur), never a focus pull inside a shot.

**Foreground framing.** 20 % of frames have a near foreground object, blurred to sigma720 **3.7-7.8** (15-24 px
radius @1080). Put one in **~1/3 of MS/CU** (ref 38 % of MS/CU): rail post, chain, flag, shoulder/hat, plant, at
**0.3-0.5 × focus distance**, covering **10-25 % of a frame edge**.

**Haze / aerial perspective.** Skyline objects blended ~40 % toward the horizon colour (dA far 0.41 vs near 0.69),
darkest far pixels lifted to ~15 % of horizon colour. Fog colour = horizon colour. Day linear fog 25 → 420 m,
golden 20 → 360 m (amount: 0 at ≤ 15 m, 0.08 at 57 m, 0.19-0.29 at 100-140 m, 0.39 at 180 m, 0.57 at 250 m).
Fog-tint the ink too: `mix(ink, fogColor, fogK × 0.6)`. Day distance blue (hills #94cefe, cliffs lavender #a7a3af);
sunset pink/peach (#db9594, #d1a57c).

**Sky.** Day: upper #5e93d9 (S .54), above skyline #9fb6e6, low/upper luminance **1.28**; textures.md 4-stop:
#d8ecf7 (0°), #8ccbf8 (3°), #4aa3f2 (12°), #2a7fe6 (30°+); frame-top C* ≥ 45. Golden: horizon #ffd08a holding to
~3°, upper mauve #9a7e7f, ratio **1.55**; 4-stop #ffd08a (0°), #ffad7e (4°), #e9849a (14°), #8c78c4 (32°+);
hue turns through coral/pink/lilac, never through grey.

**Clouds.** Three tones, lavender underside, no outline (9/11): day #fbf8f1 / #e1e5f3 / #c3cbe9; golden
#ffd2a8 / #f2a08f / #a98fc4; edge ramp 8-20 px@1080; chain of round lobes biggest in the middle, flat bottom,
100-640 px wide @1080. Small far crisp clouds may get a −13 L* ink rim.

**Composition.** Head-top y: CU 0.28, MS 0.35, FS 0.38, WS 0.50. Horizon y 0.45 (0.40-0.50). Shot mix CU 3 %,
MS 27 %, FS 28 %, WS 12 %, EWS 8 %, inserts 22 %. Camera height median **0.79 × character height** (0.7-1.0 →
1.4-2.0 m for 2 m cards); eye level 82 %, high 11 %, low 3 %, top-down 3 %; keep < 15 % of shots below 0.5×.
FOV 34-46°. Background distance: near wall 58 %, mid 23 %, far 20 %.

---

## 5. Textures & fine detail (source: reports/textures.md; outlines.md §5.5; characters.md §1.5)

**Style.** Hand-painted but flat: a few flat colour fields per surface, gentle broad drift, thin dark painted
lines, **no photographic grain** (fine noise hf 0.5-0.8). Only big shapes vary in tone.

**Brightness floors.** Sunlit deck/wood on screen **L* 72-80**; timber in shade L* 27-35; deck shade ~L* 45;
iron never below **L* 19** (only ink and gap cores go darker). Stone blocks L* 60-73, C* 5-16.

**Texel density.** px/m on screen ≈ 2954 / D (vfov 36°). Magnification ≤ 6 px/texel at the closest lens, ≤ 3 at
working distance. Recipe densities: planks 1024 texels/m (2048² per 2 m), beam 341-512/m, stone 512/m, cobbles,
grass, roofs 256/m, facades **96 px/m** (72 if heavy), chain 512/m, cloud sprites 1024x512; anisotropy 16.

**Painted lines** (all at 1080p). Plank gaps FWHM **3.6-4.8 px** near (3.3-3.5 mid/far), gap ≈ 4 % of board
pitch (core 3.3 %), ΔL* 40-48 in sun; mortar 2.8-4.5 px, ΔL* 14-21; tile joints 3.3 px ΔL* 10; clapboard
3.0-4.1 px every 23-28 px. Rule: painted lines ≈ **0.7-0.9× the ink width and half its contrast**; colour =
local colour × 0.35-0.45 (tinted, never black). (outlines.md suggests 1.2-2 px; textures.md measured 3-5 px —
use the textures.md measured range at working distance, thinner far.) Never paint a line on an edge the ink
pass already draws.

**Detail per surface (recipe values, textures.md §5.1).**
- Planks: 8 boards per 2 m; 5 fills (L* 75-82); 5 drift blotches/board (α .08-.12); 10 grain strokes; knot on
  35 % of boards; sunlit lip 3 px (+4..+7 L*), shaded lip (−3..−6 L*); 1 butt joint/board with 4 nails; board-to-
  board L* std 1.2-4.2.
- Stone: running bond, blocks 200-360 px; top bevel +5 L*, bottom −3; 16 speckles (2-4 px), cracks on 15 % of
  blocks; ±7 % tone per block; mortar lighter than ours (#a39584 class).
- Grass: base #73b23d, 16 broad patches (r 120-320, autocorrelation 16-40 px), 1400 V-tufts, **12 sparse flowers**
  (white/yellow/pink). Sand/dirt: flat, std ~3.7 L*, sparse cream pebble dabs only.
- Facades: plaster blotches, hairline cracks, plinth; windows with cream trim + thin line, mid-tone blue-violet
  glass #7b7ea0/#6670b0 with **2 diagonal glints**, curtains on **35 %** of windows, louvred shutters.
- Roofs: tile ±10 % tone, joints 3.3 px, **no ink per tile**; terracotta #dc8872 / #c87563 / #ec9c87.
- Iron: matcap look — blue-grey mids, **bright band on 25-30 % of area**, darks stop at L* 19; rivets with glint.
- Rocks: two flat planes, warm lit + cool shade, almost no lines.
- Water: vertical gradient deep-near → light-cyan horizon (10-35 L* drop); sparse horizontal crest marks (aspect
  2-7, ±9°) thinning toward camera: **far 1.5-5 %, mid ≤ 1.6 %, near ≤ 0.9 %** of area; crest +8..+13 L* with a
  trough −8..−9 L* under it; a few glints 1-3 × 30-100 px; **no mirrored reflections**; slow drift 0.35 m/s.
  Day #0c5a8c / #1679ad / #2a9cc8, crest #5fcfe6, trough #0a4774, glint #e8fbff; golden #23306a / #3e5594 /
  #b98a9e, crest #d9a088, trough #1a2350, glint #ffe2b0.

**Prop counts.** Not measured as a number in any report. STYLE_BIBLE: every sentence is illustrated literally and
**props carry the joke**. Clothing: **≤ ~5 detail elements per torso** (characters.md). Frame glance (not a
measurement): interiors are dressed densely with small readable props (plates, cards, chips, mugs, lamps, signs);
practicals sit in frame as glow sources.

**Effects** (STYLE_BIBLE): muzzle fire, glow/aura bursts, sparkles on impact, splash sprites, speed lines, dust
puffs, music notes, stars, light shafts — flat 2D sprites composited into 3D.

---

## 6. Outlines / ink (source: reports/outlines.md; characters.md §1.2, §2.3)

**World ink (screen-space depth + normal edge pass, before DOF).**
- 74 % of geometry edges carry a line (36/49). Inked: silhouettes vs sky, depth jumps, **convex creases** (box
  corners, wall tops, window frames), **contacts** (object on floor). Not inked: wall/floor and baseboard concave
  room-shell junctions, sea horizon.
- Width ~3 px @1080, **near-constant on screen**: silhouettes/depth jumps **3.4 px @ 6 m → 2.2 px @ 90 m**
  (log distance; ref EW 3.09 depth-jump, 3.04 vs sky, 3.36 → 2.82 → 2.15 receding); creases **×0.64** (ref 2.17);
  contacts 2.42; concave/contact gain 0.7 outdoors, **0 indoors**.
- Colour neutral near-black **#0b0a0c**, strength 1.0, blended in display gamma; crisp, AA only (rise 1.45 px720);
  far opacity 0.75 at 90 m, fade **150-450 m**; far lines lighten (core 7 → 16 → 50) and are fog-tinted.
- Thresholds: depth 2nd-difference 0.02 → 0.05 (near side only); crease angle 50° → 65°.
- Pass order: **bloom → ink → DOF + tone → grade**. Ink blurs with the background through DOF.
- **No world ink on character cards**, sky, clouds, smoke, effect sprites (NOINK layer). No doubles, no rectangles.

**Character ink (drawn on the card).**
- Colour dark plum **#241726** (ref core #201628-#2f1d28; warms to #5d2c19-#6e3e30 under orange light).
  On screen must not crush to black.
- Width w0 = **5 % of head width** (IQR 4.8-6.9 %), drawn ~4.6 px @1080 on screen; thick/thin ratio **2.9-3.5**,
  `w(θ) = w0·(1 + 0.45·cos(θ − θthick))`, thick side bottom/shadow side (median 64°, bottom-right; flips left-bottom
  when light comes from the right). Top-right octant 0.65×, bottom-right 1.11×.
- Inner details 0.6-0.9× outline; clothing seams/pockets ~0.4×; hats/props 0.85× (0.6-1.0×).
- Ink share of frame ~2-2.6 % of pixels (grade.md).

---

## 7. Grade (source: reports/grade.md; depth.md §3, §6.4; lighting.md §7)

**Targets (final frame, reference day / golden / night / interior medians).**
| | day | golden | night | interior |
|---|---|---|---|---|
| Y' p50 | **0.571** | 0.516 | 0.243 | 0.448 |
| Y' p99 | **0.967** | 0.912 | 0.817 | 0.942 |
| non-ink Y' p5 | **0.234** | 0.211 | 0.088 | 0.129 |
| HSV S p50 / p90 | 0.43 / 0.74 | 0.45 / 0.67 | 0.61 / 0.84 | 0.42 / 0.76 |
| lit C* p50 / p90 | **34 / 55** | 37 / 53 | 37 / 64 | 28 / 55 |
| colourfulness | 82.8 | 71.2 | 66.6 | 68.0 |
| vignette corner/centre | **0.856** | 0.754 | 0.461 | 0.671 |
| black point RGB | (35,19,20) | (48,16,22) | (9,10,38) | (23,12,20) |
| white point RGB | (254,251,246) | (254,240,220) | (242,230,236) | (253,246,239) |
STYLE_BIBLE per-video: lum mean 0.43-0.54, std 0.21-0.29, p2 0.03-0.11, p98 0.9-1.0, saturation 0.38-0.65.
Darks are **coloured and lifted** (day dark zone a* +12.5 / b* −2.5, warm-rose; golden shadows violet b* −6;
night shadows violet hue ~239-300°). Sunset split (warm brights − darks) ≥ +15 (ref +26).

**Fitted GradeEffect (after Neutral tone map).** Curve knots x = 0, .1, .25, .5, .75, .9, 1:
- DAY y = 0.0345, 0.1828, 0.3812, 0.6605, 0.8814, 0.9631, 1 (tangents 1.483, 1.404, 1.220, 0.987, 0.661, 0.435,
  0.369); saturation sh/mid/hi **0.983 / 1.273 / 1.457**; tint (RGB/255) shadow (+16.5, −3.5, −13.8) warm,
  mid (−4.2, −0.6, +17.8) cool, highlight (−1.9, −0.1, +6.8); vignette **k 0.10, r0 0.45**; amount 1.0.
- GOLDEN y = 0.0311, 0.1877, 0.4017, 0.6754, 0.8750, 0.9582, 1 (tangents 1.567, 1.498, 1.253, 0.924, 0.645,
  0.472, 0.418); saturation **0.832 / 0.880 / 1.706**; tint shadow (+0.2, −2.6, +25.0) blue-violet, mid
  (−0.1, −2.7, +27.6), highlight 0; vignette **k 0.16, r0 0.40**; amount **0.8**.
- Re-fit (or lower amount to 0.5-0.7) once lighting/albedo is fixed, or it over-corrects.

**Bloom.** Only on emissive sources (sun, lamps, fire, moon); white faces/clouds never glow (hot edges sharper,
0.38 vs 0.52). Bloom `luminanceThreshold 1.0`, smoothing 0.2, intensity 0.5, mipmap levels 6, radius 0.6 (e-fold
~30 px @1080 = ref 14-21 px720). Emissive HDR ×3 (e.g. sun disc (3.0, 2.6, 2.0)), sparks ×8 ((8, 6, 3)). Big sources:
extra additive halo sprite radius 2.2 × source, alpha 0.35·exp(−(r/1.1r_src)²). Glow excess 0.25-0.5 at the edge,
0.15-0.4 at +20 px720. Whites must reach 0.97-1.0.

**Grain.** None measurable (faces clean, no photographic grain on surfaces). Default off; if wanted ≤ 2 % multiply
noise on character shapes only.

**Albedo targets the grade cannot fix (lit day):** red #e85648, orange/wood #e3b684, yellow #d3c677, green
#7fbc4e / #5ab04c, azure #93c6f9, blue #7980b0. Dark materials = coloured darks L* 16-22 (navy #262c51,
aubergine #2e2439, plum #3d2530, oxblood #4d2725), never black. Golden needs ~20 % red/rose and ~17 %
blue/violet/magenta hue share (ref #f09a93, #d588a5, #717be8, #8967b1, #a065a0).

---

## 8. Characters (source: reports/characters.md; lighting.md §5; motion.md §3)

**Proportions** (HH = head height, W = head width).
| | adult | stout | kid |
|---|---|---|---|
| total height | **3.5 HH** (3.3-3.7) | 3.47 | **2.85** (ref 2.7-3.0) |
| chin → torso bottom | 1.10 HH (0.9-1.23) | 1.15 | 0.85 |
| legs (torso bottom → sole) | 1.40 HH (1.2-1.54) | 1.32 | 1.00 |
| torso width | 0.80 W (0.58-0.97) | 0.92 | 0.72 |
Kid heads almost adult-sized; only the body is shorter.

**Head.** Not a perfect ellipse: H/W **0.93-0.94**, egg −0.12 (narrower chin), crown exponent 1.75 (slightly
pointed), jaw 2.30 (fuller), **asym +0.08-0.10** toward the facing side, tilt ±4° per character (3/4 view up to
±12-19°), contour noise ~0.8-1 % W. Per-character seed spread (b/a ±0.04, egg ±0.03, n ±0.15).

**Body.** Bean/capsule torso, widest at 60-70 % of its height, round bottom; head overlaps the torso top (no neck).
Legs = one ink stroke **0.055 W** (0.05-0.08), no knees, A-stance (feet ~0.45 W apart). Arms = stroke ~0.05 W,
no shoulders/elbows, hang outside the bean. Hands = **filled ink dots 0.11 W** (0.08-0.15). Feet = short round
strokes 0.15-0.25 W long, ~0.07 W thick, turned out. Hats sit low over the top 25-40 % of the head, base follows
the skull (sag ~0.05 W), tilt with the head.

**Face.** Eyes **0.26 W apart** on the head centre line, shifted **+0.08 W** toward the facing side; default eye
**lidded half-disc** (deadpan); shock eyes white circles **0.21-0.24 W**, almost touching, pupils ~0.06 W; brows
0.17-0.18 W long × 0.045-0.055 W, tapered, at y −0.20 W, often one higher; mouth at y +0.19 W shifted to the facing
side; neutral mouth a short tilted dash 0.09-0.14 W; grin with white teeth box; O-mouth 0.19-0.21 × 0.24-0.29 W;
mouth interior #54212a. **No blush, no catchlights, no front-view nose/ears** (3/4: small nose tick).
Expression set: neutral, stern, grin, laugh, whistle, nervous (+sweat), shock, relief, dazed (spirals), pained,
smile, lick.

**Poses.** Torso lean 3-8°, head tilt ±5°; one arm doing something (point, hold, raise) while the other hangs;
feet turned out; never mirror-symmetric.

**Values & shading (how they sit in the world).**
- Heads stay bright: V **.97** (never below .86), luma ≥ 0.85 lit, ~0.75 in shade. Face fills white #fef9f6 or
  skin #ffe2c2 / #f5c9a0 / #ecd0b6 / #c99067.
- Heads take the scene light colour as a tint (sat .03 day → .23 sunset → .21 night): day #f8f1ef, sunset
  #fddeb6, warm lamp #fcdfbd, moon #b1ace7, window #d9b5e7.
- Soft crescent on the side away from the light: flat to r ≈ 0.6R, falls to **0.88-0.89×** by 0.8R, angular FWHM
  ~150°; tint skin ×(0.96, 0.86, 0.84), white ×(0.92, 0.90, 0.96) lavender. Side gradient across head ~**14 %**
  toward the key (|grad_lr| .10-.17), top brighter (grad_tb −.05..−.13). Not a hard cel edge.
- Torso gradient lit → shadow side **1.0 → 0.55-0.66** (cloth ×(0.64, 0.66, 0.74)); about half have a light rim
  (0.8-0.97) inside the shadow edge.
- **No emissive** "pasted-on" look; cards receive shadows (dim to 0.86-0.88) and light patterns; no rim line.
- Contact blob under every standing card (§3); long cast silhouettes at sunset. Feet planted (§1.2).
- Characters hold props by dot hands; props outlined 0.6-1.0×; props carry the joke.

---

## 9. Script formula (source: STYLE_BIBLE.md; 20/20 videos follow it)
1. **Hook = paradox stated as fact, sentence 1, no setup** (~10-16 words): a person did something dumb/impossible
   with stakes, or "If you X, you'd Y", or "X is illegal, yet ...".
2. **Setting in 1-2 lines**, present tense, concrete details (time of day, a named everyman, numbers).
3. **Escalation, 3-6 beats**: others laugh/doubt/mock (short in-character lines), stakes climb; 1-2 exaggeration
   jokes ("so slow X, and X was ...").
4. **Mystery beat**: a question or "Wait, ...?" (~1 per video).
5. **Pivot "You see,"** (14/20) → the real mechanism, often via an everyday analogy ("Ever ...?", "think about the
   last time ...", "picture your body as ...").
6. **Ironic payoff** in the last 1-2 sentences; video ends on the last word (no outro, logo or CTA).
- Modes: story (third person, named everyman, present tense) or "Imagine you're..." (second person).
- Sentences ~13.5 words median, plain spoken English, contractions, jargon explained in the next clause.
- 31-78 s (median ~60 s), 3.5-4.1 words/s. Loudness −14 LUFS integrated, LRA ~2.4 LU; music/SFX bed ~5-10 dB
  under speech. Captions: none unless the user asks (our rule).

---

## 10. QA checklist (measurable pass/fail; px at 1080 unless marked px720)

**Motion**
- [ ] Hold frames (< 0.3 px720/f) ≤ ~27 %; moving frames (≥ 2 px720/f) 34-94 %, aim ~65 %.
- [ ] Every hold has a push-in of 0.15-0.35 %/f; punch words get ~0.6 %/f for ~35 f.
- [ ] No camera move peaks above ~25 px720/f (36 = ref p90) unless it is a blurred whip; attack and release each ≥ 6 f.
- [ ] Moves > 360 px720 or > 40 % zoom are cuts, not flies.
- [ ] No sine float/wobble; impact kicks alternate sign every frame and end within 6-8 f.
- [ ] Every whip has directional motion blur.
- [ ] Blink gap 0.5-2.3 s per character; blink = 4 f (half/shut/shut/half); a blink covers every expression swap.
- [ ] Expression/action swaps land 0-3 f before the word onset.
- [ ] Walk: 9-12 f per step, bob 3-7 % of height, lean cycles 1° → 5-7°, stance foot slide ≤ ~5 %.
- [ ] Moving characters drawn on ones; no idle loops on standing figures; extras still except on cue.
- [ ] Strikes: held wind-up ~6-7 f, 1-frame hit on the word, burst 4-5 f.
- [ ] No billboard front/side pop during a glide.

**Lighting & shadow**
- [ ] Day cast shadow / lit on same surface: Y .45-.55, R ≥ G ≈ B, saturation not lower than lit.
- [ ] Golden: lit ground V ≥ .75, hue 25-35°; shade B ratio ≥ 1.3 (aim 2-3), hue 240-260°.
- [ ] Sun is side-back (day az ~75°) or backlit (golden az ~15°, el ~9°), frozen per shot; not front-lit by default.
- [ ] No near-black or brown cast shadows; shadow L* 42-55 (day).
- [ ] In-focus shadow edges 3-12 px720.
- [ ] Contact blob under every standing character (day Y ratio .52-.74); no hard full-silhouette card shadows by day.
- [ ] No SSAO grime.
- [ ] Heads: V ≥ .86 everywhere, |grad_lr| .10-.17, grad_tb −.05 to −.13, tinted by scene light, no emissive.
- [ ] Specular only on metal; no rim lines on heads.

**Depth & detail**
- [ ] DOF on ~1/3 of screen time (CU/MS/inserts), background sigma720 ≥ 1.2 when on; subject eyes sharp.
- [ ] ≥ ~1/3 of MS/CU have a blurred foreground object covering 10-25 % of a frame edge.
- [ ] Skyline objects visibly hazed toward the horizon colour; fog colour = horizon colour.
- [ ] Day sky top C* ≥ 45; golden sky C* ≥ 40 on every stop with no grey band.
- [ ] Clouds 3 tones, underside L* 79-86, lavender hue 250-280°.
- [ ] Sunlit wood L* 72-80; nothing non-ink below L* 19 (iron included).
- [ ] Painted lines 3-5 px, lighter than ink, never doubling a geometry edge; mortar/tile joints FWHM ≤ 4 px.
- [ ] Water crest area far 1.5-5 %, mid ≤ 1.6 %, near ≤ 0.9 %; marks aspect 3-6; ≥ 10 L* top-to-bottom gradient.
- [ ] Each sentence has a literal visual; the joke is carried by a readable prop.

**Ink**
- [ ] World ink on silhouettes, depth jumps, creases and contacts; ~3.4 px near → ~2.2 px at 90 m; colour #0b0a0c.
- [ ] No world ink box around character cards; character ink plum #241726, 5 % W, thick/thin ≈ 3:1.
- [ ] Ink pixel share ~2-2.6 %.

**Grade**
- [ ] Day: Y' p50 ≈ 0.57, p99 ≥ 0.94, non-ink p5 ≈ 0.2 (not < 0.09), lit C* p50 ≥ 32 / p90 ≥ 55.
- [ ] Black point coloured/lifted (≈ 35,19,20 day); no pure-black areas.
- [ ] Vignette corner/centre ≈ 0.86 day, 0.75 golden (corners darker than centre).
- [ ] Bloom visible only on emissive sources; white faces and clouds crisp.
- [ ] No photographic grain.

**Characters**
- [ ] Adults 3.5 HH, kids 2.85 HH; stroke limbs ~0.055 W; dot hands ~0.11 W.
- [ ] Heads H/W ~0.94, tapered chin, asymmetric, tilted; features shifted toward the facing side.
- [ ] Eyes 0.26 W apart; lidded default; no blush, no catchlights.
- [ ] Torso gradient to 0.55-0.66 on the shadow side; head crescent to ~0.88.
