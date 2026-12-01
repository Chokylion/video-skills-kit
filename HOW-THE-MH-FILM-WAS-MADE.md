# How the MH film was made

*One Day of MH in Wafer Sort*: 4:58, English, 1080p. No AI video generator and no cloud service: every frame is drawn by code in a browser page, the voice is an offline model, and the music is written in a Python file. An AI coding agent (Claude Code) wrote and ran the code; the owner gave the brief, the deck, the corrections and every decision.

## Which skill and tool did which step

| Step | What did it | Whose |
|---|---|---|
| Decide how to work: route the task, one question at a time, review loop at the end | `skill-router` + the owner's working-style rules | owner (in this kit) |
| Agree on the design before building; plan mode for each cut | `superpowers:brainstorming` (Claude Code plugin) | Jesse Vincent, MIT |
| Read the slide deck (text, pictures, slide numbers) | Anthropic's `pptx` skill, python-pptx, PyMuPDF | Anthropic (not copied here) |
| First film with this engine, and the setup that works on Windows | `3d-explainer` | owner (in this kit) |
| Render frames, stills, sound cues, reading-time check, subtitles file | lemo-opuscar `core/render/` | Lemo Lab, MIT |
| Narration | Kokoro v1.0 `af_heart` through lemo-opuscar, offline | Apache-2.0 |
| Check that the voice says the script | faster-whisper reads the voice files and the finished film back | MIT |
| How the voice should perform, sound plan, review after each stage | OpenMontage `voice-performance-director`, `sound-design`, `reviewer` (guides only) | calesthio, AGPL-3.0 |
| The 3D floor: palette, dither, ink outline, toy-scale people | engine of `mh-diorama`, built with the diorama playbook | owner / Nehal Kanak, MIT |
| 2D infographics in the deck's look | `src/ui/kit.js` + `src/scenes/en/` (written for this film) | owner (in this kit) |
| Subtitles in the picture, cut at the pauses of each line | `tools/voice_en.py` + `ui.subtitle` | owner (in this kit) |
| Numbers, wording, privacy and subtitle audit | `tools/audit.mjs` against `FACTS.md` | owner (in this kit) |
| Backing track and foley | `mix.py` with VCSL samples (CC0) | owner (in this kit) |
| Loudness, join, finished-file checks, report page | `tools/mux.py`, `verify.py`, `subsheet.mjs`, `report.mjs`, ffmpeg | owner (in this kit) |
| Player page on GitHub | GitHub Pages + two web copies | owner |

All the film-specific know-how is now written down as one skill: [`skills/deck-film/`](skills/deck-film/).

## The order of work, each cut
1. The owner says what he wants (a brief, a list of points, or a marked-up screenshot).
2. The agent reads the film and the deck, re-runs the owner's own scripts on his data for every new number, and answers with the list of changes.
3. The owner says go.
4. Script → voice → timeline → scenes → checks without rendering → stills → render → sound → finished-file checks.
5. A report page with the two films, the table of checks and real frames. The owner decides by looking.
6. The film folder is copied to the delivery folder; the web copies and a release go to GitHub.

## What made it hold together
- **One source of time.** The narration file gives every line a start and an end; scenes, subtitles and sound cues all read those. Changing a sentence moves everything with it.
- **A build that refuses.** A number that is not in `FACTS.md`, a real ID, a subtitle over a picture, a text shown too briefly, a film over 5:00: each stops the build.
- **Small renders.** Eight segments, one browser at a time, resumable, on a laptop with integrated graphics.
- **The owner sees before it is called done.** Frames from the finished file, not from the working page.

## Six cuts in one line each
| Cut | What changed |
|---|---|
| v1 | Thai; data shown as 3D graphics. Verdict: hard to understand. |
| v2–v3 | All English; 2D graphics in the look of the deck; 3D kept for the plant and the lot walk-through; real screens in "how MH decide today". |
| 4 | Subtitles burned in; new scene "can the EWB stand alone?"; shorter ending. |
| 5, 5b | The product became one button and a 24-hour list in four bands; new scene "why MH withdraw a day ahead"; the threshold story removed. |
| 6 | Results shown band by band ("was the lot listed in time?"); the must rule explained. |
