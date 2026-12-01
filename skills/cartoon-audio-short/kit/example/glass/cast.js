FACE.snore = { eye: ["dash", "dash"], brow: [0, -1], mouth: "o" };
FACE.stubborn = { eye: ["lid", "lid"], brow: [4, -3], mouth: "frown" };
FACE.squint = { eye: ["slit", "slit"], brow: [3, -2], mouth: "dash" };
FACE.worried = { eye: ["dot", "dot"], brow: [-4, 3], mouth: "frown" };
FACE.calm = { eye: ["lid", "lid"], brow: [-1, 0], mouth: "smirk" };
FACE.blank = { eye: ["dot", "dot"], brow: [0, 0], mouth: "dash" };
FACE.thinking = { eye: ["lid", "lid"], brow: [3, -3], mouth: "dash" };
FACE.focused = { eye: ["slit", "slit"], brow: [4, -2], mouth: "dash" };
FACE.kind = { eye: ["happy", "happy"], brow: [-2, 1], mouth: "smile" };
// talking: same eyes/brows as the base expression, the mouth follows the voice (opts.talk 0..1)
const talkExpr = (expr, k) => {
  if (k < 0.18) return expr;
  const key = expr + (k > 0.6 ? "_tO" : "_to");
  if (!FACE[key]) FACE[key] = { ...FACE[expr], mouth: k > 0.6 ? "O" : "o" };
  return key;
};

// ---------------- modern cast (our own designs), built on the Pen / blob / face helpers above ----------------
export const CAST = {
  prof: { shirt: "#9cc4ea", pants: "#3a4150", shoes: "#3a2a22", skin: "#f1c9a0", hair: "#1d1a1c", glasses: "#2a2630", collar: true, buttons: true },
  doc: { shirt: "#5fb3a8", pants: "#4f9a90", shoes: "#e8e6e0", skin: "#f5d2b0", hair: "#3a2a20", coat: "#f6f7f9", steth: true },
  doc2: { shirt: "#7d9fd0", pants: "#3b4458", shoes: "#2a2220", skin: "#e9c19a", hair: "#2b211c", coat: "#f6f7f9", steth: true, moustache: "#2b211c" },
  friend: { shirt: "#e0894a", pants: "#4a5a7a", shoes: "#f0ece4", skin: "#d9a57a", hair: "#2a1f1a", tee: true, stout: true },
  patientGown: { shirt: "#bcd8e6", pants: "#bcd8e6", shoes: "#d8d4cc", skin: "#f1c9a0", hair: "#1d1a1c", glasses: "#2a2630", gown: true },
  student: { shirt: "#f2f2ee", pants: "#1f2433", shoes: "#2a2220", skin: "#f5c9a0", hair: "#2b211c", collar: true },
  student2: { shirt: "#f2f2ee", pants: "#2a2f48", shoes: "#2a2220", skin: "#e2b48a", hair: "#3b2a20", dress: "#24304a" },
};

const PAPER = "#fbf8ef";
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
    p.stroke(pts, 12 * u + 4, INK); p.stroke(pts, 12 * u, legCol);
    p.stroke([[end[0] - side * 4 * u, end[1] + 2 * u], [end[0] + side * 14 * u, end[1] + 3 * u]], 9 * u + 4, INK);
    p.stroke([[end[0] - side * 4 * u, end[1] + 2 * u], [end[0] + side * 14 * u, end[1] + 3 * u]], 9 * u, O.shoes);
  }
  // ---- upper body ----
  p.rot = tilt ? [rad(tilt), cx, hipY] : null;
  const T = { a: (0.4 * W) / 1.06 * (O.stout ? 1.14 : 1), b: 0.5 * (torsoBot - (chin - 0.25 * HH)), nTop: 2.2, nBot: 2.6, egg: O.stout ? 0.17 : 0.12, asym: 0.04 * facing, rot: 0, noise: 0.006, seed: seed + 7 };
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
      default: return { pts: [s, [X(4), s[1] + 0.48 * HH], [X(3), chin + 1.04 * HH]], front: false };
    }
  };
  const arms = [arm(-1, L), arm(1, R)];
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
    p.dot(hx, hy, 6.5 * u, INK); p.dot(hx, hy, 5.2 * u, skin);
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
      p.ell(tcx + 0.3 * T.a, chin + 0.42 * HH, 0.2 * T.a, 0.12 * HH, mul(O.shirt, [1.08, 1.1, 1.1]), 1.4 * u);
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
    if (!O.coat && !O.gown && !O.dress) p.band([[tcx - 1.4 * T.a, torsoBot - 0.06 * HH], [tcx + 1.4 * T.a, torsoBot - 0.06 * HH]], "#2a2228", 0.05 * HH, 0);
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
  if (O.hair) { const hb = blobPts(cx, hc - 0.03 * HH, { ...H, a: H.a * 1.04, b: H.b * 1.05 }); p.poly(hb, O.hair, 0); }
  p.shadedFill(hp, skin, mul(skin, SH_SKIN), light, H.a);
  p.inkRing(hp, ow, thick);
  if (O.hair) hatOn(p, { hat: "hair", hair: O.hair, jacket: O.shirt }, hp, H, cx, hc, light, seed, facing, false);
  faceFront(p, cx, hc, W, expr, facing, look, lid, false, skin, O.moustache, !!O.stout);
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
