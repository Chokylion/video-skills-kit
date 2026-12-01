---
name: cartoon-audio-short
description: Make a vertical animated cartoon short in the "2.5D" style (the user's name for it) — flat cartoon characters that always face the lens, in an inked, lit three.js 3D world the camera moves around (orbits, arcs, cranes), with smooth light and glow, faces that act, and a sharp 1080x1920 picture. Offers 10 ideas, writes the script, voices it (the user's recording, Thai TTS via the chonimate voice tools, or English TTS) and delivers a finished MP4 with designed on-screen text, music and SFX at half the voice level. Also builds long (2-3 min) Thai science / explainer videos from a user-supplied scene script (cutaways, X-ray views, maps, number callouts, safe framing of dangerous topics). Use for any "2.5D" video, cartoon short, animated story video, animated explainer, or a request for the camera to slide / orbit around a character.
---

# Cartoon short (2.5D): idea → script → voice → finished MP4

## What "2.5D" means (the owner's definition, 16 Nov 2026)

"The camera can slide from north to east while the character turns along with the camera … always face the camera, with
smooth glare, lighting and better face expression with higher resolution." Every 2.5D video must show all five:

1. **The camera moves round the character** (orbit, arc, crane, truck), not only toward it.
2. **The character is a flat card that always shows its front and turns with the lens**, with no pops.
3. **Light is smooth**: it slides across the character and the set as the camera moves; glow never blinks.
4. **Faces act**: expressions blend, eyes and brows move, lips follow the speaker.
5. **The picture is sharp**: crisp ink, crisp faces in close-up, detailed props. Output 1080×1920, 30 fps, as long as the voice.

The world keeps the **cartoon ink look** (black ink outlines, two-tone colour, plum card outlines). The owner chose this over
a soft realistic look: no SSAO, no HDRI lighting, no photographic mode, and no side or three-quarter body drawings.

## The kit (Look v4, 2026-11-16)

`kit/` is read-only: three r160 ES modules rendered frame by frame in one Playwright Chromium page (never Remotion).
Proven on "The Soldier Who Never Left" (`kit/example/soldier/`), "เศษกระจกที่หมอหาไม่เจอ EP1" (`kit/example/glass/`), the
dream series (`~/shorts/dream-ep01`) and the v4 proof scene.

**Start from the worked example.** `kit/example/truck/` is that proof scene (14 s, 5 shots, English voice; the owner:
"this is very good"). Read `kit/example/truck/README.md` first: it maps every file, gives the numbers that worked and the
mistakes already made. A new modern story starts as a copy of it:
`python <skill>/kit/tools/new_project.py ~/shorts/<slug> --from <skill>/kit/example/truck`, then replace its story, set and
script piece by piece while the stills keep rendering.

| Read this | When |
|---|---|
| `kit/example/truck/README.md` | **first**: the worked example to copy (file map, shot pattern, numbers, mistakes) |
| `references/shot-library.md` | planning shots: every shot type as a recipe; §5 = orbit / arc / crane / lamp-shadow recipes |
| `references/lighting.md` | light presets, lamps, glow, shadows, reflections, mood recipes |
| `references/characters.md` | actors, the face rig, lips, arm poses, acting rules, check sheets |
| `references/models.md` | geometry kit, prop catalog, real models (GLB / Blender), set-dressing rules, living sets |
| `references/engine.md` | passes, picture size, every `#off=` switch, measured costs, gotchas, captions, flicker check, export |
| `references/combine.md` | what was taken from lemo-opuscar, chonimate, cartoon-3d-short; licences; what must not be taken |
| `references/look-spec.md` | the measured reference numbers (and the v4 house overrides at its top) |
| `references/port-plan.md` | history and costs of every ported item |

## This PC (Windows, ~5 GB free RAM, C: nearly full — read before rendering)

- New project: `python <skill>/kit/tools/new_project.py ~/shorts/<slug> [--from <existing project>]`. The engine always
  comes from the kit; `--from` brings the other project's own modules (story, cast, world, layout, set files), script and
  voice. Without `--from` you get the Roman soldier example. The modern cast with the v4 face rig is
  `kit/example/modern/cast.js` (the truck example already carries it). After any cast edit:
  `cat web/toonbase.js web/face.js web/cast.js > web/toon.js`.
- Writing code: keep each new file under ~150 lines per write (one huge file has timed out and lost an hour); split a set
  into `layout.js` (positions), one file per place, and `world.js`. Engine files have very long lines: change them with
  `node rep.mjs <file> <patch.txt>` (blocks `@@@OLD` / `@@@NEW` / `@@@END`), never with `sed`. Never end a replacement
  with a `//` comment when the old text stood in the middle of a line: the rest of that line becomes a comment (this
  silently removed a floor once). Number checks in Node: write a small `work/chk.mjs` that imports `../web/layout.js`.
- Render with ONE page, on the Intel GPU: `ANGLE=d3d11 RESUME=1 timeout 280 node render.mjs frames "a-b"` in chunks
  (~0.4-1.0 s/frame: wide shots ~0.45, close-ups with DOF ~0.75, orbits ~1.0). Never two renders, two pages, or Whisper
  during a render. `RESUME=1` skips frames already on disk.
- Memory: Chromium ~2.0 GB at the default quality. If a render is killed: `HASH='#rs=1.5&ssj=2'` (1.7 GB), then
  `HASH='#rs=1.5'`. Bigger masters for one episode: `HASH='#res=1440'` or `'#res=2160'` (frames and time grow with pixels).
- **Disk:** frames are ~1.2 MB each (a 2-minute episode ≈ 4 GB). Check `df -h ~` before a long render; need ≥ 2× the
  frames of the episode. Never delete with wildcards and never without the owner naming the folder.
- Python: any venv with numpy, Pillow, edge-tts and truststore (on the owner's PC: the chonimate venv;
  **no scipy**). Text on images: render it in Chromium (`stills.mjs`, `cast_sheet.mjs`); Pillow drops stacked Thai marks.
- Voice without a recording. Thai: chonimate (`script.md` → `chono voice` → `chono check` → `chono splice`; the owner's
  rule "woman use 4, man use 6": Premwadee FUN / Niwat EXCITED). English or any other Edge voice:
  `python tts_en.py script.json` (chono's check is Thai-only). Both write `vo/voice.wav` + `src/lines.json`, the exact clock.
  Then `python lines2js.py src/lines.json vo/voice.wav web` → `lines.js` (subtitles) + `mouth.js` (`MOUTH`, `TALK` per speaker).
- Network: Node `fetch` works; curl and plain Python TLS do not. No web search here.

## Look references (study only — never publish, upload or copy shots)

`references/reference-study/` holds the reference repo's measured reports (MIT); its 38 frames and 20 contact sheets are in the reference repo itself, see the README there. Use them
only to compare our stills side by side (`sbs_sheet.py`), never in a delivered video. What made the reference feel alive
still holds: every hold creeps, reactions land 0-3 f before the word, blinks every 0.5-2.3 s, crisp shadows, contact pools,
faces ≥ .86 value, violet-blue shade (never grey or brown), glow only on things that emit light.

## Rules

- Stories, characters and shots are always original. Never recreate another creator's video shot for shot; never say the
  reference channel's name.
- No real, named living people as characters, no brand mascots or logos, generic vehicles and machines only.
- **Always open with a question or a hook line** in the first sentence (the owner asked for it "always").
- **No blank backgrounds** (the owner, 16 Nov 2026: "think where you are going to place the character and generate the map
  that way, so it is not blank"). The set is built from where the characters stand and where each lens looks (4.3), and
  `node stage.mjs` must pass before any frame is rendered.
- **On-screen text is designed, not a subtitle dump.** Font Mitr. Calm kinds (`soft`, `chip`, `ai`) are the default; comic
  kinds (`word`, `box`, `tag`, `pill`) for comedy only. Every key number, name and punchline gets designed text inside
  y 150-1650 and off faces; the biggest numbers also become objects in the world. Details: `engine.md` → Captions.
- Never edit or re-time the voice. The picture is timed to it.
- **Audio:** music at 50 % of the voice (−6 dB), every SFX event ≤ −6 LU vs the voice, no ducking, one linear gain + a
  true-peak limiter on the mix. Always `mix.py` and `master.py`, never by hand.
- Facts presented as true come from the owner's script or a cited source; a legend is framed as a legend. "AI-generated"
  label on every frame when the owner asks for it (`ai` caption kind).
- **Fix forward:** feedback on a finished episode improves the next ones. Never re-render a published episode.
- **Publishing:** ask the owner where a finished episode goes. Never publish or deploy without being asked.
  Tests and proof scenes are not episodes: send them to the owner.
- Keep the owner informed with a task list. Send a stills sheet before the long render.

## Stage 1: Intake (always first)

If an audio file is attached, go to Stage 4 (use a supplied script for the timing). A scene script for a long explainer →
Stage 5. Otherwise ask one question: **"Where are you starting from?"**
- **Voiceover ready** → ask for the file (and the script text if they have it) → Stage 4.
- **I have a script, need the voiceover** → tighten it per Stage 3 if needed, voice it (see This PC), → Stage 4.
- **Need ideas and a script** → Stage 2.
Ask the target length if unknown: 20-30 s by default, 45-70 s allowed, 2-3 min explainers use Stage 5.

## Stage 2: 10 video ideas

Exactly 10 numbered ideas in one reply; the owner answers with a number or "more". Each: **title** (5-8 words), **hook
line** (the first spoken sentence: a question, or a paradox stated as fact), **the twist** in one line, **why it animates
well** (2-3 big visual moments, at least one that wants the camera to go round something), **true or legend**.
A good idea: one surprising story with a physical cause and effect you can show, an everyman, stakes that rise, a twist in
the last line, a setting buildable from props. Mix eras and themes. Nothing graphic, nothing political.

## Stage 3: Script

Narration only, about 3.7 words/s (Thai ~6-7 syllables/s): 20 s ≈ 75 words, 30 s ≈ 110, 60 s ≈ 220.
1. **Hook** (sentence 1, 10-16 words): a question ("ถ้าคุณ…จะ…?") or the absurd fact.
2. **Setting** in 1-2 lines, present tense, one concrete detail.
3. **Escalation**, 3-6 beats, each bigger; 1-2 exaggeration jokes.
4. **Snap / mystery beat** ("Wait, …?").
5. **"You see,"** → the real mechanism through an everyday analogy.
6. **Consequence**, then the **ironic payoff**: short, the last words of the video.
Sentences ~13 words, no unexplained jargon, numbers written as words. Give every on-screen speaker a `who`, so their lips
move. Write facts with their source at the top of `work/SCRIPT.md`. Reply with the script, word count, length and a
one-paragraph visual plan.

## Stage 4: Build the video

Work through without stopping; ask only if the timing cannot be resolved.

### 4.1 Timing
`src/lines.json` (chonimate or `tts_en.py`) is the clock. A recording: `python timing.py voice.mp3 script.txt --out work`.
Total frames = round(duration × 30). Never run Whisper during a render.

### 4.2 Shot plan (`work/PLAN.md` before code)
One row per shot: frames, words, set, light preset, **camera move** (recipe from shot-library), **lamps**, DOF, characters
with face track and poses, effects, SFX, designed text, and **what is behind the subject** (filled in from the stage map, 4.3).
- Frame 0 is already the hook image. Illustrate every sentence literally. Vary shot sizes.
- **Frame wide** (the owner, 17 Nov 2026, on a too-close episode: "ใกล้ไป zoom เยอะไป"). Framing number per shot:
  frac = 1.86 / (2·d·tan(fov/2)), d = lens → subject in metres. Default: full body with the room round it, frac 0.45-0.75
  (d ≈ 3.5-6 m at fov 40-46). Spoken lines: frac ≤ 1.0. At most 2 tighter shots per episode (frac ≤ 1.25, d ≥ 2 m) for the
  twist or punchline; never a face that fills the frame. Prop inserts keep their surroundings (lens ≥ 0.8 m). Push-ins
  change d by ≤ 15 %. Write frac in the PLAN.md row of every shot.
- **At least one orbit, arc or crane every 20-30 s** (shot-library R20-R23), and at least one in the first 5 s if the story
  allows. An orbit needs three depth layers, a locked subject, DOF, and a light that changes side during the move.
- Light for beats: day for normal, golden for decline or drama, night-blue for explanation, lamps for interiors. Place and
  time jumps get a 6-10 f crossfade; the hook may take a 4 f white flash.
- Small reframes glide 18-40 f; a move bigger than half a frame is either a cut or a planned orbit. Every hold creeps.
- The twist line gets a sting (music stops, low hit, push-in). The last shot's payoff lands on the final word.

### 4.3 Stage map first, then the world

**The set is built from the cameras, not the other way round.** A set dressed only for the first camera direction shows an
empty horizon the moment the lens orbits, turns for the reverse shot or cranes up. Write `work/STAGE.md` before `world.js`:

1. **Positions** (`web/layout.js`, metres, north = −z, east = +x): where every character stands, where every vehicle and
   hero prop stands, in every set.
2. **One row per shot** (all seven cells are required; "nothing" is not an answer):

   | shot | subject at (x, z) | lens looks toward, start → end | near (0-3 m) | middle (3-15 m) | far (15 m +) | the view is closed by |
   |---|---|---|---|---|---|---|
   | orbit | worker (1.75, 5.3) | 28° → 320° (NNE → NW) | bin, bags | truck, east shop row | cross row at the north end, towers | the cross row at z −38 |

   The lens looks toward `az + 180°` (an orbit from `az 208` to `az 140` sweeps 28° → 320°). A crane or a tilt-up also looks
   over the roofs: its far cell names what stands above them.
3. **Build what the table names, in every direction a lens sweeps**, then the rest:
   - **Close every axis.** A street, corridor, pool, tunnel or aisle a lens can look along ends in something at BOTH ends:
     a cross row of buildings (a T-junction), a bend, a wall, a gate, a parked vehicle. Never a road that runs to the horizon.
   - **Both sides.** A street has two rows; a room has four walls and a ceiling even if the first shot sees two.
   - **A far layer** outdoors: taller blocks, trees or hills behind the near rows, low enough to leave 10-25 % sky.
   - **Ground under everything**, wider than the far layer.
   Patterns and code: `models.md` → "Closing a set"; `kit/example/truck/web/street.js`.
4. **Gate:** `ANGLE=d3d11 node stage.mjs` → one sheet per shot in `stills/stage/` (the plan, north up, with the actors, the
   camera path and what the lens covers; the first / middle / last frame with every pixel that shows NOTHING in magenta).
   It fails a shot when nothing > 45 % of the picture, or > 25 % of its width has no set behind the subject, or the ground
   ends inside the picture (> 4 %, orange). It also prints `sky %` for the 10-25 % rule. Then:
   - **Read every sheet.** Magenta where the story wants a place = build there. Look at the plan: a lens wedge that runs
     off the set is the same fault seen from above.
   - Fix the set or the camera and run it again. Do not render frames while it fails.
   - A shot that is open on purpose (a sky reveal, an X-ray stage in a dark studio) says so in `SHOTS`:
     `{ id: 'reveal', ..., open: 'the sky is the subject' }`. The reason is printed on the sheet.
   - Run it again after every change to a camera or a set.

### 4.3b World (`web/world.js`: `build(K)`, `state(S, f, K, W)`, `ground`, optional `probe`, `ink`, `clouds`)
- **Props first.** Dress sets from `props.js` (`PROPS.bed(K, o)`, `lampPost`, `shutter`, `wheelieBin` …) and build new
  shapes from `geo.js` (`K.G.rbox`, `cushion`, `lathe`, `cyl`, `tube`, `cable`, `extrude`, `wall`). No bare box wider than
  0.3 m in a medium or close shot; walls have thickness and real openings. Rules and catalog: `models.md`.
- Static pieces go into a `B.Batch` (`B.bake(batch, prop)` moves a prop's plain meshes in and keeps its glowing, glass and
  moving parts). Sight lines: `B.sightLines(SHOTS, camAt)`.
- Lights that exist in the world: `emissive(hex, k)` bulbs / tubes / screens (they feed the glow), a matching lamp in the
  light preset, `B.lightPool` or `B.contact` decals. Metal and glass: `metal()`, `glass()`, plus `export const probe`.
- Life: `K.LIFE.wind(group)` on vegetation, `K.LIFE.particles(parent, { kind: 'dust' | 'rain' | 'snow' | 'leaves' | 'steam', box })`,
  `LIFE.spin`, `LIFE.swing`; clouds drift by themselves. Everything is a pure function of the frame.
- Set pieces (doors, lids, blades) are pivots driven by 0..1 values from `worldAt(f)`, eased and staggered.
- Light presets live in `story.js` (`LIGHTS`, `lightFor`): see `lighting.md`. Interiors: `export const INK = { concaveGain: 0 }`.
- A real model (hero prop only): `await loadGLB(K, url, { h })` from `glb.js`, CC0 only (`combine.md`).

### 4.4 Cast (`web/cast.js` → `web/toon.js`)
`personFront(p, key, opts)` on a 600×1000 design canvas, soles at y 975, card 2.25 m tall. Adults ~3.5 heads, stick limbs,
dot hands, plum ink. New characters = a `CAST` entry (+ small drawing code for a new feature); render a `cast_sheet.mjs`
sheet before using them. Faces, lips, poses, squash and the `turn` limit: `characters.md`. In short:
`face: T.faceAt(f, TRACK, seed)`, `talk: q(TALK.name?.[f] || 0, 1)`, `R: poseAt(f, POSES)`, actor `sq: squash(f, at)`.
Keep sway and bob on the actor (`roll`, `y`), never in the drawing options. An actor on a raised surface gets both
`y: 0.17, ground: 0.17` (a 17 cm sidewalk): the contact pool lies at `ground`, and a card more than 15 cm above it gets no
pool. `export const ground` in `world.js` is the default floor height (pools, stage check). Who is in the modern cast:
`characters.md`.

### 4.5 Motion (`web/motion.js`)
- Cameras: `camRun(keys, f)` with `dolly` / `zoom` / `pushK` for pushes, `orbitRun(f, f0, dur, centre, from, to)` and
  `orbit()` keys for moves round a subject, `crane`, `truck`, `follow`, `track` for multi-key paths, `applyKick(c, kickAt(f, KICKS))`.
- Characters never freeze: blinks (`lidAt`), gaze darts (in `faceAt`), a little `roll`. Actions: wind-up ~6 f → strike on
  the word → settle; `squash` on impacts and startles.
- Lens: DOF on ~1/3 of screen time and on every orbit (cInf CU 12-16, MS 9-12), focus on the eyes; wides sharp.

### 4.6 Look check (before the full render)
`ANGLE=d3d11 node stage.mjs` passes and every sheet in `stills/stage/` has been looked at (4.3). Then
`ANGLE=d3d11 node stills.mjs stills/a auto` (middle of every shot + first frame after each cut, with labels), and:
- every orbit: a still every 10 frames (`node render.mjs stills/orbit "a-b" 10`: a post or pillar near the lens path hides
  the subject for a few frames and three stills miss it) and a 12-frame face strip (render 12 consecutive frames with
  `render.mjs`, then `strip.py`, zoom ≥ 1): the card faces the lens, the lit side moves, no pop, no nearly frozen frames at
  either end of the move;
- every shot with lamps or flicker: a 12-frame strip; the glow fades, never blinks. Each lamp's glowing source is in frame
  at least once in the film (not in every shot: a reverse angle has its lamps behind the lens);
- one 1:1 crop of the closest face, and of the busiest ink in a shot without DOF (`crops.py` compares two folders that
  hold the same frame numbers, e.g. before and after a fix);
- an ink-only still of any new prop-heavy set: `HASH='#e' node render.mjs stills/ink "f1,f2"` (DOF still blurs it; pick a
  sharp shot): one clean outline per object, no dashed lines;
- old traps still apply (narrow vertical frame: half-width = d·tan(11.6°) at fov 40; foreground props nearer than 2 m;
  mirrored text; flags; night shots that read flat need pools and lit windows). Flicker rules: `engine.md`.
Send the stills sheet and the stage sheets to the owner with a one-line shot summary, then render.

### 4.7 Sound (`audio.py` → stems → `mix.py`)
`audio.py` builds `music.wav` (an original `music.Band` score that follows the sections and stops dead on the twist) and
`sfx.wav` (a cue list of `sfx.Cue`: whooshes on camera moves and crossfades, impacts on the words, beds per place) with the
numpy kit in `audio/`. Then `python mix.py vo/voice.wav music.wav sfx.wav <total_s> --sfx events` (prints music −6.0 dB and
the SFX loudness; read `work/levels.md`). Lock picture timing before making sound.

### 4.8 Render + finish
- Frames in chunks (see This PC). Then `bash finish.sh "Title"` **in the background**: −14 LUFS master, H.264 CRF 15, QA.
- Deep QA: `python short_qa.py out/<Title>.mp4 out/qa work/shots.json` (black, white, frozen spans, pops, loudness).
- Site copy and export numbers: `engine.md` → Export. Deliver the MP4 with a few lines on what each shot shows.

### 4.9 QA checklist (before delivery)
- **2.5D:** ≥ 1 orbit / arc / crane per 20-30 s; cards face the lens through every move; no light step, no card pop.
- **Background:** `stage.mjs` passes on the final cameras; no lens looks down an open axis; no bare horizon; outdoors
  10-25 % sky in the wide shots (`sky %` in its table; a wall-filling medium shot may have none); every `open:` shot has a
  reason the owner would accept.
- **Light:** every glow has a source; flicker fades; contact pool under every standing card, contact decal under furniture;
  shade violet-blue, heads ≥ .86 value; a lamp shadow keeps its whole silhouette.
- **Faces:** every expression change blended, 0-3 f before the word, and covered by a blink, except a startle: the eyes
  stay open across a shock (`blink: 0` for ~1 s). Speakers' lips move, the narrator moves nobody's; no face held > 2.5 s
  without a blink or a dart.
- **Sharp:** closest face and busiest ink crisp at 1:1; no chromatic fringe unless the mood asks; grain ≤ 0.012.
- **Models:** no bare box > 0.3 m in MS / CU; nothing coplanar; no dashed ink; ≥ 5 small props per interior.
- **Motion:** no static hold ≥ 4 f; kicks end within 7 f; swaps before the word.
- **Text:** designed, inside y 150-1650, never on a face, diegetic text readable.
- **Sound:** voice untouched; music −6 dB, SFX ≤ −6 LU; −14 LUFS, ≤ −1 dBTP.
- `short_qa.py` clean (or every flag explained). Then the CEO review loop and the brief report (`~/.claude/CLAUDE.md`).

## Stage 5: Long explainer (2-3 min) from a user-supplied Thai scene script

1. **Read the script into `work/SCENES.md`**: scene number, VO lines, the claim, the mechanism, every number with unit and
   source. Do not rewrite the owner's facts; flag anything that looks wrong and ask once.
2. **Scene → shots** (shot-library §3): 2-5 shots per scene; claim = character / action shot, mechanism = cutaway / X-ray /
   map / insert (use an arc round the mechanism, R26), number = callout. A place reset every 20-30 s; the story clock drives
   the light. Build sets as separate groups in one `world.js`, toggled per shot; every set gets its stage map rows (4.3)
   and passes `stage.mjs`, cutaway and X-ray stages included (give them a backdrop, or an `open:` reason).
3. **Number callouts**: every number gets designed text with its unit, 0-3 f before the spoken number, held ≥ 1.5 s. The
   3-4 most important also become world objects (an LED counter that ticks, giant digits, a stack of objects).
4. **Safety framing** (machines, crushing, fire, falls, deep water, chemicals): no gore, no injury, nobody inside a machine.
   Show danger through shadows, a red light, a countdown, a stopped mechanism, a sound cut off; then show the safe
   practice. Characters stay outside the hazard zone in every frame. Calm, factual tone.
5. **Sound**: `--sfx events`, beds per place, music sections that change with the places and stop under the most serious line.
6. **Render in chunks**, a stills sheet per act before the full render, `short_qa.py` after.
7. **"AI-generated" note** when the owner asks: the `ai` chip on every frame, plus sources on the end card if given.
