# SFX cue engine: every sound effect + ambience bed of a short as a cue list timed to the picture, rendered into one
# stereo SFX stem. Ported from github.com/mromidev/claude-animated-shorts (MIT, templates/audio/sfx.py), numpy only,
# and changed to OUR level rule (SKILL.md): SFX sit at 50 % of the voice level or below.
#   * EVENT level = the event's own MAX MOMENTARY loudness (K-weighted, 400 ms), relative to the voice stem's integrated
#     loudness: applied = min(naive, 0) - 6 LU + extra (distance / intensity offsets), and never above -6 LU.
#     One loud hit no longer sets the level of every other sound (the old whole-stem scaling did that).
#   * BED level (ambience) = integrated loudness: applied = min(naive, -6) + extra.
#   * Distance to the camera adds a low-pass and more reverb send (timeline.dist_fx).
# Use in a project's audio.py:
#   import sys; sys.path.insert(0, 'audio'); import dsp, sfx_gen as G, sfx as S, timeline as TL
#   C = [S.Cue(1.20, 'whoosh', 'camera push', lambda: (G.whoosh(0.6, dsp.rng(1), 0.09, 330, 2000), 0.09), -11), ...]
#   stem, C = S.render(C, v_ref=dsp.integrated(voice), dur=T['dur']); dsp.write_wav('sfx.wav', stem)
import numpy as np

from dsp import (SR, ns, tt, rng, dbg, lp, hp, bp, pan, st, place, place_mono, fades, widen, make_ir, convolve_st,
                 momentary_max, integrated, colored, smooth_noise, modal)
import sfx_gen as G

SFX_DB = -6.0          # 50 % of the voice: the skill's rule (reference also used -6 under "naive")
CAP_LU = -6.0          # no event or bed louder than this vs the voice


class Cue:
    def __init__(self, t, name, desc, gen, naive=-6.0, kind="event", p=0.0, extra=0.0, lpf=None, send=0.12, group=None, cut=None):
        """t = time (s) of the sound's ANCHOR (gen returns (signal, anchor_offset_s)); naive = LU vs the voice the sound
        would have on its own (0 = as loud as the voice); kind 'event' | 'bed'; p = pan -1..1; lpf Hz; send = reverb"""
        self.t, self.name, self.desc, self.gen, self.naive = t, name, desc, gen, naive
        self.kind, self.p, self.extra, self.lpf, self.send, self.cut = kind, p, extra, lpf, send, cut
        self.group = group or name
        if kind == "event":
            self.applied = min(min(naive, 0.0) + SFX_DB + extra, CAP_LU)
        else:
            self.applied = min(min(naive, CAP_LU) + extra, CAP_LU)
        self.measured = None


def render(C, v_ref, dur, room=(1.1, 77, 1.6), wet=0.55, on_event=None):
    """C = list of Cue, v_ref = integrated loudness (LUFS) of the voice stem, dur = picture length (s).
    room = (rt60, seed, hf damping) of the shared reverb. Returns (stereo stem (2, N), cues with .measured)."""
    N = ns(dur)
    out = np.zeros((2, N))
    send = np.zeros(N)
    for c in C:
        x, anchor = c.gen()
        x = np.asarray(x, float)
        x = pan(x, c.p) if x.ndim == 1 else x
        if c.cut is not None:
            k = ns(c.cut - (c.t - anchor))
            if 0 < k < x.shape[1]:
                x = fades(x[:, :k], 0.0, 0.02)
        tgt = v_ref + c.applied
        cur = momentary_max(x) if c.kind == "event" else integrated(x)
        if np.isfinite(cur):
            x = x * dbg(tgt - cur)
        if c.lpf:
            x = lp(x, c.lpf, 1)
        c.measured = (momentary_max(x) if c.kind == "event" else integrated(x)) - v_ref
        t0 = c.t - anchor
        place(out, x, t0)
        if on_event:
            on_event(c, x, t0)
        if c.send > 0:
            place_mono(send, c.send * x.mean(0), t0)
    if np.any(send):
        rt, seed, hf = room
        out += wet * convolve_st(send, make_ir(rt, seed, pre=0.01, hf=hf, early=[(0.09, 0.45, -0.5), (0.14, 0.3, 0.6), (0.23, 0.2, -0.2)]))
    out = hp(out, 25, 2)
    end = ns(dur - 0.12)
    if end < N:
        out[:, end:] *= np.linspace(1, 0, N - end)[None, :] ** 2
    return out, C


def cue_table(C, v_ref, gain_db=0.0):
    """markdown rows for cues.md: every event with naive / applied / measured level and its mix loudness"""
    rows = ["| # | time s | frame | cue | what | naive LU | applied LU | measured LU | mix LUFS | pan |", "|---|---|---|---|---|---|---|---|---|---|"]
    for i, c in enumerate(sorted(C, key=lambda c: (c.t, c.name))):
        kind = " (bed, integrated)" if c.kind == "bed" else ""
        m = c.measured if c.measured is not None else c.applied
        rows.append(f"| {i + 1} | {c.t:.3f} | {c.t * 30:.1f} | {c.name}{kind} | {c.desc} | {c.naive:+.0f} | {c.applied:+.1f} | {m:+.1f} | {v_ref + gain_db + m:.1f} | {c.p:+.2f} |")
    return "\n".join(rows)


# ================================================================ composite helpers (reference, generic)
def cut(gen, fin, fout):
    """wrap a generator with fades"""
    def g():
        x, a = gen()
        return fades(x, fin, fout), a
    return g


def day_bed(dur, r, river=0.0, birds=0.45, flags=0.0):
    """daytime outdoor air: breeze (+ river, sparrows, flag flutter)"""
    n = ns(dur)
    x = G.breeze(dur, r, 1.0, 0.15, 850)
    if river:
        x += st(bp(colored(n, r, 0.8), 180, 1800, 1) * river * (0.8 + 0.2 * smooth_noise(n, r, 0.3)))
    if birds:
        x += pan(G.bird_chirps(dur, r, birds, "sparrow") * 0.08, 0.5)
    if flags:
        x += pan(G.flag_flutter(dur, r) * flags, 0.3)
    return fades(x, 0.4, 0.6)


def night_bed(dur, r, hum=0.25, crickets=0.008, wind=0.6):
    """night / pre-dawn city air: low wind, a distant traffic hum (brown noise, low-passed), faint crickets"""
    n = ns(dur)
    x = G.breeze(dur, r, wind, 0.1, 600)
    x += st(lp(colored(n, r, 2.0), 180, 2) * hum)
    if crickets:
        x += widen(G.crickets(dur, r, 3) * crickets, r, 9, 1.0)
    return fades(x, 0.5, 0.6)


def golden_bed(dur, r):
    n = ns(dur)
    x = G.breeze(dur, r, 0.7, 0.1, 650)
    x += st(lp(bp(colored(n, r, 0.8), 150, 1400, 1), 1200) * 0.35)
    x += pan(G.bird_chirps(dur, r, 0.35, "blackbird") * 0.06, -0.5)
    x += widen(G.crickets(dur, r, 3) * 0.008, r, 9, 1.0)
    return x


def murmur(dur, r, voices=14, early=False):
    """a crowd talking far away (formant babble), a few hurrahs if early"""
    n = ns(dur)
    out = np.zeros((2, n))
    for v in range(voices):
        kind = r.uniform()
        base, scale = ((r.uniform(95, 140), r.uniform(0.95, 1.05)) if kind < 0.45 else
                       (r.uniform(175, 235), r.uniform(1.12, 1.2)) if kind < 0.85 else (r.uniform(260, 330), r.uniform(1.25, 1.35)))
        y = G.babble(dur, r, base, scale, r.uniform(3.6, 4.8), r.uniform(0.55, 0.8), fmax=3400)
        out += pan(lp(y, r.uniform(2200, 3600), 1) * r.uniform(0.3, 1.0), r.uniform(-0.85, 0.85))
    if early:
        for k in range(4):
            place(out, pan(lp(G.hurrah(r, r.uniform(110, 230), r.uniform(1.0, 1.18)), 3000, 1) * 0.5, r.uniform(-0.8, 0.8)), r.uniform(0.2, 1.6))
    return fades(out, 0.25, 0.8)


def cheer(dur, r, people=26):
    n = ns(dur)
    t = np.arange(n) / SR
    out = np.zeros((2, n))
    for v in range(people):
        kid = v % 6 == 5
        base = r.uniform(270, 340) if kid else (r.uniform(105, 160) if v % 2 else r.uniform(180, 250))
        scale = 1.3 if kid else (1.0 if v % 2 else 1.15)
        for rep in range(1 + int(r.uniform() < 0.4)):
            h = G.hurrah(r, base * r.uniform(0.97, 1.05), scale, kid)
            place(out, pan(lp(h, 4000, 1) * r.uniform(0.35, 1.0), r.uniform(-0.9, 0.9)), r.uniform(0.25, 1.1) + rep * r.uniform(0.75, 1.0))
    out += G.applause(dur, r, 40, np.interp(t, [0, 0.4, 1.0, 1.9, dur], [0.0, 0.5, 1.0, 0.75, 0.0])) * 0.9
    return fades(out, 0.05, 0.5)


def bounces(r, f=(2600, 3400)):
    """small metal object landing: tink, tink-tink"""
    y = np.zeros(ns(0.6))
    for tm, a in [(0.0, 1.0), (0.11, 0.45), (0.19, 0.25), (0.24, 0.12)]:
        c = G.clink(r, r.uniform(*f), 0.12) * a
        y[ns(tm): ns(tm) + len(c)] += c[: len(y) - ns(tm)]
    return y


def scuffle(r, n=18):
    y = np.zeros((2, ns(0.6)))
    for k in range(n):
        place(y, pan(G.stroll_step(r, r.uniform(0.6, 1.2)) * r.uniform(0.3, 1.0), r.uniform(-0.6, 0.6)), r.uniform(0, 0.3))
    return y


def debris(r, n=7, dur=1.2):
    """small solid pieces clattering"""
    out = np.zeros((2, ns(dur)))
    for k in range(n):
        knock = modal(0.3, [(r.uniform(180, 320), 1.0, 0.04), (r.uniform(450, 900), 0.6, 0.02), (r.uniform(1200, 2400), 0.3, 0.01)], r)
        place(out, pan(knock * r.uniform(0.3, 1.0), r.uniform(-0.8, 0.8)), r.uniform(0, dur - 0.35))
    return out


def flash(r):
    """reverse swell into a white flash + soft low whoomp; anchor = the flash frame"""
    dur = 0.75
    y = G.whoosh(dur, r, 0.33, 500, 4200, 0.9, 0.09, 0.4)
    t = tt(dur)
    y = y + np.where(t > 0.33, np.exp(-(t - 0.33) / 0.12) * np.sin(2 * np.pi * 62 * (t - 0.33)), 0) * 0.8
    return widen(y, r, 12, 0.9), 0.33


def whoosh_cam(r, dur=0.6, peak=0.09):
    """camera move / crossfade whoosh centred on the move's fastest frame; anchor = peak"""
    return G.whoosh(dur, r, peak, 330, 2000, 0.8, 0.18, 0.15), peak
