"""Synthesized music bed + SFX stems for "เศษกระจกที่หมอหาไม่เจอ EP1". Writes music.wav and sfx.wav only (mix.py sets levels)."""
import numpy as np, wave

SR = 48000
TOTAL = 3150
DUR = TOTAL / 30
N = int(DUR * SR)
rng = np.random.default_rng(11)
F = lambda f: f / 30

def write(path, x):
    x = np.clip(x, -1, 1); w = wave.open(path, "wb"); w.setnchannels(1); w.setsampwidth(2); w.setframerate(SR)
    w.writeframes((x * 32767).astype(np.int16).tobytes()); w.close()

def env(n, a=0.005, r=0.2):
    t = np.arange(n) / SR
    return np.minimum(1, t / max(a, 1e-4)) * np.exp(-t / r)
def lp(x, cutoff):
    X = np.fft.rfft(x); f = np.fft.rfftfreq(len(x), 1 / SR); X *= 1 / (1 + (f / cutoff) ** 4); return np.fft.irfft(X, len(x)).astype(np.float32)
def hp(x, cutoff):
    X = np.fft.rfft(x); f = np.fft.rfftfreq(len(x), 1 / SR); X *= 1 - 1 / (1 + (f / cutoff) ** 4); return np.fft.irfft(X, len(x)).astype(np.float32)
def place(buf, sig, t0, gain=1.0):
    i = int(t0 * SR); j = min(len(buf), i + len(sig))
    if i < len(buf) and j > i: buf[i:j] += sig[: j - i] * gain
def noise(d): return rng.standard_normal(int(d * SR)).astype(np.float32)
midi = lambda m: 440 * 2 ** ((m - 69) / 12)

# ---------------- music: soft mystery piano + pad (A minor), stops at the lump, drone after ----------------
music = np.zeros(N, np.float32)
def piano(f, dur=1.6, vel=0.5):
    n = int(dur * SR); t = np.arange(n) / SR
    s = sum((0.55 ** k) * np.sin(2 * np.pi * f * (k + 1) * t * (1 + 0.0004 * k)) for k in range(5))
    return (s * env(n, 0.004, dur * 0.32) * vel).astype(np.float32)
def pad(fs, dur):
    n = int(dur * SR); t = np.arange(n) / SR; s = np.zeros(n)
    for f in fs:
        for d in (-0.15, 0.15): s += np.sin(2 * np.pi * (f + d) * t) + 0.3 * np.sin(2 * np.pi * 2 * (f + d) * t)
    a = np.minimum(1, t / 0.8) * np.minimum(1, (dur - t) / 0.8).clip(0)
    return lp((s * a).astype(np.float32), 1400) / len(fs) * 0.35
BPM = 76; beat = 60 / BPM; bar = 4 * beat
prog = [[57, 60, 64], [53, 57, 60], [55, 59, 62], [52, 56, 59]]   # Am F G E
arp = [0, 1, 2, 1, 0, 2, 1, 2]
def section(t0, t1, vel=0.45, padg=1.0):
    t = t0; b = 0
    while t < t1 - 0.05:
        ch = prog[b % 4]
        place(music, pad([midi(m - 12) for m in ch], min(bar, t1 - t) + 0.6), t, padg)
        place(music, piano(midi(ch[0] - 24), 2.4, vel * 0.9), t)
        for k, idx in enumerate(arp):
            tk = t + k * beat / 2
            if tk < t1: place(music, piano(midi(ch[idx] + 12), 1.2, vel * (0.55 if k % 2 else 0.75)), tk)
        t += bar; b += 1
section(F(6), F(545), 0.42)                      # hook through the hallway
section(F(742), F(1857), 0.36, 0.8)              # ER -> post-op: gentle, trusting
# music stops at the lump (1858); low drone holds the tension to the reveal
n = N - int(F(1858) * SR); t = np.arange(n) / SR
drone = (np.sin(2 * np.pi * 55 * t) + 0.5 * np.sin(2 * np.pi * 82.4 * t + 0.3 * np.sin(2 * np.pi * 0.2 * t))) * 0.25
drone *= np.minimum(1, t / 3.0); place(music, lp(drone.astype(np.float32), 400), F(1858))
# the slow-motion crash: a held low pad only
place(music, pad([midi(45), midi(52)], F(740) - F(546)), F(546), 0.9)
# the final reveal: a lone piano motif over the drone
for k, m in enumerate([69, 72, 76, 74, 72, 69, 71, 64]):
    place(music, piano(midi(m), 2.2, 0.5), F(2830) + k * beat)
place(music, piano(midi(57), 4.0, 0.6), F(2940)); place(music, pad([midi(45), midi(52), midi(57)], DUR - F(2940)), F(2940), 1.1)
fade = np.ones(N, np.float32); k0 = int((DUR - 1.2) * SR); fade[k0:] = np.linspace(1, 0, N - k0); music *= fade

# ---------------- sfx ----------------
sfx = np.zeros(N, np.float32)
def thunk(f0=90, d=0.3):
    n = int(d * SR); t = np.arange(n) / SR
    return (np.sin(2 * np.pi * f0 * t * (1 + 0.6 * np.exp(-t * 40))) * np.exp(-t * 14) + lp(noise(d), 1200) * np.exp(-t * 30) * 0.5).astype(np.float32)
def step():
    d = 0.12; n = int(d * SR); t = np.arange(n) / SR
    return (hp(lp(noise(d), 3000), 300) * np.exp(-t * 60) * 0.7 + np.sin(2 * np.pi * 110 * t) * np.exp(-t * 50) * 0.4).astype(np.float32)
def shatter(d=2.2):
    n = int(d * SR); t = np.arange(n) / SR
    s = hp(noise(d), 2500) * np.exp(-t * 2.5) * 1.2
    for k in range(70):  # tinkling pieces
        tk = rng.uniform(0.02, d * 0.85); i = int(tk * SR); f = rng.uniform(2500, 7500); m = int(0.12 * SR); tt = np.arange(m) / SR
        g = np.sin(2 * np.pi * f * tt) * np.exp(-tt * 40) * rng.uniform(0.15, 0.6) * np.exp(-tk * 1.2)
        s[i:i + m] += g[: n - i]
    s[: int(0.25 * SR)] += thunk(70, 0.25) * 1.5
    return s.astype(np.float32)
def whoosh(d=0.5):
    n = int(d * SR); t = np.arange(n) / SR
    return (lp(noise(d), 1500) * np.sin(np.pi * t / d) ** 2 * 0.6).astype(np.float32)
def ting():
    n = int(1.4 * SR); t = np.arange(n) / SR
    return (sum(np.sin(2 * np.pi * f * t) * np.exp(-t * k) for f, k in [(2093, 4), (3136, 6), (4186, 8)]) * 0.3).astype(np.float32)
def sting():
    n = int(2.4 * SR); t = np.arange(n) / SR
    return (np.sin(2 * np.pi * 41 * t) * np.exp(-t * 1.2) * 1.2 + lp(noise(2.4), 700) * np.exp(-t * 5) * 0.8).astype(np.float32)
def beep(f=1000, d=0.12):
    n = int(d * SR); t = np.arange(n) / SR
    return (np.sin(2 * np.pi * f * t) * np.minimum(1, t / 0.005) * np.minimum(1, (d - t) / 0.01)).astype(np.float32) * 0.5
def hum(d, f0=60, bright=900):
    n = int(d * SR); t = np.arange(n) / SR
    s = 0.4 * np.sin(2 * np.pi * f0 * t) + 0.2 * np.sin(2 * np.pi * 2 * f0 * t) + lp(noise(d), bright) * 0.5
    a = np.minimum(1, t / 0.3) * np.minimum(1, (d - t) / 0.3).clip(0); return (s * a).astype(np.float32)
def room(d, cutoff=500, g=0.6):
    n = int(d * SR); t = np.arange(n) / SR
    a = np.minimum(1, t / 0.25) * np.minimum(1, (d - t) / 0.25).clip(0)
    return (lp(noise(d), cutoff) * g * a).astype(np.float32)
def motor(d):
    n = int(d * SR); t = np.arange(n) / SR; f = 140 + 30 * np.sin(np.pi * t / d)
    s = np.sin(2 * np.pi * np.cumsum(f) / SR) * 0.4 + hp(lp(noise(d), 2000), 600) * 0.3
    return (s * np.sin(np.pi * t / d) ** 0.5).astype(np.float32)
def key():
    d = 0.05; n = int(d * SR); t = np.arange(n) / SR
    return (hp(noise(d), 2000) * np.exp(-t * 120) * 0.8).astype(np.float32)
def snip():
    d = 0.08; n = int(d * SR); t = np.arange(n) / SR
    return (hp(noise(d), 3500) * np.exp(-t * 90) + np.sin(2 * np.pi * 3200 * t) * np.exp(-t * 80) * 0.3).astype(np.float32)
def tick():
    d = 0.03; n = int(d * SR); t = np.arange(n) / SR
    return (np.sin(2 * np.pi * 2400 * t) * np.exp(-t * 200)).astype(np.float32) * 0.6
def crickets(d):
    n = int(d * SR); t = np.arange(n) / SR
    gate = (np.sin(2 * np.pi * 28 * t) > 0.3) * (np.sin(2 * np.pi * 0.9 * t) > -0.2)
    return (np.sin(2 * np.pi * 4300 * t) * gate * 0.12).astype(np.float32)

# room beds per set (the slow-motion crash keeps only the shatter tail + air)
place(sfx, hum(F(225), 50, 300), 0, 0.5)                                    # hook: CT room hum
place(sfx, room(F(546) - F(225), 700, 0.35), F(225))                       # hallway murmur
place(sfx, hum(F(1050) - F(741), 60, 900), F(741), 0.25)                   # ER
place(sfx, crickets(F(1235) - F(1051)), F(1051)); place(sfx, room(F(1235) - F(1051), 250, 0.25), F(1051))
place(sfx, hum(F(1420) - F(1236), 50, 400), F(1236), 0.5)                  # CT 1
place(sfx, room(F(1720) - F(1421), 400, 0.25), F(1421))                    # ward
place(sfx, room(F(1975) - F(1721), 300, 0.2), F(1721))                     # bathroom
place(sfx, hum(F(2187) - F(1976), 50, 400), F(1976), 0.5)                  # CT 2
place(sfx, hum(F(2260) - F(2188), 60, 1200), F(2188), 0.35)                # OR
place(sfx, room(F(2610) - F(2261), 400, 0.25), F(2261))                    # ward again
place(sfx, room(DUR - F(2611), 220, 0.22), F(2611)); place(sfx, crickets(DUR - F(2611)) * 0.6, F(2611))

place(sfx, whoosh(0.8), F(2), 0.4)                                          # hook push-in
place(sfx, ting(), F(176), 0.5)                                             # "2 ครั้ง" caption
t = F(225)                                                                  # hallway footsteps (1.3 m/s)
while t < F(545): place(sfx, step(), t, 0.7); t += 0.62
t = F(546)                                                                  # the rush to the door
while t < F(596): place(sfx, step(), t, 0.8); t += 0.45
place(sfx, shatter(2.4), F(596), 1.0)                                       # IMPACT
place(sfx, whoosh(1.6), F(600), 0.35)                                       # slow-motion air
for f in (790, 820, 852, 880): place(sfx, snip(), F(f), 0.6)                # ER stitches
for k in range(10): place(sfx, beep(880, 0.08), F(745) + k * 1.0, 0.25)
place(sfx, whoosh(0.5), F(1048), 0.5)                                       # time jump
for k in range(6): place(sfx, tick(), F(1060) + k * 1.0, 0.4)               # bedroom clock
place(sfx, sting() * 0.4, F(1168), 0.6)                                     # the swelling
place(sfx, motor(2.0), F(1252), 0.6)                                        # CT couch
for f in (1320, 1335): place(sfx, beep(1320, 0.1), F(f), 0.45)
place(sfx, ting(), F(1345), 0.45)                                           # shard found
for a, b, hr in ((1421, 1720, 72), (2261, 2380, 76), (2380, 2610, 84)):     # ward ECG at the monitor's rate
    t = F(a)
    while t < F(b): place(sfx, beep(1000, 0.07), t, 0.22); t += 60 / hr
place(sfx, whoosh(0.5), F(1718), 0.5)                                       # time jump
place(sfx, sting(), F(1858), 0.9)                                           # the lump (music stops here)
for f in (1994, 2010): place(sfx, beep(1320, 0.1), F(f), 0.45)
place(sfx, ting(), F(2062), 0.5)                                            # second shard
place(sfx, thunk(70, 0.4), F(2188), 0.8)                                    # OR lamp on
place(sfx, whoosh(0.4), F(2605), 0.4)
for k in range(28): place(sfx, key(), F(2616) + k * 0.17 + rng.uniform(0, 0.05), 0.5)
place(sfx, ting(), F(2722), 0.55)                                           # the IE plate
place(sfx, thunk(55, 0.5), F(2822), 0.7)                                    # into the spreadsheet
for k in range(4): place(sfx, beep(1600, 0.05), F(2870) + k * 0.53, 0.25)   # blinking ???
for f in (2945, 2985, 3030): place(sfx, whoosh(0.3), F(f), 0.35)            # caption pops

write("music.wav", music / (np.max(np.abs(music)) or 1) * 0.9)
write("sfx.wav", sfx / (np.max(np.abs(sfx)) or 1) * 0.9)
print("music.wav, sfx.wav", round(DUR, 2), "s")
