# Picture timeline for the sound, read-only from the project (generic version of the reference's timeline.py,
# github.com/mromidev/claude-animated-shorts, MIT). Every sound is timed to a FRAME of the picture.
#   work/shots.json  <- `node shots.mjs` (exports story.js: total, fps, shots [{id,a,b,light}], xfade, flash, kicks)
#   words            <- chonimate src/lines.json ({"lines":[{t,end,th,en}]}), or a words.json [{s,e,w}], or work/phrases.json
import json
import math
import os

import numpy as np

FPS = 30


def fr(f):
    """frame -> seconds"""
    return f / FPS


def load_shots(path="work/shots.json"):
    d = json.load(open(path, encoding="utf-8"))
    global FPS
    FPS = d.get("fps", 30)
    d["dur"] = d["total"] / FPS
    return d


def shot_t(T, sid):
    s = next(s for s in T["shots"] if s["id"] == sid)
    return fr(s["a"]), fr(s["b"] + 1)


def shot_at(T, t):
    f = t * FPS
    for s in T["shots"]:
        if s["a"] <= f <= s["b"]:
            return s
    return T["shots"][-1]


def words(path):
    """[{s, e, w}] from chonimate lines.json (one entry per LINE), words.json or work/phrases.json"""
    d = json.load(open(path, encoding="utf-8"))
    if isinstance(d, dict) and "lines" in d:
        return [{"s": float(l["t"]), "e": float(l["end"]), "w": l.get("th") or l.get("en", "")} for l in d["lines"]]
    if isinstance(d, dict) and "phrases" in d:
        d = d["phrases"]
    out = []
    for w in d:
        s = w.get("s", w.get("start", w.get("t")))
        e = w.get("e", w.get("end"))
        out.append({"s": float(s), "e": float(e), "w": w.get("w", w.get("word", w.get("text", "")))})
    return out


def speech_spans(ws, merge=0.3):
    sp = []
    for w in ws:
        if sp and w["s"] - sp[-1][1] < merge:
            sp[-1][1] = max(sp[-1][1], w["e"])
        else:
            sp.append([w["s"], w["e"]])
    return sp


def dist_fx(d, near=3.5):
    """camera distance (m) -> (gain dB, low-pass Hz, reverb send) for sounds placed in the world (reference sfx rule):
    -14 dB per decade beyond 3.5 m, low-pass 17 kHz -> 1.8 kHz, reverb send 0.06 -> 0.51 at 25x the near distance"""
    d = max(d, near)
    g = -14.0 * math.log10(d / near)
    lpf = float(np.clip(17000 * (near / d) ** 0.55, 1800, 17000))
    send = 0.06 + 0.45 * float(np.clip(math.log(d / near) / math.log(25), 0, 1))
    return g, lpf, send


def hh(i, s=0):
    """the same hash as motion.js / cast.ts (IEEE doubles, reproduces the JS values)"""
    v = math.sin(i * 127.1 + s * 311.7) * 43758.5453
    return v - math.floor(v)
