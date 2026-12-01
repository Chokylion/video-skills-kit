// Shot plan for "เศษกระจกที่หมอหาไม่เจอ · EP1" — timed to vo/voice.wav (src/lines.json, 30 fps).
// Line starts (frames): 1:1 2:174 3:255 4:373 5:468 6:557 7:606 8:760 9:856 10:933 11:985 12:1068 13:1165 14:1249 15:1319
// 16:1437 17:1528 18:1627 19:1738 20:1798 21:1858 22:1993 23:2084 24:2188 25:2277 26:2380 27:2476 28:2629 29:2717 30:2822(-2939)
import { M as E, camFromKeys, idle, blinkAt, walk, q, clamp, lerp, lerp3, ramp } from './motion.js';
import { MOUTH } from './mouth.js';
export const FPS = 30, TOTAL = 3150;
export const SHOTS = [
  { id: 'hook', a: 0, b: 224, set: 'ct', light: 'ctdark' },
  { id: 'hall', a: 225, b: 545, set: 'hall', light: 'hall' },
  { id: 'crash', a: 546, b: 740, set: 'hall', light: 'crash' },
  { id: 'er', a: 741, b: 1050, set: 'er', light: 'er' },
  { id: 'night', a: 1051, b: 1235, set: 'night', light: 'night' },
  { id: 'ct1a', a: 1236, b: 1318, set: 'ct', light: 'ct' },
  { id: 'ct1b', a: 1319, b: 1420, set: 'ct', light: 'ctdark' },
  { id: 'postop', a: 1421, b: 1720, set: 'ward', light: 'ward' },
  { id: 'mirror', a: 1721, b: 1975, set: 'bath', light: 'bath' },
  { id: 'ct2', a: 1976, b: 2187, set: 'ct', light: 'ctdark' },
  { id: 'or', a: 2188, b: 2260, set: 'er', light: 'or' },
  { id: 'friend', a: 2261, b: 2610, set: 'ward', light: 'ward' },
  { id: 'deskA', a: 2611, b: 2716, set: 'desk', light: 'desk' },
  { id: 'deskB', a: 2717, b: 2821, set: 'desk', light: 'desk' },
  { id: 'deskC', a: 2822, b: 2939, set: 'desk', light: 'desk' },
  { id: 'deskD', a: 2940, b: 3149, set: 'desk', light: 'desk' },
];
export const shotAt = (f) => SHOTS.find((s) => f >= s.a && f <= s.b) || SHOTS[SHOTS.length - 1];
const TIMEJUMP = [1051, 1721], IMPACT = 596;

// ---------- lights ----------
const base = { fog: '#000000', fogNear: 200, fogFar: 900, skyTop: '#3f80d4', skyHor: '#c3daf2', sat: 1.06, vig: 0.24, shadowExt: 5 };
export const LIGHTS = {
  hall: { ...base, az: 180, el: 32, sky: '#e4ebf4', ground: '#a8987e', hemi: 1.25, sun: '#fff3dc', sunI: 1.5, shadowExt: 7 },
  crash: { ...base, az: 180, el: 22, sky: '#cdb8dc', ground: '#8a6a50', hemi: 1.0, sun: '#ffc27a', sunI: 2.1, gain: '#fff0de', vig: 0.32, sat: 1.12 },
  er: { ...base, az: 60, el: 70, sky: '#eef6ff', ground: '#a6b8bc', hemi: 1.35, sun: '#ffffff', sunI: 1.2, pt: { col: '#fff4dc', i: 4, pos: [-0.4, 2.1, -0.6], d: 4 } },
  or: { ...base, az: 90, el: 80, sky: '#cfe0ec', ground: '#6a7a84', hemi: 1.1, sun: '#ffffff', sunI: 0.9, vig: 0.4, gain: '#f0f6ff', pt: { col: '#fffbe8', i: 3, pos: [-0.4, 2.0, -0.6], d: 4 } },
  night: { ...base, az: 270, el: 24, sky: '#4a5a9a', ground: '#1e1a34', hemi: 0.8, sun: '#9fb4ff', sunI: 0.9, sat: 1.0, gain: '#eef0ff', vig: 0.36, pt: { col: '#ffb466', i: 6, pos: [0.95, 0.95, -2.0], d: 5 } },
  ct: { ...base, az: 90, el: 60, sky: '#7fa0c8', ground: '#2a3448', hemi: 1.0, sun: '#cfeaff', sunI: 0.9, vig: 0.3, pt: { col: '#8fe4ff', i: 3, pos: [0, 2.4, 0.4], d: 5 } },
  ctdark: { ...base, az: 90, el: 60, sky: '#2a4a7a', ground: '#0c1424', hemi: 0.65, sun: '#9fd8ff', sunI: 0.5, vig: 0.42, pt: { col: '#7fe0ff', i: 4, pos: [2.0, 1.5, 2.2], d: 3.5 } },
  ward: { ...base, az: 270, el: 30, sky: '#eef4f8', ground: '#b0a890', hemi: 1.25, sun: '#fff0d8', sunI: 1.6 },
  bath: { ...base, az: 80, el: 72, sky: '#eaf6ff', ground: '#a0b2bc', hemi: 1.3, sun: '#f4fbff', sunI: 1.0, sat: 0.95, vig: 0.32 },
  desk: { ...base, az: 270, el: 24, sky: '#36407a', ground: '#18142a', hemi: 0.8, sun: '#7f98ff', sunI: 0.5, vig: 0.44, pt: { col: '#d6ebff', i: 6, pos: [0, 1.1, -1.25], d: 2.8 } },
};
// look v2 (engine/shade.js): two-tone world colours, lit-card tint, grade per light. Interiors keep world-fixed sun (window).
const V2 = {
  hall: { lit: [1.4, 1.36, 1.26], shade: [0.88, 0.86, 0.92], charTint: [1, 0.96, 0.92], grade: 'day', blob: [0.6, 0.56, 0.58] },
  crash: { lit: [1.5, 1.05, 0.7], shade: [0.62, 0.56, 0.7], lift3: [0.04, 0.05, 0.14], charTint: [1, 0.84, 0.66], grade: 'golden', term: 0.1, actorShadow: true, blob: [0.7, 0.66, 0.85] },
  er: { lit: [1.32, 1.34, 1.32], shade: [0.9, 0.93, 0.98], charTint: [0.98, 1, 1], grade: 'interior' },
  or: { lit: [1.2, 1.24, 1.3], shade: [0.62, 0.66, 0.78], charTint: [0.96, 0.98, 1.02], grade: 'interior' },
  night: { lit: [0.8, 0.86, 1.15], shade: [0.42, 0.42, 0.62], lift3: [0.03, 0.03, 0.08], charTint: [0.86, 0.88, 1.06], grade: 'night', ptK: 1.4, cardPt: 0.5, cardGain: 0.82 },
  ct: { lit: [1.15, 1.25, 1.4], shade: [0.72, 0.78, 0.92], charTint: [0.92, 0.98, 1.06], grade: 'interior' },
  ctdark: { lit: [0.62, 0.85, 1.15], shade: [0.34, 0.42, 0.6], charTint: [0.8, 0.92, 1.1], grade: 'night', cardPt: 0.5, cardGain: 0.8 },
  ward: { lit: [1.36, 1.32, 1.24], shade: [0.9, 0.88, 0.92], charTint: [1, 0.97, 0.94], grade: 'day' },
  bath: { lit: [1.28, 1.32, 1.36], shade: [0.88, 0.92, 0.98], charTint: [0.96, 0.99, 1.02], grade: 'interior' },
  desk: { lit: [0.62, 0.7, 1.0], shade: [0.3, 0.3, 0.5], lift3: [0.03, 0.03, 0.08], charTint: [0.86, 0.92, 1.1], grade: 'night', ptK: 1.5, cardPt: 0.45, cardGain: 0.72 },
};
export const lightFor = (S, f) => {
  const L = { ...LIGHTS[S.light], ...V2[S.light], sat: 1, gain: '#ffffff', lift: '#000000' };
  if (S.id === 'crash' && f > IMPACT) { L.sat = 1.12 - 0.3 * E.smooth(ramp(f, 690, 740)); }
  if (S.id === 'mirror' && f >= 1858) { L.sat = 0.85; L.vig = 0.4; }
  if (S.id === 'hook') L.pt = { ...L.pt, i: 3 + 2 * Math.sin(f * 0.15) };
  return L;
};

// ---------- cameras ----------
const SCREEN = [2.0, 1.48, 1.62], SHARD_UP = [1.919, 1.697, 1.62], SHARD_ARM = [1.88, 1.43, 1.62];
const profZ = (f) => -24 + walk(f, 225, 1.3).dist;            // hallway walk toward the camera (+z)
const crashZ = (f) => f < IMPACT ? -9.6 + (f - 546) / 50 * 3.05 : -6.55 + 0.45 * E.easeOut((f - IMPACT) / 90);
const CAMS = {
  hook: [
    { f: 0, pos: [2.0, 1.48, 3.1], look: SCREEN, fov: 40 },
    { f: 110, pos: [1.98, 1.55, 2.6], look: [1.96, 1.56, 1.62], fov: 38 },
    { f: 224, pos: [1.93, 1.67, 2.15], look: SHARD_UP, fov: 32 },
  ],
  crash: [
    { f: 546, pos: [1.55, 1.25, -2.9], look: [0.7, 1.3, -7.6], fov: 44 },
    { f: IMPACT, pos: [1.5, 1.25, -3.1], look: [0.85, 1.25, -6.6], fov: 44 },
    { f: 700, pos: [1.75, 0.95, -3.4], look: [0.8, 1.2, -6.4], fov: 42, roll: 4, ease: 'easeOut' },
    { f: 740, pos: [1.76, 0.93, -3.45], look: [0.8, 1.2, -6.4], fov: 41, roll: 4.5 },
  ],
  er: [
    { f: 741, pos: [0.25, 1.5, 2.2], look: [0.25, 1.15, -0.9], fov: 42 },
    { f: 790, pos: [0.05, 1.42, 1.5], look: [0.05, 1.08, -0.85], fov: 40 },
    { f: 850, pos: [-0.05, 1.35, 1.1], look: [0.0, 1.05, -0.85], fov: 38 },
    { f: 880, pos: [0.25, 1.5, 2.1], look: [0.25, 1.2, -0.9], fov: 42 },
    { f: 985, pos: [0.6, 1.6, 1.3], look: [0.62, 1.45, -1.05], fov: 36 },
    { f: 1050, pos: [0.62, 1.6, 0.9], look: [0.64, 1.5, -1.05], fov: 34 },
  ],
  night: [
    { f: 1051, pos: [0.6, 1.45, 1.9], look: [-0.3, 1.0, -1.3], fov: 44 },
    { f: 1160, pos: [0.25, 1.38, 1.3], look: [-0.4, 1.05, -1.1], fov: 40 },
    { f: 1235, pos: [-0.1, 1.28, 0.75], look: [-0.55, 1.0, -0.95], fov: 36 },
  ],
  ct1a: [
    { f: 1236, pos: [3.0, 1.6, 0.5], look: [0, 1.2, -0.3], fov: 42 },
    { f: 1318, pos: [2.7, 1.55, -0.1], look: [0, 1.25, -0.8], fov: 40 },
  ],
  ct1b: [
    { f: 1319, pos: [2.5, 1.55, 3.0], look: SCREEN, fov: 40 },
    { f: 1380, pos: [2.05, 1.46, 2.45], look: SHARD_ARM, fov: 34 },
    { f: 1420, pos: [1.95, 1.44, 2.3], look: SHARD_ARM, fov: 32 },
  ],
  postop: [
    { f: 1421, pos: [0.9, 1.55, 1.7], look: [0, 1.25, -1.6], fov: 40 },
    { f: 1520, pos: [0.6, 1.55, 1.0], look: [0.0, 1.4, -1.7], fov: 36 },
    { f: 1620, pos: [0.35, 1.6, 0.55], look: [0, 1.48, -1.75], fov: 34 },
    { f: 1720, pos: [0.3, 1.6, 0.35], look: [0, 1.5, -1.75], fov: 33 },
  ],
  mirror: [
    { f: 1721, pos: [0.45, 1.6, 1.3], look: [0, 1.35, -2.0], fov: 42 },
    { f: 1850, pos: [0.2, 1.55, 0.3], look: [0.03, 1.32, -2.55], fov: 34 },
    { f: 1900, pos: [0.14, 1.45, -0.2], look: [0.09, 1.22, -2.55], fov: 24, roll: -2, ease: 'easeOut' },
    { f: 1975, pos: [0.13, 1.43, -0.32], look: [0.09, 1.2, -2.55], fov: 22, roll: -3 },
  ],
  ct2: [
    { f: 1976, pos: [3.0, 1.7, 3.3], look: [1.7, 1.4, 1.7], fov: 42 },
    { f: 2080, pos: [2.3, 1.62, 2.55], look: SCREEN, fov: 34 },
    { f: 2187, pos: [1.94, 1.7, 2.02], look: SHARD_UP, fov: 26 },
  ],
  or: [
    { f: 2188, pos: [0.05, 0.95, -1.15], look: [0, 1.68, -0.45], fov: 64, roll: 6 },
    { f: 2260, pos: [0.05, 0.93, -1.17], look: [-0.02, 1.7, -0.43], fov: 60, roll: 8 },
  ],
  friend: [
    { f: 2261, pos: [1.0, 1.5, 2.4], look: [0.4, 1.2, -1.0], fov: 44 },
    { f: 2350, pos: [0.9, 1.5, 2.1], look: [0.38, 1.22, -1.0], fov: 42 },
    { f: 2378, pos: [0.3, 1.6, 0.6], look: [0, 1.5, -1.75], fov: 34 },
    { f: 2476, pos: [0.25, 1.6, 0.4], look: [0, 1.5, -1.75], fov: 32 },
    { f: 2610, pos: [0.18, 1.6, 0.1], look: [0, 1.52, -1.75], fov: 28, roll: -2 },
  ],
  deskA: [
    { f: 2611, pos: [0.35, 1.4, 0.6], look: [0, 1.25, -1.5], fov: 38 },
    { f: 2716, pos: [0.25, 1.4, 0.3], look: [0, 1.3, -1.55], fov: 34 },
  ],
  deskB: [
    { f: 2717, pos: [0.25, 1.4, 0.3], look: [0, 1.3, -1.55], fov: 34 },
    { f: 2770, pos: [-0.33, 1.25, 0.55], look: [-0.37, 0.9, -0.76], fov: 30 },
    { f: 2821, pos: [-0.34, 1.22, 0.45], look: [-0.37, 0.9, -0.76], fov: 29 },
  ],
  deskC: [
    { f: 2822, pos: [0, 1.2, -1.5], look: [0, 0.98, -0.87], fov: 36 },
    { f: 2939, pos: [0.03, 1.08, -1.22], look: [0.042, 0.968, -0.873], fov: 26 },
  ],
  deskD: [
    { f: 2940, pos: [0.35, 1.45, 1.0], look: [0, 1.22, -1.5], fov: 40 },
    { f: 3149, pos: [0.25, 1.45, 0.6], look: [0, 1.25, -1.55], fov: 37 },
  ],
};
const KICKS = [{ f: IMPACT, a: 0.06 }, { f: IMPACT + 4, a: 0.03 }, { f: 1858, a: 0.015 }];
export const camAt = (f) => {
  const S = shotAt(f);
  let c;
  if (S.id === 'hall') { // tracking in front of the walking hero; orbits to the side on "teach, grade, meet"
    const z = profZ(f), o = E.smooth(ramp(f, 360, 440)) - E.smooth(ramp(f, 455, 500)) * 0.85, push = E.smooth(ramp(f, 470, 545));
    const pos = [lerp(0.4, 1.55, o) - push * 0.25, 1.48 - push * 0.08, z + lerp(3.4, 2.2, o) - push * 1.3];
    c = { pos, look: [0.05, 1.3 + push * 0.12, z - 0.3], fov: 40 - push * 6, roll: 0 };
  } else c = camFromKeys(CAMS[S.id], f, { kicks: KICKS });
  if (S.id === 'crash' && f > IMPACT && f < IMPACT + 10) c.roll = (c.roll || 0) + 2 * Math.sin((f - IMPACT) * 2.2) * (1 - (f - IMPACT) / 10);
  // flashes: big on time jumps and the impact, soft on place cuts
  let fl = 0;
  for (const t of TIMEJUMP) if (f >= t && f < t + 6) fl = (1 - (f - t) / 6) * 0.85;
  if (f >= IMPACT && f < IMPACT + 3) fl = Math.max(fl, 0.65 * (1 - (f - IMPACT) / 3));
  if (!fl && f === S.a && f > 0 && S.id !== 'ct1b' && !S.id.startsWith('desk')) fl = 0.18;
  c.flash = fl;
  if (S.set === 'hall') c.shadowAt = [0.5, 0.5, S.id === 'hall' ? profZ(f) : DOORZ];
  return c;
};
const DOORZ = -6.3;

// ---------- lens ----------
const dist = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]);
export const dofAt = (f) => {
  const S = shotAt(f), C = camAt(f);
  switch (S.id) {
    case 'hook': return { focus: dist(C.pos, SCREEN), cinf: 4 };
    case 'hall': return { focus: dist(C.pos, [0, 1.48, profZ(f)]), cinf: 7 };
    case 'crash': return { focus: dist(C.pos, [0.9, 1.45, crashZ(f)]), cinf: 6 };
    case 'er': return { focus: dist(C.pos, f > 780 && f < 870 ? [-0.25, 1.1, -0.95] : [0.5, 1.5, -1.0]), cinf: 9 };
    case 'night': return { focus: dist(C.pos, [-0.5, 1.15, -1.0]), cinf: 10 };
    case 'ct1a': return { focus: dist(C.pos, [0, 1.15, -0.4]), cinf: 6 };
    case 'ct1b': case 'ct2': return { focus: dist(C.pos, SCREEN), cinf: 6 };
    case 'postop': return { focus: dist(C.pos, [0, 1.5, -1.75]), cinf: 10 };
    case 'mirror': return { focus: dist(C.pos, [0.05, 1.3, -2.55]), cinf: 9 };
    case 'or': return { focus: dist(C.pos, [-0.4, 2.2, -0.6]), cinf: 5 };
    case 'friend': return { focus: dist(C.pos, f < 2378 ? [0.4, 1.4, -0.9] : [0, 1.55, -1.75]), cinf: f < 2378 ? 5 : 10 };
    case 'deskA': case 'deskD': return { focus: dist(C.pos, [0, 1.42, -1.6]), cinf: 11 };
    case 'deskB': { const t = E.smooth(ramp(f, 2730, 2766)); return { focus: lerp(dist(C.pos, [0, 1.42, -1.6]), dist(C.pos, [-0.32, 0.89, -0.76]), t), cinf: 12 }; }
    case 'deskC': return { focus: dist(C.pos, [0, 0.98, -0.87]), cinf: 8 };
  }
  return { focus: 5, cinf: 0 };
};

// ---------- world state ----------
export const worldAt = (f) => {
  const S = shotAt(f);
  const W = { shatter: f >= IMPACT && S.set === 'hall' ? 1 : 0, couch: 0, ct: 'full', ctGlow: 1, hr: 72, lampOn: true };
  if (S.id === 'hook') W.ctGlow = 0.6 + 0.4 * Math.sin(f * 0.2) ** 2;
  if (S.id === 'ct1a') { W.couch = E.smooth(ramp(f, 1252, 1312)); W.ct = 'lower'; }
  if (S.id === 'ct1b') { W.ct = 'lower'; W.ctGlow = 0.5 + 0.5 * Math.sin(f * 0.25) ** 2; }
  if (S.id === 'ct2') { W.ct = 'upper'; W.ctGlow = clamp(ramp(f, 2040, 2070)) * (0.6 + 0.4 * Math.sin(f * 0.2) ** 2); }
  if (S.id === 'friend') W.hr = f > 2380 ? 84 : 76;
  return W;
};

// ---------- actors (2D cards) ----------
let LIGHT = undefined; // set per frame from ctx.light (engine look v2)
const P = (T, who, o0, pos, extra = {}) => { const o = LIGHT === undefined ? o0 : { light: extra.flip ? Math.PI - LIGHT : LIGHT, ...o0 }; return { key: who + JSON.stringify(o), draw: (p) => T.personFront(p, who, o), x: pos[0], y: pos[1], z: pos[2], ...extra }; };
const life = (f, seed, o = {}) => { const i = idle(f, seed); return { bob: q(i.bob, 3), tilt: q(i.tilt * 0.7, 1), headTilt: q(i.headTilt + (o.headTilt || 0), 1), blink: blinkAt(f, seed) }; };
const talkAt = (f, a, b) => (f >= a && f <= b + 2 ? q(Math.round((MOUTH[f] || 0) * 3) / 3, 2) : 0);
const PROF = 7, DOC = 11, FRI = 13;
export const actorsAt = (f, T, ctx) => {
  LIGHT = ctx ? ctx.light : undefined;
  const S = shotAt(f), out = [];
  const tint = S.light === 'crash' ? '#ffe6cc' : S.light === 'night' ? '#c8cff0' : S.light === 'ctdark' ? '#a8c8e8' : S.light === 'desk' ? '#b8c4e6' : S.light === 'or' ? '#e0ecf4' : '#ffffff';
  switch (S.id) {
    case 'hall': {
      const w = walk(f, 225, 1.3), watch = f >= 476 && f < 540;
      out.push(P(T, 'prof', { seed: PROF, expr: watch ? 'nervous' : f > 380 ? 'focused' : 'neutral', L: watch ? 'watch' : 'papers', R: 'papers', step: q(w.phase, 2), pen: true, look: watch ? -0.5 : 0, ...life(f, PROF), bob: q(Math.abs(Math.sin(w.phase * Math.PI * 2)) * 0.018, 3) }, [0, 0, profZ(f)], { tint }));
      // students: one strolling behind, one waiting with papers, one on a bench
      const s1 = walk(f, 225, 0.8);
      out.push(P(T, 'student', { seed: 21, step: q(s1.phase, 2), expr: 'smile', look: 0.4, blink: blinkAt(f, 21) }, [-0.9, 0, -31 + s1.dist], { tint }));
      out.push(P(T, 'student2', { seed: 22, L: 'papers', R: 'papers', expr: 'neutral', look: -0.3, ...life(f, 22) }, [1.25, 0, -27], { tint }));
      out.push(P(T, 'student', { seed: 23, sit: true, L: 'belly', R: 'belly', expr: 'thinking', ...life(f, 23) }, [-1.62, 0.2, -25.0], { tint }));
      break;
    }
    case 'crash': {
      const pre = f < IMPACT, k = clamp((f - IMPACT) / 60);
      out.push(P(T, 'prof', { seed: PROF, expr: pre ? 'nervous' : 'shock', L: pre ? 'watch' : 'cheek', R: pre ? 'papers' : 'cheek', step: pre ? q(((f - 546) / 30 * 1.8 / 1.6) % 1, 2) : 0, look: pre ? -0.5 : 0,
        tilt: pre ? 0 : q(-9 * E.back(k), 1), blink: pre ? blinkAt(f, PROF) : 0 }, [0.9, 0, crashZ(f)], { tint }));
      break;
    }
    case 'er': {
      const stitch = clamp(ramp(f, 770, 900)), home = f >= 856, nod = f >= 940 && f < 975 ? q(6 * Math.sin((f - 940) / 35 * Math.PI * 2), 1) : 0;
      out.push(P(T, 'prof', { seed: PROF, sit: 'hide', expr: f >= 933 ? 'kind' : 'calm', L: 'out', R: 'rest', stitches: q(stitch, 1), look: home ? -0.3 : -0.7, ...life(f, PROF, { headTilt: nod }) }, [0.65, 0.58, -1.05], { tint }));
      out.push(P(T, 'doc', { seed: DOC, expr: home ? 'smile' : 'focused', L: home ? 'hang' : 'stitch', R: home ? 'wave' : 'stitch', wv: q(f * 0.3, 1), look: home ? 0.3 : 0.7, ...life(f, DOC) }, [-0.35, 0, -0.7], { tint }));
      break;
    }
    case 'night': {
      const sw = 0.35 + 0.65 * E.smooth(ramp(f, 1150, 1210));
      out.push(P(T, 'prof', { seed: PROF, sit: 'hide', expr: f > 1170 ? 'nervous' : 'worried', L: 'outLow', R: 'hold', bandage: true, swell: q(sw, 1), look: -0.6, ...life(f, PROF) }, [-0.4, 0.39, -1.0], { tint }));
      break;
    }
    case 'ct1a': {
      const zc = -E.smooth(ramp(f, 1252, 1312)) * 1.3;
      out.push(P(T, 'patientGown', { seed: PROF, expr: 'blank', L: 'hang', R: 'hang', bandage: true, blink: blinkAt(f, PROF) }, [0, 1.13, 1.1 + zc], { tint, roll: -Math.PI / 2, blob: false, shadow: false }));
      break;
    }
    case 'ct1b': out.push(P(T, 'doc', { seed: DOC, expr: 'thinking', L: 'hang', R: 'chin', look: -0.8, ...life(f, DOC) }, [1.15, 0, 2.15], { tint })); break;
    case 'postop': {
      out.push(P(T, 'patientGown', { seed: PROF, sit: 'hide', expr: f >= 1528 && f < 1600 ? 'calm' : 'kind', L: 'rest', R: f >= 1528 && f < 1600 ? 'out' : 'rest', bandage: true, talk: talkAt(f, 1528, 1593), look: 0.15, ...life(f, PROF) }, [0, 0.63, -1.78], { tint }));
      break;
    }
    case 'mirror': {
      const press = f >= 1862;
      out.push(P(T, 'prof', { seed: PROF, expr: f >= 1858 ? 'worried' : 'neutral', L: 'hang', R: press ? 'collar' : 'hang', lump: q(clamp(ramp(f, 1790, 1860)), 1), look: 0, ...life(f, PROF) }, [0, 0, -2.55], { tint, flip: true, blob: false }));
      break;
    }
    case 'ct2': out.push(P(T, 'doc2', { seed: DOC + 1, expr: f > 2060 ? 'blank' : 'thinking', L: 'hang', R: f > 2060 ? 'hang' : 'chin', look: -0.8, blink: f > 2060 && f < 2120 ? 0 : blinkAt(f, DOC + 1), ...{ bob: 0, tilt: 0, headTilt: 0 } }, [1.2, 0, 2.2], { tint })); break;
    case 'or': {
      out.push(P(T, 'doc', { seed: DOC, expr: 'focused', L: 'stitch', R: 'stitch', look: 0.4, ...life(f, DOC) }, [-0.3, 0, -0.35], { tint }));
      out.push(P(T, 'doc2', { seed: DOC + 1, expr: 'focused', L: 'stitch', R: 'stitch', look: -0.4, ...life(f, DOC + 1) }, [0.32, 0, -0.3], { tint }));
      break;
    }
    case 'friend': {
      const fTalk = talkAt(f, 2277, 2343), pTalk = talkAt(f, 2380, 2449) || talkAt(f, 2476, 2578);
      out.push(P(T, 'patientGown', { seed: PROF, sit: 'hide', expr: f >= 2476 ? 'focused' : f >= 2380 ? 'thinking' : 'blank', L: 'rest', R: 'rest', bandage: true, talk: pTalk, look: 0, ...life(f, PROF, { headTilt: f < 2380 ? -7 : -3 }) }, [0, 0.63, -1.78], { tint }));
      out.push(P(T, 'friend', { seed: FRI, sit: true, expr: f < 2350 ? 'stubborn' : 'worried', L: 'hip', R: f < 2345 ? 'out' : 'belly', talk: fTalk, look: -0.7, ...life(f, FRI) }, [0.78, 0.19, 0.05], { tint, blob: false }));
      break;
    }
    case 'deskA': case 'deskB': case 'deskD': {
      const tp = q(Math.sin(f * 0.9) * 0.5 + 0.5, 1);
      out.push(P(T, 'prof', { seed: PROF, sit: 'hide', expr: S.id === 'deskD' ? (f > 3000 ? 'calm' : 'focused') : 'focused', L: S.id === 'deskD' && f > 3000 ? 'chin' : 'type', R: 'type', glow: 1, look: 0, ...life(f, PROF), bob: q(tp * 0.004, 3) }, [0, 0.27, -1.62], { tint }));
      break;
    }
  }
  return out;
};

// ---------- 2D effects ----------
const FX = (key, draw, pos, s, extra = {}) => ({ key, draw, x: pos[0], y: pos[1], z: pos[2], s, blob: false, shadow: false, order: 5, ...extra });
export const fxAt = (f, T) => {
  const S = shotAt(f), out = [];
  if (S.id === 'crash' && f >= IMPACT) {
    const tt = (f - IMPACT) / 30, slow = tt < 0.15 ? tt : 0.15 + (tt - 0.15) * 0.22; // real-time burst, then slow motion
    for (let i = 0; i < 60; i++) {
      const a = i * 2.39996, sp = 1.4 + ((i * 37) % 11) / 5, vx = Math.cos(a) * sp * 0.9, vy = Math.sin(a) * sp * 0.6 + 0.4, vz = 1.2 + ((i * 13) % 7) / 3;
      const x = 0.9 + vx * slow, y = Math.max(0.05, 1.35 + vy * slow - 2.2 * slow * slow), z = DOORZ + vz * slow;
      out.push(FX('sh' + (i % 6) + ((f + i) % 8 < 2 ? 'g' : ''), (p) => T.fxShard(p, i % 6, (f + i) % 8 < 2 ? 1 : 0), [x, y - 0.4 * (0.16 + (i % 5) * 0.05), z], 0.16 + (i % 5) * 0.05, { roll: q(slow * (3 + i % 4) * (i % 2 ? 1 : -1) + i, 2), alpha: 0.95 }));
    }
    if (f < IMPACT + 14) { const t = q((f - IMPACT) / 14, 2); out.push(FX('burst' + t, (p) => T.fxBurst(p, t, '#ffffff', 12, 40, 260), [0.9, 1.0, DOORZ + 0.05], 0.9, { alpha: 1 - t })); }
  }
  if (S.id === 'hook' || S.id === 'ct1b' || S.id === 'ct2') out.push(FX('glow', (p) => T.fxGlow(p, '#9fe8ff'), [2.0, 0.9, 1.7], 1.25, { alpha: 0.18 }));
  if (S.id === 'night' && f > 1170) for (let i = 0; i < 2; i++) { const t = q(((f - 1170) / 24 + i * 0.5) % 1, 2); out.push(FX('ring' + t, (p) => T.fxRing(p, t), [-0.75, 0.55, -0.9], 0.28, { alpha: 1 - t })); }
  if (S.id === 'mirror' && f >= 1866) { const t = q(((f - 1866) / 26) % 1, 2); out.push(FX('ringM' + t, (p) => T.fxRing(p, t), [0.09, 0.95, -2.52], 0.22, { alpha: (1 - t) * 0.9 })); }
  if (S.id === 'friend' && f >= 2470 && f < 2530) { const t = q((f - 2470) / 60, 2); out.push(FX('q' + t, (p) => T.fxQ(p, t), [0.32, 1.55, -1.7], 0.32)); }
  return out;
};

// ---------- captions (only the scripted [ซับ] lines) ----------
const cap = (f, a, b, text, o = {}) => (f >= a && f <= b ? [{ text, k: q(clamp((f - a) / 14), 2), out: q(clamp((b - f) / 8), 2), ...o }] : []);
export const capsAt = (f) => [
  ...cap(f, 176, 224, 'หาไม่เจอ ถึง 2 ครั้ง', { y: 1460, size: 82, style: { accent: '#d23a3a' } }),
  ...cap(f, 1630, 1718, 'ถ้าเป็นคุณ จะโกรธไหม?', { y: 1500, size: 80 }),
  ...cap(f, 2945, 3149, 'คุณคิดว่าเขาคำนวณได้กี่บาท?', { y: 1290, size: 72, out: 1 }),
  ...cap(f, 2985, 3149, 'ทายในคอมเมนต์ · เฉลย EP2', { y: 1430, size: 60, out: 1, style: { bg: '#d23a3a', fg: '#ffffff' } }),
  ...cap(f, 3030, 3149, 'แล้วทำไม CT ครั้งแรกถึงหาไม่เจอ?', { y: 1550, size: 46, out: 1, style: { bg: '#241726', fg: '#ffffff', ink: '#fffdf6' } }),
];
