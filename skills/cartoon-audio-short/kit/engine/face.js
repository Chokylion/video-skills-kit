
// ====================================================================================================================
// Face rig v4 (kit/engine/face.js; toon.js = toonbase.js + face.js + the cast file, one module scope).
// A face is a set of NUMBERS, so expressions blend into each other, brows and eyes move on their own and the mouth can
// follow a voice. The 26 named expressions of the v3 table (FACE, incl. the ones a cast file adds) are converted to these
// numbers on first use, so  expr: 'worried'  still means the same face.
//   personFront(p, 'min', { face: T.faceAt(f, TRACK, seed), talk, blink, turnK, ... })      // v4 path
//   personFront(p, 'min', { expr: 'worried', ... })                                          // v3 path, unchanged
// Values (all optional, missing = neutral):
//   eyes   eOpen 0..1 (1 = round dot, .5 = lidded, .22 = slit, 0 = shut)   eLid 0..1 (flat upper lid + wider iris)
//          eArc -1..1 (curve of a shut eye: 1 = happy ^)   eWhite 0..1 (shock whites)   eSize   eSq (> .5 = squeezed ><)
//          eSpiral (> .5 = dazed)   gx, gy -1..1 (gaze)          add L or R for one eye only: eOpenR: 0.2
//   brows  bIn, bOut (inner / outer end, design units, + = down)   bUp (raise both ends)   bArch 0..1   (also bInL, bUpR ...)
//   mouth  mW half width   mOpen 0..1   mCurve -1.4..1.4 (frown .. smile)   mRound 0..1 (o shapes)   mTeeth 0..1
//          mTongue, mLick, mGrit, mWave (> .5 = on)   mSkew -1..1 (smirk side)   mX (offset)
//   marks  sweat, tear, blush, anger, gloom, shock   0..1 each (off by default: the look has no blush)
const fl = (a, b, t) => a + (b - a) * t, c01 = (x) => Math.max(0, Math.min(1, x)), ss01 = (t) => { t = c01(t); return t * t * (3 - 2 * t); };
const hsh = (n) => { const x = Math.sin(n * 127.1 + 311.7) * 43758.5453; return x - Math.floor(x); };
const F0 = { eOpen: 1, eLid: 0, eArc: 0, eWhite: 0, eSize: 1, eSq: 0, eSpiral: 0, gx: 0, gy: 0, bIn: 0, bOut: 0, bUp: 0, bArch: 0,
  mW: 5.5, mOpen: 0, mCurve: 0, mRound: 0, mTeeth: 0, mTongue: 0, mLick: 0, mGrit: 0, mWave: 0, mSkew: 0, mX: 0, mTilt: 0.8,
  sweat: 0, tear: 0, blush: 0, anger: 0, gloom: 0, shock: 0 };
const EYE_K = { dot: { eOpen: 1, eLid: 0 }, small: { eOpen: 1, eLid: 0, eSize: 0.8 }, lid: { eOpen: 0.5, eLid: 1 }, slit: { eOpen: 0.22, eLid: 1 },
  happy: { eOpen: 0, eLid: 1, eArc: 1 }, dash: { eOpen: 0, eLid: 1 }, squeeze: { eOpen: 0, eSq: 1 }, shock: { eOpen: 1, eWhite: 1 }, shockHalf: { eOpen: 0.5, eWhite: 1 }, spiral: { eSpiral: 1 } };
const MOUTH_K = { dash: { mW: 5.5 }, frown: { mW: 6.1, mCurve: -1, mTilt: 0 }, smirk: { mW: 6.5, mCurve: 0.85, mSkew: 1, mTilt: 0 }, smile: { mW: 7.5, mCurve: 1, mTilt: 0 }, smileWide: { mW: 10.6, mCurve: 1.35, mTilt: 0 },
  grin: { mW: 12, mOpen: 0.73, mCurve: 0.5, mTeeth: 1, mTilt: 0 }, laugh: { mW: 16, mOpen: 1, mCurve: 0.5, mTeeth: 1, mTongue: 1, mTilt: 0 }, o: { mW: 3.5, mOpen: 0.36, mRound: 1, mX: 4, mTilt: 0 },
  O: { mW: 9, mOpen: 1, mRound: 1, mTilt: 0 }, wave: { mW: 9, mWave: 1 }, teeth: { mW: 12, mGrit: 1 }, lick: { mW: 7.5, mCurve: 1, mLick: 1, mTilt: 0 } };
const EYE_KEYS = ['eOpen', 'eLid', 'eArc', 'eWhite', 'eSize', 'eSq', 'eSpiral'];
const faceCache = new Map();
/** a named expression (v3 table) or a values object ({ base: 'worried', bUp: 2, ... }) -> the full set of numbers */
export const faceOf = (x) => {
  if (x && typeof x === 'object') return x.__full ? x : { ...faceOf(x.base || 'neutral'), ...x, base: undefined, __full: 1 };
  const name = x || 'neutral'; let F = faceCache.get(name); if (F) return F;
  const v = FACE[name] || FACE.neutral, a = EYE_K[v.eye[0]] || EYE_K.dot, b = EYE_K[v.eye[1]] || EYE_K.dot;
  F = { ...F0, ...b, ...(MOUTH_K[v.mouth] || MOUTH_K.dash), bIn: v.brow[0], bOut: v.brow[1], __full: 1 };
  if (v.eye[0] !== v.eye[1]) for (const k of EYE_KEYS) F[k + 'L'] = a[k] ?? F0[k];      // v.eye = [left / far eye, right / near eye]
  if (b.eWhite) { F.bArch = 1; F.bUp = 6; F.bIn = F.bOut = 0; }
  if (name === 'nervous') F.sweat = 1;
  faceCache.set(name, F); return F;
};
const sideBase = (F, k) => F[k] ?? F[k.slice(0, -1)] ?? F0[k.slice(0, -1)] ?? 0;
/** blend two faces (names or values). t may leave 0..1 (anticipation, overshoot); tEye = separate factor for the eyes */
export const faceMix = (a, b, t, tEye = t) => {
  const A = faceOf(a), B = faceOf(b), out = { __full: 1 };
  for (const k of new Set([...Object.keys(A), ...Object.keys(B)])) {
    if (k === '__full' || k === 'base') continue;
    const side = /[LR]$/.test(k) && !(k in F0), va = A[k] ?? (side ? sideBase(A, k) : F0[k] ?? 0), vb = B[k] ?? (side ? sideBase(B, k) : F0[k] ?? 0);
    if (typeof va !== 'number' || typeof vb !== 'number') continue;
    out[k] = fl(va, vb, k[0] === 'e' || k[0] === 'g' ? tEye : t);
  }
  return out;
};
/** face timeline. track = [[frame, 'name' | { values }, { dur = 4 }], ...] in frame order. Each change eases in over `dur`
 *  frames with a small wind-up the other way 2 frames before and ~12 % overshoot on brows and mouth, then settles; between
 *  changes the eyes dart a little (o.life = 0 switches that off). Values are rounded, so a held face is ONE drawing. */
export const faceAt = (f, track, seed = 1, o = {}) => {
  let i = 0; while (i + 1 < track.length && f >= track[i + 1][0]) i++;
  let F = faceOf(track[i][1]);
  if (i > 0) { const dur = track[i][2]?.dur ?? 4, t = (f - track[i][0] + 1) / dur;
    if (t < 1) { const u1 = t - 1; F = faceMix(track[i - 1][1], F, 1 + 2.70158 * u1 * u1 * u1 + 1.70158 * u1 * u1, ss01(t)); } }   // brows + mouth overshoot ~10 % and settle, eyes ease
  if (i + 1 < track.length) { const d = track[i + 1][0] - f; if (d > 0 && d <= 2) F = faceMix(F, track[i + 1][1], -0.1 * (3 - d) / 2, 0); }   // wind-up
  const out = {};
  for (const k in F) if (typeof F[k] === 'number' && k !== '__full') out[k] = Math.round(F[k] * 100) / 100;
  if (o.life !== 0) { const ph = f / 41 + hsh(seed * 3.3), n = Math.floor(ph), p = ph - n;
    if (hsh(n * 7.3 + seed) < 0.5 && p > 0.2 && p < 0.42) out.gx = Math.round(((out.gx || 0) + (hsh(n * 3.1 + seed) - 0.5) * 0.3 * (o.life ?? 1)) * 100) / 100; }
  out.__full = 1; return out;
};
// ---- drawing ----
const eyeVals = (F, s) => { const e = {}; for (const k of EYE_KEYS) e[k] = F[k + (s > 0 ? 'R' : 'L')] ?? F[k]; return e; };
const eyeRig = (p, x, ey, u, s, E, gx, gy, skin, style, sc, lid) => {
  const lw = 3.8 * u * sc;
  if (E.eSpiral > 0.5) { const q = []; for (let t = 1; t < 15; t++) q.push([x + Math.cos(t * 0.9) * t * 0.55 * u, ey + Math.sin(t * 0.9) * t * 0.55 * u]); p.stroke(q, 2.4 * u); return; }
  if (E.eSq > 0.5) { p.stroke([[x + 6 * u * s, ey - 5 * u], [x - 6 * u * s, ey], [x + 6 * u * s, ey + 5 * u]], lw); return; }
  const shut = E.eArc > 0.5 || E.eOpen <= 0.01;                       // a blink never opens a happy / shut eye
  const open = shut ? E.eOpen : c01(E.eOpen * (1 - lid));
  const white = style === 'white' ? Math.max(E.eWhite, 0.7) : E.eWhite, arc = E.eArc * (1 - open);
  // the lid line (curved when the eye smiles shut)
  const lidLine = (yl, hw, w) => p.stroke(curve([x - hw, yl + arc * 1.0 * u], [x, yl - arc * 3 * u], [x + hw, yl + arc * 1.0 * u], 10), w);   // curve() passes THROUGH its middle point
  if (white > 0.03) {
    const R = (style === 'white' ? fl(8.6, 11.5, E.eWhite) : 11 * ss01(white)) * u * sc, rp = (style === 'white' ? fl(4.4, 2.9, E.eWhite) : fl(4.6, 3, white)) * u * sc, gr = Math.max(0, R - rp - 1.6 * u);
    if (open > 0.02) { p.ell(x, ey, R, R, WHITE, 2.6 * u * sc);
      p.dot(x + gx * gr - s * 1.5 * u * E.eWhite, ey + gy * gr * 0.8 + 1.5 * u * E.eWhite, rp); }
    if (open < 0.97) { const yl = ey - R + 2 * R * (1 - open);                 // the upper lid comes down over the white
      if (open > 0.02) { const top = []; for (let i = 0; i <= 20; i++) { const a = Math.PI + Math.PI * i / 20, px = x + Math.cos(a) * (R + 2.2 * u), py = Math.min(yl, ey + Math.sin(a) * (R + 2.2 * u)); top.push([px, py]); }
        p.poly(top, skin, 0); }
      const hw = open > 0.02 ? Math.sqrt(Math.max(0, R * R - (yl - ey) * (yl - ey))) + 1.5 * u : 8.5 * u * sc;
      lidLine(open > 0.02 ? yl : ey, hw, open > 0.02 ? 2.8 * u * sc : lw); }
    return;
  }
  const rx = fl(3.8, 7, E.eLid) * E.eSize * u * sc, ry = fl(5.5, 6, E.eLid) * E.eSize * u * sc;
  const yl = ey - ry * Math.max(0, 2 * open - 1), yc = yl + ry * (2 * open - 1), lx = x + gx * 3 * u, cyI = yc + gy * 2 * u * open;
  if (open > 0.02) p.clip([[x - 3 * rx - 6 * u, yl], [x + 3 * rx + 6 * u, yl], [x + 3 * rx + 6 * u, yl + 3 * ry + 6 * u], [x - 3 * rx - 6 * u, yl + 3 * ry + 6 * u]], () => p.ell(lx, cyI, rx, ry, INK, 0));
  const k = c01((1 - open) * 4) * Math.max(E.eLid, c01((0.95 - open) * 6));    // the line fades in as the lid comes down (a round dot has none)
  if (k > 0.05) lidLine(yl, fl(rx + 1.5 * u, (open < 0.02 ? 8.5 : 9) * u * sc, k), lw * (0.55 + 0.45 * k));
};
const browRig = (p, x, by, u, s, dI, dO, arch, sc) => {
  const a = [x - s * 8.5 * u * sc, by + dI * u], b = [x + s * 8.5 * u * sc, by + dO * u], m = [x, (a[1] + b[1]) / 2 - arch * 3.6 * u];
  taper(p, a, m, 5 * u * sc, 3.7 * u * sc); taper(p, m, b, 3.7 * u * sc, 2.5 * u * sc);
};
const mouthRig = (p, mx, my, u, F, talk) => {
  let w = F.mW, open = F.mOpen, rd = F.mRound; const cv = F.mCurve, sk = F.mSkew;
  if (talk > 0.02) { open = Math.max(open, talk * 0.78); rd = Math.max(rd, 0.3 + 0.25 * talk); w = fl(w, Math.max(5.5, Math.min(w, 9)), c01(talk * 2)); }   // lips follow the voice
  const W_ = w * u; mx += F.mX * u * (1 - c01(talk * 2));
  if (F.mWave > 0.5) { const q = []; for (let i = 0; i <= 12; i++) q.push([mx - 9 * u + i * 1.5 * u, my + 1.5 * u * Math.sin(i * 1.3)]); p.stroke(q, 3 * u); return; }
  if (F.mGrit > 0.5) { p.poly([[mx - 12 * u, my - 4 * u], [mx + 12 * u, my - 4 * u], [mx + 11 * u, my + 4 * u], [mx - 11 * u, my + 4 * u]], WHITE, 3 * u);
    for (const j of [-1, 0, 1]) p.stroke([[mx + j * 6 * u, my - 4 * u], [mx + j * 6 * u, my + 4 * u]], 1.5 * u); return; }
  if (open < 0.06) {                                                    // shut: one curved stroke (corners up = smile, down = frown)
    const a = [mx - W_ + sk * 1.5 * u, my - 1.5 * u * cv + Math.max(0, sk) * 1.4 * u], b = [mx + W_ + sk * 1.5 * u, my - 1.5 * u * cv - F.mTilt * u - Math.max(0, sk) * 1.6 * u];
    p.stroke(curve(a, [mx + sk * 2.5 * u, my + 1.5 * u * cv], b, 12), 4 * u);
    if (F.mLick > 0.5) p.ell(mx + 6 * u, my + 3 * u, 3.6 * u, 4.6 * u, TONGUE, 2.4 * u);
    return;
  }
  const hL = open * 11 * u, hU = rd * hL, y0 = my - u + 3 * u * rd * open, pts = [];
  for (let i = 0; i < 40; i++) { const a = (i / 40) * Math.PI * 2, c = Math.cos(a), sn = Math.sin(a); pts.push([mx + W_ * c, y0 + (sn > 0 ? hL : hU) * sn - cv * 2.2 * u * c * c]); }
  p.poly(pts, MOUTH, 0);
  if (F.mTeeth > 0.3 && rd < 0.6) p.clip([[mx - W_ - u, y0 - hU - 4 * u], [mx + W_ + u, y0 - hU - 4 * u], [mx + W_ + u, y0 + 3 * u * Math.min(1, hL / (6 * u))], [mx - W_ - u, y0 + 3 * u * Math.min(1, hL / (6 * u))]], () => p.poly(pts, WHITE, 0));
  if (F.mTongue > 0.5 && open > 0.55) p.clip(pts, () => p.ell(mx + 2 * u, y0 + 0.66 * hL, 0.42 * W_, 0.3 * hL, TONGUE, 0));
  p.poly(pts, null, 3 * u);
};
/** draw a face from values. o: turn -1..1 (features slide round the head), lid 0..1 (blink), talk 0..1 (voice), look (v3
 *  gaze x), skin, moustache, stout, brim, eyes 'dot' | 'white', hb (head half height, for the marks above the head) */
export const faceRig = (p, cx, cy, W, face, o = {}) => {
  const F = faceOf(face), u = W / 100, turn = Math.max(-1, Math.min(1, o.turn || 0)), at = Math.abs(turn), sg = turn < 0 ? -1 : 1, lid = o.lid || 0, skin = o.skin || SKIN;
  const fx = cx + 15.5 * u * turn, ex = 13 * u * (1 - 0.12 * at), ey = cy, gx = Math.max(-1, Math.min(1, (F.gx || 0) + (o.look || 0))), gy = F.gy || 0;
  for (const s of [-1, 1]) {
    const far = at > 0.02 && s !== sg, sc = far ? 1 - 0.16 * at : 1, x = fx + s * ex, E = eyeVals(F, s);
    eyeRig(p, x, ey, u, s, E, gx, gy, skin, o.eyes === 'white' ? 'white' : 'dot', sc, lid);
    const sfx = s > 0 ? 'R' : 'L', by = ey - (o.brim ? 17 : 20) * u - (F['bUp' + sfx] ?? F.bUp) * u;
    browRig(p, x, by, u, s, F['bIn' + sfx] ?? F.bIn, F['bOut' + sfx] ?? F.bOut, F['bArch' + sfx] ?? F.bArch, sc);
  }
  if (at > 0.5) p.stroke([[fx + sg * 3 * u, cy + 5 * u], [fx + sg * 7 * u * at, cy + 9 * u], [fx + sg * 3 * u, cy + 10.5 * u]], 2.6 * u);   // nose tick on a turned head
  const mx = cx + 17.5 * u * turn, my = cy + 20 * u;
  if (F.blush > 0.03) { const g = p.g; g.save(); g.globalAlpha = c01(F.blush);
    for (const s of [-1, 1]) for (let k = -1; k <= 1; k++) p.stroke([[fx + s * (ex + 5 * u) + k * 4 * u - 2 * u, cy + 13 * u], [fx + s * (ex + 5 * u) + k * 4 * u + 2 * u, cy + 8 * u]], 1.8 * u, '#e8787c'); g.restore(); }
  mouthRig(p, mx, my, u, F, o.talk || 0);
  if (o.moustache) for (const s of [-1, 1]) taper(p, [mx + s * 1.5 * u, cy + 12.5 * u], [mx + s * (o.stout ? 19 : 15) * u, cy + (o.stout ? 10.5 : 15) * u], o.stout ? 5.5 * u : 4.5 * u, 1.6 * u, o.moustache);
  // marks
  const al = (k, fn) => { if (k > 0.03) { const g = p.g; g.save(); g.globalAlpha = c01(k); fn(); g.restore(); } }, sd = sg, hb = o.hb || 0.56 * W;
  al(F.sweat, () => p.ell(cx + 40 * u * sd, cy - 22 * u + 6 * u * (1 - c01(F.sweat)), 3 * u, 5 * u, '#9fd4ff', 2 * u));
  al(F.tear, () => { for (const s of [-1, 1]) { const x = fx + s * ex + s * 2 * u; p.stroke([[x, ey + 8 * u], [x + s * 1.5 * u, ey + 8 * u + 14 * u * c01(F.tear)]], 3.2 * u, '#9fd4ff'); p.dot(x + s * 1.5 * u, ey + 9 * u + 14 * u * c01(F.tear), 2.6 * u, '#9fd4ff'); } });
  al(F.anger, () => { const x = cx + 36 * u * sd, y = cy - 34 * u, c = '#d8433c'; for (const [dx, dy] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) p.stroke(curve([x + dx * 2 * u, y + dy * 7 * u], [x + dx * 2.4 * u, y + dy * 2.4 * u], [x + dx * 7 * u, y + dy * 2 * u], 6), 2.4 * u, c); });
  al(F.gloom * 0.55, () => { const g = p.g, [x0, y0] = p.P(cx - 52 * u, cy - 44 * u), [x1, y1] = p.P(cx + 52 * u, cy - 6 * u), gr = g.createLinearGradient(0, y0, 0, y1); gr.addColorStop(0, '#3a4a8a'); gr.addColorStop(1, '#3a4a8a00'); g.fillStyle = gr; g.fillRect(Math.min(x0, x1), y0, Math.abs(x1 - x0), y1 - y0); });
  al(F.gloom, () => { for (let k = 0; k < 4; k++) p.stroke([[cx + (22 + k * 6) * u * sd, cy - 40 * u], [cx + (22 + k * 6) * u * sd, cy - (26 - (k % 2) * 6) * u]], 1.8 * u, '#3a4a8a'); });
  al(F.shock, () => { for (let k = -1; k <= 1; k++) p.stroke([[cx + k * 18 * u, cy - hb * 1.34 - 6 * u], [cx + k * 25 * u, cy - hb * 1.34 - (18 + 6 * (1 - Math.abs(k))) * u]], 3 * u); });   // above the hair
};
