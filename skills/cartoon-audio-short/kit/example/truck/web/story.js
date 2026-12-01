// Look v4 worked example: "garbage truck, 15 s, English" (live on the site as truck-1; this copy has the street closed at
// both ends, see README.md). Read README.md first: file map, shot pattern, numbers, mistakes.
// 30 fps, timed to vo/voice.wav (src/lines.json, 14.18 s = 425 f). Lines (frames):
//   1 narr   1-73   "What happens to your trash after the truck swallows it?"
//   2 narr   82-169 "It gets crushed, with the force of nine elephants."
//   3 worker 175-199 "Stand back!"
//   4 narr   210-320 "Two hydraulic arms push this blade with about thirty-six tonnes."
//   5 narr   331-398 "So never, ever hide in a dumpster."
// Facts: the owner's garbage-truck script (nine elephants, about 36 tonnes; figures approximate).
import { M as E, clamp, lerp, ramp, makeShots, lidAt, q, orbitRun, orbit, AZ, crane, kickAt, applyKick, poseAt, squash, gesture } from './motion.js';
import { TALK } from './mouth.js';
import { TR0, WK, XR, bulb } from './layout.js';
export const FPS = 30, TOTAL = 425;
const CRUSH = 116, SHOUT = 173, COUNT0 = 232, COUNT1 = 288;

export const SHOTS = [
  { id: 'orbit', a: 0, b: 81, set: 'street', light: 'night' },      // the lens slides round the worker behind the truck
  { id: 'blade', a: 82, b: 131, set: 'street', light: 'night' },    // over his shoulder: the blade sweeps down and crushes the bags
  { id: 'face', a: 132, b: 209, set: 'street', light: 'night' },    // close on him: the shock, then he shouts
  { id: 'xray', a: 210, b: 330, set: 'xray', light: 'xray' },       // inside: blade + two hydraulic arms, the counter
  { id: 'dawn', a: 331, b: 424, set: 'street', light: 'sunrise' },  // dawn: the truck pulls away, crane up
];
export const { shotAt, withShot, layersAt } = makeShots(SHOTS, { xray: 8, dawn: 10 });

// ---------------------------------------------------------------- lights
const night = { az: -60, el: 38, lit: [0.5, 0.58, 0.95], shade: [0.2, 0.22, 0.46], shadeLo: [0.24, 0.22, 0.4], lift3: [0.02, 0.03, 0.08], term: 0.15, charTint: [0.9, 0.9, 1.0], charShade: 0.9, cardGain: 0.98, cardPt: 1.25,
  grade: 'night', sky: '#3a4a90', ground: '#20203a', hemi: 0.4, sun: '#b8c8ff', sunI: 1.2, fog: '#232a5c', fogNear: 14, fogFar: 150, skyTop: '#070c2c', skyHor: '#2c3478', shadowExt: 16, shadowSoft: 4,
  bloom: { intensity: 0.55, halo: 0.14 }, sky5: 'night', cloud: 'night',
  // street lamp over him (casts his shadow), the next lamp post, the hopper work light, the amber beacon
  lamps: (W) => [
    { kind: 'spot', pos: bulb(0), to: [WK[0] - 0.4, 0, WK[2] - 0.3], color: '#ffd9a0', I: 58, dist: 16, angle: 52, pen: 0.85, shadow: true, soft: 3 },
    { kind: 'spot', pos: bulb(3), to: [-3.2, 0, 12.2], color: '#ffd9a0', I: 70, dist: 16, angle: 50, pen: 0.85 },
    { kind: 'point', pos: [TR0[0], 2.5, 4.3], color: '#fff0d6', I: 3.5, dist: 5 },
    { kind: 'point', pos: [TR0[0], 3.6, 2.2], color: '#ffae2a', I: 14 * (W.truck?.beacon ?? 0), dist: 9 }] };
export const LIGHTS = {
  night,
  xray: { az: 130, el: 55, lit: [0.85, 0.92, 1.15], shade: [0.3, 0.34, 0.6], lift3: [0.02, 0.03, 0.09], term: 0.2, grade: 'interior', sky: '#2a3a80', ground: '#101030', hemi: 0.5,
    sun: '#cfe0ff', sunI: 1.4, fog: '#0a1034', fogNear: 14, fogFar: 70, skyTop: '#050a24', skyHor: '#0e1a4a', shadowExt: 8, shadowSoft: 3, bloom: { intensity: 0.7, halo: 0.16 }, clouds: false },
  sunrise: { rel: true, az: 14, el: 7, lit: [1.3, 0.86, 0.66], shade: [0.17, 0.17, 0.34], shadeLo: [0.26, 0.2, 0.28], lift3: [0.04, 0.06, 0.17], term: 0.07, charTint: [1, 0.84, 0.7], charShade: 0.88, actorShadow: true,
    shadowSoft: 3, sky5: 'dawn', sunSprite: true, sunDisc: '#ffcf9e', grade: 'golden', gradeAmt: 0.8, sky: '#c9a0b8', ground: '#6a4c40', hemi: 0.85, sun: '#ffb87a', sunI: 2.6,
    fog: '#e9a48c', fogNear: 30, fogFar: 300, skyTop: '#3f4a8c', skyHor: '#f2a27e', bloom: { intensity: 0.5, halo: 0.12 }, cloud: 'golden', cloudDrift: 3 },
};
export const lightFor = (S) => ({ ...LIGHTS[S.light] });
export const LAMPS = { spot: 2, point: 2, shadow: 1 };
/** film: sharp (no chromatic fringe, a whisper of grain) */
export const filmAt = (f) => (shotAt(f).set === 'xray' ? { grain: 0.006, vig: 0.3 } : { grain: 0.008, vig: 0.2 });

// ---------------------------------------------------------------- world state
const beaconAt = (f) => { const p = (f % 22) / 22; return p < 0.18 ? 1 : p < 0.36 ? 0.25 : p < 0.54 ? 1 : 0.06; };
const xrCycle = (f, f0, per = 44) => { const t = ((((f - f0) % per) + per) % per) / per;
  return { phi: t < 0.35 ? -20 + 95 * E.smooth(t / 0.35) : t < 0.75 ? 75 : 75 - 95 * E.smooth((t - 0.75) / 0.25), s: t < 0.35 ? 0 : t < 0.65 ? E.smooth((t - 0.35) / 0.3) : t < 0.75 ? 1 : 1 - E.smooth((t - 0.75) / 0.25) }; };
export const worldAt = (f) => {
  const S = shotAt(f), id = S.id, W = { truck: { x: TR0[0], z: TR0[2], phi: -20, s: 0, lift: 0, ej: 0.5, beacon: beaconAt(f), head: 1, brake: 0.2, roll: 0 }, xr: {}, count: 0, binLid: 0, lit: 1 };
  const T = W.truck;
  if (id === 'orbit') W.binLid = 0.25 + 0.2 * E.smooth(ramp(f, 30, 60));
  if (id === 'orbit') W.bags = 0;
  if (id === 'blade' || id === 'face') { W.bags = E.smooth(ramp(f, 104, CRUSH + 8)); const dn = E.easeIn(ramp(f, 98, CRUSH)), st = E.smooth(ramp(f, CRUSH + 4, CRUSH + 34)), bk = E.smooth(ramp(f, 182, 208));
    T.phi = -20 + 98 * dn - 98 * bk; T.s = st - bk; T.stopGlow = 0.4 + 0.6 * ramp(f, SHOUT, SHOUT + 8); }
  if (id === 'xray') { const c = xrCycle(f, 214); W.xr = { phi: c.phi, s: c.s, ej: 0.35, pulse: c.s > 0.02 && c.s < 0.98 ? ((f - 214) % 44) / 12 : -1 };
    W.count = 36 * E.easeOut(ramp(f, COUNT0, COUNT1)); }
  if (id === 'dawn') { const go = E.easeIn(ramp(f, 338, 424)); T.z = TR0[2] - 17 * go; T.roll = -go * 17 / 0.5; T.brake = f < 338 ? 1 : 0; T.beacon = 0.5 * beaconAt(f); W.lit = 0; }
  return W;
};

// ---------------------------------------------------------------- cameras
const HEAD = [WK[0], 1.5, WK[2]], HOP = [TR0[0], 0, 3.7];   // his head; the hopper at the truck's rear
const KICKS = [[CRUSH, 2.4]];
export const camAt = (f) => {
  const id = shotAt(f).id; let c;
  if (id === 'orbit') c = orbitRun(f, 0, 86, WK, { az: 208, r: 4.6, h: 1.45, lookY: 1.25, fov: 42, roll: -1.5 }, { az: 140, r: 4.0, h: 1.55, roll: 1 });      // SSW -> SE: 68 deg round him
  else if (id === 'blade') c = orbitRun(f, 82, 50, HOP, { az: 166, r: 6.4, h: 1.75, lookY: 1.5, fov: 40, roll: 1.5, side: 0.5 }, { az: 144, r: 5.6, roll: -1, side: 0.62 }, E.easeOut);   // an arc round the hopper, over his shoulder
  else if (id === 'face') c = orbitRun(f, 132, 78, WK, { az: 198, r: 2.3, h: 1.42, lookY: 1.3, fov: 38, side: -0.1 }, { az: 178, r: 1.95, side: 0 }, E.easeOut);     // a slow arc + push while he reacts
  else if (id === 'xray') c = orbitRun(f, 210, 121, [XR[0] - 0.4, 0, 2.3], { az: 152, r: 8.6, h: 2.5, lookY: 1.9, fov: 40 }, { az: 108, r: 7.6, h: 2.2 });           // 44 deg round the hopper
  else { const k = E.smooth(ramp(f, 331, 424)); c = crane({ pos: [WK[0] + 1.2, 1.3, WK[2] + 4.6], look: [WK[0] - 0.7, 1.25, WK[2] - 5], fov: 42, roll: 0 }, 1.7 * k, 0.55); }   // crane up as the truck leaves
  return applyKick(c, kickAt(f, KICKS));
};
const dist = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]);
export const dofAt = (f) => { const id = shotAt(f).id, C = camAt(f);
  if (id === 'orbit') return { focus: dist(C.pos, HEAD), cinf: 9 };
  if (id === 'face') return { focus: dist(C.pos, HEAD), cinf: 13 };
  if (id === 'blade') return { focus: dist(C.pos, [HOP[0], 1.5, HOP[2]]), cinf: 9 };
  return { focus: 10, cinf: 0 }; };

// ---------------------------------------------------------------- actors
const PB = (T, who, o, pos, extra = {}) => ({ key: 'back' + who + JSON.stringify(o), draw: (p) => T.personBack(p, who, o), x: pos[0], y: pos[1], z: pos[2], ...extra });
const PF = (T, who, o, pos, extra = {}) => ({ key: who + JSON.stringify(o), draw: (p) => T.personFront(p, who, o), x: pos[0], y: pos[1], z: pos[2], ...extra });
const SEED = 5;
const FACES = [[0, 'calm'], [40, { base: 'thinking', gx: -0.6 }, { dur: 6 }], [82, 'thinking'], [CRUSH - 4, 'shock', { dur: 4 }], [146, 'worried', { dur: 6 }], [SHOUT - 2, { base: 'yell', mOpen: 0.08, mRound: 0.45, mW: 8.5 }, { dur: 3 }], [202, 'stern', { dur: 6 }],
  [331, 'relief', { dur: 6 }], [372, 'kind', { dur: 6 }]];
const ARM_R = [[0, 'hip'], [CRUSH - 3, 'hang', { dur: 4 }], [SHOUT - 3, 'out', { dur: 5 }], [331, 'hang']];
export const actorsAt = (f, T) => {
  const id = shotAt(f).id, out = []; if (id === 'xray') return out;
  if (id === 'blade') { out.push(PB(T, 'worker', { seed: SEED }, WK, { sq: squash(f, CRUSH - 1, -0.03, 12), roll: q(0.012 * Math.sin(f * 0.11), 3) })); return out; }   // the one back view: he watches the blade
  const swaps = FACES.map((x) => x[0]);
  const o = { seed: SEED, blink: f > CRUSH - 2 && f < 152 ? 0 : lidAt(f, SEED, swaps), face: T.faceAt(f, FACES, SEED), talk: q(TALK.worker?.[f] || 0, 1), L: 'hang', R: poseAt(f, ARM_R),
    turnK: id === 'orbit' ? q(-0.35 * E.smooth(ramp(f, 34, 52)), 2) : id === 'face' ? q(-0.25 * (1 - E.smooth(ramp(f, CRUSH - 6, CRUSH + 2))), 2) : 0 };
  let a = {};
  if (id === 'face') a = { sq: squash(f, SHOUT, -0.022, 12), roll: q(0.012 * Math.sin(f * 0.11), 3) };
  if (id === 'orbit') a = { roll: q(0.012 * Math.sin(f * 0.07), 3) };
  if (id === 'dawn') { const g = gesture('wave', f, 352); Object.assign(o, f < 408 ? g.o : {}); a = { roll: q(0.01 * Math.sin(f * 0.09), 3) }; }
  out.push(PF(T, 'worker', o, WK, a));
  return out;
};
export const fxAt = () => [];

// ---------------------------------------------------------------- designed text (calm kinds, English)
const cap = (f, a, b, o) => (f >= a && f <= b ? [{ k: q(clamp((f - a) / 12), 2), out: q(clamp((b - f) / 10), 2), ...o }] : []);
export const capsAt = (f) => {
  const c = [], push = (...xs) => xs.forEach((x) => c.push(...x));
  push([{ kind: 'ai', text: 'AI-generated · figures approximate' }]);
  push(cap(f, 8, 76, { kind: 'soft', text: 'What happens to your trash?', y: 1420, size: 58 }));
  push(cap(f, 134, 204, { kind: 'soft', text: 'the force of 9 elephants', y: 1560, size: 62 }));
  push(cap(f, 282, 326, { kind: 'soft', text: 'about 36 tonnes', y: 1400, size: 76, note: 'two hydraulic arms on one blade' }));
  push(cap(f, 344, 420, { kind: 'soft', text: 'Never hide in a dumpster.', y: 430, size: 62 }));
  return c;
};
