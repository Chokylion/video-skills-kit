"""Voice timing -> web/lines.js (subtitles for EVERY spoken line) + web/mouth.js (lip-sync).
   python lines2js.py <src/lines.json from chonimate splice / timing.py> <vo/voice.wav> <web dir>
   mouth.js:  MOUTH = loudness of the whole voice per frame (as before);  TALK = { who: [0..1 per frame] }, one track per SPEAKER
   (v4): open only while that character's own line plays, shut between syllables, 2-frame attack / 3-frame release. Lines by the
   narrator (who 'narr' / 'narrator' / missing) move nobody's lips.
   story.js:  import { subsAt } from './lines.js';   import { MOUTH, TALK } from './mouth.js';   talk: q(TALK.worker?.[f] || 0, 1)"""
import json, sys, wave, numpy as np
lines_p, wav_p, web = sys.argv[1], sys.argv[2], sys.argv[3]
L = json.load(open(lines_p, encoding='utf-8'))['lines']
txt = lambda l: (l.get('th') or l.get('text') or l.get('en', '')).replace(',', '').replace('  ', ' ')
rows = [{'a': round(l['t'] * 30), 'b': round((l['end'] + 0.25) * 30), 'th': txt(l), 'en': l.get('en', ''), 'who': l.get('who', 'narr')} for l in L]
js = 'export const LINES = ' + json.dumps(rows, ensure_ascii=False) + ';\n'
js += 'export const subsAt = (f) => { for (const l of LINES) if (f >= l.a && f <= l.b) return { th: l.th, en: l.en }; return null; };\n'
open(f'{web}/lines.js', 'w', encoding='utf-8').write(js)
w = wave.open(wav_p); sr = w.getframerate(); x = np.frombuffer(w.readframes(w.getnframes()), np.int16).astype(float) / 32768
if w.getnchannels() > 1: x = x.reshape(-1, w.getnchannels()).mean(1)
n = int(len(x) / sr * 30) + 1; hop = sr / 30
rms = np.array([np.sqrt(np.mean(x[int(i * hop):int((i + 1) * hop)] ** 2) + 1e-12) for i in range(n)])
m = np.convolve(np.clip((20 * np.log10(rms) + 42) / 22, 0, 1), [0.25, 0.5, 0.25], 'same')
# per-speaker tracks (idea from chonimate chono.py lipsync): the speaker's own lines only, shut between syllables
ref = np.percentile(rms[rms > 1e-4], 95) if np.any(rms > 1e-4) else 1.0
tracks = {}
for l in L:
    who = l.get('who', 'narr')
    if who in ('narr', 'narrator', '', None): continue
    tr = tracks.setdefault(who, np.zeros(n)); a, b = int(l['t'] * 30), min(n, int(l['end'] * 30) + 1)
    seg = np.clip(rms[a:b] / ref, 0, 1) ** 0.7; seg = np.where(seg > 0.12, seg, 0); tr[a:b] = np.maximum(tr[a:b], seg)
for who, tr in tracks.items():
    for i in range(1, n): tr[i] = min(max(tr[i], tr[i - 1] - 1 / 3), tr[i - 1] + 0.5)      # 3-frame release, 2-frame attack
arr = lambda v: '[' + ','.join(f'{y:.2f}' for y in v) + ']'
out = 'export const MOUTH = ' + arr(m) + ';\n' + 'export const TALK = {' + ','.join(f'{json.dumps(k)}:{arr(v)}' for k, v in tracks.items()) + '};\n'
open(f'{web}/mouth.js', 'w').write(out)
print(f'{web}/lines.js ({len(rows)} lines) + mouth.js ({n} frames; speakers: {", ".join(tracks) or "none"})')
