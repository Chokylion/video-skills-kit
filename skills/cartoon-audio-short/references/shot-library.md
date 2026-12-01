# Shot library: how the reference shorts are shot, as reusable recipes for OUR engine

Source: a scene-by-scene read of all 20 reference contact sheets (60 frames each, 1,200 frames) and the 38 study frames in
`reference-study/`, plus the measured numbers in `reference-study/reports/*.md` (motion, depth, lighting, grade, outlines,
textures, characters) and `look-spec.md`. Private study: **never copy a shot one-for-one**, never reuse their characters,
props, stories or text. What is recorded here is TECHNIQUE (framing, move, light, lens, timing), written as parameters
for `kit/engine` (three r160, one Playwright page). Code names: `motion.js` (camRun, dolly, zoom, pushK, kickAt, applyKick,
lidAt, flash4, makeShots), `post.js` (lens, bloom, crossfade), `shade.js` (LIGHTS fields, GRADES, SKY5, emissive, metal,
xrayMaterial), `build.js` (Batch, house, addVeg, sightLines, foregrounds, lightPool), `paint.js` (HD painters, cloudHD).

## 0. Global grammar (applies to every recipe)

| rule | number | engine |
|---|---|---|
| every hold creeps (no static hold >= 4 f) | push-in 0.15-0.35 %/f, median 0.14 | `dolly(pos, look, pushK(f, f0, 0.0025))` |
| punch word | ~0.6 %/f for ~35 f, 8 f soft edges | `pushK(f, f0, 0.0025, 0.006, 35)` |
| move = symmetric glide | 18-40 f (median ~23: 10 in / 10 out), peak ~14-16 px/f @720 | key `{ f, dur: 24, s }`, start `dur/2` before the beat |
| big reframe (> half a frame width or > 40 % zoom) | hard CUT on the key frame | key `{ f, cut: true, s }` |
| roll on emphasis | 4-8 deg over >= 18 f; dutch frames only ~2 % of the film | key `roll: 4..8` with `dur >= 18` |
| impact | 7-frame kick, flips sign every frame, ~3 px @720 per unit, roll +-0.23 deg per unit | `applyKick(cam, kickAt(f, [[f0, 1]]))` |
| place / time change | 6-8 f crossfade, or a 4 f white flash after the hook | `makeShots(SHOTS, { id: 8 })`, `flash4(f, at)` |
| camera height | median 0.79 x character height (1.4-2.0 m for a 2.25 m card); 82 % eye level | low (< 0.5x) on <= 15 % of shots |
| fov | 34-46 deg (vertical) | narrow frame: half-width = d x tan(hfov/2), hfov ~ 22 deg at fov 40 |
| framing | head top y 0.28 CU / 0.35 MS / 0.38 FS / 0.50 WS; horizon 0.40-0.50 | |
| DOF | on ~1/3 of screen time; cInf CU 12-16, MS 10-12, FS 7-8, WS 5, establishing 0 | `dofAt -> { focus, cinf }`, focus on the eyes |
| foreground framing object | in ~38 % of MS/CU, at 0.3-0.5 x focus distance, covers 10-25 % of one edge, never a face | `B.foregrounds().add(obj, a, b)` |
| characters act ON beats | changes land 0-3 f BEFORE the word; blinks 0.5-2.3 s, 4 f, plus one across every expression swap | `LEAD = 2`, `lidAt(f, seed, swaps)` |
| extras | frozen except on cue (no idle loops, no line boil); motion comes from the camera | gate waves / hops with cue windows |
| reaction | instant 1-frame expression swap hidden by a blink; held wind-up ~6 f, 1-frame strike, 4-5 f ring | |
| text | (reference: one white word, lower middle) OURS: designed callouts in y 150-1650, off faces (SKILL.md) | `capsAt(f)` kinds box / tag / word / pill |
| light per story beat | noon -> golden for decline / drama -> night-blue for the explanation | `LIGHTS[...]` per shot |
| emissives | only lamps, screens, fire, sun, LEDs glow; white heads and walls never glow | `emissive(hex, k)` + `L.bloom` |

Speed note: our camera dicts are world units; a move that crosses half the frame width in 24 f peaks at ~1.9 x that
distance / 24 per frame. When a glide looks fast in stills (smear-free but jumpy), lengthen `dur` before anything else.

---

## 1. Shot types seen in the reference (what, how it is shot, why it works)

Each entry: **framing / lens - move - light - DOF - acting - text - why it works**. "Seen in" names sheets by number
only, to find the technique; never as a model to copy.

### 1.1 Hook prop-at-lens MCU (seen in 01, 02, 04, 12)
- Framing: MCU or MS, camera at chest height or slightly low (0.6-0.8x), the hero's key prop (pot, gun, hammer, cannon)
  pointed at or near the lens so it is big and foreshortened in the lower third.
- Move: starts already moving, 0.25-0.35 %/f push; first glide ~1 s in, toward the prop or a 3/4 angle.
- Light: day key side-back (az 60-75); prop gets a clear lit/shade split.
- DOF: cInf 12-15, focus on the face; background town soft.
- Acting: deadpan default face, one beat (squint, eyebrow) on the paradox word.
- Text: a hook pill top third.
- Why: the first frame already states the paradox with an object, and the camera never sits still.

### 1.2 Insert -> crane reveal (03, 02)
- Framing: insert of the key object (button, broken piggy bank) filling the lower half; then the camera rises and pulls
  back on one continuous path until a top-down / high wide shows the whole place (a whole town in rings).
- Move: crane-out ~45 f accelerating, ~60 f slowing (pull rates up to 4.6 %/f at the fastest); one curved path.
- Light: day, sun high (el 55-65) so the aerial has short shadows and reads as a map.
- DOF: ramps from cInf 12 to 0 with the crane (same f/dur as the camera key).
- Why: the reveal answers "where are we" in one move with no cut.

### 1.3 Establishing extreme wide (03, 11, 14, 16)
- Framing: EWS, horizon 0.45-0.50 or a top-down; hundreds of tiny cards (crowds, armies) as texture; symmetric layouts
  (rings, a carpet down the middle, two coloured armies).
- Move: slow push 0.15 %/f or a slow crane; no rolls.
- Light: day or night; DOF off; aerial haze carries depth (far things 40 % toward the horizon colour).
- Why: a single readable graphic shape (a ring, an arrow, two blocks of colour) made of many small things.

### 1.4 Top-down overhead (06, 09, 10, 18, 19)
- Framing: camera straight down (or 70-80 deg), subject centred: a character lying, a bed with two people, a table, a map,
  a grid of coins. Strong shapes on the floor (rings, tiles, rugs) organise the frame.
- Move: slow rotation (2-4 deg over the shot) plus push; sometimes the camera drops toward the subject.
- Light: interior warm practical or day high sun; DOF off or very mild.
- Why: the vertical frame becomes a diagram; it resets the eye between eye-level shots.

### 1.5 Two-shot MS with a foreground object / over-the-shoulder (01, 08, 10, 05)
- Framing: two characters MS, a big out-of-focus foreground (pot, the back of a head, a bottle, a cat) cut by one edge.
- Move: hold + push 0.2 %/f; a 4 deg roll on the reaction line.
- Light: day or interior lamp; DOF cInf 10-12; the foreground object 15-24 px blur (near-field spread).
- Acting: one speaks (mouth), the other reacts 2 f early; sweat drop / shock eyes swap behind a blink.
- Why: the foreground gives depth and points at the listener.

### 1.6 Low ground-level depth shot (04, 10, 12)
- Framing: lens 0.2-0.5 m above the ground, a big near object (holster, slippers, couch leg, cannon) cut by the frame;
  the subject small and sharp far away down a street or room.
- Move: slow dolly forward along the ground; or hold with a 0.2 %/f push.
- DOF: focus on the FAR subject, cInf 10-14: the near object is a soft wall of colour.
- Why: huge scale contrast = tension (duels, sneaking, measuring "an inch").

### 1.7 Follow-the-object transition (01, 04, 18)
- The camera follows a moving thing from one subject to the next: a pour stream down a hull, a bullet across a street, a
  falling character; it is the "cut" between two places without a cut.
- Move: tracking at the object's speed, slight lead; motion blur is painted on the object (speed lines) not the frame.
- Why: continuity of attention; the sound (whoosh / pour) carries the move.

### 1.8 Insert close-up of a diegetic document, label, screen or display (06, 08, 09, 12, 13, 17)
- Framing: the object fills 60-90 % of the frame, slightly tilted (5-15 deg), text readable (never mirrored).
  Variants: ticket, certificate with a stamp, crate label, phone UI, cash-register LED, jackpot LED counter.
- Move: push 0.3 %/f; a pointer stick, a pen or a hand enters to point at the key line.
- Light: the scene's light (lamp pool) or flat; DOF cInf 10-14 focused on the key line, edges soft.
- Text: the information IS the prop; our designed callout adds only the translation / number.
- Why: the viewer reads the fact from the world, not from a caption.

### 1.9 Macro push-through / shape match transition (01, 04, 05)
- A push into a surface (a bowl of oil, a gauge, an eye) until a round shape fills the frame, then a cut or crossfade to
  a matching round shape in the next place (eye -> round window, bowl -> sea, lens -> scene).
- Move: accelerating push 0.6 -> 2 %/f over 20-30 f; the next shot starts with the matching shape centred and pulls out.
- Why: the match makes a place jump feel like one move.

### 1.10 Infographic stack (13, 17, 19)
- A tall vertical structure of panels / list rows / floor numbers, each with an icon and a number badge; the camera
  tilts or cranes UP (or scrolls DOWN a list) as the narration counts; the last badge is gold / largest.
- Move: tilt 0.5-1 frame heights per second, eased per panel (glide 12-18 f per step), holds creep.
- Light: day flat or interior warm; DOF off (all panels readable) or mild on the far panels.
- Why: the vertical 9:16 frame is perfect for "taller and taller" comparisons.

### 1.11 Data grid light-up (06, 17, 19)
- A grid of numbers / coins / tickets fills the frame; cells light up (emissive gold, cyan, magenta) one group at a time
  on the narration's beats; a highlighted row gets a rim and a counter badge (x01, x05, x10).
- Light: dark interior, the lit cells are emissive (they bloom); the rest stays matte.
- Why: shows a pattern (probability, frequency) as light, not as a chart.

### 1.12 Map light-up (06, 09, 14, 16)
- A painted map / city from above; pins, rings, arrows or windows light up in sequence; a red circle expands to show a
  radius; armies or crowds become arrow shapes.
- Night variant: a city aerial at night where windows and street lights are thousands of tiny emissives.
- Move: slow push / crane down 0.2 %/f; a rotation of 2-5 deg.
- Light: night grade, deep indigo ground, warm (#ffd28a) and a few cool (#9ec8ff) lights, roads as warm lines.
- Why: a count becomes a glowing area; the eye reads density instantly.

### 1.13 Number callout as a world object (03, 14, 17, 18, 19)
- The number is BUILT into the world: a mechanical tally counter, a flip-digit sign, an LED / dot-matrix display, giant
  3D digits standing in a room or rising from a city, floor numbers painted up a tower.
- Move: push to the number on its word; the digit changes ON the word (flip / tick, 1-2 f), a kick on the last change.
- Light: emissive digits glow (LED red #ff3a2a, amber, gold); everything else as the scene.
- Why: big numbers are characters; the change is the punchline.

### 1.14 Cutaway cross-section (07, 11, 20)
- A side-on slice through the ground / water / body: horizontal bands (grass, soil, clay, rock; or water depths), the
  hidden thing (coffin, fault lines, sleeping brain) inside, a rope / crack / line connecting it to the surface.
- Framing: near-orthographic (fov 20-28 from far away), the slice face parallel to the frame; labels along one side.
- Move: vertical crane down along the connecting line (0.5-1 frame heights per 2 s), or a slow push.
- Light: the surface world keeps its preset; the cut face is evenly lit; glowing lines (seismic cracks) are emissive.
- Why: shows "inside" and "under" in one readable diagram that still lives in the 3D world.

### 1.15 X-ray / hologram / blueprint (14, 15, 17, 18, 20)
- X-ray: the outer body becomes a translucent glowing blue (cyan) volume with a brighter rim; the important inner parts
  stay opaque, lit and warm (pink brain, orange mechanism, yellow nerve), sometimes with a pulse travelling along a line.
- Wireframe: the shell drawn as glowing blue grid lines over a dark machine; inner wheel lit.
- Blueprint: blue paper with white line drawing, a magnified circular detail bubble with a number, a red stamp.
- Light: dark room or the scene darkened; the X-ray parts are emissive (bloom on); a bare warm bulb often in frame.
- Why: one colour (blue) means "see-through"; one warm colour means "this is the part that matters".

### 1.16 Interior practical spotlight (05, 06, 08, 20)
- One bare bulb or hanging lamp above the character: a cone / pool of warm light, the room falling off to dark;
  concentric rings on the floor centre the character. The bulb itself blooms.
- Move: symmetric hold with a very slow push; small rolls avoided (calm).
- Light: interior grade, warm key from above, cool dark surround; heads stay >= 0.86 value.
- Why: theatrical focus: the explanation happens "on stage".

### 1.17 Night exterior with practicals (03, 05, 07, 10, 16)
- Deep indigo base (#1a2560-#2c3478), warm pools from shop windows / lanterns / lit windows that also light the ground
  and the characters standing in them; neon or LED accents (magenta, cyan, yellow) with glow; wet ground reflections;
  rain or snow particles; a flashlight cone.
- Move: slow push; a crane down an alley; the camera low under the lights.
- Light: night grade (cool shadows, vignette 0.3); emissive windows and lamps (k 2-4); light pools on the ground.
- Why: the warm pools tell the eye where to look; the blue says "night" without going black.

### 1.18 Golden backlit wide (02, 04, 11, 13, 19)
- Sun low ahead (az 0-40, el 3-15), long shadows toward the camera, violet-blue shade (never brown), peach horizon,
  silhouettes, a halo at the frame edge.
- Move: slow push or pull-out; often the ending.
- Light: golden preset (sun sprite + halo, card shadows ON).
- Why: the warm end of the day is the emotional end of the story.

### 1.19 Time passage in one framing (09, 14, 07)
- The same framing held while the light changes: day -> sunset -> night, or a sunlight patch sliding across a wall, or a
  clock / calendar insert. Crossfades between the light states, not cuts.
- Why: duration becomes visible without new places.

### 1.20 Dream / fantasy grade (05, 08)
- A memory or fantasy gets its own palette (pink moon + violet sea; saturated summer lake) and returns with a light
  burst / white-out.
- Why: the grade change is the "imagine" signal.

### 1.21 Metaphor world with signage (15)
- The abstract system (inside the body) becomes a place with road signs ("TO BLOOD ->", "20 MIN"), a map board, a house
  whose rooms are organs; a corridor one-point perspective with repeating lamps toward the target door.
- Why: an explanation becomes a journey with signs; the numbers live on the signs.

### 1.22 Corridor / aisle one-point push (11, 15, 16)
- Symmetric one-point perspective, repeating elements (lamps, machines, columns) receding, the target at the vanishing
  point; push 0.3-0.6 %/f.
- Why: repetition = scale; the push = inevitability.

### 1.23 Iris / POV vignette (02, 08, 10, 20)
- A telescope / peephole / magnifier circle or a soft black spotlight vignette around a face for an inner thought;
  eyelids closing as black top and bottom bars.
- Why: frames a private moment or a point of view inside the vertical frame.

### 1.24 Crowd of hundreds (03, 11, 14)
- Rows of tiny cards (canvas tier 240x400 shares one drawing per distinct pose); formations stand still; the camera moves.

### 1.25 Impact gag (04, 12)
- Explosion / splinters / speed lines as flat fx cards, a 7 f kick, a 4-5 f burst; the hit lands ON the word.

### 1.26 White-out / smoke punch transition (05, 12)
- The frame fills with white light or smoke for 4-8 f and opens on the next place.

### 1.27 Fall-follow vertigo (18)
- The camera falls with a character from a height, dutch 10-20 deg, birds or debris passing; top-down at the start.

### 1.28 Ending pull-out (02, 13, 18)
- The last line is a wide pull-out or crane up, sunset or the overview, the joke object small in the middle.

---

## 2. Recipes for our engine (copy, then change the numbers to your set)

Coordinates are metres; `L` = light preset fields (see `kit/example/soldier/story.js`, `shade.js`). `F` = the subject's
eye point. Keys use `camRun` (motion.js). All glides `dur` in frames.

### R1 hook low-angle push
```js
const look = [x, 1.55, z];            // eyes of the hero (2.25 m card: eyes ~1.55 m)
hook: [
  { f: 0, s: (f) => dolly([x + 0.9, 1.05, z + 3.2], look, pushK(f, 0, 0.003)) },                       // lens below the eyes
  { f: 26, dur: 24, s: (f) => dolly([x + 0.3, 1.25, z + 2.0], look, pushK(f, 26, 0.0025, 0.006, 35), { fov: 36, roll: 3 }) },
]
dof: { focus: |cam - eyes|, cinf: 13 }     light: day (rel, az 75 el 48) or golden     text: pill y 300-420
```
Prop toward the lens: put it 0.6-0.9 m in front of the hero on the camera side; near-field blur does the rest.

### R2 reveal pull-out / crane
```js
{ f: a, s: (f) => dolly(insertPos, insertLook, pushK(f, a, 0.003)) },
{ f: a + 30, dur: 75, s: () => ({ pos: [cx, 38, cz + 22], look: [cx, 0, cz], fov: 42 }) },   // up and back, ~2.5 s
DOF table entry with the same f / dur: { f: a + 30, dur: 75, cinf: 0 } (ramps 12 -> 0 with the crane)
```
Use `path` via-points (camFromKeys) or a quadratic Bezier (story.ts S15c pattern) if the straight line threads props.

### R3 infographic stack (tilt up a totem of panels)
- Build: N panels (box 2.4 x 1.4 x 0.12 m, `toon` frame + a painted canvas face via `P.ctex`), stacked 1.6 m apart on a
  pole; each badge an `emissive('#ffd23a', 2.2)` disc when it "lights".
- Camera: one key per panel, `{ f: beat_i - 6, dur: 14, s: () => ({ pos: [0, y_i + 0.3, 7.5], look: [0, y_i, 0], fov: 38 }) }`,
  holds `pushK 0.002`. Last panel: punch `pushK(f, f0, 0.0025, 0.006, 30)` + kick 0.5.
- Light: day flat (`az 150 el 55`, frontal-soft) so every panel reads; DOF off. Text: `word` callout on the top number.

### R4 cutaway section / X-ray
- Section: a slab per layer (`tbox(w, h_i, 0.4)` coloured bands) seen side-on; camera far with a long lens
  (`pos: [0, y, 60], fov: 22`) so it reads near-orthographic; crane down `{ dur: 45 }` per depth step.
- X-ray: outer shell `mesh.material = xrayMaterial('#4f9bff', 1.6, { fill: .12, rim: 1.1 })`, `userData.ndSkip = true`
  (no ink), on ROUNDED geometry (rounded box / capsule) so the fresnel rim shows; glowing edge rods
  `emissive('#5fb0ff', 2.0)`; inner parts opaque and LIT (`toon({ color: '#f0821c' })`, inked) with emissive accents
  (`emissive('#ff7a12', 2.2)` rings / seals, a travelling pulse = an emissive sphere moved along a path).
- Light preset: `{ grade: 'interior', lit: [.85, .92, 1.15], shade: [.3, .34, .6], fog: '#0a1034', fogNear: 12, fogFar: 70,
  skyTop: '#050a24', skyHor: '#0e1a4a', clouds: false, bloom: .7 }`; dark floor + emissive grid lines (`emissive('#3d7bff', .55)`).
- DOF cInf 6-8 focused on the mechanism. Text: `box` callout with `tail` pointing at the part.

### R5 map light-up (thousands of lights)
- Ground: dark plane `toon({ color: '#16193a' })`; lights: ONE `InstancedMesh` of small boxes with
  `MeshBasicMaterial({ color: new Color(3, 3, 3), toneMapped: false })` and per-instance colours (75 % warm #ffd28a,
  the rest cool #9ec8ff / orange) at 0.35-1.0 brightness; roads = thin emissive planes `#ffb35a x 1.4`. 4,000 lights =
  1 draw call. Light-up in sequence: scale instances from 0 to 1 by distance from a centre over the narration beat.
- Camera: high, tilted 50-70 deg, `pushK 0.003`, crane down 10-20 % over the shot. Light: `night` + `bloom .6`.
- Text: `word` callout with the count, upper third.

### R6 insert close-up (a part, a button, a label, a display)
```js
{ f: a, s: (f) => dolly([px + 0.5, py + 0.35, pz + 1.1], [px, py, pz], pushK(f, a, 0.003), { fov: 34, roll: -6 }) }
dof: { focus: |cam - part|, cinf: 14 }        foreground: the part's housing edge in one corner (near-field blur)
```
Displays and LEDs: canvas texture on a `MeshBasicMaterial({ toneMapped: false })` scaled x2 (k ~2) so they bloom;
digits change ON the word (1-2 f), kick 0.4 on the last change. Diegetic text must read correctly (planar UVs).

### R7 night street with practicals
- Preset (ours, 4 a.m.): `{ az: -60, el: 38, lit: [.5, .58, .95], shade: [.2, .22, .46], lift3: [.02, .03, .08], term: .15,
  charTint: [.86, .88, 1], cardPt: .8, grade: 'night', fog: '#232a5c', fogNear: 14, fogFar: 150, sky5: 'night',
  cloud: 'night', bloom: .55, shadowExt: 16 }` (weak cool moon for shadows; the practicals do the rest).
- Practicals: lamp bulbs `emissive('#ffd9a0', 4.5)`, lit windows `emissive('#ffb45a', 2.1)` on 1/3 of windows, a
  `PointLight('#ffc98a', 40, 16, 1.6)` per close lamp AND `B.lightPool(parent, x, 0, z, 3.4, '#ffb866', .75)` under it
  (the pool is what reads), vehicle headlights `emissive('#fff4dc', 5)`, an amber beacon blinking 10 f on / 10 f off.
- Camera on the sidewalk so facades recede on one side (`pos [-4.9, 1.6, 15.5]`, look down the street), push 0.35 %/f,
  2-3 deg roll over 30 f. DOF cInf 10 on the worker.

### R8 interior practical spotlight / emergency close-up
- One `emissive` bulb (k 5) + PointLight above, rings on the floor (`P.ctex` concentric stripes), `grade: 'interior'`,
  walls dark (`lit [.9, .85, .8] shade [.25, .25, .38]`), `bloom .6`, `clouds: false`.
- Emergency-stop / alarm insert: red mushroom button `emissive('#ff2a1a', 2.2)` with a lit housing, yellow-black
  hazard stripes painted (`ctex`), a red rotating beacon (emissive + a soft lightPool that pulses 0.6-1.0), camera R6 with
  fov 30, a kick on the press, the light turns from warm to red on the word.

### R9 golden backlit wide / sunrise
- `golden` preset (reference): `az 6 el 7 rel lit [1.5, .68, .24] shade [.15, .15, .3] lift3 [.04, .06, .17] term .07
  charTint [1, .78, .56] actorShadow true sky5 'golden' sunSprite true sunDisc '#ffcf9e' bloom .5 grade 'golden'`.
- Sunrise variant (landfill, first light): `sky5: 'dawn'`, `el 4`, lit warmer pink `[1.4, .8, .55]`, fog `#e9a48c` 30-300,
  long shadows toward the camera, gulls as fx cards; pull-out ending.

### R10 deep-ocean depth scene
- Build: no sky (camera underwater): a big backdrop plane behind the scene with a vertical gradient canvas (surface teal
  `#3fb7c9` -> `#0d5f86` -> `#08245a` -> `#040a2d`), fog = water colour (`fog '#0b3a6a' near 2 far 45`), additive light
  shafts from the surface (soft white planes, `AdditiveBlending`, opacity .15, slowly swaying), drifting particle fx
  cards, a depth ruler as a 3D strip with painted marks + our `tag` callouts at each depth label.
- Camera: crane DOWN with the sinking subject, 0.5 frame heights per second, holds creep; slight rotation.
- Light: `lit [.55, .85, 1.0] shade [.1, .2, .4] grade 'night' bloom .5`; glowing creatures / instruments emissive.
- Caustics on a face: an animated additive caustic texture card in front of the character (alpha .25).

### R11 two-shot with foreground
```js
{ f: a, s: (f) => dolly([mx - 0.4, 1.5, mz + 3.4], [mx, 1.5, mz], pushK(f, a, 0.002)) }, fov 38
FG.add(frontObject, a, b)  // 0.3-0.5 x the focus distance, 10-25 % of one edge, NOT across a face
dof: { focus: |cam - eyes|, cinf: 11 }   reaction: expression swap at word - 2 f, lidAt swaps: [wordFrame]
```

### R12 time-passage hold
- One camera key for the whole span; lights change per sub-shot (`SHOTS` entries with the same camera, different
  `light`), crossfades 8 f between them (`makeShots(SHOTS, { dusk: 8, night: 8 })`); a clock / calendar insert between.

### R13 match-shape transition
- Shot A ends with a push into a round thing (`pushK(f, f0, 0.006, 0.02, 25)`); shot B starts with a round thing of the
  same screen size centred and pulls out (`dolly(pos, look, 1 / pushK(f, f0, 0.004))`: k > 1 moves the lens away);
  crossfade 6 f.

---

## 3. Planning a long (2-3 min) explainer from a scene script

1. **One scene -> 2-5 shots.** A scene script line usually holds a claim + a mechanism + a number. Give each its shot:
   claim = R1/R11 (a face or an action), mechanism = R4/R5/R6 (cutaway, map, insert), number = R3 or a §1.13 world object.
2. **Change the shot size every shot** (MCU -> WS -> insert -> MS -> top-down ...), never two inserts in a row.
3. **Every 20-30 s a "place reset"**: a crossfade to a new place or a new light (night -> X-ray -> map -> ocean -> sunrise).
4. **Light arc** follows the story clock (night 4 a.m. -> interior X-ray -> night map -> ocean -> sunrise), which also
   tells the viewer time is passing.
5. **Numbers** each get ONE designed callout (word / box) AND, for the 3-4 biggest, a world object (§1.13).
6. **Danger topics** (machines, crushing, falls): show the machine, the warning and the safe outcome; the danger itself as a
   shadow, a sound, a timer, a red light, a stopped mechanism; never a body in the machine, never gore.
7. **Ending**: R9 pull-out with the payoff line; optional "AI-generated" end note (SKILL.md stage 5).

### Example: the compactor-truck explainer (2:45), mapped to recipes
| beat | recipe | notes |
|---|---|---|
| night street 4 a.m., the truck arrives | R7 + R1 | beacon blinking, worker in a light pool, tag "04:00 น." |
| how the body crushes: blue X-ray of the body, orange cylinders | R4 | rounded shell, cylinders lit + emissive seals, pulse along the hydraulic line, box callouts with numbers |
| the route: night city map with thousands of lights | R5 | lights switch on along the route, count callout |
| where the waste goes: deep-ocean depth scene | R10 | depth ruler, sinking pieces, labels per depth |
| landfill at sunrise | R9 (dawn) | pull-out ending light, gulls, long shadows |
| emergency stop close-up | R8 + R6 | red button press = kick + red light + a frozen mechanism; no person near the blade |


## 5. Look v4 recipes: the camera moves round the character (16 Nov 2026)

The owner: "the camera can slide from north to east while the character turns along with the camera". Compass: north = -z,
east = +x; an azimuth is where the CAMERA stands seen from the subject (`AZ.S` = classic front view). Helpers in
`motion.js`: `orbit`, `orbitRun`, `orbitMix`, `truck`, `crane`, `follow`, `track`, and `pivot` on `camRun` keys.
Plan **at least one of these every 20-30 s** of a story short.

### R20 orbit round a locked subject (the 2.5D shot)
```js
camAt: orbitRun(f, S.a, 96, heroFeet, { az: AZ.N, r: 3.6, h: 1.5, lookY: 1.2, fov: 40 }, { az: AZ.E, r: 3.2 })
dofAt: { focus: distance(lens, heroHead), cinf: 9-13 }
```
- 30-90° over ≥ 75-120 f (peak = 1.875 × degrees / frames per frame). The subject stays put in the frame; only the world turns.
- **The default ease (`glide`) stands still at both ends** (~6 nearly frozen frames each). When the orbit fills the whole
  shot, either let it run past the cuts (start 8-10 f before the shot, end 8-10 f after: `orbitRun(f, S.a - 8, len + 16, …)`)
  or pass an ease that never stops as the last argument: `(t) => 0.2 * t + 0.8 * glide(t)`.
- `side` (metres) moves the LOOK point to screen right, so the subject sits left of centre. In a 9:16 frame 0.1-0.15 m is
  already a lot at r 2-3 m.
- Three depth layers or it looks like a turntable: something within 1.5 m of the lens path, the subject, a background 4-12 m away.
- **The background must exist along the whole sweep.** An orbit from `az a` to `az b` looks toward `a + 180°` … `b + 180°`:
  the set needs a middle and a far layer in every one of those directions (SKILL 4.3). The classic fault: the start frames
  a shop row, the middle looks straight down the street to an empty horizon. `node stage.mjs` shows it in magenta.
- Put a lamp or a low sun where the lit side of the face **changes** during the move (sun 60-120° off the start direction).
- DOF on, focus on the subject. Motion blur switches itself on above 0.25-0.5°/frame (`shot.mb` = shutter 0-0.5 to force it).
- Check the path with `B.sightLines`; render start / middle / end stills and a 12-frame strip of the face.
- Seated or prop-bound actors: `turn: { az, max }` so they do not swing through the furniture.

### R21 arc + push on a reaction (close-up)
`orbitRun(f, a, 120, hero, { az: 198, r: 2.3, h: 1.42, lookY: 1.3, fov: 38 }, { az: 178, r: 1.95 }, ease)` : 15-25° while the
radius shrinks 15 %. The face track (`T.faceAt`) does the acting; `sq: squash(f, at, -0.022, 12)` on the startle; an impact
kick on the hit. Lead the move with `turnK` ±0.25 (the eyes go first).
- **Frame width:** the picture is only `0.39 × r` metres wide at fov 38 (`0.3 × r` at fov 30). A head is ~0.5 m wide, wide
  hair (a bob) ~0.65 m: r 2.3 → 1.95 fits a short-haired head, a bob needs r 3.2 → 2.6 at fov 30. Check the first and
  last still for hair cut by the frame edge and for the thing she reacts to hiding behind her head.
- **Ease:** plain `E.easeOut` nearly stops for the last ~25 frames of a 120-frame arc. Use
  `(t) => 0.45 * t + 0.55 * E.easeOut(t)` so the lens keeps creeping.

### R22 crane up and away (endings)
`crane({ pos, look, fov }, 2.5-3 × ease, 0.25)`: the lens rises while the look point rises a quarter as much. Something leaves
(a vehicle, the hero) while the lens climbs; golden / dawn preset with `actorShadow`. A crane looks ALONG the street and
over the roofs: close the far end (a cross row) and put a far layer behind it, low enough to keep a band of sky.

### R23 truck past a row (shops, lockers, shelves)
`truck(framing, d(f))`: the lens and its look point slide sideways together; foreground posts wipe the frame. Keep it
under 25 px/frame at 1080 for the far layer or give it `mb: 0.3`.

### R24 lamp-shadow shot (night interior or street)
One `{ kind: spot, shadow: true }` lamp 1-3 m from the character, aimed past them at a wall 0.5-2 m behind. The shadow
proxy keeps the silhouette whole from any side; a 20-40° orbit makes the shadow slide along the wall. Show the lamp itself
(an emissive bulb) at least once.

### R25 reflection reveal (metal, glass, wet-look props)
`world.js` `probe` in the middle of the set; `metal()` / `glass()` on the prop; move the lens 20-40° so the reflection
travels. Use for vehicles, tools, windows, screens. Not for floors (no planar reflections in this engine).

### R26 X-ray / cutaway arc
`K.xray()` shell with `material.userData.glow = 0.5`, working parts opaque inside, a 30-50° arc round the mechanism, an
emissive counter board for the number, dark fog, bloom 0.7.
