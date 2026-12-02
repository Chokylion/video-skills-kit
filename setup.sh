#!/bin/sh
# One-time setup for this kit. The real script lives in the deck-film skill, so the skill also works on its own.
#   sh setup.sh --all        everything: libraries (about 2 GB), the MH film source, the skills for the agents on this PC
#   sh setup.sh --check      report what is installed; change nothing
exec sh "$(cd "$(dirname "$0")" && pwd)/skills/deck-film/scripts/setup.sh" "$@"
