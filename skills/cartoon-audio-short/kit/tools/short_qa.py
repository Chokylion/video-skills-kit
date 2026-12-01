# Frame-by-frame QA of a rendered vertical short. Ported from github.com/mromidev/claude-animated-shorts (MIT,
# templates/scripts/short_qa.py); reads OUR work/shots.json (node shots.mjs): shots, xfade windows, planned flashes / cuts.
# (every frame at 30 fps): specs, loudness, per-frame luma / saturation /
# motion, black-white-frozen-pop detection (ignoring planned flashes and crossfades), per-shot colour stats and 2 s
# contact sheets (60 frames each, frame numbers burned in for the reviewer only).
# Usage: python scripts/short_qa.py <video.mp4> <outdir> [shots.json]
#   shots.json: [{"id":1,"a":0,"b":130}, ...] plus optional {"flash":[130,134], "xfade":[[1131,1137], ...]}
import json, os, subprocess, sys
import numpy as np
from PIL import Image, ImageDraw

vid, out = sys.argv[1], sys.argv[2]
meta = json.load(open(sys.argv[3])) if len(sys.argv) > 3 else {}
shots = meta.get("shots", [])
planned = set()
fl = meta.get("flash", [])
fl = [fl] if fl and isinstance(fl[0], (int, float)) else fl
for a, b in meta.get("xfade", []) + meta.get("planned", []) + fl:
    planned.update(range(a - 1, b + 1))
for s in shots:
    planned.update((s["a"] - 1, s["a"]))
os.makedirs(out, exist_ok=True)
run = lambda *a: subprocess.run(a, capture_output=True, text=True)
R = []

pr = json.loads(run("ffprobe", "-v", "error", "-show_entries", "stream=codec_type,codec_name,width,height,r_frame_rate,nb_frames,sample_rate,channels:format=duration", "-of", "json", vid).stdout)
v = next(s for s in pr["streams"] if s["codec_type"] == "video")
au = [s for s in pr["streams"] if s["codec_type"] == "audio"]
R.append((f"SPECS {v['width']}x{v['height']} {v['r_frame_rate']} fps, {v.get('nb_frames')} frames, {float(pr['format']['duration']):.3f} s; audio: "
         + ", ".join(f"{s['codec_name']} {s['sample_rate']} Hz {s['channels']}ch" for s in au)) if au else "SPECS: NO AUDIO")
if au:
    e = run("ffmpeg", "-i", vid, "-map", "0:a:0", "-af", "ebur128=peak=true", "-f", "null", "-").stderr
    tail = e[e.rfind("Summary:"):]
    I = [l.strip() for l in tail.splitlines() if l.strip().startswith(("I:", "LRA:", "Peak:"))]
    R.append("LOUDNESS " + " | ".join(I))
    e = run("ffmpeg", "-i", vid, "-map", "0:a:0", "-af", "silencedetect=n=-45dB:d=0.3", "-f", "null", "-").stderr
    R.append("SILENCES " + ("; ".join(l.split("] ")[-1] for l in e.splitlines() if "silence_" in l) or "none"))

W, H = 180, 320
# streamed in chunks of 120 frames (the reference loaded every frame as float32: ~3.4 GB for a 2:45 video)
cw, ch = 108, 192
proc = subprocess.Popen(["ffmpeg", "-v", "error", "-i", vid, "-vf", f"scale={W}:{H}:flags=area", "-f", "rawvideo", "-pix_fmt", "rgb24", "-"], stdout=subprocess.PIPE)
FS = W * H * 3; acc = {k: [] for k in ("mean", "std", "p2", "p98", "sat")}; dl = []; prev = None; n = 0; sheet = None
while True:
    buf = proc.stdout.read(FS * 120)
    if not buf: break
    F = np.frombuffer(buf[: len(buf) // FS * FS], np.uint8).reshape(-1, H, W, 3)
    f32 = F.astype(np.float32) / 255
    L = (f32 @ np.array([0.2126, 0.7152, 0.0722], np.float32)).reshape(len(F), -1)
    mx, mn = f32.max(-1), f32.min(-1); sat = np.where(mx > 0.06, (mx - mn) / np.maximum(mx, 1e-6), 0).reshape(len(F), -1)
    acc["mean"].append(L.mean(1)); acc["std"].append(L.std(1)); acc["p2"].append(np.percentile(L, 2, 1)); acc["p98"].append(np.percentile(L, 98, 1)); acc["sat"].append(sat.mean(1))
    seq = F if prev is None else np.concatenate([prev[None], F])
    dl.append(np.abs(np.diff(seq.astype(np.int16), axis=0)).mean(axis=(1, 2, 3))); prev = F[-1]
    for j in range(len(F)):                                   # 2 s contact sheets, 10 x 6 frames, frame numbers burned in
        k = n + j
        if k % 60 == 0:
            if sheet is not None: sheet.save(os.path.join(out, f"sheet_{k - 60:04d}.jpg"), quality=85)
            sheet = Image.new("RGB", (cw * 10, ch * 6), "black"); dd = ImageDraw.Draw(sheet)
        x, y = (k % 60 % 10) * cw, (k % 60 // 10) * ch
        sheet.paste(Image.fromarray(F[j]).resize((cw, ch)), (x, y)); dd.rectangle([x, y, x + 34, y + 12], fill="black"); dd.text((x + 2, y + 1), str(k), fill="yellow")
    n += len(F)
proc.wait()
if sheet is not None: sheet.save(os.path.join(out, f"sheet_{(n - 1) // 60 * 60:04d}.jpg"), quality=85)
stats = {k: np.concatenate(v) for k, v in acc.items()}
diff = np.concatenate(dl)
med = np.array([np.median(diff[max(0, i - 8):i + 9]) for i in range(len(diff))])
pops = [i + 1 for i in range(len(diff)) if diff[i] > 3 * med[i] + 1.0 and (i + 1) not in planned]
black = [i for i in range(n) if stats["mean"][i] < 0.04]
white = [i for i in range(n) if stats["mean"][i] > 0.93 and i not in planned]
frozen, run_start = [], None
for i in range(len(diff)):
    if diff[i] < 0.02:
        run_start = i if run_start is None else run_start
    else:
        if run_start is not None and i - run_start >= 12: frozen.append((run_start, i))
        run_start = None
R.append(f"FRAMES {n}; black {black[:20]}; unplanned white {white[:20]}; frozen spans >=12f {frozen[:20]}")
R.append(f"POPS (unplanned frame-diff spikes > 3x local median): {pops[:40]}")
R.append(f"MOTION mean diff {diff.mean():.2f}; frames with diff<0.3 (held): {int((diff < 0.3).sum())} ({(diff < 0.3).mean() * 100:.0f}%)")

R.append("\nPER SHOT  (luma mean / std / p2 / p98 / saturation mean, medians over the shot)")
for s in shots or [{"id": 0, "a": 0, "b": n}]:
    a, b = s["a"], min(s["b"], n)
    if a >= b: continue
    R.append(f"  shot {s['id']:>2} f{a}-{b - 1}: " + " / ".join(f"{np.median(stats[k][a:b]):.3f}" for k in ("mean", "std", "p2", "p98", "sat")))
np.savez(os.path.join(out, "perframe.npz"), diff=diff, **stats)

open(os.path.join(out, "report.md"), "w", encoding="utf-8").write("\n".join(R) + "\n")
print("\n".join(R))
