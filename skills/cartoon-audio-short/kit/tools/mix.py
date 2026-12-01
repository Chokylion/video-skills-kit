"""Level-locked mix (the kit's rule): voice untouched; music at 50 % of the voice (-6 dB gated RMS); SFX at 50 % or below.
No ducking, no compression (ducking only with --duck, opt-in). One linear gain + true-peak limiter happen later (master.py).

  python mix.py vo/voice.wav music.wav sfx.wav [total_s] [--sfx rms|events] [--music-db -6] [--duck -3 --words src/lines.json]

  --sfx rms     (default, old behaviour) the whole SFX stem at 50 % of the voice's gated RMS, peaks capped at 0.7x voice peak
  --sfx events  the stem came from audio/sfx.py, where every EVENT is already set by its own K-weighted max momentary
                loudness (<= -6 LU vs the voice); here it is only checked: scaled DOWN if any 400 ms window exceeds -6 LU,
                peaks capped at 0.7x the voice peak. Use this for long videos: one loud hit no longer sets every level.
Writes mix_raw.wav (48 kHz stereo 24-bit) and prints levels (gated RMS and K-weighted LUFS vs the voice). With
work/shots.json present (node shots.mjs) it also writes work/levels.md: voice / music / SFX loudness and the speech
margin per shot. Ported in part from github.com/mromidev/claude-animated-shorts (MIT, templates/audio/mix.py)."""
import os, sys, json
import numpy as np
sys.path.insert(0, os.path.join(os.path.dirname(os.path.abspath(__file__)), 'audio'))
import dsp as D

args = sys.argv[1:]
opt = lambda k, d=None: (args[args.index(k) + 1] if k in args else d)
pos = [a for i, a in enumerate(args) if not a.startswith('--') and (i == 0 or not args[i - 1].startswith('--'))]
vp, mp, sp = pos[:3]
SFX_MODE, MUSIC_DB, DUCK = opt('--sfx', 'rms'), float(opt('--music-db', -6)), opt('--duck')
SR = D.SR
v, m, s = D.load(vp), D.load(mp), D.load(sp)
total = float(pos[3]) if len(pos) > 3 else max(v.shape[1], m.shape[1], s.shape[1]) / SR
N = int(round(total * SR))
pad = lambda x: np.pad(x, ((0, 0), (0, max(0, N - x.shape[1]))))[:, :N]
v, m, s = pad(v), pad(m), pad(s)

def gated_rms(x, win=0.4, gate_db=-45):
    x = x.mean(0); n = int(win * SR); k = len(x) // n
    if k == 0: return float(np.sqrt(np.mean(x ** 2) + 1e-12))
    r = np.sqrt((x[: k * n].reshape(k, n) ** 2).mean(1) + 1e-12)
    keep = r[20 * np.log10(r) > gate_db]
    keep = keep[20 * np.log10(keep) > 20 * np.log10(keep.mean()) - 10] if len(keep) else r
    return float(np.sqrt((keep ** 2).mean()))
db = lambda x: 20 * np.log10(max(x, 1e-12))
lufs = lambda x: (lambda L: L if np.isfinite(L) else -99.0)(D.integrated(x))

rv = gated_rms(v)
if np.any(m): m *= D.dbg(MUSIC_DB) * rv / gated_rms(m)
vpk = np.abs(v).max()
if np.any(s):
    if SFX_MODE == 'events':
        vI = lufs(v); over = D.momentary_max(s) - (vI - 6.0)
        if over > 0: s *= D.dbg(-over)
    else:
        s *= 0.5 * rv / gated_rms(s)
    pk = np.abs(s).max(); cap = 0.7 * vpk
    if pk > cap: s *= cap / pk
if DUCK:                       # opt-in only (SKILL.md: no ducking by default; it changes the 50 % ratio under speech)
    import timeline as TL
    spans = TL.speech_spans(TL.words(opt('--words', 'src/lines.json')))
    ctrl = 1000; va = np.zeros(int(total * ctrl) + 2)
    for a, b in spans: va[max(0, int((a - 0.08) * ctrl)): int((b + 0.12) * ctrl)] = 1.0
    ka, kr = 1 - np.exp(-1 / (0.07 * ctrl)), 1 - np.exp(-1 / (0.45 * ctrl)); e = 0.0; env = np.zeros_like(va)
    for i in range(len(va)): e += (va[i] - e) * (ka if va[i] > e else kr); env[i] = e
    m *= D.dbg(np.interp(np.arange(N) / SR, np.arange(len(env)) / ctrl, float(DUCK) * env))[None, :]
out = v + m + s
pk = np.abs(out).max()
if pk > 0.98: out *= 0.98 / pk           # one linear gain on everything (ratios unchanged); master.py sets the final level
D.write_wav('mix_raw.wav', out)
vL = lufs(v)
print(f"voice {db(rv):.1f} dBFS gated RMS ({vL:.1f} LUFS) | music {db(gated_rms(m)) - db(rv):+.1f} dB vs voice ({lufs(m) - vL:+.1f} LU) | "
      f"sfx {db(gated_rms(s)) - db(rv):+.1f} dB ({lufs(s) - vL:+.1f} LU integrated, loudest 400 ms {D.momentary_max(s) - vL:+.1f} LU), "
      f"peak {np.abs(s).max() / vpk:.2f}x voice peak | sfx mode {SFX_MODE}{', DUCK ' + DUCK + ' dB' if DUCK else ', no ducking'} | {total:.2f} s -> mix_raw.wav")
if os.path.exists('work/shots.json'):
    T = json.load(open('work/shots.json', encoding='utf-8')); fps = T.get('fps', 30)
    rows = ['| shot | time s | voice LUFS | music LU vs voice | sfx LU vs voice | bed LU vs voice |', '|---|---|---|---|---|---|']
    for sh in T['shots']:
        a, b = int(sh['a'] / fps * SR), int((sh['b'] + 1) / fps * SR)
        if b - a < SR * 0.5: continue
        Lv = lufs(v[:, a:b]); f = lambda x: f"{lufs(x[:, a:b]) - Lv:+.1f}" if Lv > -90 else '-'
        rows.append(f"| {sh['id']} | {a / SR:.2f}-{b / SR:.2f} | {Lv:.1f} | {f(m)} | {f(s)} | {f(m + s)} |")
    open('work/levels.md', 'w', encoding='utf-8').write('# Levels per shot (mix_raw, before the master gain)\n\n' + '\n'.join(rows) + '\n')
    print('per-shot levels -> work/levels.md')
