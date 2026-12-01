# Video skills kit

Everything used to make the film **One Day of MH in Wafer Sort**, packed so another person, with an AI coding agent (Claude Code or GitHub Copilot), can continue the film or make a new one.

- The film: https://chokylion.github.io/mh-wafersort-video/
- ภาษาไทย เริ่มที่ [START-HERE-TH.md](START-HERE-TH.md)

## What is inside

| Path | What it is | Used for the MH film |
|---|---|---|
| [`skills/deck-film/`](skills/deck-film/) | **The main skill.** How to build, change and check a narrated project film from a slide deck. Its [`example/`](skills/deck-film/example/) is the complete source of the MH film (cut 6). | yes: written from this film |
| [`skills/3d-explainer/`](skills/3d-explainer/) | 3D explainer video of a physical item from a spec sheet (the IMI workstation video). The MH film reuses its setup and its checks. | yes: the starting point |
| [`skills/skill-router/`](skills/skill-router/) | Picks and chains skills for a task, then runs a review loop at the end. | yes: the working style |
| [`skills/cartoon-audio-short/`](skills/cartoon-audio-short/) | "2.5D" vertical cartoon shorts: flat characters in a lit 3D world, voice, music. | no: a different kind of video |
| [`examples/mh-diorama/`](examples/mh-diorama/) | Interactive pixel-diorama simulation of the lot flow. The film's 3D floor uses its engine. | yes: the 3D engine |
| [`setup.sh`](setup.sh) | One command: downloads the three libraries below at the tested versions and checks the tools and the font. | |
| [`HOW-THE-MH-FILM-WAS-MADE.md`](HOW-THE-MH-FILM-WAS-MADE.md) | Which skill and tool did which step. | |
| [`THIRD-PARTY.md`](THIRD-PARTY.md) | Other people's tools: licence, version, how to get them. | |

Libraries that `setup.sh` downloads (they are other people's work, so they are fetched from their own repositories, not copied here):

| Library | Role |
|---|---|
| [lemo-opuscar](https://github.com/lemomo-ai/lemo-opuscar) (MIT) | the film engine: frame renderer, stills, reading-time check, offline voice (Kokoro), sampler, subtitles |
| [OpenMontage](https://github.com/calesthio/OpenMontage) (AGPL-3.0) | directing guides: voice performance, sound design, reviewer |
| [diorama](https://github.com/sloemo01/diorama) (MIT) | the pixel-diorama playbook behind the 3D floor |

## Quick start

You need Git, Node 20+, ffmpeg and uv, and on Windows Git Bash. The font Barlow must be installed (Regular, Medium, SemiBold, Bold).

```sh
git clone https://github.com/Chokylion/video-skills-kit.git
cd video-skills-kit
sh setup.sh --check                       # what is missing?
sh setup.sh --film --skills claude        # about 2 GB, 10-20 min, once   (GitHub Copilot: --skills copilot)
```

That gives you:
- `~/lemo-opuscar` (the engine), `~/OpenMontage`, `~/diorama`;
- the film source in `~/lemo-opuscar/films/mh-wafersort`;
- the skills in `~/.claude/skills` (or `~/.copilot/skills`).

Then, in your agent, in the folder `~/lemo-opuscar`:

> Use the deck-film skill. Read its handover file for the MH film, then build the film once so we know the setup works.

One full build (`sh films/mh-wafersort/build.sh`) takes about 20 minutes on a laptop and ends with a report page, `films/mh-wafersort/out/report.html`.

With Claude Code, also install the superpowers plugin (design-before-building, plans, verification): `/plugin install superpowers@claude-plugins-official`.

## To continue the MH film
Read [`skills/deck-film/references/mh-film-handover.md`](skills/deck-film/references/mh-film-handover.md): where the film stands, the owner's rules, the open items and the next video that is proposed.

## What is not here, on purpose
- The slide deck, raw screenshots, the floor plan, data files and reference photos: company-internal. Ask the owner.
- The voice files and the finished videos: the build makes them again; the finished films are on the film's page.
- Skills that belong to others and have no licence to pass on (Anthropic's pptx skill), and the owner's private series toolkit (chonimate).

## Licence
No open-source licence has been chosen yet for the owner's own skills and film source: read them and learn from them, and ask the owner before reusing the film's content. Third-party parts keep their own licences: see [THIRD-PARTY.md](THIRD-PARTY.md).
