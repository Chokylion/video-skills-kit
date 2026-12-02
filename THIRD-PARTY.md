# Third-party tools

The skills `deck-film`, `3d-explainer`, `skill-router` and `cartoon-audio-short`, the film source and `examples/mh-diorama` are the owner's. They stand on other people's work, listed here. Nothing below is copied into this kit unless the table says so; `setup.sh` fetches the libraries from their own repositories at the versions that made the film.

## Downloaded by `setup.sh`

| What | Made by | Licence | Version used |
|---|---|---|---|
| **lemo-opuscar**: film library (frame renderer, stills, reading-time check, Kokoro voice, sampler, mixer tools) | Lemo Lab | MIT | commit [`bebbbe1`](https://github.com/lemomo-ai/lemo-opuscar/commit/bebbbe1aa92a3cb4bb6f83500e61b23a17d1aa00) |
| **OpenMontage**: directing guides `skills/meta/voice-performance-director.md`, `skills/meta/reviewer.md`, `skills/creative/sound-design.md` | calesthio | AGPL-3.0 | commit [`195eab2`](https://github.com/calesthio/OpenMontage/commit/195eab24478dc9363326aec437aefc3701635ddf) |
| **diorama**: playbook and code kit for pixel-art dioramas in three.js (skill v3.8.0) | Nehal Kanak (sloemo01) | MIT | commit [`37739e8`](https://github.com/sloemo01/diorama/commit/37739e804f67f4bcb445da635e6bedb060c704c6) |

An existing clone is never changed. To try the newest version of one: `git -C ~/lemo-opuscar fetch --depth 1 origin main && git -C ~/lemo-opuscar checkout FETCH_HEAD` (the same for `~/OpenMontage` and `~/diorama`).

Engines that lemo-opuscar installs: three.js (MIT), Kokoro TTS (Apache-2.0), faster-whisper (MIT), VCSL samples (CC0), Playwright (Apache-2.0). You install ffmpeg (LGPL/GPL) yourself.

## Code in this kit that derives from them

| Where | From | Licence note |
|---|---|---|
| `skills/deck-film/example/src/engine/`, `examples/mh-diorama/src/` | the diorama kit's templates, adapted | MIT; the notice is kept next to the code as `LICENSE-diorama-kit` |
| `skills/cartoon-audio-short/references/reference-study/` | the written reports of the reference study of [claude-animated-shorts](https://github.com/mromidev/claude-animated-shorts) by Mr omi (its frames and contact sheets are not copied) | MIT; notice kept as `LICENSE-claude-animated-shorts` |
| `skills/cartoon-audio-short/kit/vendor/three.module.js` | three.js | MIT |
| `skills/3d-explainer/example/fonts/` | Inter, JetBrains Mono | SIL OFL 1.1; licence texts next to them |
| `skills/deck-film/example/fonts/` | Barlow (Regular, Medium, SemiBold, Bold) by The Barlow Project Authors | SIL OFL 1.1; `OFL-barlow.txt` next to them |

## Used, not included: get them yourself

| What | Why it is not here | How to get it |
|---|---|---|
| **superpowers** (brainstorming, writing-plans, verification-before-completion, systematic-debugging) by Jesse Vincent, MIT | a Claude Code plugin with its own updates | in Claude Code: `/plugin install superpowers@claude-plugins-official` · https://github.com/obra/superpowers |
| **pptx skill** by Anthropic | "All rights reserved" | it comes with Claude; without it, read a .pptx as a zip or with python-pptx |
| **claude-animated-shorts** (`cartoon-3d-short`) by Mr omi, MIT | public already; the 2.5D skill in this kit grew out of it | `git clone https://github.com/mromidev/claude-animated-shorts ~/.claude/skills/cartoon-3d-short` (commit `e3b817b` is the one on the owner's PC) |
| **chonimate** (the owner's Thai 2D story-reel toolkit) | kept in his private repository | ask the owner for access to `Chokylion/chonimate` |
| **remotion-motion-graphics** skill | origin and licence unknown, so it is not passed on | — |

## Inside the film
Credits of the film itself (voice, samples, engine) are in [`skills/deck-film/example/CREDITS`](skills/deck-film/example/CREDITS).
