FACE.snore = { eye: ["dash", "dash"], brow: [0, -1], mouth: "o" };
FACE.stubborn = { eye: ["lid", "lid"], brow: [4, -3], mouth: "frown" };
FACE.squint = { eye: ["slit", "slit"], brow: [3, -2], mouth: "dash" };
FACE.worried = { eye: ["dot", "dot"], brow: [-4, 3], mouth: "frown" };
FACE.calm = { eye: ["lid", "lid"], brow: [-1, 0], mouth: "smirk" };
FACE.blank = { eye: ["dot", "dot"], brow: [0, 0], mouth: "dash" };
FACE.thinking = { eye: ["lid", "lid"], brow: [3, -3], mouth: "dash" };
FACE.focused = { eye: ["slit", "slit"], brow: [4, -2], mouth: "dash" };
FACE.kind = { eye: ["happy", "happy"], brow: [-2, 1], mouth: "smile" };
FACE.yell = { eye: ["slit", "slit"], brow: [5, -3], mouth: "O" };
FACE.yawn = { eye: ["dash", "dash"], brow: [-2, 1], mouth: "O" };
FACE.smug = { eye: ["lid", "happy"], brow: [2, -1], mouth: "smirk" };
// talking: same eyes/brows as the base expression, the mouth follows the voice (opts.talk 0..1)
const talkExpr = (expr, k) => {
  if (k < 0.18) return expr;
  const key = expr + (k > 0.6 ? "_tO" : "_to");
  if (!FACE[key]) FACE[key] = { ...FACE[expr], mouth: k > 0.6 ? "O" : "o" };
  return key;
};

// ---------------- modern cast (our own designs), built on the Pen / blob / face helpers above ----------------
export const CAST = {
  worker: { shirt: "#2f5a3e", pants: "#2a4634", shoes: "#24221f", skin: "#c98f62", hair: "#17141a", vest: "#ff7a1c", band: "#eef3dc", gloves: "#1d1d23", mask: "#8fb2c8" },
  resident: { shirt: "#e7a6b8", pants: "#5a6b8a", shoes: "#e8e2d4", skin: "#e9b98e", hair: "#2a1f1c", tee: true },
  pusher: { shirt: "#5b8fd6", pants: "#3a4150", shoes: "#2a2220", skin: "#d9a57a", hair: "#1d1a1c", tee: true },
  prof: { shirt: "#9cc4ea", pants: "#3a4150", shoes: "#3a2a22", skin: "#f1c9a0", hair: "#1d1a1c", glasses: "#2a2630", collar: true, buttons: true },
  doc: { shirt: "#5fb3a8", pants: "#4f9a90", shoes: "#e8e6e0", skin: "#f5d2b0", hair: "#3a2a20", coat: "#f6f7f9", steth: true },
  doc2: { shirt: "#7d9fd0", pants: "#3b4458", shoes: "#2a2220", skin: "#e9c19a", hair: "#2b211c", coat: "#f6f7f9", steth: true, moustache: "#2b211c" },
  friend: { shirt: "#e0894a", pants: "#4a5a7a", shoes: "#f0ece4", skin: "#d9a57a", hair: "#2a1f1a", tee: true, stout: true },
  patientGown: { shirt: "#bcd8e6", pants: "#bcd8e6", shoes: "#d8d4cc", skin: "#f1c9a0", hair: "#1d1a1c", glasses: "#2a2630", gown: true },
  student: { shirt: "#f2f2ee", pants: "#1f2433", shoes: "#2a2220", skin: "#f5c9a0", hair: "#2b211c", collar: true },
  student2: { shirt: "#f2f2ee", pants: "#2a2f48", shoes: "#2a2220", skin: "#e2b48a", hair: "#3b2a20", dress: "#24304a" },
  // super-speed cast: Reo (mustard shirt, pops against the cool frozen world), his pyjamas, the boss, three coworkers
  reo: { shirt: "#f2b134", pants: "#34405a", shoes: "#2a2220", skin: "#e9b98e", hair: "#1d1a1c", collar: true, buttons: true },
  reoPJ: { shirt: "#8fb6e8", pants: "#7aa2d8", shoes: "#e8e2d4", skin: "#e9b98e", hair: "#1d1a1c", tee: true },
  reoBurnt: { shirt: "#6b5a4c", pants: "#34405a", shoes: "#2a2220", skin: "#e9b98e", hair: "#1d1a1c", collar: true },
  reoBeard: { shirt: "#f2b134", pants: "#34405a", shoes: "#2a2220", skin: "#e9b98e", hair: "#1d1a1c", collar: true, buttons: true, moustache: "#2a2224" },
  boss: { shirt: "#f4f4f0", pants: "#2a2f48", shoes: "#2a2220", skin: "#e2b48a", hair: "#3a3436", collar: true, buttons: true, stout: true, moustache: "#2b211c", glasses: "#2a2630" },
  // "ทำไมเราถึงฝันแบบนั้น": มิน (26, shoulder-length straight black bob with blunt bangs, ONE small silver hoop on her LEFT ear
  // = screen right, oversized faded mustard tee, grey cotton shorts, barefoot) + the brain's sleepy doorman
  min: { shirt: "#d8a640", pants: "#8e9099", shoes: "#eec4a0", skin: "#eec4a0", hair: "#141016", tee: true, oversize: true, bob: true, hoop: "#d9dee6", shorts: true },
  guard: { shirt: "#2f3f6a", pants: "#26304e", shoes: "#1e1c22", skin: "#e2b48a", hair: "#2a2224", collar: true, buttons: true, cap: "#26304e", stout: true },
  cow1: { shirt: "#e7a6b8", pants: "#4a5a7a", shoes: "#e8e2d4", skin: "#f1c9a0", hair: "#2a1f1c", tee: true },
  cow2: { shirt: "#5fb3a8", pants: "#3a4150", shoes: "#2a2220", skin: "#d9a57a", hair: "#1d1a1c", collar: true, glasses: "#2a2630" },
  cow3: { shirt: "#f2f2ee", pants: "#2a2f48", shoes: "#2a2220", skin: "#e2b48a", hair: "#3b2a20", dress: "#7a5aa8" },
};

const PAPER = "#fbf8ef";
/** blunt-bang bob, front layer: crown + straight-cut bangs at the brow, a lock down each cheek; her LEFT lock (screen right)
 *  tucked behind the ear so the single silver hoop shows */
const bobFront = (p, O, hp, H, cx, hc, light, ow, u, facing) => {
  const bang = hc - 0.3 * H.b, col = O.hair, dk = mul(col, SH_FELT);
  const top = hp.filter(([, y]) => y < bang).map(([x, y]) => [cx + (x - cx) * 1.06, hc + (y - hc) * 1.06]);
  if (top.length > 2) { const xs = top.map(([x]) => x), x0 = Math.min(...xs), x1 = Math.max(...xs), cap = [...top].sort((a, b) => Math.atan2(a[1] - hc, a[0] - cx) - Math.atan2(b[1] - hc, b[0] - cx));
    const fringe = []; for (let i = 0; i <= 8; i++) fringe.push([x1 - (x1 - x0) * i / 8, bang + (i % 2 ? 1.2 * u : 0) + 3 * u]);
    const poly = [...cap.filter(([, y]) => y < bang), ...fringe]; p.shadedFill(poly, col, dk, light, H.a, 0.35); p.poly(poly, null, ow); }
  const lock = (s, len, wi = 0.74) => { const xo = cx + s * 1.1 * H.a, xi = cx + s * wi * H.a, y0 = bang - 0.1 * H.b, y1 = hc + len * H.b;
    const L = [[xo, y0], [xi, bang + 3 * u], [xi + s * 0.04 * H.a, y1], [xo + s * 0.04 * H.a, y1 + 2 * u]]; p.shadedFill(L, col, dk, light, H.a, 0.35); p.poly(L, null, ow); };
  lock(-1, 1.0); lock(1, 0.98, 0.8);
  // shine on the crown
  p.stroke([[cx - 0.5 * H.a, hc - 0.72 * H.b], [cx - 0.1 * H.a, hc - 0.86 * H.b]], 2.6 * u, mul(col, [2.6, 2.6, 3.0]));
  if (O.hoop) { const ex = cx + 0.93 * H.a, ey = hc + 1.0 * H.b, ring = []; for (let i = 0; i <= 24; i++) { const a = i / 24 * Math.PI * 2; ring.push([ex + Math.cos(a) * 4.6 * u, ey + 3.6 * u + Math.sin(a) * 5.2 * u]); }
    p.stroke(ring, 3.4 * u, INK); p.stroke(ring, 1.9 * u, O.hoop); }
};
/** front-facing modern character. opts: expr, blink, look, facing, seed, L/R arm poses, tilt, headTilt, bob, step,
 *  sit (legs folded / hidden), talk (0..1), bandage, swell (0..1), lump (0..1), glow (0..1 screen light on the lenses) */
export const personFront = (p, key, opts = {}) => {
  const O = typeof key === "string" ? CAST[key] : key;
  const { blink = 0, look = 0, facing = 0, seed = 3, L = "hang", R = "hang", tilt = 0, headTilt = 0, bob = 0, light = rad(-120), step = 0,
    sit = false, talk = 0, bandage = false, swell = 0, lump = 0, glow = 0, glowCol = "#bfe4ff", stitches = 0 } = opts;
  const expr = talkExpr(opts.expr || "neutral", talk);
  const lid = lidOf(blink), skin = O.skin ?? SKIN;
  const H = headBlob(seed, 118, facing), W = 2 * H.a, HH = 2 * H.b, u = W / 100;
  const torsoL = O.stout ? 1.12 : 1.08, legsL = 1.38, sole = 975;
  const torsoBot = sit ? sole - 0.45 * HH - bob * HH : sole - legsL * HH - bob * HH, chin = torsoBot - torsoL * HH, hc = chin - H.b, hipY = torsoBot - 0.12 * HH;
  const thick = thickAngle(light), ow = 5 * u, cx = 300;
  const legCol = mix(O.pants, INK, 0.25), armCol = O.coat ? mix(O.coat, INK, 0.12) : mix(O.shirt, INK, 0.18);
  p.rot = null;
  // ---- legs (trousers: thick strokes; shoes) ----
  if (sit !== "hide") for (const side of [-1, 1]) {
    const up = Math.max(0, Math.sin(Math.PI * 2 * (step + (side > 0 ? 0.5 : 0)))) * 30 * (step ? 1 : 0);
    const hx = cx + side * 16 * u;
    let pts;
    if (sit) { const k = [cx + side * 30 * u, hipY + 0.12 * HH], f = [cx + side * 34 * u, sole - 6 * u]; pts = [[hx, hipY], k, f]; }
    else { const fx = cx + side * 20 * u, fy = sole - 4 * u - up; pts = curve([hx, hipY], [(hx + fx) / 2 + side * 2 * u, (hipY + fy) / 2], [fx, fy]); }
    const end = pts[pts.length - 1];
    p.stroke(pts, 12 * u + 4, INK); p.stroke(pts, 12 * u, O.shorts ? skin : legCol);
    if (O.shorts) { const k = sit ? [pts[0], [(pts[0][0] + pts[1][0]) / 2, (pts[0][1] + pts[1][1]) / 2]] : pts.slice(0, Math.max(2, Math.round(pts.length * 0.34)));
      p.stroke(k, 15 * u + 4, INK); p.stroke(k, 15 * u, legCol); }
    p.stroke([[end[0] - side * 4 * u, end[1] + 2 * u], [end[0] + side * 14 * u, end[1] + 3 * u]], 9 * u + 4, INK);
    p.stroke([[end[0] - side * 4 * u, end[1] + 2 * u], [end[0] + side * 14 * u, end[1] + 3 * u]], 9 * u, O.shoes);
  }
  // ---- upper body ----
  p.rot = tilt ? [rad(tilt), cx, hipY] : null;
  const T = { a: (0.4 * W) / 1.06 * (O.stout ? 1.14 : O.oversize ? 1.1 : 1), b: 0.5 * (torsoBot - (chin - 0.25 * HH)), nTop: 2.2, nBot: 2.6, egg: O.stout ? 0.17 : 0.12, asym: 0.04 * facing, rot: 0, noise: 0.006, seed: seed + 7 };
  const tcx = cx + 3 * u * facing, tcy = torsoBot - T.b, tp = blobPts(tcx, tcy, T);
  const S = (side) => [tcx + side * 0.85 * T.a, chin + 0.12 * HH];
  const arm = (side, pose) => {
    const s = S(side), X = (k) => tcx + side * (T.a * 1.1 + k * u);
    switch (pose) {
      case "point": return { pts: [s, [X(28), s[1] - 0.02 * HH], [X(62), s[1] - 0.1 * HH]], front: false, finger: true };
      case "up": return { pts: [s, [X(14), s[1] - 0.3 * HH], [X(22), s[1] - 0.75 * HH]], front: false };
      case "wave": return { pts: [s, [X(16), s[1] - 0.2 * HH], [X(30 + 10 * Math.sin(opts.wv || 0)), s[1] - 0.62 * HH]], front: false };
      case "hip": return { pts: [s, [X(22), s[1] + 0.3 * HH], [tcx + side * T.a * 0.95, torsoBot - 0.3 * HH]], front: false };
      case "belly": return { pts: [s, [X(8), s[1] + 0.45 * HH], [tcx + side * 0.25 * T.a, torsoBot - 0.35 * HH]], front: true };
      case "cheek": return { pts: [s, [X(16), s[1] + 0.05 * HH], [cx + side * (H.a + 2 * u), hc + 0.25 * H.b]], front: false };
      case "cross": return { pts: [s, [X(2), s[1] + 0.38 * HH], [tcx - side * 0.45 * T.a, s[1] + 0.32 * HH]], front: true };
      case "papers": return { pts: [s, [X(4), s[1] + 0.42 * HH], [tcx + side * 0.42 * T.a, chin + 0.52 * HH]], front: true };
      case "watch": return { pts: [s, [X(6), s[1] + 0.36 * HH], [tcx - side * 0.05 * T.a, chin + 0.3 * HH]], front: true, watch: true };
      case "out": return { pts: [s, [X(26), s[1] + 0.28 * HH], [X(58), s[1] + 0.3 * HH]], front: false };
      case "outLow": return { pts: [s, [X(16), s[1] + 0.36 * HH], [X(38), s[1] + 0.52 * HH]], front: false };
      case "collar": return { pts: [s, [X(8), s[1] + 0.38 * HH], [tcx - side * 0.1 * T.a, chin + 0.1 * HH]], front: true, finger: true };
      case "hold": return { pts: [s, [X(6), s[1] + 0.4 * HH], [tcx - side * 0.42 * T.a, chin + 0.56 * HH]], front: true };
      case "stitch": return { pts: [s, [X(10), s[1] + 0.32 * HH], [tcx + side * 0.15 * T.a, chin + 0.36 * HH]], front: true, needle: side > 0 };
      case "type": return { pts: [s, [X(4), s[1] + 0.4 * HH], [tcx + side * 0.3 * T.a, torsoBot - 0.18 * HH]], front: true };
      case "chin": return { pts: [s, [X(8), s[1] + 0.34 * HH], [cx + side * 0.18 * H.a, hc + 0.98 * H.b]], front: true };
      case "rest": return { pts: [s, [X(6), s[1] + 0.42 * HH], [tcx + side * 0.55 * T.a, torsoBot - 0.1 * HH]], front: true };
      default: { const sw = opts.swing !== undefined ? opts.swing * side : step ? 0.8 * Math.sin(Math.PI * 2 * (step + (side > 0 ? 0 : 0.5))) : 0;   // walk: arms swing against the legs
        return { pts: [s, [X(4 + 3 * sw), s[1] + 0.48 * HH], [X(3 + 7 * sw), chin + (1.04 - 0.07 * Math.abs(sw)) * HH]], front: false }; }
    }
  };
  // v4 pose blending: L / R may be { a: 'hang', b: 'point', k: 0..1 } (motion.js poseAt): the three arm points are mixed and
  // the hand swings out on a small arc; or { to: [x, y] } = a hand target in head-widths from the chest centre / chin
  const armMix = (side, spec) => {
    if (!spec || typeof spec === "string") return arm(side, spec);
    if (spec.to) { const s = S(side), h = [tcx + side * spec.to[0] * W, chin + spec.to[1] * HH]; return { pts: [s, [(s[0] + h[0]) / 2 + side * 0.12 * W, (s[1] + h[1]) / 2 + 0.1 * HH], h], front: !!spec.front, finger: !!spec.finger }; }
    const A = arm(side, spec.a), B = arm(side, spec.b), k = Math.max(0, Math.min(1.2, spec.k ?? 0)), bulge = Math.sin(Math.PI * k) * 9 * u;
    const pts = A.pts.map((q, i) => [q[0] + (B.pts[i][0] - q[0]) * k + side * bulge * [0, 0.5, 1][i], q[1] + (B.pts[i][1] - q[1]) * k]);
    return { ...(k < 0.5 ? A : B), pts };
  };
  const arms = [armMix(-1, L), armMix(1, R)];
  const drawArm = (a, side) => {
    const c = curve(a.pts[0], a.pts[1], a.pts[2]);
    p.stroke(c, 9 * u + 4, INK); p.stroke(c, 9 * u, armCol);
    const [hx, hy] = a.pts[2];
    // bandage / swelling on the left forearm (the hero's wound)
    if (side < 0 && bandage) {
      const m = a.pts[1], dx = hx - m[0], dy = hy - m[1];
      const b0 = [m[0] + dx * 0.3, m[1] + dy * 0.3], b1 = [m[0] + dx * 0.78, m[1] + dy * 0.78];
      if (swell > 0) { const g = p.g; g.save(); g.globalAlpha = Math.min(1, swell); p.ell((b0[0] + b1[0]) / 2, (b0[1] + b1[1]) / 2, 20 * u, 13 * u, "#e0566088", 0); g.restore(); }
      p.stroke([b0, b1], 11 * u + 4, INK); p.stroke([b0, b1], 11 * u, swell > 0.5 ? "#f2d6d0" : "#f7f5ee");
      for (let k = 1; k < 4; k++) { const t = k / 4; p.stroke([[b0[0] + (b1[0] - b0[0]) * t - 4 * u, b0[1] + (b1[1] - b0[1]) * t - 5 * u], [b0[0] + (b1[0] - b0[0]) * t + 4 * u, b0[1] + (b1[1] - b0[1]) * t + 5 * u]], 1.2 * u, "#c9c2b4"); }
    }
    if (side < 0 && stitches > 0) { // open forearm with stitches (ER): skin patch + cross marks
      const m = a.pts[1], dx = hx - m[0], dy = hy - m[1];
      const b0 = [m[0] + dx * 0.3, m[1] + dy * 0.3], b1 = [m[0] + dx * 0.8, m[1] + dy * 0.8];
      p.stroke([b0, b1], 8 * u, skin); p.stroke([b0, b1], 1.6 * u, "#c0564f");
      const n = Math.round(stitches * 5);
      for (let k = 0; k < n; k++) { const t = 0.1 + k / 5.5, x = b0[0] + (b1[0] - b0[0]) * t, y = b0[1] + (b1[1] - b0[1]) * t; p.stroke([[x - 3 * u, y - 4 * u], [x + 3 * u, y + 4 * u]], 1.4 * u, "#1a2a4a"); }
    }
    p.dot(hx, hy, (O.gloves ? 7.6 : 6.5) * u, INK); p.dot(hx, hy, (O.gloves ? 6.2 : 5.2) * u, O.gloves || skin); if (O.gloves) p.stroke([[hx - 3 * u, hy - 3 * u], [hx - 1 * u, hy - 4 * u]], 1.4 * u, "#5a5a66");
    if (a.finger) { const dx = a.pts[2][0] - a.pts[1][0], dy = a.pts[2][1] - a.pts[1][1], l = Math.hypot(dx, dy); p.stroke([[hx, hy], [hx + dx / l * 12 * u, hy + dy / l * 12 * u]], 4 * u, INK); p.stroke([[hx, hy], [hx + dx / l * 12 * u, hy + dy / l * 12 * u]], 2.2 * u, skin); }
    if (a.watch) { p.ell(hx + side * 7 * u, hy - 1 * u, 5.5 * u, 5.5 * u, "#e9e4d6", 1.8 * u); p.stroke([[hx + side * 7 * u, hy - 1 * u], [hx + side * 7 * u, hy - 4.5 * u]], 1.1 * u); }
    if (a.needle) { p.stroke([[hx, hy], [hx + 4 * u, hy - 16 * u]], 1.6 * u, "#c9ced6"); p.stroke([[hx + 4 * u, hy - 16 * u], [hx - 22 * u, hy - 4 * u], [hx - 30 * u, hy + 10 * u]], 0.9 * u, "#1a2a4a"); }
  };
  for (const [i, a] of arms.entries()) if (!a.front) drawArm(a, i ? 1 : -1);
  // ---- torso ----
  if (O.dress) {
    const sk = [[tcx - 0.9 * T.a, torsoBot - 0.25 * HH], [tcx + 0.9 * T.a, torsoBot - 0.25 * HH], [tcx + 1.05 * T.a, torsoBot + 0.42 * HH], [tcx - 1.05 * T.a, torsoBot + 0.42 * HH]];
    p.gradFill(sk, O.dress, mul(O.dress, SH_CLOTH), light); p.inkRing(sk, ow * 0.8, thick);
  }
  if (O.coat) { // long lab coat below the torso
    const ck = [[tcx - 0.98 * T.a, torsoBot - 0.3 * HH], [tcx + 0.98 * T.a, torsoBot - 0.3 * HH], [tcx + 1.1 * T.a, torsoBot + 0.55 * HH], [tcx - 1.1 * T.a, torsoBot + 0.55 * HH]];
    p.gradFill(ck, O.coat, mul(O.coat, [0.78, 0.82, 0.9]), light); p.inkRing(ck, ow * 0.8, thick);
    p.stroke([[tcx, torsoBot - 0.3 * HH], [tcx, torsoBot + 0.55 * HH]], 1.8 * u);
  }
  if (O.gown) {
    const gk = [[tcx - 0.95 * T.a, torsoBot - 0.3 * HH], [tcx + 0.95 * T.a, torsoBot - 0.3 * HH], [tcx + 1.02 * T.a, torsoBot + 0.36 * HH], [tcx - 1.02 * T.a, torsoBot + 0.36 * HH]];
    p.gradFill(gk, O.shirt, mul(O.shirt, SH_CLOTH), light); p.inkRing(gk, ow * 0.8, thick);
  }
  p.gradFill(tp, O.coat || O.shirt, mul(O.coat || O.shirt, O.coat ? [0.78, 0.82, 0.9] : SH_CLOTH), light);
  p.clip(tp, () => {
    if (O.coat) {
      // scrub top visible in a V, lapels, pocket with pens
      p.poly([[tcx - 0.34 * T.a, chin - 0.05 * HH], [tcx + 0.34 * T.a, chin - 0.05 * HH], [tcx, chin + 0.42 * HH]], O.shirt, 1.4 * u);
      for (const s of [-1, 1]) p.poly([[tcx + s * 0.36 * T.a, chin - 0.05 * HH], [tcx + s * 0.08 * T.a, chin + 0.5 * HH], [tcx + s * 0.5 * T.a, chin + 0.28 * HH]], mul(O.coat, [0.92, 0.94, 0.97]), 1.6 * u);
      p.stroke([[tcx, chin + 0.42 * HH], [tcx, torsoBot]], 1.8 * u);
      p.poly(rrect(tcx - 0.78 * T.a, chin + 0.36 * HH, tcx - 0.36 * T.a, chin + 0.56 * HH, 2 * u), mul(O.coat, [0.9, 0.92, 0.96]), 1.4 * u);
      p.stroke([[tcx - 0.66 * T.a, chin + 0.36 * HH], [tcx - 0.66 * T.a, chin + 0.26 * HH]], 2.2 * u, "#2f5fa8");
      p.stroke([[tcx - 0.52 * T.a, chin + 0.36 * HH], [tcx - 0.52 * T.a, chin + 0.28 * HH]], 2.2 * u, "#c23a3a");
    } else if (O.tee) {
      p.arc(tcx, chin - 0.02 * HH, 0.28 * T.a, 0.1 * HH, 0, 180, 2.2 * u);
      if (!O.oversize) p.ell(tcx + 0.3 * T.a, chin + 0.42 * HH, 0.2 * T.a, 0.12 * HH, mul(O.shirt, [1.08, 1.1, 1.1]), 1.4 * u);
      else for (const k of [0.32, 0.62]) p.stroke([[tcx - 0.62 * T.a, chin + k * HH], [tcx - 0.2 * T.a, chin + (k + 0.08) * HH]], 1.3 * u, mul(O.shirt, [0.8, 0.78, 0.74]));
    } else if (O.gown) {
      for (let i = 0; i < 9; i++) for (let k = 0; k < 4; k++) p.dot(tcx - 0.9 * T.a + i * 0.24 * T.a + (k % 2) * 0.12 * T.a, chin + 0.12 * HH + k * 0.2 * HH, 1.6 * u, "#7fa8c4");
      p.arc(tcx, chin - 0.02 * HH, 0.32 * T.a, 0.12 * HH, 0, 180, 2.2 * u);
    } else {
      // button-up shirt: placket, buttons, pocket, collar points
      p.stroke([[tcx, chin + 0.05 * HH], [tcx, torsoBot]], 1.6 * u, mul(O.shirt, [0.7, 0.75, 0.82]));
      if (O.buttons) for (let i = 0; i < 4; i++) p.dot(tcx + 3 * u, chin + (0.16 + i * 0.2) * HH, 1.8 * u, "#f4f6f8");
      p.poly(rrect(tcx - 0.72 * T.a, chin + 0.28 * HH, tcx - 0.32 * T.a, chin + 0.48 * HH, 2 * u), null, 1.3 * u);
      if (opts.pen) p.stroke([[tcx - 0.6 * T.a, chin + 0.3 * HH], [tcx - 0.6 * T.a, chin + 0.18 * HH]], 2.4 * u, "#24304a");
    }
    if (O.vest) { // hi-vis vest over the uniform: two front panels with an open centre, two reflective bands
      const vx = 0.16 * T.a, yTop = chin - 0.08 * HH, yBot = torsoBot + 0.02 * HH;
      for (const s of [-1, 1]) {
        const pan = [[tcx + s * vx, yTop], [tcx + s * 1.3 * T.a, yTop], [tcx + s * 1.3 * T.a, yBot], [tcx + s * vx, yBot]];
        p.gradFill(pan, O.vest, mul(O.vest, [0.78, 0.6, 0.55]), light);
        for (const by of [0.42, 0.72]) { const y0 = chin + by * HH; p.poly([[tcx + s * vx, y0], [tcx + s * 1.3 * T.a, y0], [tcx + s * 1.3 * T.a, y0 + 0.07 * HH], [tcx + s * vx, y0 + 0.07 * HH]], O.band || "#eef3dc", 0);
          p.stroke([[tcx + s * vx, y0 + 0.035 * HH], [tcx + s * 1.3 * T.a, y0 + 0.035 * HH]], 0.9 * u, "#b8bfa8"); }
        p.stroke([[tcx + s * vx, yTop], [tcx + s * vx, yBot]], 1.8 * u);
      }
      p.poly(rrect(tcx + 0.42 * T.a, chin + 0.2 * HH, tcx + 0.78 * T.a, chin + 0.36 * HH, 2 * u), mul(O.vest, [0.9, 0.82, 0.8]), 1.3 * u);
    }
    if (!O.coat && !O.gown && !O.dress && !O.vest) p.band([[tcx - 1.4 * T.a, torsoBot - 0.06 * HH], [tcx + 1.4 * T.a, torsoBot - 0.06 * HH]], "#2a2228", 0.05 * HH, 0);
  });
  p.inkRing(tp, ow, thick);
  if (O.collar && !O.coat) for (const s of [-1, 1]) p.poly([[tcx + s * 2 * u, chin - 0.02 * HH], [tcx + s * 0.38 * T.a, chin - 0.06 * HH], [tcx + s * 0.22 * T.a, chin + 0.12 * HH]], mul(O.shirt, [1.05, 1.05, 1.04]), 1.8 * u);
  if (O.steth) { // stethoscope around the neck
    p.stroke([[tcx - 0.4 * T.a, chin - 0.02 * HH], [tcx - 0.46 * T.a, chin + 0.3 * HH], [tcx - 0.3 * T.a, chin + 0.46 * HH]], 3.2 * u, "#2b3440");
    p.stroke([[tcx + 0.4 * T.a, chin - 0.02 * HH], [tcx + 0.44 * T.a, chin + 0.26 * HH]], 3.2 * u, "#2b3440");
    p.ell(tcx - 0.28 * T.a, chin + 0.5 * HH, 6 * u, 6 * u, "#c9ced6", 2 * u);
  }
  if (lump > 0) { // swollen lump on the right collarbone (screen-left)
    const lx = tcx - 0.42 * T.a, ly = chin + 0.08 * HH;
    const g = p.g; g.save(); g.globalAlpha = Math.min(1, lump);
    p.ell(lx, ly, 13 * u, 8 * u, "#f2a59a", 1.6 * u); p.ell(lx - 2 * u, ly - 2 * u, 5 * u, 2.5 * u, "#ffffff88", 0);
    g.restore();
  }
  if (L === "papers" || R === "papers") { // stack of papers held in front, drawn before the hands go over it
    {
      const y0 = chin + 0.38 * HH, x0 = tcx - 0.55 * T.a, x1 = tcx + 0.55 * T.a;
      for (let k = 0; k < 4; k++) p.poly(rrect(x0 + k * 1.5 * u, y0 + k * 4 * u, x1 - k * 1.5 * u, y0 + 0.26 * HH + k * 4 * u, 2 * u), k === 0 ? PAPER : mix(PAPER, "#d8cdb0", k * 0.2), 1.6 * u);
      for (let k = 0; k < 5; k++) p.stroke([[x0 + 8 * u, y0 + 8 * u + k * 6 * u], [x1 - 10 * u - (k % 2) * 14 * u, y0 + 8 * u + k * 6 * u]], 1.2 * u, "#8a93a6");
    }
  }
  for (const [i, a] of arms.entries()) if (a.front) drawArm(a, i ? 1 : -1);
  // ---- head ----
  const [cpx, cpy] = rotAbout([cx, chin], rad(tilt), [cx, hipY]);
  const Ah = tilt + headTilt;
  p.rot = Ah ? [rad(Ah), cx, chin, cpx - cx, cpy - chin] : null;
  const hp = blobPts(cx, hc, H);
  if (O.bob) { // back of the bob: hangs to the jaw, flat-cut ends
    const cutY = hc + 1.02 * H.b, hb = blobPts(cx, hc + 0.1 * H.b, { ...H, a: H.a * 1.16, b: H.b * 1.14 }).map(([x, y]) => [x, Math.min(y, cutY)]);
    p.shadedFill(hb, O.hair, mul(O.hair, SH_FELT), light, H.a, 0.35); p.poly(hb, null, ow); }
  else if (O.hair) { const hb = blobPts(cx, hc - 0.03 * HH, { ...H, a: H.a * 1.04, b: H.b * 1.05 }); p.poly(hb, O.hair, 0); }
  p.shadedFill(hp, skin, mul(skin, SH_SKIN), light, H.a);
  p.inkRing(hp, ow, thick);
  if (O.bob) bobFront(p, O, hp, H, cx, hc, light, ow, u, facing);
  else if (O.hair) hatOn(p, { hat: "hair", hair: O.hair, jacket: O.shirt }, hp, H, cx, hc, light, seed, facing, false);
  // v4 face rig: opts.face (values from T.faceAt / T.faceMix / a name) or opts.rig; without them the v3 table face is drawn
  if (opts.face !== undefined || opts.rig) faceRig(p, cx, hc, W, opts.face ?? (opts.expr || "neutral"), { turn: opts.turnK ?? facing * 0.45, lid, talk, look, skin, moustache: O.moustache, stout: !!O.stout, eyes: opts.eyes || O.eyes, hb: H.b });
  else faceFront(p, cx, hc, W, expr, facing, look, lid, false, skin, O.moustache, !!O.stout);
  if (opts.gap) { const mx = cx + 8 * u * facing, my = hc + 20 * u; p.poly(rrect(mx + 1.5 * u, my - 1.4 * u, mx + 5.5 * u, my + 3.2 * u, 0.8 * u), "#3a1f2a", 0); }
  if (O.cap) { const cy = hc - 0.62 * H.b, cap = [[cx - 1.02 * H.a, cy + 0.16 * H.b], [cx - 0.9 * H.a, cy - 0.42 * H.b], [cx, cy - 0.62 * H.b], [cx + 0.9 * H.a, cy - 0.42 * H.b], [cx + 1.02 * H.a, cy + 0.16 * H.b]];
    p.gradFill(cap, O.cap, mul(O.cap, SH_CLOTH), light); p.poly(cap, null, ow);
    const brim = [[cx - 1.05 * H.a, cy + 0.12 * H.b], [cx + 1.25 * H.a, cy + 0.12 * H.b], [cx + 1.1 * H.a, cy + 0.32 * H.b], [cx - 1.0 * H.a, cy + 0.3 * H.b]];
    p.poly(brim, "#1a2038", ow * 0.8); p.ell(cx, cy - 0.12 * H.b, 7 * u, 6 * u, "#e8c45a", 1.4 * u); }
  if (O.mask) { // cloth mask pulled down under the chin, loops up to the ears
    const my = hc + 0.86 * H.b, mw = 0.62 * H.a;
    for (const s of [-1, 1]) p.stroke([[cx + s * mw, my - 0.05 * HH], [cx + s * 0.97 * H.a, hc + 0.05 * H.b]], 1.6 * u, mul(O.mask, [0.8, 0.8, 0.85]));
    const mk = [[cx - mw, my - 0.06 * HH], [cx + mw, my - 0.06 * HH], [cx + mw * 0.92, my + 0.07 * HH], [cx, my + 0.1 * HH], [cx - mw * 0.92, my + 0.07 * HH]];
    p.gradFill(mk, O.mask, mul(O.mask, [0.78, 0.8, 0.88]), light); p.poly(mk, null, 2.4 * u);
    for (const k of [0.33, 0.66]) p.stroke([[cx - mw * 0.85, my - 0.06 * HH + k * 0.14 * HH], [cx + mw * 0.85, my - 0.06 * HH + k * 0.14 * HH]], 0.9 * u, mul(O.mask, [0.7, 0.72, 0.8]));
  }
  if (O.glasses) { // rectangular glasses
    const fx = cx + 7 * u * facing;
    for (const s of [-1, 1]) {
      const x = fx + s * 13 * u, r = rrect(x - 10 * u, hc - 8 * u, x + 10 * u, hc + 7 * u, 2.5 * u);
      if (glow > 0) { const g = p.g; g.save(); g.globalAlpha = 0.75 * glow; p.poly(r, glowCol, 0); g.restore();
        p.clip(r, () => { for (let k = 0; k < 3; k++) p.stroke([[x - 8 * u, hc - 4 * u + k * 4 * u], [x + 5 * u, hc - 4 * u + k * 4 * u]], 1.1 * u, "#ffffffcc"); }); }
      else p.stroke([[x - 6 * u, hc - 5 * u], [x - 2 * u, hc - 6 * u]], 1.6 * u, "#ffffffaa");
      p.poly(r, null, 2.6 * u);
      p.stroke([[x + s * 10 * u, hc - 4 * u], [x + s * 18 * u, hc - 6 * u]], 2.4 * u, O.glasses);
    }
    p.stroke([[fx - 3 * u, hc - 3 * u], [fx + 3 * u, hc - 3 * u]], 2.4 * u, O.glasses);
  }
  p.rot = null;
};

/** glass shard fx card (k: seed variety) */
export const fxShard = (p, k = 0, glint = 0) => {
  const r = (i) => { const x = Math.sin((k + 1) * 12.9898 + i * 78.233) * 43758.5453; return x - Math.floor(x); };
  const n = 3 + (k % 2), pts = [];
  for (let i = 0; i < n; i++) { const a = i / n * Math.PI * 2 + r(i) * 0.9, rr = 90 + r(i + 7) * 130; pts.push([300 + Math.cos(a) * rr * 0.7, 500 + Math.sin(a) * rr]); }
  p.poly(pts, glint > 0.5 ? "#f4fdffee" : "#cdeefacc", 12);
  p.stroke([pts[0], [(pts[1][0] + 300) / 2, (pts[1][1] + 500) / 2]], 10, "#ffffff");
};
/** soft glow sprite */
export const fxGlow = (p, col = "#bfe8ff") => {
  const g = p.g, gr = g.createRadialGradient(300, 500, 0, 300, 500, 290);
  gr.addColorStop(0, col); gr.addColorStop(0.35, col + "88"); gr.addColorStop(1, col + "00");
  g.fillStyle = gr; g.fillRect(0, 0, 600, 1000);
};
/** "?" thought mark */
export const fxQ = (p, t) => {
  const g = p.g; g.save(); g.font = "900 260px Arial Black, Arial"; g.textAlign = "center"; g.lineJoin = "round";
  g.globalAlpha = Math.min(1, t * 3); g.translate(300, 600); g.scale(0.6 + 0.4 * Math.min(1, t * 2), 0.6 + 0.4 * Math.min(1, t * 2));
  g.lineWidth = 30; g.strokeStyle = INK; g.strokeText("?", 0, 0); g.fillStyle = "#ffffff"; g.fillText("?", 0, 0); g.restore();
};
export const fxDust = (p, k, col = "#e8dcc4") => {
  const g = p.g; g.save(); g.globalAlpha = Math.max(0, 1 - k * k);
  for (let i = 0; i < 7; i++) { const a = i / 7 * Math.PI * 2, r = 90 + 150 * k; p.ell(300 + Math.cos(a) * r, 520 + Math.sin(a) * r * 0.6, 120 + 60 * k, 100 + 50 * k, col, 12); }
  p.ell(300, 520, 170 + 110 * k, 140 + 80 * k, col, 0);
  g.restore();
};
export const headCenter = (seed = 3) => { const H = headBlob(seed, 118, 0), HH = 2 * H.b; return 975 - 1.38 * HH - 1.08 * HH - H.b; };

// ---------------- garbage-truck extras ----------------
/** back view (crowd card): bean torso, hair on the back of the head, both arms reaching forward (seen as stubs) */
export const personBack = (p, key, opts = {}) => {
  const O = typeof key === "string" ? CAST[key] : key, { seed = 3, light = rad(-120), lean = 0 } = opts;
  const H = headBlob(seed, 118, 0), W = 2 * H.a, HH = 2 * H.b, u = W / 100, sole = 975, cx = 300;
  const torsoBot = sole - 1.38 * HH, chin = torsoBot - 1.08 * HH, hc = chin - H.b, hipY = torsoBot - 0.12 * HH, ow = 5 * u, thick = thickAngle(light);
  const legCol = mix(O.pants, INK, 0.25);
  for (const side of [-1, 1]) { const pts = curve([cx + side * 16 * u, hipY], [cx + side * 20 * u, (hipY + sole) / 2], [cx + side * 22 * u, sole - 6 * u]);
    p.stroke(pts, 12 * u + 4, INK); p.stroke(pts, 12 * u, legCol); }
  p.rot = lean ? [rad(lean), cx, hipY] : null;
  const T = { a: (0.4 * W) / 1.06, b: 0.5 * (torsoBot - (chin - 0.25 * HH)), nTop: 2.2, nBot: 2.6, egg: 0.12, asym: 0, rot: 0, noise: 0.006, seed: seed + 7 };
  const tp = blobPts(cx, torsoBot - T.b, T);
  for (const side of [-1, 1]) { const s = [cx + side * 0.85 * T.a, chin + 0.14 * HH], c = curve(s, [cx + side * 1.15 * T.a, s[1] - 0.06 * HH], [cx + side * 1.05 * T.a, s[1] - 0.2 * HH]);
    p.stroke(c, 9 * u + 4, INK); p.stroke(c, 9 * u, mix(O.shirt, INK, 0.18)); p.dot(c[c.length - 1][0], c[c.length - 1][1], 6 * u, INK); p.dot(c[c.length - 1][0], c[c.length - 1][1], 4.8 * u, O.skin); }
  p.gradFill(tp, O.shirt, mul(O.shirt, SH_CLOTH), light); p.inkRing(tp, ow, thick);
  p.stroke([[cx, chin + 0.1 * HH], [cx, torsoBot - 0.1 * HH]], 1.2 * u, mul(O.shirt, [0.8, 0.82, 0.88]));
  if (O.vest) p.clip(tp, () => {   // v4: the hi-vis vest from behind (one panel, two reflective bands), under the outline
    const pan = [[cx - 1.3 * T.a, chin - 0.08 * HH], [cx + 1.3 * T.a, chin - 0.08 * HH], [cx + 1.3 * T.a, torsoBot + 0.02 * HH], [cx - 1.3 * T.a, torsoBot + 0.02 * HH]];
    p.gradFill(pan, O.vest, mul(O.vest, [0.78, 0.6, 0.55]), light);
    for (const by of [0.42, 0.72]) { const y0 = chin + by * HH; p.poly([[cx - 1.3 * T.a, y0], [cx + 1.3 * T.a, y0], [cx + 1.3 * T.a, y0 + 0.07 * HH], [cx - 1.3 * T.a, y0 + 0.07 * HH]], O.band || "#eef3dc", 0); } });
  if (O.vest) p.inkRing(tp, ow, thick);
  const hp = blobPts(cx, hc, H); p.shadedFill(hp, O.skin, mul(O.skin, SH_SKIN), light, H.a); p.inkRing(hp, ow, thick);
  const hb = blobPts(cx, hc - 0.06 * HH, { ...H, a: H.a * 0.98, b: H.b * 0.9 }); p.clip(hp, () => p.poly(hb, O.hair, 0));
  p.rot = null;
};
/** big gloved hand (palm toward the lens, fingers up) with the uniform sleeve, for the e-stop close-up. open 0..1 */
export const gloveHand = (p, opts = {}) => {
  const { light = rad(-120), open = 1 } = opts, G = "#1f1f26", Gs = "#3a3a46", SL = "#2f5a3e";
  const cx = 300, cy = 430, thick = thickAngle(light);
  const sl = [[cx - 120, cy + 210], [cx + 120, cy + 210], [cx + 150, 1000], [cx - 150, 1000]];
  p.gradFill(sl, SL, mul(SL, SH_CLOTH), light); p.inkRing(sl, 10, thick);
  p.poly([[cx - 128, cy + 250], [cx + 128, cy + 250], [cx + 132, cy + 300], [cx - 132, cy + 300]], "#eef3dc", 6);
  const palm = blobPts(cx, cy + 80, { a: 150, b: 165, nTop: 2.4, nBot: 2.2, egg: 0.06, asym: 0, rot: 0, noise: 0.004, seed: 4 });
  const fing = [[-105, 0.86], [-36, 1.0], [34, 0.98], [100, 0.84]];
  for (const [dx, l] of fing) { const fx = cx + dx * (0.9 + 0.1 * open), top = cy - 70 - 150 * l * (0.55 + 0.45 * open);
    const f = [[fx - 34, cy + 10], [fx - 36, top + 30], [fx, top], [fx + 36, top + 30], [fx + 34, cy + 10]]; p.gradFill(f, G, Gs, light); p.inkRing(f, 10, thick);
    p.stroke([[fx - 14, top + 40], [fx - 10, top + 22]], 5, "#55556a"); }
  const th = [[cx - 120, cy + 150], [cx - 230, cy + 20 - 40 * open], [cx - 250, cy - 30 - 40 * open], [cx - 205, cy - 50 - 40 * open], [cx - 110, cy + 40]];
  p.gradFill(th, G, Gs, light); p.inkRing(th, 10, thick);
  p.gradFill(palm, G, Gs, light); p.inkRing(palm, 11, thick);
  p.stroke([[cx - 70, cy + 120], [cx + 40, cy + 150]], 4, "#44444f"); p.stroke([[cx - 40, cy + 40], [cx + 60, cy + 70]], 4, "#44444f");
};
/** brown leachate drop */
export const fxDrop = (p, k = 0) => {
  const st = 1 + 0.6 * k, pts = [];
  for (let i = 0; i <= 24; i++) { const a = (i / 24) * Math.PI * 2, r = 120 * (1 + 0.25 * Math.max(0, Math.sin(a))), x = 300 + Math.cos(a) * r * (1 - 0.6 * Math.max(0, -Math.sin(a)) * 0), y = 560 + Math.sin(a) * r * st; pts.push([x - (Math.sin(a) < 0 ? Math.cos(a) * r * 0.75 * (-Math.sin(a)) : 0), y]); }
  p.poly(pts, "#8a5a26", 14); p.ell(250, 520, 30, 50, "#c99652", 0);
};
/** gull silhouette (flapping: k 0..1) */
export const fxGull = (p, k = 0) => {
  const w = Math.sin(k * Math.PI * 2) * 120;
  p.stroke([[60, 500 - w], [200, 470 - w * 0.2], [300, 520], [400, 470 - w * 0.2], [540, 500 - w]], 26, "#2a2433");
  p.dot(300, 525, 24, "#2a2433");
};

// ---------------- super-speed extras ----------------
/** bare hand (palm down, slapping): skin hand + pyjama sleeve coming in from the bottom edge. open 0..1 */
export const bareHand = (p, opts = {}) => {
  const { light = rad(-120), open = 1, skin = "#e9b98e", sleeve = "#8fb6e8" } = opts, Ss = mul(skin, SH_SKIN);
  const cx = 300, cy = 430, thick = thickAngle(light);
  const sl = [[cx - 120, cy + 210], [cx + 120, cy + 210], [cx + 150, 1000], [cx - 150, 1000]];
  p.gradFill(sl, sleeve, mul(sleeve, SH_CLOTH), light); p.inkRing(sl, 10, thick);
  const palm = blobPts(cx, cy + 80, { a: 140, b: 155, nTop: 2.4, nBot: 2.2, egg: 0.06, asym: 0, rot: 0, noise: 0.004, seed: 4 });
  for (const [dx, l] of [[-100, 0.82], [-34, 0.98], [32, 0.95], [96, 0.8]]) { const fx = cx + dx * (0.9 + 0.1 * open), top = cy - 60 - 140 * l * (0.55 + 0.45 * open);
    const f = [[fx - 30, cy + 10], [fx - 32, top + 28], [fx, top], [fx + 32, top + 28], [fx + 30, cy + 10]]; p.gradFill(f, skin, Ss, light); p.inkRing(f, 10, thick); }
  const th = [[cx - 115, cy + 150], [cx - 220, cy + 20 - 40 * open], [cx - 240, cy - 30 - 40 * open], [cx - 196, cy - 50 - 40 * open], [cx - 105, cy + 40]];
  p.gradFill(th, skin, Ss, light); p.inkRing(th, 10, thick);
  p.gradFill(palm, skin, Ss, light); p.inkRing(palm, 11, thick);
};
/** speed lines (horizontal streaks), k 0..1 fades the tail */
export const fxSpeed = (p, k = 0, col = "#ffffff") => {
  const g = p.g; g.save();
  for (let i = 0; i < 9; i++) { const y = 140 + i * 90 + ((i * 37) % 23), len = 260 + ((i * 53) % 170); g.globalAlpha = 0.85 * (1 - k * 0.6);
    p.stroke([[580 - len, y], [580, y]], 14 - (i % 3) * 3, col); }
  g.restore();
};
/** a puff of steam / smoke (k 0..1 grows + fades) */
export const fxSteam = (p, k = 0, col = "#eef2f8") => {
  const g = p.g; g.save(); g.globalAlpha = Math.max(0, 0.85 * (1 - k));
  for (let i = 0; i < 5; i++) { const a = i * 1.3, r = 60 + 120 * k; p.ell(300 + Math.cos(a) * r * 0.6, 640 - 260 * k - i * 60, 90 + 70 * k, 80 + 50 * k, col, 10); }
  g.restore();
};
/** "Z z z" sleep letters (k 0..1 rise) */
export const fxZzz = (p, k = 0) => {
  const g = p.g; g.save(); g.textAlign = "center"; g.lineJoin = "round";
  [[220, 760, 150], [330, 560, 200], [450, 330, 260]].forEach(([x, y, s], i) => { const t = (k + i * 0.33) % 1; g.globalAlpha = Math.sin(Math.PI * t);
    g.font = `900 ${s}px Mitr, Arial Black, Arial`; g.lineWidth = s * 0.14; g.strokeStyle = INK; g.fillStyle = "#ffffff"; g.strokeText("Z", x + 40 * t, y - 120 * t); g.fillText("Z", x + 40 * t, y - 120 * t); });
  g.restore();
};
/** cobweb in a corner (fan of strands + rings) */
export const fxWeb = (p, k = 1) => {
  const g = p.g; g.save(); g.globalAlpha = 0.85 * k; const o = [40, 40];
  for (let i = 0; i <= 6; i++) { const a = (i / 6) * (Math.PI / 2); p.stroke([o, [o[0] + Math.cos(a) * 560, o[1] + Math.sin(a) * 900]], 5, "#f4f2ee"); }
  for (let r = 1; r <= 5; r++) { const pts = []; for (let i = 0; i <= 6; i++) { const a = (i / 6) * (Math.PI / 2), rr = r * 105 + (i % 2) * 14; pts.push([o[0] + Math.cos(a) * rr * 1.0, o[1] + Math.sin(a) * rr * 1.6]); } p.stroke(pts, 4, "#f4f2ee"); }
  g.restore();
};
/** fried egg in mid-air (white blob + yolk) */
export const fxEgg = (p) => {
  const w = blobPts(300, 520, { a: 200, b: 130, nTop: 2.2, nBot: 2.2, egg: 0.1, asym: 0.1, rot: 0.3, noise: 0.03, seed: 9 });
  p.poly(w, "#fbf8f0", 12); p.ell(320, 500, 70, 62, "#f2b134", 10); p.ell(300, 482, 18, 12, "#fff3c8", 0);
};

// ---------------- "ทำไมเราถึงฝันแบบนั้น" fx ----------------
/** a fish seen from below/side, swimming; k = tail phase 0..1, col body colour */
export const fxFish = (p, k = 0, col = "#f2a24a") => {
  const g = p.g, w = Math.sin(k * Math.PI * 2) * 40;
  const body = []; for (let i = 0; i <= 20; i++) { const a = i / 20 * Math.PI * 2; body.push([300 + Math.cos(a) * 190, 500 + Math.sin(a) * 82 * (1 - 0.25 * Math.cos(a))]); }
  p.poly([[120, 500], [20, 410 + w], [44, 500 + w * 0.3], [20, 590 + w]], mix(col, INK, 0.12), 10);
  p.poly(body, col, 10); p.poly([[290, 430], [340, 360], [380, 440]], mix(col, INK, 0.12), 8);
  p.stroke([[220, 470], [230, 530]], 6, mix(col, INK, 0.4)); p.dot(420, 485, 16, INK); p.dot(425, 480, 5, "#ffffff");
};
/** a single tooth (white, slightly glossy), no blood */
export const fxTooth = (p) => {
  const t = [[230, 360], [370, 360], [392, 470], [350, 640], [318, 560], [282, 560], [250, 640], [208, 470]];
  p.poly(t, "#fbfaf4", 12); p.stroke([[250, 400], [270, 520]], 10, "#ffffffcc");
};
/** a phone held in both hands: dark body; the screen itself is a diegetic board in the world */
export const fxPhone = (p, lit = 1) => {
  p.poly(rrect(160, 180, 440, 820, 46), "#1c1e26", 12);
  const g = p.g; g.save(); g.globalAlpha = 0.9 * lit; p.poly(rrect(182, 214, 418, 786, 30), "#bfe6f2", 0); g.restore();
};
/** "LABEL" laptop: base + lid frame (the screen content is a world board) */
export const fxShiver = (p, k = 0) => { for (let i = 0; i < 3; i++) { const y = 380 + i * 120, x = 120 + (i % 2) * 360; p.stroke([[x, y], [x + 30, y - 24], [x + 60, y], [x + 90, y - 24]], 9, "#ffffffcc"); } };
