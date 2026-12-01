"""Master: ONE linear gain to the target loudness + a true-peak limiter (no dynamic loudnorm, no compression).
Ported from github.com/mromidev/claude-animated-shorts (MIT, templates/audio/mix.py limiter + master loop), numpy only:
own BS.1770-4 integrated loudness (K-weighted, -70 / -10 LU gates), 4x-oversampled peak detection, 3 ms look-ahead
min filter, 80 ms release, centred smoothing; the gain is iterated until the limited mix sits within 0.05 LU.

  python master.py mix_raw.wav mix.wav [--lufs -14] [--tp -1.5]

-1.5 dBTP leaves room for the AAC encoder (it adds ~0.3-0.5 dB of overshoot): the MP4 lands at <= -1 dBTP."""
import os, sys, subprocess
import numpy as np
sys.path.insert(0, os.path.join(os.path.dirname(os.path.abspath(__file__)), 'audio'))
import dsp as D

args = sys.argv[1:]
opt = lambda k, d: float(args[args.index(k) + 1]) if k in args else d
src, dst = args[0], args[1]
TARGET, CEIL = opt('--lufs', -14.0), opt('--tp', -1.5)


def limiter(x, ceil_db=CEIL, look=0.003, rel=0.08):
    c = D.dbg(ceil_db)
    n = x.shape[1]
    pk = D.upsample4_abs_max(x)
    gr = np.minimum(1.0, c / np.maximum(pk, 1e-12))
    La = max(1, D.ns(look))
    g1 = D.minimum_filter1d(gr, 2 * La + 1)
    g2 = g1.copy()
    idx = np.flatnonzero(g1 < 1.0)
    if len(idx):                                   # one-pole release, only over clusters of reduced samples
        kr = 1 - np.exp(-1 / (rel * D.SR)); gap = D.ns(rel * 8)
        brk = np.flatnonzero(np.diff(idx) > gap)
        for a, b_ in zip(np.concatenate([[idx[0]], idx[brk + 1]]), np.concatenate([idx[brk], [idx[-1]]])):
            e = min(n, b_ + gap); seg = g1[a:e]; out = np.empty(len(seg)); g = 1.0
            for k in range(len(seg)):
                g = min(seg[k], g + (1 - g) * kr); out[k] = g
            g2[a:e] = out
    g3 = np.minimum(D.uniform_filter1d(g2, 2 * La + 1), 1.0)
    return x * g3[None, :], g3


x = D.load(src)
L0 = D.integrated(x)
G = TARGET - L0
for it in range(6):
    y, g3 = limiter(x * D.dbg(G))
    L = D.integrated(y)
    print(f"iter {it}: gain {G:+.2f} dB -> {L:.2f} LUFS, TP {D.true_peak(y):.2f} dBTP, max GR {-20 * np.log10(g3.min()):.2f} dB", flush=True)
    if abs(L - TARGET) < 0.05:
        break
    G += TARGET - L
y = D.fades(y, 0.0, 0.03)
D.write_wav(dst, y)
grdb = -20 * np.log10(g3)
print(f"master: {L0:.2f} LUFS in -> gain {G:+.2f} dB -> {D.integrated(y):.2f} LUFS, TP {D.true_peak(y):.2f} dBTP, LRA {D.lra(y):.1f} LU; "
      f"limiter active (>0.1 dB) on {(grdb > 0.1).mean() * 100:.2f} % of samples, max {grdb.max():.2f} dB -> {dst}")
