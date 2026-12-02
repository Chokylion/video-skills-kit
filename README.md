# Video skills kit

Everything used to make the film **One Day of MH in Wafer Sort**, packed so another person, with an AI coding agent (Claude Code or GitHub Copilot), can continue the film or make a new one.

The film: https://chokylion.github.io/mh-wafersort-video/

## Install: give this link to your AI agent

Open Claude Code or GitHub Copilot (agent mode) and paste one line:

> Install this kit and get me ready to work on the film: https://github.com/Chokylion/video-skills-kit

ภาษาไทย: เปิด Claude Code หรือ GitHub Copilot แล้ววางบรรทัดนี้

> ติดตั้งชุดนี้ให้หน่อย แล้วเตรียมให้พร้อมทำหนังต่อ: https://github.com/Chokylion/video-skills-kit

That is all. The agent follows the steps below (about 2 GB, 10–20 minutes, once). คู่มือภาษาไทย: [START-HERE-TH.md](START-HERE-TH.md)

## For the AI agent: install steps

You were given this repository's link. Do these steps yourself and ask the human only where a step says so. Talk to them in their language.

1. **Shell.** Use a POSIX shell for every command here: Git Bash on Windows (it comes with Git), any terminal on macOS or Linux. Not PowerShell or cmd.
2. **Tools.** Check `git --version`, `node -v` (20 or newer), `ffmpeg -version`, `uv --version`. Tell the human which are missing, then install only those:
   - Windows: `winget install -e --id Git.Git`, `winget install -e --id OpenJS.NodeJS.LTS`, `winget install -e --id Gyan.FFmpeg`, `winget install -e --id astral-sh.uv`
   - macOS: `brew install git node ffmpeg uv` · Linux: the package manager, and uv from https://docs.astral.sh/uv/

   A newly installed tool is not on `PATH` until the terminal and the agent's app are restarted. If you installed anything, ask the human to restart, then continue with step 3.
3. **Clone and install.** Two commands. The second takes 10–20 minutes and about 2 GB the first time: run it in the background and look at its output now and then.
   ```sh
   git clone https://github.com/Chokylion/video-skills-kit.git ~/video-skills-kit
   sh ~/video-skills-kit/setup.sh --all
   ```
   What it does: downloads the three libraries at the tested versions (`~/lemo-opuscar`, `~/OpenMontage`, `~/diorama`), installs their packages and the offline voice model, copies the film source to `~/lemo-opuscar/films/mh-wafersort`, and copies the skills to `~/.claude/skills` and `~/.copilot/skills` (whichever agent folder exists). A folder that already exists is never changed, so it is safe to run again after a failure.
4. **Check.** `sh ~/video-skills-kit/setup.sh --check` must show `✓` on every line. A `!` line says what is missing: fix it, run step 3 again. Windows problems and their fixes: [`skills/deck-film/references/gotchas.md`](skills/deck-film/references/gotchas.md).
5. **Read the skill.** `~/video-skills-kit/skills/deck-film/SKILL.md`, then `references/mh-film-handover.md` next to it. The agent's app lists a newly copied skill only after a restart; until then read the files directly.
6. **Prove it works.** From `~/lemo-opuscar`, one minute:
   ```sh
   node core/render/still.mjs films/mh-wafersort 12 245 --out films/mh-wafersort/out/look
   ```
   Look at the two pictures in `films/mh-wafersort/out/look/`: the 3D floor with "90+ min", and the results panel, both with a subtitle. The full film is `sh films/mh-wafersort/build.sh` (about 20 minutes, the laptop gets busy): ask the human before starting it. It ends with `films/mh-wafersort/out/report.html`.
7. **Report to the human**: what was installed and where, what the film is, and the open items from the handover. Then ask what they want to do.

While installing: never delete or overwrite a folder that already exists, never run two renders at once, and never stop a process you did not start.

By hand, without an agent, it is the same: the tools of step 2, then the two commands of step 3.

## What is inside

| Path | What it is | Used for the MH film |
|---|---|---|
| [`skills/deck-film/`](skills/deck-film/) | **The main skill.** How to build, change and check a narrated project film from a slide deck. Its [`example/`](skills/deck-film/example/) is the complete source of the MH film (cut 6), font included. | yes: written from this film |
| [`skills/3d-explainer/`](skills/3d-explainer/) | 3D explainer video of a physical item from a spec sheet (the IMI workstation video). The MH film reuses its setup and its checks. | yes: the starting point |
| [`skills/skill-router/`](skills/skill-router/) | Picks and chains skills for a task, then runs a review loop at the end. | yes: the working style |
| [`skills/cartoon-audio-short/`](skills/cartoon-audio-short/) | "2.5D" vertical cartoon shorts: flat characters in a lit 3D world, voice, music. | no: a different kind of video |
| [`examples/mh-diorama/`](examples/mh-diorama/) | Interactive pixel-diorama simulation of the lot flow. The film's 3D floor uses its engine. | yes: the 3D engine |
| [`setup.sh`](setup.sh) | One command, `--all`: the three libraries below at the tested versions, the film source, the skills. | |
| [`HOW-THE-MH-FILM-WAS-MADE.md`](HOW-THE-MH-FILM-WAS-MADE.md) | Which skill and tool did which step. | |
| [`THIRD-PARTY.md`](THIRD-PARTY.md) | Other people's tools: licence, version, how to get them. | |

Libraries that `setup.sh` downloads (they are other people's work, so they are fetched from their own repositories, not copied here):

| Library | Role |
|---|---|
| [lemo-opuscar](https://github.com/lemomo-ai/lemo-opuscar) (MIT) | the film engine: frame renderer, stills, reading-time check, offline voice (Kokoro), sampler, subtitles |
| [OpenMontage](https://github.com/calesthio/OpenMontage) (AGPL-3.0) | directing guides: voice performance, sound design, reviewer |
| [diorama](https://github.com/sloemo01/diorama) (MIT) | the pixel-diorama playbook behind the 3D floor |

With Claude Code, the superpowers plugin adds design-before-building, plans and verification: `/plugin install superpowers@claude-plugins-official`.

## To continue the MH film
Read [`skills/deck-film/references/mh-film-handover.md`](skills/deck-film/references/mh-film-handover.md): where the film stands, the owner's rules, the open items and the next video that is proposed.

## What is not here, on purpose
- The slide deck, raw screenshots, the floor plan, data files and reference photos: company-internal. Ask the owner.
- The voice files and the finished videos: the build makes them again; the finished films are on the film's page.
- Skills that belong to others and have no licence to pass on (Anthropic's pptx skill), and the owner's private series toolkit (chonimate).

## Licence
No open-source licence has been chosen yet for the owner's own skills and film source: read them and learn from them, and ask the owner before reusing the film's content. Third-party parts keep their own licences: see [THIRD-PARTY.md](THIRD-PARTY.md).
