# Worked example: the garbage-truck scene (14 s, 5 shots, English voice, Look v4)

The owner's verdict on this scene (16 Nov 2026): "this is very good", with one fault: "there are missing background". The
copy in this folder has that fault fixed (both street ends closed, a far layer of towers). Use it as the pattern for a
modern story: copy it, check that it renders, then replace the script, the set and the story piece by piece.

## Run it

```bash
python <skill>/kit/tools/new_project.py ~/shorts/<slug> --from <skill>/kit/example/truck
cd ~/shorts/<slug>
ANGLE=d3d11 node stage.mjs                                  # the stage check: sheets in stills/stage, must pass
ANGLE=d3d11 node stills.mjs stills/a auto                   # one labelled still per shot
ANGLE=d3d11 RESUME=1 timeout 280 node render.mjs frames "0-424"     # ~0.4-0.5 s/frame; repeat until 425 frames
python audio.py && python mix.py vo/voice.wav music.wav sfx.wav 14.18 --sfx events
node shots.mjs && bash finish.sh "truck"                    # out/truck.mp4, -14 LUFS
python short_qa.py out/truck.mp4 out/qa work/shots.json     # expect: black [] white [] frozen [] POPS []
```
**Making it your own story.** Keep `cast.js`, `layout.js` (emptied), `world.js`, `story.js` as the skeleton. Replace
`street.js` / `truck.js` with your own place files (one per place, each under ~150 lines), the lines in `script.json`, and
the cue frames in `audio.py`. A silent picture test needs no voice: delete the `TALK` import and the `talk:` option.

A new voice: edit `script.json`, `python tts_en.py script.json` (Thai: the chonimate tools), then
`python lines2js.py src/lines.json vo/voice.wav web`, then re-time `story.js` and `audio.py` to the new `src/lines.json`.

## Files

| File | What it holds | When you write a new story |
|---|---|---|
| `script.json`, `src/lines.json`, `vo/voice.wav` | voices and lines; the timed lines (the clock); the voice | new script → new clock |
| `web/layout.js` | every position in metres (truck, worker, lamp posts, the X-ray stage at x 600) | **write first**: the stage map's positions |
| `web/street.js` | the street set: road, two shop rows, **a cross row at each end**, **far towers**, lamps, poles, bins, trees, particles | one file per place, same shape |
| `web/truck.js` | the hero prop with moving parts (`set({ phi, s, lift, beacon … })`) and its X-ray twin | hero props get pivots driven by 0..1 values |
| `web/world.js` | `build(K)` puts the sets together; `state(S, f, K, W)` applies `worldAt(f)`; `probe` for reflections | keep it this small |
| `web/story.js` | `SHOTS`, light presets with `lamps`, `worldAt`, `camAt`, `dofAt`, `actorsAt`, `capsAt`, `filmAt` | the film itself |
| `web/cast.js` | the modern cast with the face rig (same file as `kit/example/modern/cast.js`) | add a `CAST` entry |
| `audio.py`, `work/cues.md` | score + 37 timed SFX cues, written to frames of `story.js` | after the picture is locked |

## The shot pattern (each shot shows one part of the owner's 2.5D definition)

| Shot | Frames | Camera | Shows | Numbers that worked |
|---|---|---|---|---|
| `orbit` (hook) | 0-81 | `orbitRun` 68° round the worker, az 208 → 140, r 4.6 → 4.0, fov 42 | the lens goes round him, the card keeps facing it; lamp shadow, glowing button and beacon | DOF `cinf 9`, focus on the head; roll −1.5° → 1° |
| `blade` | 82-131 | arc round the hopper over his shoulder (`personBack`), `side 0.5 → 0.62` | the sentence "it gets crushed" is SHOWN | impact kick 2.4 on the crush frame; bags flatten with the blade |
| `face` | 132-209 | arc + push, az 198 → 178, r 2.3 → 1.95, fov 38 | acting: shock → worried → the spoken line with lip-sync, arm out | `faceAt` track, `dur` 3-6 f; shout = `{ base: 'yell', mOpen: 0.08 }` + `talk`; squash −0.022 |
| `xray` | 210-330 | 44° arc round the mechanism, r 8.6 → 7.6 | the number as an object: LED counter 0 → 36.0 t | counter climbs over 56 f, caption 6 f before the word |
| `dawn` (payoff) | 331-424 | `crane` up 1.7 m, look point rises 55 % | light change, long sun shadows, truck leaves, wave | sunrise preset `el 7`, `actorShadow`, crossfade 10 f |

Why it reads well: frame 0 is already the hook picture; every sentence is shown literally; one camera idea per shot; the
light tells the time (night → X-ray blue → dawn); the last word lands on the last pose.

## Numbers worth copying

- **Night that is not flat:** `lit [0.5, 0.58, 0.95]`, `shade [0.2, 0.22, 0.46]`, one `spot` street lamp `I 58` with `shadow: true` aimed just
  past the character, a second spot `I 70` further away, a `point` work light `I 3.5`, a blinking amber `point` driven by the
  world state. Lit windows and signs are `emissive` (they glow). Brighter lamps than these burn the white truck out.
- **Faces:** change 2-4 f before the word; suppress the blink across a shock (`blink: 0` for ~35 f); lead a look with
  `turnK` −0.25 … −0.35; a shout keeps the mouth almost shut in the drawing and lets `talk` open it.
- **Squash:** ≤ 3 % on a card in close-up, and it ramps in over 3 f (`squash(f, at, -0.022, 12)`); 5 % in one frame reads as a pop.
- **Text:** calm `soft` captions, one idea each, y 1400-1560 under the face or y 430 over a low subject; the `ai` chip on every frame.
- **Film:** `grain 0.006-0.008`, `vig 0.2-0.3`, no chromatic fringe.
- **Sound:** two beds (engine idle, street air), a whoosh on every camera move, one hit on the crush, a ding on the number,
  music that changes with the place and thins out under the last line.

## Its stage map (the model for `work/STAGE.md`, SKILL 4.3)

| shot | subject at (x, z) | lens looks toward | near | middle | far | closed by |
|---|---|---|---|---|---|---|
| orbit | worker (1.75, 5.3) | 28° → 320° | bin, bags, cone | truck, east then west shop row | north cross row, towers | cross row at z −38.6 |
| blade | hopper (−0.4, 3.7) | 346° → 324° | the worker's back | truck body, west row | north cross row | the truck fills the frame |
| face | worker | 18° → 358° | — (close-up: his vest) | truck rear, east row | north cross row, towers | cross row |
| xray | X-ray truck (599.6, 2.3) | 332° → 288° | hydraulic arms | the machine, LED board | dark studio (fog) | the machine fills the width |
| dawn | worker, truck driving north | 345°, rising | lamp post | both rows, car, trees | north cross row + low towers, 10-15 % sky | cross row at z −38.6 |

`node stage.mjs` on this folder: every shot `ok` (nothing 0-15 % on the street, open width 0-2 %).

## Mistakes already made here (do not repeat)

| What the picture showed | Cause | Fix |
|---|---|---|
| Empty horizon behind the worker in the orbit, the close-up and the dawn shot | the street had two rows and open ends; the set was dressed for the first camera only | stage map first; cross rows at both ends, far towers; `stage.mjs` gate |
| The whole road in shade at sunrise after closing the street | the new end row cast a 40 m shadow | far pieces in their own `Batch`, `build(g, { cast: false })` |
| No sky left at dawn | far towers too tall | towers behind the end 11-16 m, behind the sides 12-18 m: keep 10-25 % sky |
| Noisy dark areas, 74 MB for 14 s | film grain applied in linear light (engine bug, fixed) | check a 1:1 crop of the darkest area after any film change |
| "It gets crushed" was spoken over a face | the sentence had no picture of its own | one shot per sentence that names an action |
| QA "POPS" at the shout | 5 % squash in one frame | 3-frame attack, ≤ 3 % |
| Blink landed on the shock | automatic blink | `blink: 0` across the reaction |
| White truck burnt out at night | lamp intensities too high for a white body | the values above |
| Dashed ink round the shop windows | window frames flush with their openings (coplanar) | frame 1 cm larger than the opening and 4 cm proud of the reveal |
| Dust looked like snow | too many, too big, too bright | `n 70, size 0.008, alpha 0.26` |
| Caption over the face / over the counter | default y | place text per shot, look at the still |
