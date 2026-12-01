#!/usr/bin/env bash
# Encode frames + mix -> mp4, then QA.  bash finish.sh "Title"
# Master = ONE linear gain to -14 LUFS + a true-peak limiter (master.py: own BS.1770 meter, 4x oversampled TP, numpy only;
# ported from mromidev/claude-animated-shorts, MIT). Falls back to ffmpeg ebur128 gain + alimiter if python fails.
# No dynamic loudnorm, no compression, no ducking (the 50 % music / SFX ratio from mix.py stays exactly as mixed).
set -e; T="${1:-short}"; F="out/${T// /-}.mp4"; mkdir -p out
PY="${PY:-python3}"; [ -x "$HOME/.claude/skills/chonimate/.venv/Scripts/python.exe" ] && PY="$HOME/.claude/skills/chonimate/.venv/Scripts/python.exe"
if ! "$PY" master.py mix_raw.wav mix.wav --lufs -14 --tp -1.5; then
  echo "master.py failed -> ffmpeg linear gain + limiter"
  I=$(ffmpeg -hide_banner -i mix_raw.wav -af ebur128 -f null - 2>&1 | grep -E "^\s+I:" | tail -1 | awk '{print $2}')
  G=$(awk -v i="$I" 'BEGIN{printf "%.2f", -14 - i}'); echo "measured $I LUFS -> gain $G dB"
  ffmpeg -v error -y -i mix_raw.wav -af "volume=${G}dB,alimiter=limit=0.84:attack=2:release=60:level=disabled" -ar 48000 -ac 2 mix.wav
fi
ffmpeg -v error -y -framerate 30 -i frames/f%04d.jpg -i mix.wav -map 0:v:0 -map 1:a:0 -c:v libx264 -preset slow -crf 15 -profile:v high -x264-params aq-mode=3:deblock=-1,-1 -pix_fmt yuv420p -c:a aac -b:a 192k -shortest -movflags +faststart "$F"
ffprobe -v error -show_entries format=duration -show_entries stream=width,height,r_frame_rate -of compact "$F"
echo "--- QA (empty = no black/frozen spans)"; ffmpeg -i "$F" -vf "freezedetect=n=0.0005:d=0.4,blackdetect=d=0.05" -an -f null - 2>&1 | grep -E "freeze_start|freeze_dur|black_start" || true
ffmpeg -i "$F" -af ebur128=peak=true -f null - 2>&1 | grep -E "^\s+(I|Peak):" | tail -2
ffmpeg -v error -y -i "$F" -vf "fps=1,scale=180:-1,tile=15x7" -frames:v 1 out/qa_sheet.jpg; echo "$F"
echo "deeper QA: $PY short_qa.py \"$F\" out/qa work/shots.json   (every frame: black / white / frozen / pops, loudness, 2 s sheets)"
