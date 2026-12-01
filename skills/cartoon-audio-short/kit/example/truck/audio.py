"""Soundtrack for the v4 proof scene "garbage truck, 15 s, English": an original synthesized score (low and curious at night,
music-box curiosity in the X-ray, warm at dawn) + SFX timed to story.js frames. Numpy only (audio/ kit).
  python audio.py   ->  music.wav, sfx.wav, work/cues.md     then: python mix.py vo/voice.wav music.wav sfx.wav 14.18 --sfx events"""
import sys, os
sys.path.insert(0, os.path.join(os.path.dirname(os.path.abspath(__file__)), 'audio'))
import numpy as np
import dsp as D, instruments as I, music as Mu, sfx as S, sfx_gen as G
from dsp import SR, ns, tt, rng, lp, hp, bp, fades, colored, smooth_noise, modal, pan, st

FPS, TOTAL = 30, 425
DUR = TOTAL / FPS
fr = lambda f: f / FPS
F = I.m2f
TAU = 2 * np.pi
# story frames: orbit 0-81 | face 82-209 (blade down 100-116, crush 116, "Stand back!" 175) | xray 210-330 (counter 232-288) | dawn 331-424

def make_music():
    b = Mu.Band(DUR, seed=21)
    def ost(t0, t1, bpm, notes, vel=0.5, name='pluck', p=0.0, fn=I.pluck, sub=2):
        step = 60 / bpm / sub; t = t0; i = 0
        while t < t1 - 0.05:
            m = notes[i % len(notes)]
            if m: b.add(name, fn(F(m), vel * (1.0 if i % (sub * 4) == 0 else 0.8), b.r()), t, p)
            t += step; i += 1
    def pads(t0, t1, chords, vel=0.35, name='pad'):
        seg = (t1 - t0) / len(chords)
        for k, ch in enumerate(chords): b.add(name, I.pad([F(m) for m in ch], seg + 0.2, vel, b.r(), att=0.6, rel=1.0), t0 + k * seg, 0.0)
    def mel(name, t0, bpm, notes, vel=0.5, fn=I.vibes, p=0.2):
        q = 60 / bpm
        for (beat, m) in notes: b.add(name, fn(F(m), vel, b.r()), t0 + beat * q, p)
    Dm = [50, 57, 62, 65]; Bb = [46, 53, 58, 62]; A = [45, 52, 57, 61]; D_ = [50, 57, 62, 66]; G_ = [43, 50, 55, 59]
    # night street (0-7.0 s): low drone + sparse plucks, a question in the air
    b.add('drone', I.pad([F(38), F(45)], 7.0, 0.32, b.r(), att=1.0, rel=1.0, warm=380), 0.0, 0.0)
    ost(0.3, 3.4, 88, [62, 0, 65, 0, 69, 0, 65, 0], 0.4, 'pluck', p=-0.2); ost(0.3, 6.6, 88, [38, 0, 0, 0, 45, 0, 0, 0], 0.5, 'bass')
    b.add('timpani', I.timpani(F(38), 0.75, b.r()), fr(116))                       # the crush
    pads(3.9, 7.0, [Dm, A], 0.24)
    # X-ray (7.0-11.0 s): curious, quicker; music-box figure that climbs to the number
    ost(7.0, 10.9, 112, [62, 69, 65, 69, 62, 70, 65, 70], 0.4, 'pluck', p=-0.2); ost(7.0, 10.9, 112, [38, 0, 38, 0, 46, 0, 45, 0], 0.46, 'bass')
    pads(7.0, 11.0, [Dm, Bb], 0.2)
    mel('musicbox', 7.3, 112, [(0, 74), (1, 77), (2, 81), (3, 79), (4, 81), (5, 84), (5.5, 86)], 0.4, fn=I.musicbox)
    # dawn (11.0-14.2 s): warm major pad + glock, ends on the last word
    pads(11.0, 14.1, [D_, G_, D_], 0.36); mel('glock', 11.4, 92, [(0, 78), (1, 81), (2, 85), (3.5, 83), (4, 81)], 0.34, fn=I.glock)
    b.gate(13.9, 0.25)
    music, lev = Mu.render(b, target={'bass': -3.0, 'pluck': -4.0, 'pad': -6.0, 'drone': -4.0, 'musicbox': -2.0, 'glock': -5.0, 'timpani': -5.0})
    D.write_wav('music.wav', music); return lev
lev = make_music() if ('--music' in sys.argv or not os.path.exists('music.wav')) else 'cached music.wav'

# ============================================================== SFX generators
R = lambda s: rng(s)
def env_ad(n, a, d): t = np.arange(n) / SR; return np.minimum(1, t / max(a, 1e-4)) * np.exp(-np.maximum(0, t - a) / d)
def hyd(dur, f0=70, f1=95, seed=1, hiss=0.25):
    """hydraulic groan: a low buzzing whine with a glide + band-passed hiss"""
    r = R(seed); n = ns(dur); t = np.arange(n) / SR; f = np.linspace(f0, f1, n) * (1 + 0.01 * smooth_noise(n, r, 3))
    ph = TAU * np.cumsum(f) / SR; y = sum(np.sin(k * ph) / k ** 0.9 for k in range(1, 14))
    y = lp(y, 900) + hiss * bp(colored(n, r, 0.3), 1800, 6000) * (0.6 + 0.4 * smooth_noise(n, r, 5))
    e = np.minimum(1, t / 0.15) * np.minimum(1, (dur - t) / 0.25); return fades(y * e, 0.01, 0.05)
def crack(seed=2, n_cl=34, dur=0.5):
    """plastic cracking: dense random clicks through resonant bands"""
    r = R(seed); n = ns(dur); y = np.zeros(n)
    for i in range(n_cl):
        k = int(r.uniform(0, 0.85) * n); L = ns(0.006 + 0.01 * r.random()); y[k:k + L] += r.standard_normal(min(L, n - k)) * np.exp(-np.arange(min(L, n - k)) / (L / 4)) * r.uniform(0.4, 1)
    y = bp(y, 900, 7000) + 0.4 * modal(dur, [(1700, 0.3, 0.02), (2900, 0.2, 0.015)], r) * env_ad(n, 0.001, 0.05)
    return fades(y, 0.001, 0.05)
def thump(f0=60, seed=3, dur=0.7, click=0.3):
    r = R(seed); n = ns(dur); t = np.arange(n) / SR; ph = TAU * np.cumsum(f0 * (1 + 1.5 * np.exp(-t / 0.03))) / SR
    y = np.sin(ph) * np.exp(-t / 0.18) + click * lp(r.standard_normal(n), 2000) * np.exp(-t / 0.012); return fades(y, 0.001, 0.05)
def clank(seed=4, dur=0.9):
    r = R(seed); return fades(modal(dur, [(420, 1, 0.25), (1130, 0.6, 0.18), (2270, 0.4, 0.12), (3480, 0.25, 0.08)], r) + 0.3 * hp(r.standard_normal(ns(dur)), 2500) * np.exp(-tt(dur) / 0.01), 0.001, 0.05)
def hiss(dur, seed=5, lo=2500, hi=9000):
    r = R(seed); n = ns(dur); t = np.arange(n) / SR; return fades(bp(colored(n, r, 0.1), lo, hi) * np.minimum(1, t / 0.08) * np.minimum(1, (dur - t) / 0.3), 0.01, 0.05)
def whoomp(seed=6, dur=1.3):
    r = R(seed); n = ns(dur); t = np.arange(n) / SR; ph = TAU * np.cumsum(140 * np.exp(-t / 0.35) + 35) / SR
    return fades(np.sin(ph) * env_ad(n, 0.05, 0.4) + 0.5 * lp(colored(n, r, 0.8), 500) * env_ad(n, 0.12, 0.3), 0.005, 0.1)
def tick(seed=7, f=3200): r = R(seed); n = ns(0.05); return fades(modal(0.05, [(f, 1, 0.006), (f * 1.6, 0.5, 0.004)], r) + 0.2 * r.standard_normal(n) * np.exp(-tt(0.05) / 0.003), 0.0005, 0.01)
def drip(seed=8):
    r = R(seed); d = 0.25; n = ns(d); t = np.arange(n) / SR; ph = TAU * np.cumsum(900 + 1100 * (1 - np.exp(-t / 0.02))) / SR
    return fades(np.sin(ph) * np.exp(-t / 0.06) + 0.15 * modal(d, [(2400, 1, 0.03)], r), 0.0005, 0.03)
def heartbeat(seed=9):
    a = thump(48, seed, 0.5, 0.05); b2 = thump(42, seed + 1, 0.5, 0.04) * 0.7; y = np.zeros(ns(0.8)); y[:len(a)] += a; k = ns(0.24); y[k:k + len(b2)] += b2[:len(y) - k]; return lp(y, 300)
def rumble(dur, seed=10):
    r = R(seed); n = ns(dur); t = np.arange(n) / SR; return fades(lp(colored(n, r, 1.5), 140, 2) * (0.6 + 0.4 * smooth_noise(n, r, 4)) * np.minimum(1, t / 0.4) * np.minimum(1, (dur - t) / 0.6), 0.02, 0.2)
def beep(f=1000): d = 0.4; t = tt(d); return fades(np.sign(np.sin(TAU * f * t)) * 0.3 + np.sin(TAU * f * t) * 0.7, 0.004, 0.01)
def powerdown(dur=1.4, seed=11):
    r = R(seed); n = ns(dur); t = np.arange(n) / SR; f = 120 * np.exp(-t / 0.45) + 25; ph = TAU * np.cumsum(f) / SR
    return fades(lp(sum(np.sin(k * ph) / k for k in range(1, 10)), 700) * np.exp(-t / 0.6) + 0.3 * bp(colored(n, r, 0.2), 2000, 7000) * np.exp(-t / 0.2), 0.002, 0.1)
def crunch(seed): return mixa(crack(seed, 50, 0.45), 0.5 * thump(80, seed, 0.4, 0.5))
def mixa(*xs):
    n = max(len(x) for x in xs); return sum(np.pad(x, (0, n - len(x))) for x in xs)
def rewind(seed=12, dur=0.8):
    r = R(seed); return G.whoosh(dur, r, 0.55, 300, 3500, 0.7, 0.2, 0.25)


# ============================================================== cues
C = []
E = lambda t, name, desc, gen, naive=-6, p=0.0, extra=0.0, send=0.12: C.append(S.Cue(t, name, desc, lambda g=gen: (g(), 0.0), naive, 'event', p, extra, send=send))
Bd = lambda t, name, desc, gen, naive=-12, extra=0.0: C.append(S.Cue(t, name, desc, lambda g=gen: (g(), 0.0), naive, 'bed', 0.0, extra, send=0.05))
Bd(0.0, 'night_bed', '4 a.m. street air', lambda: S.night_bed(7.0, R(101), 0.25, 0.006, 0.5), -16)
Bd(0.0, 'idle', 'truck engine idling', lambda: rumble(7.0, 102) * 1.3, -13)
Bd(7.0, 'xray_hum', 'X-ray stage hum', lambda: rumble(4.0, 103) + 0.25 * hiss(4.0, 104, 400, 1600), -15)
Bd(11.0, 'dawn_bed', 'dawn street, first birds', lambda: S.day_bed(3.2, R(105), 0, 0.5), -13)
# shot 1: the orbit round the worker
E(0.15, 'orbit_whoosh', 'camera slides round him', lambda: G.whoosh(2.4, R(110), 0.5, 200, 2400, 0.5, 0.3, 0.3), -15, p=-0.3)
for k in range(5): E(0.5 + k * 1.3, 'beacon', 'amber beacon relay', lambda k=k: tick(111 + k, 2400), -16, p=0.3)
# shot 2: the blade comes down, the bags burst, he shouts
E(fr(98), 'hyd_groan', 'packer blade sweeps down', lambda: hyd(1.0, 62, 92, 1), -7)
E(fr(115), 'plastic_crack', 'bags + bottles crushed', lambda: crack(2, 44, 0.55), -6)
E(fr(116), 'crush_thump', 'blade bottoms out', lambda: thump(70, 3, 0.6), -7)
E(fr(122), 'hyd_stroke', 'carriage stroke', lambda: hyd(1.4, 80, 105, 4, 0.35), -9)
E(fr(170), 'step', 'he steps back', lambda: thump(120, 5, 0.25, 0.6) * 0.6, -14)
# shot 3: X-ray
E(fr(206), 'xfade_whoosh', 'into the X-ray', lambda: G.whoosh(0.7, R(120), 0.6, 300, 4200, 0.6, 0.2, 0.25), -11)
for k, f0 in enumerate((214, 258, 302)): E(fr(f0), 'xr_hyd', 'cylinders extend', lambda k=k: hyd(1.1, 70 + 6 * k, 98 + 6 * k, 121 + k, 0.3), -10, p=0.2)
for k, f0 in enumerate(range(234, 287, 4)): E(fr(f0), 'count_tick', 'counter climbs', lambda k=k: tick(130 + k, 2600 + 60 * k), -15, p=0.35)
E(fr(288), 'count_ding', '36 tonnes lands', lambda: mixa(clank(140, 0.7) * 0.5, beep(1320)[:ns(0.18)] * 0.5), -9, p=0.35)
# shot 4: dawn, the truck pulls away
E(fr(327), 'xfade_whoosh2', 'out to the dawn street', lambda: G.whoosh(0.8, R(150), 0.55, 250, 3600, 0.6, 0.2, 0.25), -12)
E(fr(336), 'engine_away', 'truck pulls away', lambda: rumble(2.8, 151) * 1.6 * np.linspace(1, 0.35, ns(2.8)), -10)
E(fr(338), 'air_brake', 'air brake releases', lambda: hiss(0.5, 152, 1800, 7000), -13)

voice = D.load('vo/voice.wav'); v_ref = D.integrated(voice)
stem, C = S.render(C, v_ref, DUR)
D.write_wav('sfx.wav', stem)
os.makedirs('work', exist_ok=True)
with open('work/cues.md', 'w', encoding='utf-8') as fh:
    fh.write('# Garbage truck, v4 proof scene (15 s, English): cue sheet\n\nVoice integrated %.1f LUFS. Music map: low drone + sparse plucks on the night street (0-7 s, timpani on the crush at 3.87 s)\n' % v_ref)
    fh.write('-> curious pluck ostinato + music box in the X-ray (7-11 s, climbs to the 36-tonne ding at 9.6 s) -> warm major pad + glock at dawn (11-14.2 s, gated on the last word).\n\n')
    fh.write(S.cue_table(C, v_ref) + chr(10))
print('music levels', lev); print('sfx events', len(C), 'v_ref', round(v_ref, 1))
