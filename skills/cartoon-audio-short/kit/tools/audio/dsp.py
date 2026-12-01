# Small DSP kit for the 2.5D shorts soundtrack, NUMPY ONLY (scipy is not installed on this PC).
# Ported from github.com/mromidev/claude-animated-shorts (MIT, templates/audio/dsp.py) and rewritten without scipy:
# IIR filters are applied in the frequency domain with their exact complex response (zero-padded, so no wrap-around),
# Butterworth low/high/band-pass are built from RBJ biquads, convolution is FFT based, STFT is our own overlap-add.
# Contents: filters, noise colours, envelopes, STFT spectral shaping, modal / additive helpers, stereo placement,
# synthetic reverb IRs, ITU-R BS.1770-4 loudness (integrated / momentary / short-term / LRA), 4x true peak,
# 16/24-bit WAV read/write, resampling, sliding min / mean filters.
import wave
import numpy as np

SR = 48000
TAU = 2 * np.pi


def ns(t):
    return int(round(t * SR))


def tt(dur):
    return np.arange(ns(dur)) / SR


def dbg(db):
    return 10.0 ** (np.asarray(db) / 20.0)


def rng(seed):
    return np.random.default_rng(seed)


# ---------------------------------------------------------------- FFT helpers
def fast_len(n):
    """smallest 2-3-5-smooth integer >= n (fast FFT sizes)"""
    best = 1 << int(np.ceil(np.log2(max(n, 1))))
    p5 = 1
    while p5 < best:
        p35 = p5
        while p35 < best:
            q = p35
            while q < n:
                q *= 2
            best = min(best, q)
            p35 *= 3
        p5 *= 5
    return best


def _resp(b, a, nfft):
    """complex frequency response of b/a at the rfft bins of size nfft"""
    w = np.exp(-1j * TAU * np.arange(nfft // 2 + 1) / nfft)
    B = np.polyval(np.asarray(b, complex)[::-1], w)
    A = np.polyval(np.asarray(a, complex)[::-1], w)
    return B / A


def filt_fft(x, H_of, tail=0.5):
    """apply a frequency response H_of(nfft) (complex, rfft bins) to x along the last axis, causal-style with a
    zero-padded tail of `tail` seconds so IIR ringing does not wrap around"""
    x = np.asarray(x, float)
    n = x.shape[-1]
    nfft = fast_len(n + ns(tail))
    X = np.fft.rfft(x, nfft, axis=-1)
    y = np.fft.irfft(X * H_of(nfft), nfft, axis=-1)
    return y[..., :n]


def lfilter(b, a, x, tail=0.5):
    """IIR filter (like scipy.signal.lfilter with zero initial state) via the exact frequency response"""
    return filt_fft(x, lambda nf: _resp(b, a, nf), tail)


def lfilter_loop(b, a, x):
    """direct-form I recursion in python, for SHORT control signals (a few 10k samples)"""
    b = np.asarray(b, float) / a[0]
    a = np.asarray(a, float) / a[0]
    y = np.zeros(len(x))
    nb, na = len(b), len(a)
    for i in range(len(x)):
        acc = 0.0
        for k in range(nb):
            if i - k >= 0:
                acc += b[k] * x[i - k]
        for k in range(1, na):
            if i - k >= 0:
                acc -= a[k] * y[i - k]
        y[i] = acc
    return y


# ---------------------------------------------------------------- biquads (RBJ cookbook)
def biquad(kind, f0, q=0.707, gain_db=0.0):
    A = 10 ** (gain_db / 40)
    w = TAU * min(f0, SR * 0.49) / SR
    cw, sw = np.cos(w), np.sin(w)
    al = sw / (2 * q)
    if kind == "peak":
        b = [1 + al * A, -2 * cw, 1 - al * A]; a = [1 + al / A, -2 * cw, 1 - al / A]
    elif kind == "bpf":
        b = [al, 0.0, -al]; a = [1 + al, -2 * cw, 1 - al]
    elif kind == "lpf":
        b = [(1 - cw) / 2, 1 - cw, (1 - cw) / 2]; a = [1 + al, -2 * cw, 1 - al]
    elif kind == "hpf":
        b = [(1 + cw) / 2, -(1 + cw), (1 + cw) / 2]; a = [1 + al, -2 * cw, 1 - al]
    elif kind == "lowshelf":
        sa = 2 * np.sqrt(A) * al
        b = [A * ((A + 1) - (A - 1) * cw + sa), 2 * A * ((A - 1) - (A + 1) * cw), A * ((A + 1) - (A - 1) * cw - sa)]
        a = [(A + 1) + (A - 1) * cw + sa, -2 * ((A - 1) + (A + 1) * cw), (A + 1) + (A - 1) * cw - sa]
    elif kind == "highshelf":
        sa = 2 * np.sqrt(A) * al
        b = [A * ((A + 1) + (A - 1) * cw + sa), -2 * A * ((A - 1) + (A + 1) * cw), A * ((A + 1) + (A - 1) * cw - sa)]
        a = [(A + 1) - (A - 1) * cw + sa, 2 * ((A - 1) - (A + 1) * cw), (A + 1) - (A - 1) * cw - sa]
    else:
        raise ValueError(kind)
    a = np.array(a, float)
    return np.array(b, float) / a[0], a / a[0]


def _onepole(kind, f):
    """first-order Butterworth (bilinear) low / high pass"""
    k = np.tan(np.pi * min(f, SR * 0.49) / SR)
    if kind == "lp":
        return np.array([k, k]) / (1 + k), np.array([1, (k - 1) / (1 + k)])
    return np.array([1, -1]) / (1 + k), np.array([1, (k - 1) / (1 + k)])


def _butter_resp(kind, f, order, nfft):
    """Butterworth response of order 1-4 as a cascade of one-pole + Q-tuned biquads (exact Butterworth Qs)"""
    H = np.ones(nfft // 2 + 1, complex)
    qs = {1: [], 2: [0.7071], 3: [1.0], 4: [0.5412, 1.3066]}[order]
    if order in (1, 3):
        b, a = _onepole(kind, f); H *= _resp(b, a, nfft)
    for q in qs:
        b, a = biquad("lpf" if kind == "lp" else "hpf", f, q); H *= _resp(b, a, nfft)
    return H


def lp(x, f, order=2):
    return filt_fft(x, lambda nf: _butter_resp("lp", min(f, SR * 0.45), order, nf), 0.1)


def hp(x, f, order=2):
    return filt_fft(x, lambda nf: _butter_resp("hp", f, order, nf), 0.1)


def bp(x, lo, hi, order=2):
    hi = min(hi, SR * 0.45)
    return filt_fft(x, lambda nf: _butter_resp("hp", lo, order, nf) * _butter_resp("lp", hi, order, nf), 0.1)


def peq(x, f0, gain_db, q=1.0):
    b, a = biquad("peak", f0, q, gain_db)
    return lfilter(b, a, x, 0.1)


def shelf(x, f0, gain_db, kind="high", q=0.707):
    b, a = biquad("highshelf" if kind == "high" else "lowshelf", f0, q, gain_db)
    return lfilter(b, a, x, 0.1)


def reson(x, f0, q):
    b, a = biquad("bpf", f0, q)
    return lfilter(b, a, x, min(1.5, 4 * q / max(f0, 20)))


def resbank(x, modes):
    """parallel resonators in ONE FFT: modes = [(freq, q, gain)]"""
    modes = [(f, q, g) for f, q, g in modes if f < SR * 0.45]
    if not modes:
        return np.zeros_like(x)
    tail = min(1.5, max(4 * q / max(f, 20) for f, q, g in modes))

    def H(nf):
        h = np.zeros(nf // 2 + 1, complex)
        for f, q, g in modes:
            b, a = biquad("bpf", f, q); h += g * _resp(b, a, nf)
        return h
    return filt_fft(x, H, tail)


# ---------------------------------------------------------------- noise
def colored(n, r, slope=0.0, lo=20.0):
    """noise with power spectrum ~ f^-slope (0 white, 1 pink, 2 brown), unit std"""
    X = np.fft.rfft(r.standard_normal(n))
    f = np.maximum(np.fft.rfftfreq(n, 1 / SR), lo)
    x = np.fft.irfft(X * f ** (-slope / 2), n)
    return x / (np.std(x) + 1e-12)


def smooth_noise(n, r, rate_hz, ctrl=200):
    """slow random curve in [-1, 1]-ish (low-passed control noise), e.g. for gusts or pitch drift"""
    m = max(8, int(n / SR * ctrl) + 8)
    c = r.standard_normal(m)
    C = np.fft.rfft(c)
    f = np.fft.rfftfreq(m, 1 / ctrl)
    C *= 1 / (1 + (f / max(rate_hz, 1e-3)) ** 4)       # zero-phase 2nd-order-ish low-pass
    c = np.fft.irfft(C, m)
    c /= np.max(np.abs(c)) + 1e-12
    return np.interp(np.arange(n) / SR * ctrl, np.arange(m), c)


# ---------------------------------------------------------------- envelopes / shaping
def ramp(n, kind="cos"):
    u = np.linspace(0, 1, max(n, 1))
    return 0.5 - 0.5 * np.cos(np.pi * u) if kind == "cos" else u


def fades(x, fin=0.003, fout=0.01):
    x = np.array(x, dtype=float, copy=True)
    a, b = ns(fin), ns(fout)
    n = x.shape[-1]
    if a > 0:
        x[..., : min(a, n)] *= ramp(a)[: min(a, n)]
    if b > 0:
        x[..., max(0, n - b):] *= ramp(b)[::-1][-min(b, n):]
    return x


def curve(n, pts, t0=0.0):
    """piecewise-linear automation sampled per audio sample: pts = [(time_s, value)] relative to t0"""
    return np.interp(t0 + np.arange(n) / SR, [p[0] for p in pts], [p[1] for p in pts])


def stft(x, nper=1024, hop=256):
    w = np.hanning(nper + 1)[:-1]
    n = len(x)
    pad = np.pad(x, (nper // 2, nper // 2 + hop))
    frames = 1 + (len(pad) - nper) // hop
    idx = np.arange(nper)[None, :] + hop * np.arange(frames)[:, None]
    Z = np.fft.rfft(pad[idx] * w[None, :], axis=1).T          # (bins, frames)
    t = (np.arange(frames) * hop) / SR
    f = np.fft.rfftfreq(nper, 1 / SR)
    return f, t, Z, (n, nper, hop, w)


def istft(Z, meta):
    n, nper, hop, w = meta
    frames = Z.shape[1]
    y = np.zeros(nper + hop * (frames - 1))
    norm = np.zeros_like(y)
    seg = np.fft.irfft(Z.T, nper, axis=1)
    for i in range(frames):
        y[i * hop: i * hop + nper] += seg[i] * w
        norm[i * hop: i * hop + nper] += w * w
    y = y / np.maximum(norm, 1e-8)
    return y[nper // 2: nper // 2 + n]


def shape(x, gain, nper=1024, hop=256):
    """time-varying spectral gain via STFT; gain(times[F], freqs[B]) -> (B, F) magnitude multipliers"""
    f, t, Z, meta = stft(np.asarray(x, float), nper, hop)
    return istft(Z * gain(t, f), meta)


def phase(f):
    """instantaneous frequency (Hz per sample) -> phase (rad)"""
    return TAU * np.cumsum(f) / SR


def modal(dur, modes, r=None, glide=0.0, glide_tau=0.02):
    """sum of exponentially decaying sines: modes = [(freq, amp, tau)]; optional common pitch glide (fraction)"""
    t = tt(dur)
    y = np.zeros_like(t)
    g = 1 + glide * np.exp(-t / glide_tau) if glide else None
    for m in modes:
        f, a, tau = m[0], m[1], m[2]
        if f >= SR * 0.45:
            continue
        ph0 = r.uniform(0, TAU) if r is not None else 0.0
        y += a * np.exp(-t / tau) * (np.sin(TAU * f * t + ph0) if g is None else np.sin(phase(f * g) + ph0))
    return y


def impulse_train(times, dur, amps=None):
    x = np.zeros(ns(dur) + 1)
    for i, tm in enumerate(times):
        k = ns(tm)
        if 0 <= k < len(x):
            x[k] += 1.0 if amps is None else amps[i]
    return x


# ---------------------------------------------------------------- stereo
def pan(x, p=0.0):
    """constant-power pan of a mono signal; centre gives L = R = x"""
    th = (float(np.clip(p, -1, 1)) + 1) * np.pi / 4
    return np.stack([x * np.cos(th), x * np.sin(th)]) * np.sqrt(2)


def st(x):
    x = np.asarray(x, float)
    if x.ndim == 1:
        return np.stack([x, x])
    return np.concatenate([x, x]) if x.shape[0] == 1 else x


def place(buf, x, t, gain=1.0):
    """add x (mono or stereo) into buf (2, N) starting at time t (s)"""
    x = st(x)
    i = ns(t)
    a, b = max(0, i), min(buf.shape[1], i + x.shape[1])
    if b > a:
        buf[:, a:b] += gain * x[:, a - i: b - i]


def place_mono(buf, x, t):
    i = ns(t)
    a, b = max(0, i), min(len(buf), i + len(x))
    if b > a:
        buf[a:b] += x[a - i: b - i]


def widen(x, r, ms=11.0, amount=0.5):
    """decorrelate a mono sound into stereo (short complementary delays), keeps the centre image"""
    d = ns(ms / 1000)
    y = np.pad(x, (0, d))
    dl = np.pad(x, (d, 0))
    return np.stack([y + amount * 0.5 * dl, y - amount * 0.5 * dl])[:, : len(x)] / (1 + 0.25 * amount)


# ---------------------------------------------------------------- reverb
def make_ir(rt60, seed, length=None, pre=0.012, hf=1.0, early=(), density_lp=None):
    """stereo IR: decorrelated decaying noise, highs decay faster (hf), optional early reflections [(t, gain, pan)]"""
    r = rng(seed)
    n = ns(length or rt60 * 1.25)
    t = np.arange(n) / SR
    ir = np.zeros((2, n))
    for ch in range(2):
        z = r.standard_normal(n) * np.exp(-6.91 * t / rt60)
        z = shape(z, lambda T, F: np.exp(-6.91 * np.maximum(T[None, :], 0) / rt60 * hf * (F[:, None] / 5000.0) ** 1.2), 512, 128)
        z[: ns(0.02)] *= ramp(ns(0.02))
        ir[ch] = z
    if density_lp:
        ir = lp(ir, density_lp, 1)
    for et, eg, ep in early:
        k = ns(et)
        if k < n:
            spike = np.zeros(n); spike[k] = 1.0
            ir += eg * pan(lp(spike, 6000, 1), ep) * np.sqrt(np.mean(ir ** 2) * 2000)
    ir /= np.sqrt(np.sum(ir ** 2) / 2)
    return np.concatenate([np.zeros((2, ns(pre))), ir], axis=1)


def fftconvolve(a, b):
    n = len(a) + len(b) - 1
    nf = fast_len(n)
    return np.fft.irfft(np.fft.rfft(a, nf) * np.fft.rfft(b, nf), nf)[:n]


def convolve_st(x, ir):
    """x mono (n) or stereo (2, n) send -> stereo wet (2, n) (tail cropped)"""
    n = x.shape[-1]
    if x.ndim == 1:
        return np.stack([fftconvolve(x, ir[c])[:n] for c in range(2)])
    return np.stack([fftconvolve(x[c], ir[c])[:n] for c in range(2)])


# ---------------------------------------------------------------- sliding filters (ndimage replacements)
def uniform_filter1d(x, size):
    """centred moving average, edges = nearest"""
    h = size // 2
    p = np.pad(np.asarray(x, float), (h, size - h - 1), mode="edge")
    c = np.concatenate([[0.0], np.cumsum(p)])
    return (c[size:] - c[:-size]) / size


def minimum_filter1d(x, size):
    """centred sliding minimum (van Herk / Gil-Werman, O(n)), edges = nearest"""
    x = np.asarray(x, float)
    h = size // 2
    p = np.pad(x, (h, size - h - 1), mode="edge")
    n = len(p)
    m = -(-n // size) * size
    q = np.pad(p, (0, m - n), mode="edge").reshape(-1, size)
    g = np.minimum.accumulate(q, axis=1).ravel()
    hh = np.minimum.accumulate(q[:, ::-1], axis=1)[:, ::-1].ravel()
    i = np.arange(len(x))
    return np.minimum(hh[i], g[i + size - 1])


# ---------------------------------------------------------------- loudness (ITU-R BS.1770-4 / EBU R128)
_KB1 = np.array([1.53512485958697, -2.69169618940638, 1.19839281085285])
_KA1 = np.array([1.0, -1.69065929318241, 0.73248077421585])
_KB2 = np.array([1.0, -2.0, 1.0])
_KA2 = np.array([1.0, -1.99004745483398, 0.99007225036621])


def kfilt(x):
    """K-weighting (pre-filter shelf + RLB high-pass) for 48 kHz"""
    return filt_fft(x, lambda nf: _resp(_KB1, _KA1, nf) * _resp(_KB2, _KA2, nf), 0.05)


def _blocks(x, win, hop):
    x = st(x)
    z2 = kfilt(x) ** 2
    c = np.concatenate([np.zeros((2, 1)), np.cumsum(z2, axis=-1)], axis=-1)
    w, h = ns(win), ns(hop)
    if x.shape[1] < w:
        z = (c[:, -1] / w).sum()
        return np.array([-0.691 + 10 * np.log10(z + 1e-30)]), np.array([z])
    s = np.arange(0, x.shape[1] - w + 1, h)
    z = ((c[:, s + w] - c[:, s]) / w).sum(0)
    return -0.691 + 10 * np.log10(z + 1e-30), z


def integrated(x):
    L, z = _blocks(x, 0.4, 0.1)
    keep = L > -70
    if not keep.any():
        return -np.inf
    rel = -0.691 + 10 * np.log10(z[keep].mean()) - 10
    k2 = keep & (L > rel)
    return -0.691 + 10 * np.log10(z[k2].mean())


def momentary(x, hop=0.01):
    return _blocks(x, 0.4, hop)[0]


def momentary_max(x):
    return float(momentary(x).max())


def short_term(x, hop=0.1):
    return _blocks(x, 3.0, hop)[0]


def lra(x):
    L, z = _blocks(x, 3.0, 0.1)
    keep = L > -70
    if keep.sum() < 2:
        return 0.0
    rel = -0.691 + 10 * np.log10(z[keep].mean()) - 20
    v = L[keep & (L > rel)]
    return float(np.percentile(v, 95) - np.percentile(v, 10))


def upsample4_abs_max(x, chunk=None):
    """per-sample max |x| of the 4x band-limited upsampled signal (FFT interpolation, chunked with overlap):
    returns an array of length n (the max over the 4 sub-samples following each sample)"""
    x = st(x)
    n = x.shape[1]
    chunk = chunk or ns(4.0)
    ov = 2048
    out = np.zeros(n)
    for a in range(0, n, chunk):
        lo, hi = max(0, a - ov), min(n, a + chunk + ov)
        seg = x[:, lo:hi]
        m = seg.shape[1]
        X = np.fft.rfft(seg, axis=-1)
        Y = np.zeros((2, 2 * m + 1), complex)            # 4m-point spectrum has 2m + 1 rfft bins
        Y[:, : X.shape[1]] = X
        up = np.fft.irfft(Y, 4 * m, axis=-1) * 4
        pk = np.abs(up).max(0).reshape(m, 4).max(1)
        b0 = a - lo
        out[a: min(n, a + chunk)] = pk[b0: b0 + min(chunk, n - a)]
    return out


def true_peak(x):
    return 20 * np.log10(upsample4_abs_max(x).max() + 1e-30)


def norm_to(x, target_lufs, mode="momentary"):
    """scale x so its max momentary (events) or integrated (beds) loudness hits target"""
    cur = momentary_max(x) if mode == "momentary" else integrated(x)
    if not np.isfinite(cur):
        return x
    return x * dbg(target_lufs - cur)


# ---------------------------------------------------------------- wav io + resampling
def read_wav(path):
    with wave.open(path, "rb") as w:
        n, ch, sw, sr = w.getnframes(), w.getnchannels(), w.getsampwidth(), w.getframerate()
        raw = w.readframes(n)
    if sw == 2:
        x = np.frombuffer(raw, "<i2").astype(np.float64) / 32768.0
    elif sw == 3:
        b = np.frombuffer(raw, np.uint8).reshape(-1, 3).astype(np.int32)
        v = b[:, 0] | (b[:, 1] << 8) | (b[:, 2] << 16)
        x = np.where(v >= 1 << 23, v - (1 << 24), v).astype(np.float64) / float(1 << 23)
    elif sw == 4:
        x = np.frombuffer(raw, "<i4").astype(np.float64) / float(1 << 31)
    else:
        raise ValueError(sw)
    return x.reshape(-1, ch).T, sr


def resample(x, sr_from, sr_to=SR):
    """band-limited FFT resampling along the last axis (fine for voice files: 24/44.1 kHz -> 48 kHz)"""
    if sr_from == sr_to:
        return x
    n = x.shape[-1]
    m = int(round(n * sr_to / sr_from))
    X = np.fft.rfft(x, axis=-1)
    k = min(X.shape[-1], m // 2 + 1)
    Y = np.zeros(x.shape[:-1] + (m // 2 + 1,), complex)
    Y[..., :k] = X[..., :k]
    return np.fft.irfft(Y, m, axis=-1) * (m / n)


def load(path, mono=False):
    """read any 16/24/32-bit wav as float (2, n) at SR (or (n,) when mono=True)"""
    x, sr = read_wav(path)
    x = resample(x, sr, SR)
    if mono:
        return x.mean(0)
    return st(x[0]) if x.shape[0] == 1 else x[:2]


def write_wav(path, x, bits=24):
    x = st(x)
    ch, n = x.shape
    if bits == 24:
        q = np.clip(np.round(x.T * 8388607.0), -8388608, 8388607).astype("<i4")
        data = np.ascontiguousarray(q).view(np.uint8).reshape(n, ch, 4)[:, :, :3].tobytes()
        sw = 3
    else:
        q = np.clip(np.round(x.T * 32767.0), -32768, 32767).astype("<i2")
        data = q.tobytes()
        sw = 2
    with wave.open(path, "wb") as w:
        w.setnchannels(ch)
        w.setsampwidth(sw)
        w.setframerate(SR)
        w.writeframes(data)
