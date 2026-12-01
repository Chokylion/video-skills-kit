# Music toolkit for original synthesized scores, numpy only. Ported from github.com/mromidev/claude-animated-shorts
# (MIT, templates/audio/music.py): the Band (tracks + reverb sends), oom-pah accompaniment, field-snare patterns and rolls,
# melodies on glockenspiel / fife / vibraphone / music box, a whistling chorus, and render() which balances every track
# to its own TARGET loudness (LU) and adds a hall + a yard reverb. The bridge score itself is NOT reused: write your own
# themes (THEME below is only a worked example of the data format: (bar, beat, length in quarters, midi)).
# Level vs the voice is NOT set here: kit/tools/mix.py puts the whole music stem at 50 % of the voice (-6 dB).
import numpy as np

from dsp import SR, ns, rng, pan, place, make_ir, convolve_st, integrated, hp, dbg
import instruments as I

F = I.m2f

# worked example: an 8-bar march theme in Bb (whistle / fife register) and its chords
THEME = [
    (1, 0, 1, 82), (1, 1, .75, 82), (1, 1.75, .25, 84), (1, 2, 1, 86), (1, 3, 1, 82),
    (2, 0, 1, 77), (2, 1, .5, 79), (2, 1.5, .5, 81), (2, 2, 1, 82), (2, 3.5, .5, 77),
    (3, 0, .75, 79), (3, .75, .25, 81), (3, 1, .5, 82), (3, 1.5, .5, 79), (3, 2, 1, 87), (3, 3, .5, 86), (3, 3.5, .5, 84),
    (4, 0, 2, 84), (4, 3.5, .5, 77),
]
CHB = {1: ["Bb"] * 4, 2: ["F", "F", "Bb", "Bb"], 3: ["Cm", "Cm", "Eb", "Eb"], 4: ["F7"] * 4}
CH = {
    "Bb": dict(oom=(34, 41), pah=[53, 58, 62], hi=[58, 62, 65]), "F": dict(oom=(41, 36), pah=[53, 57, 60], hi=[57, 60, 65]),
    "F7": dict(oom=(41, 36), pah=[51, 57, 60], hi=[57, 60, 63]), "Cm": dict(oom=(36, 43), pah=[55, 60, 63], hi=[60, 63, 67]),
    "Eb": dict(oom=(39, 46), pah=[55, 58, 63], hi=[58, 63, 67]), "Gm": dict(oom=(43, 38), pah=[55, 58, 62], hi=[58, 62, 67]),
    "Am": dict(oom=(45, 40), pah=[57, 60, 64], hi=[60, 64, 69]), "C": dict(oom=(36, 43), pah=[55, 60, 64], hi=[60, 64, 67]),
    "Dm": dict(oom=(38, 45), pah=[57, 62, 65], hi=[62, 65, 69]), "G": dict(oom=(43, 38), pah=[55, 59, 62], hi=[59, 62, 67]),
}
SN = {"light": [1, 0, 0, 0, 2, 0, 0, 0, 1, 0, 0, 0, 2, 0, 1, 1], "march": [3, 0, 1, 1, 2, 0, 1, 0, 3, 0, 1, 1, 2, 0, 1, 0],
      "drive": [2, 1, 1, 1, 2, 1, 1, 1, 2, 1, 1, 1, 2, 1, 1, 1]}
# relative balance inside the band (LU, measured on each track's own active span)
TARGET = {"whistle": 0.0, "fife": -3.0, "glock": -6.0, "tuba": -2.5, "pah": -7.5, "snare": -5.5, "cymbal": -11.0, "stab": -3.0,
          "timpani": -5.0, "pad": -3.5, "vibes": -2.0, "musicbox": -1.5, "pluck": -4.0, "brush": -13.0, "triangle": -15.0}


class Band:
    def __init__(self, dur, seed=1, q=0.5):
        self.N = ns(dur); self.dur = dur; self.q = q
        self.tr, self.send, self.cues = {}, {}, []
        self.R = rng(seed)

    def r(self):
        return rng(int(self.R.integers(1 << 30)))

    def track(self, name, send=0.15):
        if name not in self.tr:
            self.tr[name] = np.zeros((2, self.N)); self.send[name] = send
        return self.tr[name]

    def add(self, name, x, t, p=0.0, g=1.0, send=0.15):
        place(self.track(name, send), pan(x, p) if np.ndim(x) == 1 else x, t, g)

    def gate(self, t_end, fade=0.02, keep=()):
        """hard stop (a 'dead stop' on a beat): everything except `keep` tracks is silent after t_end"""
        k = np.ones(self.N); a = ns(t_end)
        if a < self.N:
            k[a:min(self.N, a + ns(fade))] = np.linspace(1, 0, min(ns(fade), self.N - a)); k[a + ns(fade):] = 0
        for n in self.tr:
            if n not in keep:
                self.tr[n] *= k[None, :]


def swingb(b):
    fl = np.floor(b); fr_ = b - fl
    return fl + (2 / 3 if fr_ in (0.5, 0.75) else (1 / 3 if fr_ == 0.25 else fr_))


def theme(t_bar1, notes=THEME, q=0.5, bars=None, transpose=0, swing=False, late=0.0):
    """notes (bar, beat, quarters, midi) -> [(t, dur, midi)] starting at t_bar1; q = quarter note (s)"""
    ev = []
    for (b, beat, d, m) in notes:
        if bars is not None and b not in bars:
            continue
        bb = swingb(beat) if swing else beat
        ev.append((t_bar1 + (b - 1) * 4 * q + bb * q + late, d * q, m + transpose))
    return sorted(ev)


def oompah(b, t_bar, chords, vel=0.6, every=True, pah_vel=0.4, bounce=False, pah=True):
    """tuba on the beats (root / fifth) + after-beat horns; bounce = octave eighths"""
    Q = b.q
    for beat in range(4):
        c = CH[chords[beat]]; t = t_bar + beat * Q
        if bounce:
            lo = c["oom"][0] if c["oom"][0] >= 36 else c["oom"][0] + 12
            b.add("tuba", I.brass(F(lo), 0.2, vel, b.r(), "tuba", scoop=-30), t, -0.1)
            b.add("tuba", I.brass(F(lo + 12), 0.16, vel * 0.85, b.r(), "tuba", scoop=-45), t + Q / 2, -0.1)
        elif every or beat in (0, 2):
            m = c["oom"][beat % 2] if every else c["oom"][0 if beat == 0 else 1]
            b.add("tuba", I.brass(F(m), 0.3, vel * (1.0 if beat in (0, 2) else 0.88), b.r(), "tuba"), t, -0.1)
        if pah and (every or beat in (1, 3)):
            for k, m in enumerate(c["pah"]):
                b.add("pah", I.brass(F(m), 0.15, pah_vel, b.r(), "horn", scoop=-12), t + (Q / 2 if every else 0) + 0.004 * k, 0.32 - 0.12 * k)


def snare_bar(b, t_bar, pat, vel, steps=range(16), cres=0.0):
    Q = b.q
    for s in steps:
        v = SN[pat][s]
        if not v:
            continue
        t = t_bar + s * Q / 4
        vv = vel * (1 + cres * s / 16) * {1: 0.5, 2: 0.9, 3: 0.95}[v] * b.R.uniform(0.93, 1.05)
        if v == 3:
            b.add("snare", I.snare(vv * 0.4, b.r()), t - 0.026, 0.05)
        b.add("snare", I.snare(vv, b.r()), t + b.R.normal(0, 0.002), 0.05)


def roll(b, t0, t1, v0, v1, accent=None, at=None):
    for t, v in I.snare_roll(t0, t1, v0, v1, b.r()):
        b.add("snare", I.snare(v, b.r(), dur=0.14, buzz=True), t, 0.05)
    if accent:
        at = t1 if at is None else at
        b.add("snare", I.snare(accent * 0.4, b.r()), at - 0.026, 0.05); b.add("snare", I.snare(accent, b.r()), at, 0.05)


def melody(b, name, notes, vel, transpose=0, fn="glock", p=0.0, gate=0.9):
    for (t, d, m) in notes:
        m = m + transpose
        x = (I.glock(F(m), vel * b.R.uniform(0.92, 1.05), b.r()) if fn == "glock" else
             I.fife(F(m), d * gate, vel * b.R.uniform(0.94, 1.04), b.r()) if fn == "fife" else
             I.vibes(F(m), vel * b.R.uniform(0.92, 1.05), b.r(), dur=max(1.2, d + 0.8), damp=d + 0.35) if fn == "vibes" else
             I.musicbox(F(m), vel * b.R.uniform(0.92, 1.05), b.r()) if fn == "musicbox" else
             I.pluck(F(m), vel, b.r(), dur=max(0.5, d + 0.3)))
        b.add(name, x, t, p)


def chorus(b, name, notes, voices, seed, joins=None, spread=0.75, vel=1.0, solo_gain=1.0):
    """several people whistling the same tune: own detune, timing, vibrato, breath and place"""
    rr = rng(seed)
    for v in range(voices):
        rv = rng(seed * 101 + v)
        nv = [(t, d, m, vel * rv.uniform(0.85, 1.0)) for (t, d, m) in notes if joins is None or t >= joins[v] - 1e-6]
        if not nv:
            continue
        t0, y = I.whistle(nv, rv, detune=rv.uniform(-11, 11) if v else 0.0, lag=rv.uniform(0, 0.022) if v else 0.0,
                          vib_rate=rv.uniform(5.0, 6.6), vib_depth=rv.uniform(10, 22), breath=rv.uniform(0.04, 0.07))
        b.add(name, y, t0, 0.0 if v == 0 else spread * rr.uniform(-1, 1), solo_gain if v == 0 else rv.uniform(0.45, 0.8))


def pad_chords(b, chords, vel=0.4, name="pad"):
    """[(t0, t1, [midi...])] -> warm pad chords"""
    for (ta, tb, ms) in chords:
        b.add(name, I.pad([F(m) for m in ms], tb - ta, vel, b.r(), att=0.4, rel=0.6), ta, 0.0)


def render(b, ref=-20.0, target=None):
    """balance every track to ref + TARGET[track] (integrated LUFS over its active span), add hall + yard reverb"""
    target = {**TARGET, **(target or {})}
    hall = make_ir(1.5, 7, pre=0.018, hf=1.4)
    yard = make_ir(0.9, 8, pre=0.008, hf=1.8, early=[(0.11, 0.5, -0.4), (0.19, 0.35, 0.5)])
    dry = np.zeros((2, b.N)); wh = np.zeros((2, b.N)); wy = np.zeros((2, b.N)); levels = {}
    for k, x in b.tr.items():
        if not np.any(x):
            continue
        L = integrated(x)
        if not np.isfinite(L):
            continue
        x = x * dbg(ref + target.get(k, -6) - L)
        levels[k] = (round(L, 1), round(ref + target.get(k, -6), 1))
        dry += x
        if k == "whistle":
            wy += 0.16 * x
        else:
            wh += b.send[k] * x
    out = dry + 0.7 * convolve_st(wh.mean(0), hall) + 0.8 * convolve_st(wy.mean(0), yard)
    return hp(out, 30, 2), levels


def demo_march(dur=12.0, bpm=120):
    """a short light march loop for tests (oom-pah + snare + glock melody), using the example THEME"""
    q = 60 / bpm
    b = Band(dur, 7, q)
    t, bar = 0.0, 0
    while t < dur - 4 * q:
        k = bar % 4 + 1
        oompah(b, t, CHB[k], 0.55, every=bar % 2 == 0, pah_vel=0.35)
        snare_bar(b, t, "light" if bar < 2 else "march", 0.45)
        t += 4 * q; bar += 1
    melody(b, "glock", theme(0.0, q=q), 0.45, 12, "glock", -0.3)
    melody(b, "fife", theme(8 * q * 2, q=q), 0.5, 0, "fife", 0.25)
    b.cues.append((0.0, "demo march (example theme)"))
    return b
