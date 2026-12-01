"""Narration with Edge TTS in English (or any Edge voice) when there is no recording and chonimate's Thai-only checks do not
apply:   python tts_en.py script.json [project dir = .]
script.json = { "voices": { "narr": { "voice": "en-US-AndrewNeural", "rate": "+0%", "pitch": "+0Hz", "volume": "+0%" }, ... },
                "lines":  [ { "who": "narr", "text": "What happens to your trash?", "gap": 0.3, "th": "(optional subtitle)" }, ... ] }
gap = silence after the line in seconds. Writes vo/voice.wav (48 kHz mono, each clip trimmed, peak-normalised together) and
src/lines.json ({ total, lines: [{ th, en, who, clip, t, end }] }) = the clock for lines2js.py and audio/timeline.py.
Needs edge-tts + truststore (run it with the chonimate venv python), ffmpeg and network access to the Edge speech service."""
import json, sys, subprocess, pathlib, wave, numpy as np
spec = json.load(open(sys.argv[1], encoding='utf-8')); root = pathlib.Path(sys.argv[2] if len(sys.argv) > 2 else '.')
try:  # the OS certificate store (HTTPS behind TLS inspection on this PC; the edge-tts CLI fails without it)
    import truststore; truststore.inject_into_ssl()
except Exception: pass
import asyncio, edge_tts
(root / 'vo/_lines').mkdir(parents=True, exist_ok=True); (root / 'src').mkdir(exist_ok=True)
SR = 48000; clips = []
for i, l in enumerate(spec['lines']):
    v = spec['voices'][l.get('who', 'narr')]; mp3 = root / f'vo/_lines/l{i + 1:02d}.mp3'
    for attempt in range(4):   # the service sometimes returns nothing: retry, and never keep an empty file
        if mp3.exists() and mp3.stat().st_size > 2000: break
        try: asyncio.run(edge_tts.Communicate(l['text'], v['voice'], rate=v.get('rate', '+0%'), pitch=v.get('pitch', '+0Hz'), volume=v.get('volume', '+0%')).save(str(mp3)))
        except Exception as e: print(f'  line {i + 1}: {type(e).__name__}, retry {attempt + 1}')
    if not (mp3.exists() and mp3.stat().st_size > 2000): sys.exit(f'line {i + 1}: no audio from Edge TTS')
    raw = subprocess.run(['ffmpeg', '-v', 'error', '-i', str(mp3), '-f', 'f32le', '-ac', '1', '-ar', str(SR), '-'], check=True, capture_output=True).stdout
    x = np.frombuffer(raw, np.float32).copy(); env = np.abs(x); thr = max(0.012, 0.03 * env.max()); idx = np.nonzero(env > thr)[0]
    a, b = max(0, idx[0] - int(0.02 * SR)), min(len(x), idx[-1] + int(0.06 * SR)); x = x[a:b]
    x[:240] *= np.linspace(0, 1, 240); x[-480:] *= np.linspace(1, 0, 480); clips.append(x)
peak = max(float(np.abs(c).max()) for c in clips); out = []; lines = []; t = 0.02 * SR
out.append(np.zeros(int(t), np.float32))
for l, c in zip(spec['lines'], clips):
    lines.append({'th': l.get('th', l['text']), 'en': l['text'] if l.get('th') else '', 'who': l.get('who', 'narr'), 'clip': f'l{len(lines) + 1:02d}.mp3', 't': round(t / SR, 3), 'end': round((t + len(c)) / SR, 3)})
    out.append(c * (0.89 / peak)); gap = int(l.get('gap', 0.3) * SR); out.append(np.zeros(gap, np.float32)); t += len(c) + gap
y = np.concatenate(out); w = wave.open(str(root / 'vo/voice.wav'), 'wb'); w.setnchannels(1); w.setsampwidth(2); w.setframerate(SR); w.writeframes((np.clip(y, -1, 1) * 32767).astype(np.int16).tobytes()); w.close()
json.dump({'total': round(len(y) / SR, 2), 'lines': lines}, open(root / 'src/lines.json', 'w', encoding='utf-8'), ensure_ascii=False, indent=1)
print(f'vo/voice.wav {len(y) / SR:.2f} s ({round(len(y) / SR * 30)} frames), {len(lines)} lines'); [print(f"  {round(l['t'] * 30):4d}-{round(l['end'] * 30):4d}  {l['who']:8s} {l['th']}") for l in lines]
