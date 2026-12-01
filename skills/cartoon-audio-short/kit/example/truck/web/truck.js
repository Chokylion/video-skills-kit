// The ONE truck of the film: a generic white 6-wheel rear-loader compactor with a green side stripe (no logos, no text,
// no plate). Local frame: +z = rear (hopper), -z = front (cab), +x = the truck's right, y up, ground at y 0.
// buildTruck(K) -> rig with .g (Group) and .set(state) for the moving parts:
//   { phi: sweeper angle deg (-20 raised .. 80 down), s: carriage stroke 0..1, lift: tailgate lift 0..1, ej: ejector 0..1
//     (0 = at the rear, 1 = forward at the cab), roll: wheel turn (rad), beacon: 0..1, brake, reverse, press: e-stop 0..1 }
// buildXray(K) -> the same truck as a glowing X-ray shell with the opaque working parts inside (scene 5).
import * as THREE from './lib/three.module.js';

export const D = {
  W: 2.34, bodyZ0: -1.85, bodyZ1: 2.45, bodyY0: 0.98, bodyY1: 3.22, cabZ0: -3.75, cabZ1: -1.95, cabY0: 0.86, cabY1: 2.95,
  hinge: [3.22, 2.45], wheelR: 0.5, frontZ: -2.55, rearZ: 1.35,
  // tailgate side profile in hinge coordinates [z, y] (z rearward, y up from the hinge)
  tg: [[0, 0], [0.95, 0], [1.5, -1.05], [1.6, -1.25], [1.64, -2.1], [1.5, -2.52], [0.86, -2.64], [0.2, -2.4], [0, -2.2]],
  pivot: [0.82, -1.36], blade: 0.98, estop: [1.03, -1.9],   // sweeper pivot / blade length / e-stop (z, y) in hinge coords
};
const V = (x, y, z) => new THREE.Vector3(x, y, z);
/** ribbon across x following a polyline of [z, y] points (for panels that bend: tailgate top, rear wall, trough) */
export const ribbon = (pts, x0, x1) => {
  const pos = [], uv = [];
  let L = 0; const acc = [0]; for (let i = 1; i < pts.length; i++) { L += Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1]); acc.push(L); }
  for (let i = 0; i < pts.length - 1; i++) {
    const [za, ya] = pts[i], [zb, yb] = pts[i + 1], ua = acc[i] / L, ub = acc[i + 1] / L;
    pos.push(x0, ya, za, x1, ya, za, x1, yb, zb, x0, ya, za, x1, yb, zb, x0, yb, zb);
    uv.push(0, ua, 1, ua, 1, ub, 0, ua, 1, ub, 0, ub);
  }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  g.computeVertexNormals(); return g;
};
/** flat side panel from a closed [z, y] outline, extruded thickness t along x, UVs = metres scaled to 0..1 over the box */
export const sidePanel = (pts, t, x) => {
  const sh = new THREE.Shape(); pts.forEach(([z, y], i) => (i ? sh.lineTo(z, y) : sh.moveTo(z, y)));
  const g = new THREE.ExtrudeGeometry(sh, { depth: t, bevelEnabled: false }); g.rotateY(-Math.PI / 2); g.translate(x + t / 2, 0, 0);
  // after rotateY(-90): shape x -> world z, shape y -> y, extrude depth -> -x. Fix UVs to 0..1 over the outline box
  const zs = pts.map((p) => p[0]), ys = pts.map((p) => p[1]), z0 = Math.min(...zs), z1 = Math.max(...zs), y0 = Math.min(...ys), y1 = Math.max(...ys);
  const P = g.attributes.position, U = g.attributes.uv; for (let i = 0; i < P.count; i++) U.setXY(i, (P.getZ(i) - z0) / (z1 - z0), (P.getY(i) - y0) / (y1 - y0));
  return g;
};
/** rounded-rectangle cross-section (x, y) extruded along z from z0 to z1; UV u = z, v = y over the box (for side textures) */
export const roundBox = (w, h, z0, z1, r, y0 = 0, seg = 4) => {
  const s = new THREE.Shape(), a = w / 2;
  s.moveTo(-a + r, y0); s.lineTo(a - r, y0); s.quadraticCurveTo(a, y0, a, y0 + r); s.lineTo(a, y0 + h - r); s.quadraticCurveTo(a, y0 + h, a - r, y0 + h);
  s.lineTo(-a + r, y0 + h); s.quadraticCurveTo(-a, y0 + h, -a, y0 + h - r); s.lineTo(-a, y0 + r); s.quadraticCurveTo(-a, y0, -a + r, y0);
  const g = new THREE.ExtrudeGeometry(s, { depth: z1 - z0, bevelEnabled: false, curveSegments: seg }); g.translate(0, 0, z0);
  const P = g.attributes.position, U = g.attributes.uv; for (let i = 0; i < P.count; i++) U.setXY(i, (P.getZ(i) - z0) / (z1 - z0), (P.getY(i) - y0) / h);
  return g;
};
const lathe = (pts, seg = 28) => new THREE.LatheGeometry(pts.map(([r, y]) => new THREE.Vector2(r, y)), seg);

// ---------------- painted surfaces (no text, no logos) ----------------
const grime = (g, W, H, r, k = 1) => {
  for (let i = 0; i < 26 * k; i++) { const x = r() * W, y = H * (0.55 + 0.45 * r()), rr = 30 + r() * 120; const gr = g.createRadialGradient(x, y, 0, x, y, rr);
    gr.addColorStop(0, `rgba(96,78,56,${0.1 + 0.12 * r()})`); gr.addColorStop(1, 'rgba(96,78,56,0)'); g.fillStyle = gr; g.fillRect(x - rr, y - rr, rr * 2, rr * 2); }
  const gb = g.createLinearGradient(0, H * 0.72, 0, H); gb.addColorStop(0, 'rgba(110,90,64,0)'); gb.addColorStop(1, `rgba(110,90,64,${0.38 * k})`); g.fillStyle = gb; g.fillRect(0, 0, W, H);
  for (let i = 0; i < 40 * k; i++) { const x = r() * W, y0 = r() * H * 0.3, l = 40 + r() * 220; g.strokeStyle = `rgba(110,94,70,${0.05 + 0.08 * r()})`; g.lineWidth = 2 + r() * 4;
    g.beginPath(); g.moveTo(x, y0); g.lineTo(x + (r() - 0.5) * 6, y0 + l); g.stroke(); }
};
const bodySideTex = (P) => P.ctex('truckBodySide', 2048, 1024, (g, r) => {
  const W = 2048, H = 1024; g.fillStyle = '#eef0ea'; g.fillRect(0, 0, W, H);
  for (let i = 0; i < 14; i++) { const x = r() * W, y = r() * H, rr = 120 + r() * 260, gr = g.createRadialGradient(x, y, 0, x, y, rr); gr.addColorStop(0, 'rgba(255,255,255,0.18)'); gr.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = gr; g.fillRect(x - rr, y - rr, rr * 2, rr * 2); }
  // green stripe band (v 0.62-0.74 from the bottom) with a thin darker lower line
  const y0 = H * (1 - 0.74), y1 = H * (1 - 0.62); g.fillStyle = '#2e9a57'; g.fillRect(0, y0, W, y1 - y0); g.fillStyle = '#227a43'; g.fillRect(0, y1 - 10, W, 10);
  g.fillStyle = '#2e9a57'; g.fillRect(0, y1 + 16, W, 12);
  // panel seams + rivet rows
  for (let x = 120; x < W; x += 236) { g.fillStyle = 'rgba(90,96,104,0.35)'; g.fillRect(x, 0, 3, H); g.fillStyle = 'rgba(255,255,255,0.4)'; g.fillRect(x + 3, 0, 2, H);
    for (let y = 40; y < H; y += 64) { g.fillStyle = 'rgba(80,84,90,0.5)'; g.beginPath(); g.arc(x - 10, y, 4, 0, 7); g.fill(); } }
  g.fillStyle = 'rgba(80,84,92,0.4)'; g.fillRect(0, 26, W, 4); g.fillRect(0, H - 34, W, 4);
  grime(g, W, H, r, 1);
});
const tailTex = (P) => P.ctex('truckTail', 1024, 1024, (g, r) => {
  const W = 1024, H = 1024; g.fillStyle = '#e8eae3'; g.fillRect(0, 0, W, H);
  g.fillStyle = 'rgba(90,96,104,0.3)'; for (let y = 140; y < H; y += 210) g.fillRect(0, y, W, 3);
  grime(g, W, H, r, 1.6);
});
const cabSideTex = (P) => P.ctex('truckCabSide', 1024, 1024, (g, r) => {
  // UV box = cab side outline: u = z (front -> back), v = y (bottom -> top)
  const W = 1024, H = 1024; g.fillStyle = '#f2f3ee'; g.fillRect(0, 0, W, H);
  const y0 = H * (1 - 0.43), y1 = H * (1 - 0.35); g.fillStyle = '#2e9a57'; g.fillRect(0, y0, W, y1 - y0);
  // door outline + handle + step cut-out
  g.strokeStyle = 'rgba(70,74,84,0.75)'; g.lineWidth = 5; g.beginPath(); g.roundRect(W * 0.2, H * 0.1, W * 0.62, H * 0.84, 18); g.stroke();
  g.fillStyle = '#5a5e68'; g.fillRect(W * 0.66, H * 0.48, 90, 22); g.fillStyle = 'rgba(255,255,255,0.5)'; g.fillRect(W * 0.66, H * 0.48, 90, 5);
  g.fillStyle = 'rgba(40,40,48,0.85)'; g.fillRect(W * 0.3, H * 0.9, W * 0.32, H * 0.08);
  grime(g, W, H, r, 0.7);
});
const glassTex = (P) => P.ctex('truckGlass', 512, 512, (g) => {
  const gr = g.createLinearGradient(0, 0, 0, 512); gr.addColorStop(0, '#5a6aa8'); gr.addColorStop(1, '#2a3064'); g.fillStyle = gr; g.fillRect(0, 0, 512, 512);
  g.fillStyle = 'rgba(230,240,255,0.42)'; for (const [x, w] of [[120, 46], [210, 18]]) { g.save(); g.translate(x, 256); g.rotate(0.6); g.fillRect(-w / 2, -420, w, 840); g.restore(); }
});
const hazardTex = (P) => P.ctex('hazard', 256, 256, (g) => { g.fillStyle = '#f2c230'; g.fillRect(0, 0, 256, 256); g.fillStyle = '#26232a';
  for (let i = -256; i < 512; i += 64) { g.beginPath(); g.moveTo(i, 0); g.lineTo(i + 32, 0); g.lineTo(i + 32 - 256, 256); g.lineTo(i - 256, 256); g.fill(); } });
const treadTex = (P) => P.ctex('tread', 64, 512, (g) => { g.fillStyle = '#2b2c33'; g.fillRect(0, 0, 64, 512); g.fillStyle = '#1d1e24'; for (let y = 0; y < 512; y += 32) { g.fillRect(0, y, 26, 12); g.fillRect(38, y + 16, 26, 12); } });

// ---------------- the truck ----------------
export function buildTruck(K) {
  const { toon, add, box, P } = K, E = K.emissive, metal = K.metal;
  const g = new THREE.Group(), white = toon({ color: '#f1f2ec' }), steel = metal('#7e8794', { shininess: 40 }), dark = metal('#33363f', { shininess: 30 });
  const rubber = toon({ color: '#2a2b31' }), chassis = toon({ color: '#2c2e36' }), green = toon({ color: '#2e9a57' }), blackTrim = toon({ color: '#26262c' });
  const sideM = toon({ map: bodySideTex(P) }), tailM = toon({ map: tailTex(P), side: THREE.DoubleSide }), cabM = toon({ map: cabSideTex(P) });
  const glassM = new THREE.MeshBasicMaterial({ map: glassTex(P), color: new THREE.Color(0.62, 0.66, 0.8) });
  const innerM = toon({ color: '#6a6458', side: THREE.DoubleSide }), hz = toon({ map: hazardTex(P) });
  const R = {}; R.g = g;
  // chassis rails, cross members, under-run bars, fuel tank, tool box, mud flaps
  for (const x of [-0.43, 0.43]) add(box(0.14, 0.26, 6.6), chassis, x, 0.74, -0.3, g);
  for (const z of [-3.1, -1.6, -0.2, 1.0, 2.4]) add(box(0.9, 0.14, 0.12), chassis, 0, 0.74, z, g);
  for (const s of [-1, 1]) { add(box(0.05, 0.08, 2.5), steel, s * 1.1, 0.62, -0.62, g); add(box(0.05, 0.08, 2.5), steel, s * 1.1, 0.42, -0.62, g);
    for (const z of [-1.8, -0.62, 0.56]) add(box(0.06, 0.32, 0.06), chassis, s * 1.06, 0.55, z, g); }
  { const ft = add(new THREE.CylinderGeometry(0.27, 0.27, 1.0, 20), metal('#9aa2ad', { shininess: 70 }), -0.78, 0.62, -1.0, g); ft.rotation.x = Math.PI / 2;
    add(box(0.5, 0.42, 0.7), blackTrim, 0.8, 0.62, -1.0, g); add(box(0.52, 0.06, 0.72), steel, 0.8, 0.86, -1.0, g); }
  for (const s of [-1, 1]) for (const z of [-1.96, 1.95]) add(box(0.5, 0.5, 0.03), blackTrim, s * 0.95, 0.42, z, g);
  // sump (leachate) tank under the rear body
  R.sump = add(box(1.0, 0.3, 0.6), metal('#5d6470'), 0, 0.56, 2.22, g);
  // wheels: lathe tyres (rounded tread), rims with hubs and nuts. Rear = dual wheels each side ("6 wheels")
  const tyreG = lathe([[0.27, -0.14], [0.43, -0.15], [0.485, -0.12], [0.5, -0.05], [0.5, 0.05], [0.485, 0.12], [0.43, 0.15], [0.27, 0.14]]);
  const tyreM = toon({ map: treadTex(P) }); tyreM.map.repeat.set(1, 6);
  const rimM = metal('#c9cdd4', { shininess: 80 }), hubM = metal('#4a4e58');
  R.wheels = [];
  const wheel = (x, z, outer) => { const w = new THREE.Group(); w.position.set(x, D.wheelR, z); g.add(w);
    const t = add(tyreG, tyreM, 0, 0, 0, w); t.rotation.z = Math.PI / 2;
    if (outer) { const s = Math.sign(x); const rim = add(new THREE.CylinderGeometry(0.3, 0.3, 0.05, 24), rimM, s * 0.12, 0, 0, w); rim.rotation.z = Math.PI / 2;
      const hub = add(new THREE.CylinderGeometry(0.12, 0.14, 0.08, 16), hubM, s * 0.16, 0, 0, w); hub.rotation.z = Math.PI / 2;
      for (let i = 0; i < 8; i++) { const a = (i / 8) * Math.PI * 2, n = add(new THREE.CylinderGeometry(0.018, 0.018, 0.05, 6), hubM, s * 0.16, Math.cos(a) * 0.19, Math.sin(a) * 0.19, w); n.rotation.z = Math.PI / 2; }
      for (let i = 0; i < 6; i++) { const a = (i / 6) * Math.PI * 2 + 0.3, h = add(new THREE.CylinderGeometry(0.035, 0.035, 0.052, 8), blackTrim, s * 0.125, Math.cos(a) * 0.245, Math.sin(a) * 0.245, w); h.rotation.z = Math.PI / 2; } }
    R.wheels.push(w); return w; };
  for (const s of [-1, 1]) { wheel(s * 0.98, D.frontZ, true); wheel(s * 0.8, D.rearZ, false); wheel(s * 1.08, D.rearZ, true); }
  // wheel arches (black) over the front wheels, mudguard over the rear pair
  for (const s of [-1, 1]) { const a = add(new THREE.CylinderGeometry(0.62, 0.62, 0.34, 20, 1, true, -Math.PI / 2, Math.PI), blackTrim, s * 0.98, D.wheelR, D.frontZ, g, { cast: false }); a.rotation.z = Math.PI / 2; a.rotation.y = 0;
    add(box(0.5, 0.05, 1.2), blackTrim, s * 0.94, 1.08, D.rearZ, g); }
  // ---- cab (cab-over): profile extruded across x, rounded with a bevel ----
  { const prof = [[D.cabZ0 + 0.02, D.cabY0], [D.cabZ0, 1.7], [D.cabZ0 + 0.12, 2.75], [D.cabZ0 + 0.32, D.cabY1], [D.cabZ1, D.cabY1], [D.cabZ1, D.cabY0]];
    const sh = new THREE.Shape(); prof.forEach(([z, y], i) => (i ? sh.lineTo(z, y) : sh.moveTo(z, y)));
    const cw = 2.12, geo = new THREE.ExtrudeGeometry(sh, { depth: cw - 0.12, bevelEnabled: true, bevelSize: 0.06, bevelThickness: 0.06, bevelSegments: 3, curveSegments: 4 });
    geo.rotateY(-Math.PI / 2); geo.translate((cw - 0.12) / 2, 0, 0);
    const zs = prof.map((p) => p[0]), z0 = Math.min(...zs) - 0.06, z1 = Math.max(...zs) + 0.06, P_ = geo.attributes.position, U = geo.attributes.uv;
    for (let i = 0; i < P_.count; i++) U.setXY(i, (P_.getZ(i) - z0) / (z1 - z0), (P_.getY(i) - D.cabY0 + 0.06) / (D.cabY1 - D.cabY0 + 0.12));
    const cab = add(geo, [cabM, white], 0, 0, 0, g); R.cab = cab;
    // windscreen (tilted), side windows, visor, grille, bumper, lights, mirrors, wipers, steps, roof beacon
    const ws = add(new THREE.PlaneGeometry(1.86, 0.98), glassM, 0, 2.24, D.cabZ0 + 0.035, g, { cast: false }); ws.rotation.y = Math.PI; ws.rotation.x = -0.11;
    for (const s of [-1, 1]) { const sw = add(new THREE.PlaneGeometry(0.98, 0.72), glassM, s * 1.125, 2.3, -3.12, g, { cast: false }); sw.rotation.y = s * Math.PI / 2;
      const fr = add(box(0.02, 0.8, 1.06), blackTrim, s * 1.12, 2.3, -3.12, g); fr.scale.set(1, 1, 1); }
    add(box(2.0, 0.08, 0.2), blackTrim, 0, 2.82, D.cabZ0 + 0.04, g);
    add(box(1.5, 0.36, 0.06), dark, 0, 1.34, D.cabZ0 - 0.02, g);
    for (let i = 0; i < 4; i++) add(box(1.42, 0.03, 0.03), steel, 0, 1.2 + i * 0.09, D.cabZ0 - 0.06, g);
    add(box(2.22, 0.3, 0.2), metal('#565a64'), 0, 0.74, D.cabZ0 - 0.06, g);
    R.head = []; R.ind = [];
    for (const s of [-1, 1]) {
      add(box(0.46, 0.24, 0.06), blackTrim, s * 0.78, 1.04, D.cabZ0 - 0.02, g);
      const h = add(box(0.34, 0.16, 0.04), E('#fff2d6', 3.2), s * 0.76, 1.04, D.cabZ0 - 0.06, g, { cast: false }); h.userData.ndSkip = true; R.head.push(h);
      const ind = add(box(0.1, 0.1, 0.04), E('#ffae3a', 1.2), s * 1.0, 1.04, D.cabZ0 - 0.06, g, { cast: false }); ind.userData.ndSkip = true; R.ind.push(ind);
      // mirror: arm + housing on the front corner
      const arm = add(new THREE.CylinderGeometry(0.022, 0.022, 0.5, 8), blackTrim, s * 1.24, 2.2, D.cabZ0 + 0.25, g); arm.rotation.z = Math.PI / 2;
      add(new THREE.CylinderGeometry(0.02, 0.02, 0.7, 8), blackTrim, s * 1.46, 2.2, D.cabZ0 + 0.25, g);
      add(box(0.1, 0.5, 0.26), blackTrim, s * 1.48, 2.22, D.cabZ0 + 0.25, g);
      add(box(0.12, 0.05, 0.42), blackTrim, s * 0.96, 0.6, -2.85, g); add(box(0.12, 0.05, 0.42), blackTrim, s * 0.98, 0.32, -2.85, g);
      const wp = add(box(0.7, 0.025, 0.025), blackTrim, s * 0.42, 1.8, D.cabZ0 - 0.02, g); wp.rotation.z = s * 0.25;
    }
    R.cabBeacon = add(new THREE.CylinderGeometry(0.09, 0.11, 0.16, 14), E('#ffae2a', 1.5), 0, D.cabY1 + 0.1, -2.6, g, { cast: false }); R.cabBeacon.userData.ndSkip = true;
    add(box(0.3, 0.05, 0.3), blackTrim, 0, D.cabY1 + 0.02, -2.6, g);
  }
  // ---- body: rounded box along z, side texture with the green stripe + grime ----
  { const L = D.bodyZ1 - D.bodyZ0, H = D.bodyY1 - D.bodyY0;
    const geo = roundBox(D.W, H, D.bodyZ0, D.bodyZ1, 0.16, D.bodyY0);
    R.body = add(geo, [white, sideM], 0, 0, 0, g);
    for (let z = D.bodyZ0 + 0.35; z < D.bodyZ1 - 0.1; z += 0.62) for (const s of [-1, 1]) add(box(0.05, H - 0.34, 0.07), white, s * (D.W / 2 + 0.02), D.bodyY0 + H / 2, z, g);
    for (const s of [-1, 1]) { add(box(0.07, 0.08, L), steel, s * (D.W / 2 - 0.02), D.bodyY1 - 0.02, (D.bodyZ0 + D.bodyZ1) / 2, g); add(box(0.07, 0.1, L), chassis, s * (D.W / 2 - 0.04), D.bodyY0 + 0.02, (D.bodyZ0 + D.bodyZ1) / 2, g); }
    add(box(1.9, 0.06, 0.06), steel, 0, D.bodyY1 + 0.02, D.bodyZ0 + 0.1, g);
    R.bodyBeacon = [];
    for (const s of [-1, 1]) { const b = add(new THREE.CylinderGeometry(0.08, 0.1, 0.15, 14), E('#ffae2a', 1.5), s * 0.95, D.bodyY1 + 0.1, D.bodyZ1 - 0.12, g, { cast: false }); b.userData.ndSkip = true; R.bodyBeacon.push(b); }
    // lift cylinders (body -> tailgate) on both sides
    for (const s of [-1, 1]) { const c = add(new THREE.CylinderGeometry(0.06, 0.06, 1.3, 12), dark, s * (D.W / 2 + 0.07), 2.55, D.bodyZ1 - 0.45, g); c.rotation.x = 0.5; }
  }
  // ---- ejector panel inside the body (visible only with the tailgate up) ----
  R.ej = new THREE.Group(); g.add(R.ej);
  add(box(D.W - 0.16, D.bodyY1 - D.bodyY0 - 0.12, 0.08), steel, 0, (D.bodyY0 + D.bodyY1) / 2, 0, R.ej);
  // ---- tailgate (pivot at the top rear hinge) ----
  const tg = R.tg = new THREE.Group(); tg.position.set(0, D.hinge[0], D.hinge[1]); g.add(tg);
  const out = D.tg, half = D.W / 2;
  for (const s of [-1, 1]) add(sidePanel(out, 0.07, s * (half - 0.035)), [tailM, tailM], 0, 0, 0, tg);
  R.tgTop = add(ribbon([out[0], out[1], out[2], out[3]], -half + 0.06, half - 0.06), tailM, 0, 0, 0, tg);     // top + upper rear wall
  { const tr = ribbon([out[4], out[5], out[6], out[7], out[8]], -half + 0.06, half - 0.06);   // hopper trough: grimy steel inside, white outside
    add(tr, toon({ map: tailTex(P), side: THREE.BackSide }), 0, 0, 0, tg); add(tr, toon({ color: '#8c8576', side: THREE.FrontSide }), 0, 0, 0, tg);
    R.troughInner = innerM; }
  add(box(D.W, 0.1, 0.14), steel, 0, out[4][1] + 0.02, out[4][0] - 0.02, tg);                          // sill lip
  add(box(D.W + 0.04, 0.12, 0.1), steel, 0, out[3][1] + 0.02, out[3][0], tg);                           // header over the opening
  R.tgFloor = add(box(D.W - 0.2, 0.06, 1.0), innerM, 0, -2.0, 0.6, tg);                                           // inner floor under the hinge
  for (const s of [-1, 1]) {
    add(box(0.09, 1.0, 0.12), steel, s * (half + 0.01), -1.68, 1.6, tg);                                 // rear corner posts
    const tl = add(box(0.16, 0.26, 0.05), E('#ff3a2a', 1.4), s * (half - 0.15), -2.32, 1.56, tg, { cast: false }); tl.userData.ndSkip = true; (R.tail ||= []).push(tl);
    const rv = add(box(0.1, 0.1, 0.05), E('#fff6e6', 0.5), s * (half - 0.36), -2.32, 1.56, tg, { cast: false }); rv.userData.ndSkip = true; (R.rev ||= []).push(rv);
    add(box(0.4, 0.04, 0.2), metal('#8a8f99'), s * 0.62, -2.82, 1.62, tg);                              // rear steps
    add(box(0.04, 0.22, 0.04), chassis, s * 0.62, -2.72, 1.54, tg);
  }
  R.workLight = add(box(0.3, 0.12, 0.08), E('#fff3dc', 2.4), 0, -0.08, 1.0, tg, { cast: false }); R.workLight.userData.ndSkip = true;
  // e-stop: yellow housing + hazard plate + red mushroom button, on the truck's RIGHT (+x) rear corner of the hopper
  { const [ez, ey] = D.estop, x = half - 0.12;
    add(new THREE.PlaneGeometry(0.34, 0.42), hz, x - 0.02, ey + 0.02, 1.63, tg, { cast: false });
    const hs = add(box(0.2, 0.24, 0.12), toon({ color: '#f2c230' }), x, ey, 1.67, tg);
    R.estopBase = hs;
    R.estop = add(new THREE.CylinderGeometry(0.075, 0.075, 0.07, 20), E('#ff2a1a', 1.25), x, ey, 1.75, tg); R.estop.rotation.x = Math.PI / 2;
    R.estopCap = add(new THREE.SphereGeometry(0.075, 18, 8, 0, Math.PI * 2, 0, Math.PI / 2), E('#ff3a26', 1.35), x, ey, 1.785, tg); R.estopCap.rotation.x = Math.PI / 2;
    R.estopPos = [x, ey, 1.8]; }
  // packer cylinders on the outside of the side panels (barrel fixed, rod follows the carriage)
  R.cyl = [];
  for (const s of [-1, 1]) { const b = add(new THREE.CylinderGeometry(0.075, 0.075, 1.1, 14), metal('#2e6b45'), s * (half + 0.07), -1.6, 0.55, tg); b.rotation.x = -0.75;
    const rod = add(new THREE.CylinderGeometry(0.035, 0.035, 0.9, 10), metal('#d9dde3', { shininess: 90 }), s * (half + 0.07), -1.6, 0.55, tg); rod.rotation.x = -0.75; R.cyl.push({ b, rod, s }); }
  // sweeper carriage (slides along the guide) + sweeper blade (rotates about the pivot)
  R.car = new THREE.Group(); tg.add(R.car); R.car.position.set(0, D.pivot[1], D.pivot[0]);
  R.sw = new THREE.Group(); R.car.add(R.sw);
  { const bladeM = metal('#8f98a6', { shininess: 50 });
    const bl = add(box(D.W - 0.26, 0.07, D.blade), bladeM, 0, 0, D.blade / 2, R.sw); R.bladeMesh = bl;
    add(box(D.W - 0.26, 0.14, 0.06), metal('#5f6672'), 0, 0.03, D.blade - 0.02, R.sw);           // the steel cutting edge
    for (const x of [-0.6, 0, 0.6]) add(box(0.06, 0.16, D.blade - 0.1), metal('#6c7380'), x, 0.08, D.blade / 2, R.sw);   // ribs
    const ax = add(new THREE.CylinderGeometry(0.08, 0.08, D.W - 0.1, 14), dark, 0, 0, 0, R.car); ax.rotation.z = Math.PI / 2; }
  R.set = (st = {}) => {
    const { phi = -20, s = 0, lift = 0, ej = 0, roll = 0, beacon = 0, brake = 0, reverse = 0, press = 0, head = 1, stopGlow = 0, cutTop = false } = st;
    R.tgTop.visible = !cutTop; R.tgFloor.visible = !cutTop; R.workLight.visible = !cutTop;
    tg.rotation.x = -lift * 1.05;
    R.car.position.set(0, D.pivot[1] + 0.9 * s, D.pivot[0] - 0.62 * s);
    R.sw.rotation.x = (phi * Math.PI) / 180;
    for (const c of R.cyl) { c.rod.position.set(c.s * (half + 0.07), -1.6 + 0.5 * s + 0.28, 0.55 - 0.38 * s - 0.25); }
    R.ej.position.z = THREE.MathUtils.lerp(D.bodyZ1 - 0.12, D.bodyZ0 + 0.15, ej);
    for (const w of R.wheels) w.rotation.x = roll;
    const bk = (m, hex, k) => m.material.color.set(hex).multiplyScalar(k);
    for (const b of [R.cabBeacon, ...R.bodyBeacon]) bk(b, '#ffae2a', 0.9 + 3.4 * beacon);
    for (const t of R.tail) bk(t, '#ff3a2a', 1.2 + 1.6 * brake);
    for (const r of R.rev) bk(r, '#fff6e6', 0.4 + 3.6 * reverse);
    for (const h of R.head) bk(h, '#fff2d6', 0.6 + 2.8 * head);
    R.estop.position.z = 1.75 - 0.035 * press; R.estopCap.position.z = 1.785 - 0.035 * press;
    bk(R.estop, '#ff2a1a', 1.25 + 1.6 * stopGlow); bk(R.estopCap, '#ff3a26', 1.35 + 1.6 * stopGlow);
  };
  R.set();
  return R;
}

// ---------------- X-ray version (scene 5) ----------------
export function buildXray(K) {
  const { toon, add, box } = K, E = K.emissive, metal = K.metal;
  const g = new THREE.Group(), R = { g };
  const shell = K.xray('#4f9bff', 1.5, { fill: 0.1, rim: 1.05 }), shellCab = K.xray('#5fb0ff', 1.3, { fill: 0.08, rim: 0.95 });
  const skip = (m) => { m.userData.ndSkip = true; m.castShadow = false; return m; };
  const H = D.bodyY1 - D.bodyY0;
  skip(add(roundBox(D.W, H, D.bodyZ0, D.bodyZ1, 0.3, D.bodyY0, 6), shell, 0, 0, 0, g));
  { const sh = new THREE.Shape(); [[D.cabZ0, D.cabY0], [D.cabZ0, 2.7], [D.cabZ0 + 0.35, D.cabY1], [D.cabZ1, D.cabY1], [D.cabZ1, D.cabY0]].forEach(([z, y], i) => (i ? sh.lineTo(z, y) : sh.moveTo(z, y)));
    const geo = new THREE.ExtrudeGeometry(sh, { depth: 2.0, bevelEnabled: true, bevelSize: 0.12, bevelThickness: 0.12, bevelSegments: 4 }); geo.rotateY(-Math.PI / 2); geo.translate(1.0, 0, 0);
    skip(add(geo, shellCab, 0, 0, 0, g)); }
  const edge = E('#7fc4ff', 1.9), rod = (a, b, r = 0.022) => { const d = new THREE.Vector3().subVectors(b, a), m = skip(add(new THREE.CylinderGeometry(r, r, d.length(), 6), edge, (a.x + b.x) / 2, (a.y + b.y) / 2, (a.z + b.z) / 2, g, { cast: false }));
    m.quaternion.setFromUnitVectors(V(0, 1, 0), d.normalize()); return m; };
  const hx = D.W / 2;
  for (const s of [-1, 1]) { rod(V(s * hx, D.bodyY1, D.bodyZ0), V(s * hx, D.bodyY1, D.bodyZ1)); rod(V(s * hx, D.bodyY0, D.bodyZ0), V(s * hx, D.bodyY0, D.bodyZ1));
    rod(V(s * hx, D.bodyY0, D.bodyZ0), V(s * hx, D.bodyY1, D.bodyZ0)); }
  // tailgate shell (side panels + top) in its own pivot group
  R.tg = new THREE.Group(); R.tg.position.set(0, D.hinge[0], D.hinge[1]); g.add(R.tg);
  for (const s of [-1, 1]) skip(add(sidePanel(D.tg, 0.05, s * (hx - 0.025)), shell, 0, 0, 0, R.tg));
  for (let i = 0; i < D.tg.length; i++) { const a = D.tg[i], b = D.tg[(i + 1) % D.tg.length]; for (const s of [-1, 1]) { const m = rod(V(s * hx, D.hinge[0] + a[1], D.hinge[1] + a[0]), V(s * hx, D.hinge[0] + b[1], D.hinge[1] + b[0]), 0.018); R.tg.attach(m); } }
  // wheels as glowing rings, chassis as dim rails
  for (const [x, z] of [[-0.98, D.frontZ], [0.98, D.frontZ], [-0.94, D.rearZ], [0.94, D.rearZ]]) { const t = skip(add(new THREE.TorusGeometry(0.44, 0.06, 8, 32), K.xray('#5fb0ff', 1.6, { fill: 0.2, rim: 1.2 }), x, D.wheelR, z, g)); t.rotation.y = Math.PI / 2; }
  for (const x of [-0.43, 0.43]) add(box(0.14, 0.2, 6.4), toon({ color: '#33406a' }), x, 0.74, -0.3, g);
  // floor of the body (dim, so trash sits on something)
  add(box(D.W - 0.1, 0.05, D.bodyZ1 - D.bodyZ0), toon({ color: '#2a3460' }), 0, D.bodyY0 + 0.03, (D.bodyZ0 + D.bodyZ1) / 2, g);
  // ---- the working parts: opaque, lit, inked ----
  const steel = metal('#9aa6bd', { shininess: 50 }), orange = toon({ color: '#f0821c' }), chrome = metal('#dfe5ee', { shininess: 90 });
  R.ej = new THREE.Group(); g.add(R.ej);
  R.ejPlate = add(box(D.W - 0.2, H - 0.2, 0.1), toon({ color: '#9aa6bd' }), 0, (D.bodyY0 + D.bodyY1) / 2, 0, R.ej);
  R.ejGlow = skip(add(box(D.W - 0.12, H - 0.12, 0.12), K.xray('#ff3a2a', 2.0, { fill: 0.5, rim: 1.4 }), 0, (D.bodyY0 + D.bodyY1) / 2, 0, R.ej, { cast: false })); R.ejGlow.visible = false;
  R.ejRam = []; for (let i = 0; i < 3; i++) { const c = add(new THREE.CylinderGeometry(0.11 - i * 0.025, 0.11 - i * 0.025, 1.4, 14), i ? chrome : metal('#5c6478'), 0, 2.2, 0, g); c.rotation.x = Math.PI / 2; R.ejRam.push(c); }
  R.car = new THREE.Group(); R.tg.add(R.car); R.car.position.set(0, D.pivot[1], D.pivot[0]);
  R.sw = new THREE.Group(); R.car.add(R.sw);
  add(box(D.W - 0.26, 0.08, D.blade), steel, 0, 0, D.blade / 2, R.sw); add(box(D.W - 0.26, 0.14, 0.07), metal('#6f7890'), 0, 0.03, D.blade - 0.02, R.sw);
  for (const x of [-0.6, 0, 0.6]) add(box(0.06, 0.16, D.blade - 0.1), metal('#77809a'), x, 0.08, D.blade / 2, R.sw);
  { const ax = add(new THREE.CylinderGeometry(0.09, 0.09, D.W - 0.1, 14), metal('#4c5468'), 0, 0, 0, R.car); ax.rotation.z = Math.PI / 2; }
  // the two orange hydraulic cylinders (barrel + chrome rod + glowing seals) and a travelling pulse sphere each
  R.cyl = []; const seal = E('#ff9a2a', 2.3);
  for (const s of [-1, 1]) { const x = s * (hx - 0.25);
    const grp = new THREE.Group(); R.tg.add(grp);
    const barrel = add(new THREE.CylinderGeometry(0.11, 0.11, 1.25, 18), orange, 0, 0, 0, grp);
    const r1 = skip(add(new THREE.TorusGeometry(0.12, 0.025, 8, 22), seal, 0, 0.62, 0, grp, { cast: false })); r1.rotation.x = Math.PI / 2;
    const r2 = skip(add(new THREE.TorusGeometry(0.12, 0.025, 8, 22), seal, 0, -0.62, 0, grp, { cast: false })); r2.rotation.x = Math.PI / 2;
    const rd = add(new THREE.CylinderGeometry(0.05, 0.05, 1.1, 12), chrome, 0, 0, 0, grp);
    const pulse = skip(add(new THREE.SphereGeometry(0.085, 12, 8), E('#ffd27a', 4), 0, 0, 0, grp, { cast: false }));
    const halo = skip(add(new THREE.SphereGeometry(0.16, 12, 8), new THREE.MeshBasicMaterial({ color: new THREE.Color('#ff9a2a').multiplyScalar(1.4), transparent: true, opacity: 0.35, blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: false }), 0, 0, 0, grp, { cast: false }));
    R.cyl.push({ grp, barrel, rd, pulse, halo, x }); }
  // hydraulic line from the pump (behind the cab) to the tailgate, with its own pulse
  { const pts = [V(0.5, 1.05, -1.9), V(0.6, 1.0, 0.0), V(0.7, 1.0, 1.8), V(0.85, 1.6, 2.5), V(0.95, 2.4, 2.75)];
    R.hoseCurve = new THREE.CatmullRomCurve3(pts);
    add(new THREE.TubeGeometry(R.hoseCurve, 40, 0.035, 8), toon({ color: '#20232c' }), 0, 0, 0, g);
    R.hosePulse = skip(add(new THREE.SphereGeometry(0.07, 10, 8), E('#ffd27a', 4), 0, 0, 0, g, { cast: false }));
    add(box(0.5, 0.4, 0.4), metal('#5c6478'), 0.45, 1.15, -2.15, g); }
  // sump tank under the rear (lit, opaque) + its level
  R.sump = add(box(1.0, 0.32, 0.62), toon({ color: '#7f8aa8', transparent: true, opacity: 0.92 }), 0, 0.56, 2.22, g);
  R.sumpLiquid = add(box(0.94, 0.28, 0.56), toon({ color: '#7a5226' }), 0, 0.42, 2.22, g); R.sumpLiquid.castShadow = false;
  R.set = (st = {}) => {
    const { phi = -20, s = 0, lift = 0, ej = 0, push = 0, pulse = -1, red = 0, sump = 0, hosePulse = -1 } = st;
    R.tg.rotation.x = -lift * 1.05;
    R.car.position.set(0, D.pivot[1] + 0.9 * s, D.pivot[0] - 0.62 * s);
    R.sw.rotation.x = (phi * Math.PI) / 180;
    // cylinders: lower mount on the trough, upper end at the carriage (follow it as it slides)
    const lo = V(0, -2.15, 0.32), hi = V(0, D.pivot[1] + 0.9 * s + 0.12, D.pivot[0] - 0.62 * s - 0.05), dir = new THREE.Vector3().subVectors(hi, lo), len = dir.length(); dir.normalize();
    for (const c of R.cyl) {
      c.grp.position.set(c.x, lo.y + dir.y * 0.62, lo.z + dir.z * 0.62); c.grp.quaternion.setFromUnitVectors(V(0, 1, 0), dir);
      const ext = Math.max(0.1, len - 0.62 - 0.05); c.rd.scale.y = ext / 1.1; c.rd.position.y = 0.57 + ext / 2;
      const on = pulse >= 0; c.pulse.visible = c.halo.visible = on;
      if (on) { const y = -0.62 + (pulse % 1) * (1.24 + ext); c.pulse.position.y = c.halo.position.y = y; }
    }
    R.ej.position.z = THREE.MathUtils.lerp(D.bodyZ1 - 0.15, D.bodyZ0 + 0.2, ej);
    const ejZ = R.ej.position.z, ramL = Math.max(0.3, ejZ - (D.bodyZ0 + 0.05));
    R.ejRam.forEach((c, i) => { const l = ramL * (1 - i * 0.12); c.scale.y = l / 1.4; c.position.set(0, 2.2, D.bodyZ0 + 0.05 + l / 2); });
    R.ejGlow.visible = red > 0.01; R.ejGlow.material.uniforms.col.value.set('#ff3a2a').multiplyScalar(0.6 + 1.6 * red);
    R.ejPlate.material.color.set(red > 0.01 ? '#e06a5a' : '#9aa6bd');
    R.hosePulse.visible = hosePulse >= 0; if (hosePulse >= 0) R.hosePulse.position.copy(R.hoseCurve.getPointAt(hosePulse % 1));
    R.sumpLiquid.scale.y = Math.max(0.02, sump); R.sumpLiquid.position.y = 0.28 + 0.14 * Math.max(0.02, sump);
  };
  R.set();
  return R;
}
