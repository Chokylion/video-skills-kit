// Motion helpers: smooth, continuous, "animated" movement for cameras and cards.
// Import in story.js:  import { M } from './motion.js';
export const clamp = (x, a = 0, b = 1) => Math.max(a, Math.min(b, x));
export const lerp = (a, b, t) => a + (b - a) * t;
export const lerp3 = (a, b, t) => a.map((v, i) => lerp(v, b[i], t));
export const ramp = (f, a, b) => clamp((f - a) / (b - a));
export const M = {
  smooth: (t) => { t = clamp(t); return t * t * t * (t * (t * 6 - 15) + 10); },           // smootherstep (glides)
  easeOut: (t) => 1 - Math.pow(1 - clamp(t), 3),                                          // fast start, soft land (reference "burst" moves)
  easeIn: (t) => Math.pow(clamp(t), 3),
  back: (t, s = 1.7) => { t = clamp(t) - 1; return t * t * ((s + 1) * t + s) + 1; },        // overshoot then settle (pops, arrivals)
  anticip: (t, s = 0.12) => { t = clamp(t); return t < 0.25 ? -s * Math.sin(t / 0.25 * Math.PI) : M.back((t - 0.25) / 0.75); }, // wind-up then go
  spring: (t, freq = 3, damp = 5) => { t = Math.max(0, t); return 1 - Math.exp(-damp * t) * Math.cos(freq * 2 * Math.PI * t); },  // settle wobble (t in s)
};
/** Centripetal Catmull-Rom through 3D points; u in [0,1] over the whole path (constant-ish speed). */
export const spline = (pts, u) => {
  const n = pts.length - 1, x = clamp(u) * n, i = Math.min(n - 1, Math.floor(x)), t = x - i;
  const p0 = pts[Math.max(0, i - 1)], p1 = pts[i], p2 = pts[i + 1], p3 = pts[Math.min(n, i + 2)];
  return p1.map((_, k) => 0.5 * ((2 * p1[k]) + (-p0[k] + p2[k]) * t + (2 * p0[k] - 5 * p1[k] + 4 * p2[k] - p3[k]) * t * t + (-p0[k] + 3 * p1[k] - 3 * p2[k] + p3[k]) * t * t * t));
};
/** Camera from keys {f,pos,look,fov,roll,ease?}. 3+ keys inside one glide use a spline (no corners).
 *  Every hold creeps (push-in) so nothing ever freezes; add kicks for impacts. */
export const camFromKeys = (K, f, { creep = 0.0012, kicks = [] } = {}) => {
  let c;
  if (f <= K[0].f) c = { ...K[0] };
  else if (f >= K[K.length - 1].f) c = { ...K[K.length - 1] };
  else {
    const i = K.findIndex((k, j) => f >= k.f && f <= K[j + 1].f), a = K[i], b = K[i + 1];
    const ease = M[b.ease || 'smooth'], t = ease((f - a.f) / (b.f - a.f));
    if (b.path) { // optional via-points for curved moves: b.path = [[x,y,z], ...]
      const pts = [a.pos, ...b.path, b.pos]; c = { pos: spline(pts, t), look: lerp3(a.look, b.look, t), fov: lerp(a.fov, b.fov, t), roll: lerp(a.roll || 0, b.roll || 0, t) };
    } else c = { pos: lerp3(a.pos, b.pos, t), look: lerp3(a.look, b.look, t), fov: lerp(a.fov, b.fov, t), roll: lerp(a.roll || 0, b.roll || 0, t) };
  }
  c.fov *= 1 - creep * Math.max(0, f - K[0].f) * 0.15; // gentle push-in during holds
  for (const k of kicks) { const d = f - k.f; if (d >= 0 && d < 7) { const s = (d % 2 ? -1 : 1) * k.a * (1 - d / 7); c.look = [c.look[0], c.look[1] + s * 3, c.look[2] + s * 2]; c.roll = (c.roll || 0) + s * 20; } }
  return c;
};
/** Idle life for a card: breathing bob + small sway, deterministic per seed. Use on EVERY on-screen character. */
export const idle = (f, seed = 1) => ({
  bob: 0.006 * Math.sin((f + seed * 11) * 0.11),
  tilt: 1.2 * Math.sin((f + seed * 7) * 0.05),
  headTilt: 1.5 * Math.sin((f + seed * 5) * 0.037 + 1),
});
/** Blink (reference lidAt below): 4-frame lid, random gaps 0.5-2.3 s, plus a blink across every expression swap. */
export const blinkAt = (f, seed, swaps = []) => lidAt(f, seed, swaps);
/** Walk: phase for step cycles + planted travel. speed m/s, stride m. */
export const walk = (f, f0, speed = 1.1, stride = 0.8) => { const t = Math.max(0, f - f0) / 30; return { dist: t * speed, phase: (t * speed / (2 * stride)) % 1 }; };
/** Round values used in card keys so canvas redraws happen only when the pose visibly changes. */
export const q = (x, n = 2) => Math.round(x * 10 ** n) / 10 ** n;

// ======================================================================================================================
// Camera grammar v3 + blinks: ported from github.com/mromidev/claude-animated-shorts (MIT, templates/bridge/story.ts
// and cast.ts; numbers from references/reference-study/reports/motion.md). Opt-in: camFromKeys above is unchanged.
//   Keys: { f, dur?, cut?, s(f) -> {pos, look, fov?, roll?} }. Every key is a FUNCTION of f, so framings track subjects.
//   glide = symmetric smootherstep (peak speed 1.875 x distance / dur; keep dur >= 0.075 x the move in 720p px).
//   Moves <= half a frame width and <= 40 % zoom glide 18-40 f; bigger reframes are cuts. Centre a glide on its beat
//   (start it dur/2 early). Holds push in 0.15-0.35 %/f; punch words ~0.6 %/f for ~35 f with 8 f soft edges.
//   Rolls 4-8 deg over >= 18 f on emphasis beats. Impacts: 7-frame kicks that flip sign every frame. No hand-held float.
// ======================================================================================================================
export const glide = (u) => { const x = clamp(u); return x * x * x * (x * (6 * x - 15) + 10); };
const camFull = (c) => ({ fov: 40, roll: 0, ...c });
// v4: a key (or the framing it returns, e.g. from orbit()) may carry pivot: [x, y, z]. The glide then swings the lens AROUND
// that point (azimuth the short way, radius and height eased) instead of cutting the chord through the subject.
const polar = (p, c) => [Math.atan2(p[0] - c[0], -(p[2] - c[2])), Math.hypot(p[0] - c[0], p[2] - c[2]), p[1] - c[1]];
const arcMix = (pa, pb, c, k) => {
  const A = polar(pa, c), B = polar(pb, c), d = Math.atan2(Math.sin(B[0] - A[0]), Math.cos(B[0] - A[0])), az = A[0] + d * k, r = lerp(A[1], B[1], k);
  return [c[0] + Math.sin(az) * r, c[1] + lerp(A[2], B[2], k), c[2] - Math.cos(az) * r];
};
const camMix = (a, b, k, pivot) => ({ ...b, pos: pivot ? arcMix(a.pos, b.pos, pivot, k) : lerp3(a.pos, b.pos, k), look: lerp3(a.look, b.look, k), fov: lerp(a.fov, b.fov, k), roll: lerp(a.roll, b.roll, k) });
/** run a key list at frame f (story.ts run): each key glides from the current camera over dur (default 24) or cuts */
export const camRun = (keys, f) => {
  let cur = camFull(keys[0].s(f));
  for (let i = 1; i < keys.length; i++) {
    const k = keys[i];
    if (f < k.f) break;
    const nx = camFull(k.s(f));
    cur = k.cut ? nx : camMix(cur, nx, glide((f - k.f) / (k.dur ?? 24)), k.pivot ?? (k.arc === false ? null : nx.pivot));
  }
  return cur;
};
/** frame at which the current key's move has finished (pick billboard front/side views per key, not per frame) */
export const keyEnd = (keys, f) => { let e = 0; for (const k of keys) if (f >= k.f) e = k.f + (k.cut ? 0 : k.dur ?? 24); return Math.max(f, e); };
/** push-in factor since f0: the subject grows ~rate per frame; `punch` raises it (8 f soft edges) for the first n frames */
export const pushK = (f, f0, rate = 0.0025, punch = 0, n = 35) => {
  const x = Math.max(0, f - f0); let s = rate * x;
  if (punch > rate) for (let i = 0; i < Math.min(x, n); i++) s += (punch - rate) * Math.max(0, Math.min(1, (i + 0.5) / 8, (n - i - 0.5) / 8));
  return Math.exp(-s);
};
/** dolly push: the camera slides toward the look point by factor k (k from pushK) */
export const dolly = (pos, look, k, rest = {}) => ({ pos: [0, 1, 2].map((i) => look[i] + (pos[i] - look[i]) * k), look, ...rest });
/** zoom push (camera stays put; for lenses next to walls): tan(fov/2) shrinks by k */
export const zoom = (pos, look, fov, k, rest = {}) => ({ pos, look, fov: (360 / Math.PI) * Math.atan(Math.tan((fov * Math.PI) / 360) * k), ...rest });
/** a roll-only move on top of an existing framing (roll in DEGREES, like the rest of our camera dicts) */
export const rolled = (s, roll) => (f) => ({ ...s(f), roll });
/** impact kicks: list of [frame, gain]. Signed amount at f: flips sign every frame, decays (1 - n/7)^1.5 over 7 f */
export const kickAt = (f, KICKS) => {
  let a = 0;
  for (const [f0, g] of KICKS) { const n = Math.floor(f - f0 + 1e-6); if (n >= 0 && n < 7) a += g * (n % 2 ? -1 : 1) * Math.pow(1 - n / 7, 1.5); }
  return a;
};
/** apply a kick in IMAGE pixels (~3 px at 720p per unit, scaled by fov and look distance) plus +-0.23 deg roll per unit */
export const applyKick = (c, a) => {
  if (!a) return c;
  const d = [0, 1, 2].map((i) => c.look[i] - c.pos[i]), L = Math.hypot(...d), h = Math.hypot(d[0], d[2]) || 1;
  const m = (3 / 640) * Math.tan(((c.fov ?? 40) * Math.PI) / 360) * L * a;
  return { ...c, look: [c.look[0] - (d[2] / h) * m, c.look[1] + 0.6 * m, c.look[2] + (d[0] / h) * m], roll: (c.roll || 0) + a * 0.23 };
};
/** 4-frame white flash after a cut or the hook (reference [1, .75, .45, .2]); return it as camAt(f).flash */
export const flash4 = (f, at) => (f >= at && f < at + 4 ? [1, 0.75, 0.45, 0.2][f - at] : 0);
/** shot table with a forced-shot override, so the engine can render the outgoing shot under a crossfade:
 *  export const { shotAt, withShot, layersAt } = makeShots(SHOTS, { map: 8 });   (XFADE = frames, keyed by the INCOMING shot id) */
export const makeShots = (SHOTS, XFADE = {}) => {
  let forced = null;
  const shotAt = (f) => forced || SHOTS.find((s) => f >= s.a && f <= s.b) || SHOTS[SHOTS.length - 1];
  const withShot = (S, fn) => { const o = forced; forced = S; try { return fn(); } finally { forced = o; } };
  const layersAt = (f) => {
    for (let i = 1; i < SHOTS.length; i++) {
      const s = SHOTS[i], x = XFADE[s.id];
      if (x && f >= s.a - x / 2 && f < s.a + x / 2) return [{ shot: SHOTS[i - 1], alpha: 1 }, { shot: s, alpha: (f - (s.a - x / 2) + 1) / (x + 1) }];
    }
    return null;
  };
  return { shotAt, withShot, layersAt };
};

// ======================================================================================================================
// Orbit grammar (v4). The owner's definition of 2.5D: "the camera can slide from north to east while the character turns
// along with the camera". Compass: north = -z, east = +x. An azimuth says where the CAMERA stands, seen from the subject:
// AZ.S = the classic front view (lens at +z looking toward -z), AZ.E = the lens on the subject's east side (+x).
// Cards face the lens by themselves (main.js drawActors); these helpers only move the lens.
//   camAt:  orbitRun(f, 120, 96, minPos, { az: AZ.N, r: 3.6 }, { az: AZ.E, r: 3.0 })      // N -> E in 96 f, eased
//   keys:   { f: 120, dur: 96, s: () => orbit(minPos, { az: AZ.E, r: 3 }) }                // camRun swings around the pivot
// Speed: a 90 deg orbit sweeps the background ~4 screen widths, so give it >= 90 f (peak = 1.875 x 90 / dur deg per frame),
// keep the subject locked, focus on it (DOF) and let main.js add camera motion blur (shot.mb).
export const AZ = { N: 0, NE: 45, E: 90, SE: 135, S: 180, SW: 225, W: 270, NW: 315 };
const ORB = { az: 180, r: 4, h: 1.45, lookY: 1.15, fov: 40, roll: 0, side: 0 };
/** lens on a circle around c = [x, y, z] (the subject's feet): az deg, r = ground distance, h = lens height above c,
 *  lookY = look-point height above c, side = look point shifted sideways in metres (+ = screen right, frames off-centre) */
export const orbit = (c, o = {}) => {
  const { az, r, h, lookY, fov, roll, side } = { ...ORB, ...o }, a = (az * Math.PI) / 180, sx = Math.sin(a), sz = -Math.cos(a);
  return { pos: [c[0] + sx * r, c[1] + h, c[2] + sz * r], look: [c[0] + sz * side, c[1] + lookY, c[2] - sx * side], fov, roll, pivot: c };
};
/** framing between two orbit option sets (az is mixed as a plain NUMBER: 350 -> 370 crosses north, 350 -> 10 goes the long way) */
export const orbitMix = (c, a, b, k) => orbit(c, Object.fromEntries(Object.keys(ORB).map((n) => [n, lerp(a[n] ?? ORB[n], b[n] ?? a[n] ?? ORB[n], k)])));
/** orbit from a to b over dur frames starting at f0 (eased with glide unless told otherwise) */
export const orbitRun = (f, f0, dur, c, a, b, ease = glide) => orbitMix(c, a, b, ease((f - f0) / dur));
/** truck: slide the lens and its look point sideways by d metres (+ = screen right) */
export const truck = (c, d) => {
  const fx = c.look[0] - c.pos[0], fz = c.look[2] - c.pos[2], l = Math.hypot(fx, fz) || 1, rx = -fz / l, rz = fx / l;
  return { ...c, pos: [c.pos[0] + rx * d, c.pos[1], c.pos[2] + rz * d], look: [c.look[0] + rx * d, c.look[1], c.look[2] + rz * d] };
};
/** crane: raise the lens by d metres; the look point rises by tilt x d (0 = keeps looking at the same point) */
export const crane = (c, d, tilt = 0) => ({ ...c, pos: [c.pos[0], c.pos[1] + d, c.pos[2]], look: [c.look[0], c.look[1] + d * tilt, c.look[2]] });
/** follow: a framing made for a subject at p0, moved with the subject to p (lag 0..1 leaves the lens that much behind) */
export const follow = (c, p0, p, lag = 0) => {
  const d = [0, 1, 2].map((i) => p[i] - p0[i]);
  return { ...c, pos: c.pos.map((v, i) => v + d[i] * (1 - lag)), look: c.look.map((v, i) => v + d[i]), pivot: c.pivot ? c.pivot.map((v, i) => v + d[i]) : undefined };
};
/** monotone cubic through keys [[f, value | [values]], ...] (Fritsch-Carlson): never overshoots a key, so multi-key camera
 *  paths and prop moves do not swing past their marks. Ported from LemoLab lemo-opuscar core/lib.js (MIT). Returns f -> value. */
export function track(keys) {
  const vec = Array.isArray(keys[0][1]), dim = vec ? keys[0][1].length : 1, xs = keys.map((k) => k[0]), n = keys.length;
  const one = (ys) => {
    if (n === 1) return () => ys[0];
    const d = [], m = new Array(n).fill(0);
    for (let i = 0; i < n - 1; i++) d.push((ys[i + 1] - ys[i]) / (xs[i + 1] - xs[i]));
    m[0] = d[0]; m[n - 1] = d[n - 2];
    for (let i = 1; i < n - 1; i++) m[i] = d[i - 1] * d[i] <= 0 ? 0 : (d[i - 1] + d[i]) / 2;
    for (let i = 0; i < n - 1; i++) {
      if (d[i] === 0) { m[i] = m[i + 1] = 0; continue; }
      const a = m[i] / d[i], b = m[i + 1] / d[i], s = a * a + b * b;
      if (s > 9) { const k = 3 / Math.sqrt(s); m[i] = k * a * d[i]; m[i + 1] = k * b * d[i]; }
    }
    return (t) => {
      if (t <= xs[0]) return ys[0]; if (t >= xs[n - 1]) return ys[n - 1];
      let i = 0; while (t > xs[i + 1]) i++;
      const h = xs[i + 1] - xs[i], u = (t - xs[i]) / h, u2 = u * u, u3 = u2 * u;
      return (2 * u3 - 3 * u2 + 1) * ys[i] + (u3 - 2 * u2 + u) * h * m[i] + (-2 * u3 + 3 * u2) * ys[i + 1] + (u3 - u2) * h * m[i + 1];
    };
  };
  const fs = []; for (let j = 0; j < dim; j++) fs.push(one(keys.map((k) => (vec ? k[1][j] : k[1]))));
  return (t) => (vec ? fs.map((fn) => fn(t)) : fs[0](t));
}

// ======================================================================================================================
// Acting helpers (v4). Faces: T.faceAt(f, track, seed) in face.js (values that blend). Here: arm poses that blend,
// squash / stretch on the card itself (no redraw) and a few canned gestures.
/** arm pose timeline: track = [[frame, 'pose', { dur = 6 }], ...] -> 'pose' while held, { a, b, k } while it changes
 *  (personFront mixes the arm's three points and swings the hand out on an arc; k overshoots a little and settles) */
export const poseAt = (f, track) => {
  let i = 0; while (i + 1 < track.length && f >= track[i + 1][0]) i++;
  if (i === 0) return track[0][1];
  const dur = track[i][2]?.dur ?? 6, t = (f - track[i][0] + 1) / dur;
  return t >= 1 ? track[i][1] : { a: track[i - 1][1], b: track[i][1], k: q(M.back(t, 1.2), 2) };
};
/** squash and stretch for the actor field `sq` (about the soles): a hit at frame `at` squashes by amt, rebounds, settles
 *  within dur frames. Negative amt = stretch first (a startle, a jump). Keep |amt| <= 0.08. */
export const squash = (f, at, amt = 0.06, dur = 10) => {
  const t = (f - at) / dur; if (t < 0 || t > 1) return [1, 1];
  const k = amt * Math.min(1, (f - at + 1) / 3) * Math.exp(-3.5 * t) * Math.cos(t * Math.PI * 2.5); return [q(1 + 0.6 * k, 3), q(1 - k, 3)];   // 3-frame attack: no one-frame jump
};
/** canned gestures: gesture(name, f, at) -> { o: personFront options, a: actor fields }. Spread o into the drawing options
 *  and a into the actor:  const g = gesture('shrug', f, 120);  PF(T, 'min', { ...base, ...g.o }, pos, g.a) */
export const gesture = (name, f, at) => {
  const t = f - at, e = (a, b) => clamp((t - a) / (b - a)), env = (a, b, c, d) => M.smooth(e(a, b)) * (1 - M.smooth(e(c, d)));
  const mixTo = (pose, k) => (k <= 0.01 ? 'hang' : k >= 0.99 ? pose : { a: 'hang', b: pose, k: q(k, 2) });
  switch (name) {
    case 'nod': { const k = t >= 0 && t < 16 ? Math.sin((Math.PI * t) / 7) * Math.exp(-t / 9) : 0; return { o: { bob: q(-0.014 * k, 3) }, a: { sq: [1, q(1 - 0.02 * Math.max(0, k), 3)] } }; }
    case 'shrug': { const k = env(0, 5, 16, 24); return { o: { L: mixTo('outLow', k), R: mixTo('outLow', k), bob: q(0.012 * k, 3) }, a: {} }; }
    case 'point': { const k = t < 0 ? 0 : M.back(e(0, 6), 1.4); return { o: { R: mixTo('point', Math.min(k, 1.15)) }, a: {} }; }
    case 'wave': return t < 0 ? { o: {}, a: {} } : { o: { R: 'wave', wv: q(t * 0.55, 1) }, a: {} };
    case 'facepalm': { const k = M.smooth(e(0, 6)); return { o: { R: mixTo('cheek', k), headTilt: q(-7 * k, 1) }, a: {} }; }
    case 'leanIn': { const k = M.smooth(e(0, 8)); return { o: { tilt: q(5 * k, 1) }, a: { s: undefined } }; }
    default: return { o: {}, a: {} };
  }
};

/** reaction lead in frames: expression / action changes land 2 f before the word onset */
export const LEAD = 2;
const hh = (i, s = 0) => { const v = Math.sin(i * 127.1 + s * 311.7) * 43758.5453; return v - Math.floor(v); };
/** eyelid 0 open .. 1 shut (cast.ts lidAt): gaps 0.5-2.3 s, 4-frame half / shut / shut / half, plus a blink across every
 *  expression swap (swaps = frames of the swaps; the shut frames hide the face change). Deterministic per seed. */
export function lidAt(f, seed = 1, swaps = []) {
  const LID = [0.5, 1, 1, 0.5]; f = Math.round(f);
  for (const fs of swaps) { const k = f - Math.round(fs - LEAD) + 1; if (k >= 0 && k < 4) return LID[k]; }
  let s = Math.round(-60 * hh(seed, 9));
  for (let n = 0; s <= f && n < 4000; n++) { const k = f - s; if (k >= 0 && k < 4) return LID[k]; s += Math.round(15 + 54 * hh(seed * 31 + n, 13)); }
  return 0;
}
/** the old periodic blink, kept for existing stories */
export const blinkPeriodic = (f, seed) => { const per = 38 + (seed * 17) % 31, ph = (f + seed * 13) % per; return ph < 2 ? 0.5 : ph < 4 ? 1 : 0; };
/** head loll for dazed / sleepy sitters (reference v20): 12 deg in 9 f, hold 20 f, back in 9 f */
export const loll = (f, f0) => { const n = f - f0; return n < 0 || n > 38 ? 0 : 12 * (n < 9 ? M.smooth(n / 9) : n < 29 ? 1 : 1 - M.smooth((n - 29) / 9)); };
