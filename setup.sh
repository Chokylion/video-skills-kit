#!/bin/sh
# One-time setup for this kit. The real script lives in the deck-film skill, so the skill also works on its own.
#   sh setup.sh --check                    report what is installed; change nothing
#   sh setup.sh --film --skills claude     libraries + the MH film source + the skills for Claude Code (or: --skills copilot)
exec sh "$(cd "$(dirname "$0")" && pwd)/skills/deck-film/scripts/setup.sh" "$@"
