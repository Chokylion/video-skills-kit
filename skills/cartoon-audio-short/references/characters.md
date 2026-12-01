# Characters reference (Look v4)

A character is a flat drawing on a card that **always shows its front and turns to face the lens**. Life comes from the
face (values that blend), the arms (poses that blend) and the card itself (squash, sway, hop). The drawn style is
unchanged: bean head, stick limbs, plum outline, no blush by default.

## An actor

`actorsAt(f, T, ctx)` returns a list of actors. The usual helper:

```js
const PF = (T, who, o, pos, extra = {}) => ({ key: who + JSON.stringify(o), draw: (p) => T.personFront(p, who, o), x: pos[0], y: pos[1], z: pos[2], ...extra });
```

| Actor field | Meaning |
|---|---|
| `x, y, z`, `s` | feet position, scale. On a raised surface give `y` AND `ground` the same height (a 17 cm sidewalk: `y: 0.17, ground: 0.17`), or the card gets no contact pool |
| `key`, `draw` | the drawing and its cache key. Same key = same texture, no redraw |
| `turn` | leave out = faces the lens. `{ az, max }` = may turn at most `max` degrees from the compass direction `az` it faces (seated, lying or prop-bound actors). Past the limit, switch to `personBack` in the story |
| `yaw`, `roll`, `flip` | extra turn, roll about the soles (sway, lying down), mirror |
| `sq: [sx, sy]` | squash / stretch about the soles, free (no redraw). `squash(f, at, amt)` in motion.js |
| `shadow`, `blob`, `ground`, `alpha`, `tint`, `order`, `unlit` | as before |

Put continuous motion on the actor (`roll`, `y`, `sq`), not in the drawing options: every changed option is a redraw of a
texture up to 2400×4000.

## Faces (face.js)

A face is a set of numbers. The 26 named expressions (`neutral, stern, grin, laugh, whistle, nervous, shock, relief,
relief_open, dazed, pained, smile, smile_closed, lick, snore, stubborn, squint, worried, calm, blank, thinking, focused,
kind, yell, yawn, smug`) are presets of those numbers.

```js
const FACE = [[0, 'thinking'], [108, 'shock', { dur: 4 }], [150, 'worried', { dur: 6 }], [173, 'yell', { dur: 3 }]];
PF(T, 'worker', { seed: 5, blink: lidAt(f, 5), face: T.faceAt(f, FACE, 5), talk: q(TALK.worker?.[f] || 0, 1), turnK: -0.2 }, pos)
```

- `T.faceAt(f, track, seed)`: each change eases in over `dur` frames (default 4) with a 2-frame wind-up the other way and
  ~10 % overshoot on brows and mouth; between changes the eyes dart a little. Put the change frame 0-3 f before the word.
- `face:` also takes a name, or values: `{ base: 'thinking', bUpR: 5, bInR: -2 }` (one brow up).
- `T.faceMix(a, b, t)` blends two faces by hand.
- `blink` (0 / 0.5 / 1 from `lidAt`) closes the eyes on top of any face. `talk` 0..1 opens the mouth with the voice.
- `turnK` −1..1 slides the features round the head (far eye smaller, a nose tick past 0.5). **Negative = toward screen
  left, positive = screen right** (the same for the gaze `gx`). Use it for a look toward something and to lead an orbit by
  ±0.25. It does not turn the body. To keep the eyes on a fixed thing while the lens orbits, drive `turnK` / `gx` from the
  camera azimuth in the story.
- Per character: `eyes: 'white'` in the cast entry gives white eyes with pupils, so gaze reads in wide shots.

| Values | Range | Notes |
|---|---|---|
| `eOpen` | 0..1 | 1 round dot, 0.5 lidded, 0.22 slit, 0 shut |
| `eLid`, `eArc`, `eWhite`, `eSize`, `eSq`, `eSpiral` | | flat upper lid, curve of a shut eye (1 = happy), shock whites, size, squeezed, dazed |
| `gx`, `gy` | −1..1 | gaze (`gx` < 0 = screen left, `gy` < 0 = up) |
| `bIn`, `bOut`, `bUp`, `bArch` | design units | inner / outer brow end (+ = down), raise, arch |
| `mW`, `mOpen`, `mCurve`, `mRound`, `mTeeth`, `mSkew` | | half width, opening 0..1, frown −1 .. smile 1, o-shape, teeth, smirk side |
| `sweat`, `tear`, `blush`, `anger`, `gloom`, `shock` | 0..1 | marks, off by default |

Add `L` or `R` to an eye or brow value for one side only (`eOpenR: 0.2`). Without `face` (or `rig: true`) the old table
face is drawn exactly as in v3.

## Lips

`python lines2js.py src/lines.json vo/voice.wav web` writes `mouth.js` with `MOUTH` (whole voice) and
`TALK = { who: [0..1 per frame] }`, one track per speaker: open only while that character's own line plays, shut between
syllables. The narrator moves nobody's lips. Give every on-screen speaker a `who` in the script.

## Arms and body

- Named poses: `hang, point, up, wave, hip, belly, cheek, cross, papers, watch, out, outLow, collar, hold, stitch, type,
  chin, rest`.
- Blending: `L` / `R` take `{ a, b, k }`; `poseAt(f, [[0, 'hang'], [171, 'out', { dur: 5 }]])` returns it for you (the hand
  swings out on a small arc and overshoots). `{ to: [x, y] }` = a hand target in head-widths from the chest centre / chin.
- `gesture('nod' | 'shrug' | 'point' | 'wave' | 'facepalm' | 'leanIn', f, at)` → `{ o, a }`: spread `o` into the drawing
  options and `a` into the actor.
- Walk: `step` 0..1 lifts the feet; the arms swing against the legs by themselves (`swing` overrides).
- `sit`, `tilt`, `headTilt`, `bob`, `look` as before.

## Acting rules

- A reaction lands 0-3 frames before its word; a blink covers every expression change, except a startle: the eyes stay
  open across a shock (`blink: 0` for about a second), or the blink eats the reaction.
- Startle: `sq: squash(f, at, -0.022, 12)` in a close-up, up to `-0.06` in a wide shot (stretch first) + a face change the
  same frame. More than 3 % on a close card reads as a pop.
- A held card may sway a little: `roll: q(0.012 * Math.sin(f * 0.09), 3)` on the actor (free, no redraw). No other idle loops.
- Landing / impact: `squash(f, at, 0.06)`.
- Never hold a face longer than ~2.5 s without a blink, a gaze dart or a small brow move (`faceAt` does the darts).
- Extras: share drawings (same key), no face tracks.

## The modern cast (`kit/example/modern/cast.js`, `CAST`)

| Key | Who |
|---|---|
| `worker` | refuse collector: green overalls, orange vest with bands, gloves, face mask under the chin |
| `resident`, `pusher`, `friend` (stout), `cow1`, `cow2` (glasses), `cow3` (dress) | everyday adults in tees and shirts: neighbours, co-workers, extras |
| `prof` (glasses), `student`, `student2` (dress) | school / university |
| `doc`, `doc2` (moustache), `patientGown` | hospital: white coats with stethoscope, a patient in a gown |
| `reo`, `reoPJ`, `reoBurnt`, `reoBeard`, `boss` (stout, moustache, glasses) | office worker Reo (mustard shirt) in four states, and his boss |
| `min` | young woman, black bob with blunt bangs, one silver hoop, oversized mustard tee, grey shorts, **barefoot** (dream series: she is in bed). Outdoors give her shoes: after the `CAST` object add `CAST.minOut = { ...CAST.min, shoes: '#2a2220' };` |
| `guard` | sleepy doorman in a dark blue uniform and cap |

A new person = one more `CAST` entry (colours + flags such as `tee`, `collar`, `glasses`, `stout`, `dress`, `bob`), then
rebuild `toon.js` and render a `cast_sheet.mjs` sheet. The Roman cast (`roman.js`) is used when the project has no `cast.js`.

## Sharpness

Card textures follow what the lens sees: the canvas height is the first of 300 / 500 / 750 / 1000 / 1500 / 2000 / 3000 /
4000 px at or above 0.6 × the card's projected height in internal pixels. A close-up gets a 2400×4000 drawing (about 90 MB
while in use; the pool keeps 320 MB, `window.CARD_MB`). Edges are anti-aliased by alpha to coverage.

## Check sheets (no 3D needed)

`node cast_sheet.mjs spec.json out.png`, spec =
`{ cols, cell: [w, h], crop: [x0, y0, x1, y1], items: [[who, options, label], …] }` (crop in the 600×1000 design card; a head
is about `[150, 235, 450, 535]`). `options.faceTrack = { f, track }` draws one frame of a face timeline. Make three before a
new character goes into a film: every expression it uses, a tween strip across its biggest change, `turnK` −1 … 1.
