// Prop library, part 1 (v4): shared helpers + home furniture, lamps, devices, bathroom. See props.js for the rules and index.
import * as THREE from './lib/three.module.js';
import * as G from './geo.js';
import { contact } from './build.js';
import { board, ledDraw, laptopDraw, phoneDraw, tvDraw } from './boards.js';

// ---- helpers shared by every builder ----
const cache = new Map();
/** shared material by kind + colour: 'toon' (default), 'metal', 'glass'. Repeated props reuse one material (fewer draw calls after B.bake) */
export const mat = (K, kind, color, extra) => { const key = kind + color + JSON.stringify(extra || ''); let m = cache.get(key);
  if (!m) { m = kind === 'metal' ? K.metal(color, extra) : kind === 'glass' ? K.glass(color, extra) : K.toon({ color, ...(extra || {}) }); cache.set(key, m); } return m; };
export const T = (K, c, e) => mat(K, 'toon', c, e);
/** add a mesh: o = { rx, ry, rz, cast, glow (small light: no shadow, no ink), skip (no ink) } */
export const put = (K, parent, geo, m, x = 0, y = 0, z = 0, o = {}) => { const me = K.add(geo, m, x, y, z, parent, { cast: o.cast ?? !o.glow });
  if (o.rx) me.rotation.x = o.rx; if (o.ry) me.rotation.y = o.ry; if (o.rz) me.rotation.z = o.rz; if (o.glow || o.skip) me.userData.ndSkip = true; if (o.glow) me.castShadow = false; return me; };
export const pivot = (parent, x = 0, y = 0, z = 0) => { const g = new THREE.Group(); g.position.set(x, y, z); parent.add(g); return g; };
export const rnd = (seed = 1) => { let s = (seed * 9301 + 49297) % 233280; return () => { s = (s * 9301 + 49297) % 233280; return s / 233280; }; };
export const tint = (hex, k) => '#' + new THREE.Color(hex).multiplyScalar(k).getHexString();
/** a lit bulb: its own material, so one lamp can be dimmed without the others */
export const bulb = (K, parent, geo, x, y, z, col = '#fff0d0', k = 2.6) => put(K, parent, geo, K.emissive(col, k), x, y, z, { glow: true });
const sph = (r, d = 2) => new THREE.IcosahedronGeometry(r, d);
const feet = (K, g, m, xs, zs, r, h) => { for (const x of xs) for (const z of zs) put(K, g, G.cyl(r, h, { seg: 12, bevel: 0.006 }), m, x, 0, z); };

/** bed. o: w 1.6, l 2.05, wood, sheet, duvet. parts: duvet */
export function bed(K, o = {}) {
  const { w = 1.6, l = 2.05, wood = '#6e5240', sheet = '#e4e6f0', duvet = '#5a6a9a' } = o, g = new THREE.Group(), W = T(K, wood), S = T(K, sheet);
  put(K, g, G.rbox(w + 0.1, 0.2, l + 0.08, 0.035), W, 0, 0.26, 0); feet(K, g, W, [-w / 2 + 0.02, w / 2 - 0.02], [-l / 2 + 0.06, l / 2 - 0.06], 0.045, 0.18);
  put(K, g, G.rbox(w + 0.16, 1.0, 0.09, 0.04), W, 0, 0.5, -l / 2 - 0.03); put(K, g, G.cushion(w, 0.24, l - 0.02, 0.55), S, 0, 0.46, 0.01);
  for (const s of [-1, 1]) put(K, g, G.cushion(w * 0.4, 0.15, 0.42, 0.9), S, s * w * 0.24, 0.63, -l / 2 + 0.33, { ry: s * 0.08 });
  const dv = pivot(g, 0, 0, 0), dl = l * 0.62; put(K, dv, G.cushion(w + 0.08, 0.17, dl, 0.85), T(K, duvet), 0, 0.6, l / 2 - dl / 2 + 0.01);
  put(K, dv, G.cushion(w + 0.1, 0.11, 0.24, 0.9), T(K, tint(duvet, 1.25)), 0, 0.665, l / 2 - dl + 0.1);
  contact(g, 0, 0, 0, w + 0.1, l + 0.1); g.userData.parts = { duvet: dv }; return g;
}
/** nightstand 0.5 x 0.42 x 0.56. o: wood */
export function nightstand(K, o = {}) {
  const { wood = '#7a5a44' } = o, g = new THREE.Group(), W = T(K, wood), D = T(K, tint(wood, 1.18)), H = mat(K, 'metal', '#b8b0a0');
  put(K, g, G.rbox(0.5, 0.4, 0.42, 0.02), W, 0, 0.34, 0); put(K, g, G.rbox(0.55, 0.035, 0.47, 0.012), W, 0, 0.555, 0); feet(K, g, W, [-0.2, 0.2], [-0.16, 0.16], 0.022, 0.15);
  for (const y of [0.43, 0.25]) { put(K, g, G.rbox(0.43, 0.15, 0.03, 0.012), D, 0, y, 0.218); put(K, g, sph(0.017, 1), H, 0, y, 0.245); }
  contact(g, 0, 0, 0, 0.5, 0.42, { k: 0.72 }); return g;
}
/** desk 1.3 x 0.65 x 0.74. o: w, d, wood, leg */
export function desk(K, o = {}) {
  const { w = 1.3, d = 0.65, wood = '#b98f62', leg = '#3c404c' } = o, g = new THREE.Group(), W = T(K, wood), L = mat(K, 'metal', leg);
  put(K, g, G.rbox(w, 0.04, d, 0.015), W, 0, 0.72, 0);
  for (const s of [-1, 1]) for (const z of [-1, 1]) put(K, g, G.rbox(0.045, 0.7, 0.045, 0.01), L, s * (w / 2 - 0.05), 0.35, z * (d / 2 - 0.05));
  put(K, g, G.rbox(w - 0.14, 0.26, 0.02, 0.008), W, 0, 0.56, -d / 2 + 0.06);
  const dx = w / 2 - 0.26; put(K, g, G.rbox(0.38, 0.5, d - 0.1, 0.015), W, dx, 0.43, 0);
  for (let i = 0; i < 3; i++) { put(K, g, G.rbox(0.33, 0.135, 0.025, 0.01), T(K, tint(wood, 1.15)), dx, 0.6 - i * 0.165, d / 2 - 0.04); put(K, g, G.rbox(0.12, 0.016, 0.02, 0.006), L, dx, 0.6 - i * 0.165, d / 2 - 0.015); }
  contact(g, 0, 0, 0, w, d, { k: 0.75 }); return g;
}
/** office chair. o: color. parts: seat (turns) */
export function chair(K, o = {}) {
  const { color = '#3f5f9a' } = o, g = new THREE.Group(), C = T(K, color), M = mat(K, 'metal', '#2c2e36');
  for (let i = 0; i < 5; i++) { const a = (i / 5) * Math.PI * 2; put(K, g, G.rbox(0.3, 0.035, 0.05, 0.012), M, Math.sin(a) * 0.15, 0.085, Math.cos(a) * 0.15, { ry: a - Math.PI / 2 }); put(K, g, sph(0.035, 1), M, Math.sin(a) * 0.29, 0.035, Math.cos(a) * 0.29); }
  put(K, g, G.cyl(0.028, 0.34, { seg: 12 }), M, 0, 0.09, 0);
  const s = pivot(g, 0, 0.44, 0); put(K, s, G.cushion(0.48, 0.09, 0.46, 0.8), C, 0, 0.03, 0); put(K, s, G.rbox(0.07, 0.4, 0.035, 0.012), M, 0, 0.25, -0.24, { rx: -0.12 });
  put(K, s, G.cushion(0.44, 0.5, 0.08, 0.8), C, 0, 0.56, -0.25, { rx: -0.1 });
  for (const x of [-1, 1]) { put(K, s, G.rbox(0.03, 0.2, 0.03, 0.008), M, x * 0.27, 0.13, 0.02); put(K, s, G.rbox(0.06, 0.03, 0.26, 0.012), M, x * 0.27, 0.24, 0.02); }
  contact(g, 0, 0, 0, 0.6, 0.6, { k: 0.75 }); g.userData.parts = { seat: s }; return g;
}
/** sofa 1.9 x 0.9 x 0.82. o: w, color */
export function sofa(K, o = {}) {
  const { w = 1.9, color = '#7c8fb0' } = o, g = new THREE.Group(), C = T(K, color), C2 = T(K, tint(color, 1.12)), n = w > 1.5 ? 3 : 2, sw = (w - 0.36) / n;
  put(K, g, G.rbox(w, 0.3, 0.9, 0.06), C, 0, 0.26, 0); feet(K, g, T(K, '#4a3a2e'), [-w / 2 + 0.1, w / 2 - 0.1], [-0.34, 0.34], 0.03, 0.12);
  for (const s of [-1, 1]) put(K, g, G.cushion(0.2, 0.42, 0.9, 0.9), C, s * (w / 2 - 0.09), 0.5, 0);
  put(K, g, G.rbox(w - 0.3, 0.5, 0.18, 0.07), C, 0, 0.58, -0.36);
  for (let i = 0; i < n; i++) { const x = -w / 2 + 0.18 + sw * (i + 0.5); put(K, g, G.cushion(sw - 0.02, 0.16, 0.62, 0.8), C2, x, 0.47, 0.08); put(K, g, G.cushion(sw - 0.04, 0.36, 0.17, 0.85), C2, x, 0.7, -0.22, { rx: -0.16 }); }
  contact(g, 0, 0, 0, w, 0.9); return g;
}
/** bookshelf 0.9 x 0.32 x 1.8 with books. o: w, h, wood, seed */
export function shelf(K, o = {}) {
  const { w = 0.9, h = 1.8, wood = '#8a6a4c', seed = 3 } = o, g = new THREE.Group(), W = T(K, wood), r = rnd(seed), n = Math.max(3, Math.round(h / 0.38));
  for (const s of [-1, 1]) put(K, g, G.rbox(0.035, h, 0.32, 0.01), W, s * (w / 2 - 0.018), h / 2, 0);
  put(K, g, G.rbox(w - 0.03, h - 0.04, 0.02, 0.006), T(K, tint(wood, 0.8)), 0, h / 2, -0.14);
  const cols = ['#b8483c', '#3f66a8', '#d09a2e', '#2f7a66', '#7a4a8a', '#e6dcc4', '#34405a'];
  for (let i = 0; i <= n; i++) { const y = 0.05 + (i * (h - 0.09)) / n; put(K, g, G.rbox(w - 0.04, 0.03, 0.3, 0.008), W, 0, y, 0.005); if (i === n) break;
    let x = -w / 2 + 0.06; const gap = (h - 0.09) / n - 0.05;
    while (x < w / 2 - 0.1) { const bw = 0.025 + r() * 0.035, bh = gap * (0.6 + r() * 0.36); if (r() < 0.14) { x += 0.1; continue; }
      put(K, g, G.rbox(bw, bh, 0.19 + r() * 0.04, 0.006, 1), T(K, cols[Math.floor(r() * cols.length)]), x + bw / 2, y + 0.016 + bh / 2, 0.02, { rz: r() < 0.1 ? 0.12 : 0 }); x += bw + 0.004; } }
  contact(g, 0, 0, 0, w, 0.32, { k: 0.72 }); return g;
}
/** wardrobe 1.2 x 0.6 x 2.0. parts: doorL, doorR (pivots at the outer hinges) */
export function wardrobe(K, o = {}) {
  const { w = 1.2, h = 2.0, wood = '#9a7654' } = o, g = new THREE.Group(), W = T(K, wood), D = T(K, tint(wood, 1.12)), M = mat(K, 'metal', '#c8c0b0'), parts = {};
  put(K, g, G.rbox(w, h - 0.1, 0.58, 0.02), W, 0, h / 2 + 0.04, -0.01); put(K, g, G.rbox(w - 0.06, 0.09, 0.52, 0.01), T(K, tint(wood, 0.7)), 0, 0.045, -0.02); put(K, g, G.rbox(w + 0.06, 0.05, 0.64, 0.02), W, 0, h - 0.015, 0);
  for (const s of [-1, 1]) { const p = pivot(g, s * (w / 2 - 0.01), 0, 0.3); parts[s < 0 ? 'doorL' : 'doorR'] = p; const dw = w / 2 - 0.015;
    put(K, p, G.rbox(dw, h - 0.2, 0.03, 0.012), D, -s * dw / 2, h / 2 + 0.04, 0.015); put(K, p, G.rbox(dw - 0.14, h - 0.5, 0.012, 0.006), W, -s * dw / 2, h / 2 + 0.04, 0.036);
    put(K, p, G.rbox(0.018, 0.2, 0.03, 0.006), M, -s * (dw - 0.06), h / 2, 0.052); }
  contact(g, 0, 0, 0, w, 0.6); g.userData.parts = parts; return g;
}
/** door in a frame (origin: floor line, centre of the opening; the frame sits in a wall whose front face is z 0). o: w 0.9, h 2.05, color. parts: leaf (hinge at -w/2) */
export function door(K, o = {}) {
  const { w = 0.9, h = 2.05, color = '#e9e2d2', frame = '#f4f0e6' } = o, g = new THREE.Group(), F = T(K, frame), C = T(K, color), M = mat(K, 'metal', '#b9b3a6');
  for (const s of [-1, 1]) put(K, g, G.rbox(0.1, h + 0.1, 0.16, 0.012), F, s * (w / 2 + 0.05), (h + 0.1) / 2, -0.04); put(K, g, G.rbox(w + 0.2, 0.1, 0.16, 0.012), F, 0, h + 0.05, -0.04); put(K, g, G.rbox(w, 0.02, 0.14, 0.006), T(K, '#8a8478'), 0, 0.01, -0.04);
  const leaf = pivot(g, -w / 2, 0, -0.04); put(K, leaf, G.rbox(w - 0.01, h - 0.01, 0.045, 0.01), C, w / 2, h / 2 + 0.012, 0);
  for (const y of [0.55, 1.42]) for (const zz of [-1, 1]) put(K, leaf, G.rbox(w - 0.24, y < 1 ? 0.7 : 0.9, 0.012, 0.008), T(K, tint(color, 0.93)), w / 2, y, zz * 0.027);
  for (const zz of [-1, 1]) { put(K, leaf, G.cyl(0.028, 0.012, { seg: 12 }), M, w - 0.09, 1.0, zz * 0.03, { rx: (zz * Math.PI) / 2 }); put(K, leaf, G.rbox(0.13, 0.022, 0.022, 0.008), M, w - 0.14, 1.0, zz * 0.055); }
  g.userData.parts = { leaf }; return g;
}
/** window frame for a wall opening (origin: centre of the opening, wall front face at z 0). o: w 1.3, h 1.25, color, curtains (colour). parts: curtainL, curtainR */
export function windowFrame(K, o = {}) {
  const { w = 1.3, h = 1.25, color = '#eef0f2', curtains = null, glass = '#bcd6e6' } = o, g = new THREE.Group(), F = T(K, color), parts = {};
  for (const s of [-1, 1]) { put(K, g, G.rbox(0.07, h + 0.02, 0.14, 0.012), F, s * (w / 2 - 0.03), 0, -0.02); put(K, g, G.rbox(w, 0.07, 0.14, 0.012), F, 0, s * (h / 2 - 0.03), -0.02); }
  put(K, g, G.rbox(0.045, h - 0.1, 0.07, 0.01), F, 0, 0, -0.02); put(K, g, G.rbox(w - 0.1, 0.045, 0.07, 0.01), F, 0, h * 0.14, -0.02);
  put(K, g, G.rbox(w + 0.16, 0.05, 0.2, 0.015), F, 0, -h / 2 - 0.02, 0.03);
  const pane = put(K, g, new THREE.PlaneGeometry(w - 0.1, h - 0.1), mat(K, 'glass', glass, { opacity: 0.2 }), 0, 0, -0.045, { skip: true }); pane.castShadow = false;
  if (curtains) { const C = T(K, curtains), R = mat(K, 'metal', '#8a8478'); put(K, g, G.tube([[-w / 2 - 0.15, h / 2 + 0.12, 0.1], [w / 2 + 0.15, h / 2 + 0.12, 0.1]], 0.012, { seg: 6 }), R);
    for (const s of [-1, 1]) { const p = pivot(g, s * (w / 2 + 0.06), h / 2 + 0.1, 0.1); parts[s < 0 ? 'curtainL' : 'curtainR'] = p;
      for (let i = 0; i < 5; i++) put(K, p, G.cyl(0.045, h + 0.34, { seg: 10, bevel: 0.01 }), C, -s * (i * 0.065), -(h + 0.34), (i % 2) * 0.03); } }
  g.userData.parts = parts; return g;
}
/** rug: a rounded plate 1.2 cm thick with a border. o: w 1.6, d 1.1, color, border */
export function rug(K, o = {}) {
  const { w = 1.6, d = 1.1, color = '#b8605a', border = '#e9dcc0' } = o, g = new THREE.Group();
  put(K, g, G.extrude(G.rrect(w, d, 0.08), 0.012, { bevel: 0.003 }), T(K, border), 0, 0.007, 0, { rx: -Math.PI / 2, cast: false });
  put(K, g, G.extrude(G.rrect(w - 0.16, d - 0.16, 0.05), 0.012, { bevel: 0.002 }), T(K, color), 0, 0.012, 0, { rx: -Math.PI / 2, cast: false }); return g;
}
/** desk lamp. o: color, on. parts: arm1, arm2, head. userData.lamp (bulb position), userData.bulb */
export function deskLamp(K, o = {}) {
  const { color = '#d9a23a' } = o, g = new THREE.Group(), C = mat(K, 'metal', color, { reflect: 0.25 }), M = mat(K, 'metal', '#3a3d47');
  put(K, g, G.cyl(0.085, 0.022, { seg: 18, bevel: 0.008 }), C, 0, 0, 0);
  const a1 = pivot(g, 0, 0.022, 0); a1.rotation.x = 0.35; put(K, a1, G.cyl(0.011, 0.26, { seg: 8, bevel: 0.003 }), M, 0, 0, 0); put(K, a1, sph(0.02, 1), M, 0, 0.26, 0);
  const a2 = pivot(a1, 0, 0.26, 0); a2.rotation.x = -1.25; put(K, a2, G.cyl(0.011, 0.24, { seg: 8, bevel: 0.003 }), M, 0, 0, 0);
  const hd = pivot(a2, 0, 0.24, 0); hd.rotation.x = -0.75; put(K, hd, G.lathe([[0.02, 0], [0.03, 0.02], [0.085, 0.11], [0.09, 0.115], [0.08, 0.118], [0.026, 0.03]], 18), C, 0, 0, 0);
  const b = bulb(K, hd, sph(0.03, 1), 0, 0.085, 0); g.updateMatrixWorld(true); const p = g.worldToLocal(b.getWorldPosition(new THREE.Vector3()));
  g.userData.parts = { arm1: a1, arm2: a2, head: hd }; g.userData.lamp = [p.x, p.y, p.z]; g.userData.bulb = b; return g;
}
/** floor lamp 1.6 m. o: shade (colour), h. userData.lamp, userData.bulb */
export function floorLamp(K, o = {}) {
  const { h = 1.6, shade = '#f0e2c0' } = o, g = new THREE.Group(), M = mat(K, 'metal', '#4a4d57');
  put(K, g, G.cyl(0.16, 0.03, { seg: 20, bevel: 0.01 }), M); put(K, g, G.cyl(0.013, h - 0.25, { seg: 8, bevel: 0.003 }), M, 0, 0.03, 0);
  const sh = put(K, g, G.lathe([[0.13, 0], [0.19, 0.28], [0.185, 0.285], [0.125, 0.006]], 20), T(K, shade, { side: THREE.DoubleSide }), 0, h - 0.3, 0); sh.castShadow = false;
  const b = bulb(K, g, sph(0.045, 1), 0, h - 0.16, 0); contact(g, 0, 0, 0, 0.3, 0.3, { k: 0.75 }); g.userData.lamp = [0, h - 0.16, 0]; g.userData.bulb = b; return g;
}
/** pendant lamp: origin = the ceiling point, hangs DOWN by o.drop (0.8). userData.lamp, userData.bulb */
export function pendant(K, o = {}) {
  const { drop = 0.8, color = '#2f3a4a' } = o, g = new THREE.Group(), M = mat(K, 'metal', color);
  put(K, g, G.cyl(0.05, 0.02, { seg: 14, bevel: 0.006 }), M, 0, -0.02, 0); put(K, g, G.cyl(0.006, drop - 0.16, { seg: 6, bevel: 0.002 }), T(K, '#1c1c22'), 0, -drop + 0.16, 0);
  const sh = put(K, g, G.lathe([[0.03, 0.17], [0.05, 0.15], [0.2, 0.02], [0.205, 0], [0.19, 0.006], [0.04, 0.14]], 20), M, 0, -drop, 0); sh.castShadow = false;
  const b = bulb(K, g, sph(0.04, 1), 0, -drop + 0.05, 0); g.userData.lamp = [0, -drop + 0.05, 0]; g.userData.bulb = b; return g;
}
/** ceiling fan: origin = the ceiling point. parts: rotor (LIFE.spin(parts.rotor, f, 90)) */
export function ceilingFan(K, o = {}) {
  const { blade = '#c9b08a' } = o, g = new THREE.Group(), M = mat(K, 'metal', '#d8d8dc');
  put(K, g, G.cyl(0.07, 0.03, { seg: 14 }), M, 0, -0.03, 0); put(K, g, G.cyl(0.014, 0.22, { seg: 8, bevel: 0.003 }), M, 0, -0.25, 0); put(K, g, G.cyl(0.1, 0.09, { seg: 18, bevel: 0.02 }), M, 0, -0.34, 0);
  const r = pivot(g, 0, -0.3, 0); for (let i = 0; i < 4; i++) { const a = (i / 4) * Math.PI * 2; put(K, r, G.rbox(0.56, 0.014, 0.13, 0.006), T(K, blade), Math.cos(a) * 0.36, 0, -Math.sin(a) * 0.36, { ry: a, rx: 0.14 }); }
  g.userData.parts = { rotor: r }; return g;
}
/** wall air conditioner 0.9 x 0.3 x 0.22 (origin: its centre, back at z 0). parts: flap */
export function acUnit(K, o = {}) {
  const g = new THREE.Group(), C = T(K, o.color || '#eef0f2');
  put(K, g, G.rbox(0.9, 0.3, 0.22, 0.05, 4), C, 0, 0, 0.11); put(K, g, G.rbox(0.8, 0.012, 0.03, 0.004, 1), T(K, '#3a3d47'), 0, -0.1, 0.215);
  const fl = pivot(g, 0, -0.13, 0.18); put(K, fl, G.rbox(0.82, 0.014, 0.07, 0.005), C, 0, 0, 0.03); fl.rotation.x = 0.5;
  bulb(K, g, G.rbox(0.03, 0.012, 0.01, 0.003, 1), 0.36, -0.06, 0.223, '#5aa0ff', 3); g.userData.parts = { flap: fl }; return g;
}
/** fridge 0.7 x 0.7 x 1.75. parts: door (upper, hinge at -x) */
export function fridge(K, o = {}) {
  const { color = '#dfe5ea' } = o, g = new THREE.Group(), C = mat(K, 'metal', color, { reflect: 0.08, shininess: 30 }), M = mat(K, 'metal', '#8a9099');
  put(K, g, G.rbox(0.7, 1.7, 0.62, 0.035), C, 0, 0.9, -0.03); feet(K, g, T(K, '#2a2c33'), [-0.28, 0.28], [-0.26, 0.2], 0.025, 0.06);
  put(K, g, G.rbox(0.68, 0.62, 0.05, 0.02), C, 0, 0.4, 0.305); put(K, g, G.rbox(0.025, 0.3, 0.035, 0.01), M, 0.27, 0.5, 0.345);
  const d = pivot(g, -0.34, 0, 0.28); put(K, d, G.rbox(0.68, 1.0, 0.05, 0.02), C, 0.34, 1.24, 0.025); put(K, d, G.rbox(0.025, 0.42, 0.035, 0.01), M, 0.61, 1.05, 0.065);
  contact(g, 0, 0, 0, 0.7, 0.66); g.userData.parts = { door: d }; return g;
}
/** tv 1.1 x 0.65 on a foot, or on a wall (o.wall: origin = its centre, back at z 0). userData.screen (board, tvDraw) */
export function tv(K, o = {}) {
  const { w = 1.1, h = 0.65, wall = false } = o, g = new THREE.Group(), B = T(K, '#1c1d24'), y = wall ? 0 : h / 2 + 0.12, z = wall ? 0.035 : 0;
  put(K, g, G.rbox(w, h, 0.05, 0.015), B, 0, y, z);
  if (!wall) { put(K, g, G.rbox(0.07, 0.14, 0.04, 0.01), B, 0, 0.08, -0.01); put(K, g, G.rbox(0.5, 0.02, 0.22, 0.008), B, 0, 0.01, 0); }
  const s = board(g, w - 0.06, h - 0.06, 900, tvDraw, { y, z: z + 0.027, glow: true, k: 1.25 }); s.set({ ch: o.ch ?? 0 }); g.userData.screen = s; return g;
}
/** wall clock (origin: its centre, back at z 0). o: r 0.16. parts: hour, minute (rotation.z, clockwise = negative) */
export function wallClock(K, o = {}) {
  const { r = 0.16, rim = '#2f3a4a' } = o, g = new THREE.Group(), D = T(K, '#1c1c22');
  put(K, g, G.cyl(r, 0.035, { seg: 28, bevel: 0.012 }), T(K, rim), 0, 0, 0, { rx: Math.PI / 2 }); put(K, g, G.cyl(r - 0.02, 0.008, { seg: 28, bevel: 0.002 }), T(K, '#f4f1e6'), 0, 0, 0.032, { rx: Math.PI / 2 });
  for (let i = 0; i < 12; i++) { const a = (i / 12) * Math.PI * 2; put(K, g, G.rbox(0.008, i % 3 ? 0.014 : 0.026, 0.004, 0.002, 1), D, Math.sin(a) * (r - 0.045), Math.cos(a) * (r - 0.045), 0.043, { rz: -a }); }
  const hr = pivot(g, 0, 0, 0.046), mn = pivot(g, 0, 0, 0.05); put(K, hr, G.rbox(0.012, r * 0.5, 0.004, 0.002, 1), D, 0, r * 0.22, 0); put(K, mn, G.rbox(0.008, r * 0.74, 0.004, 0.002, 1), D, 0, r * 0.33, 0);
  hr.rotation.z = -1.9; mn.rotation.z = -0.4; put(K, g, G.cyl(0.012, 0.012, { seg: 10 }), D, 0, 0, 0.046, { rx: Math.PI / 2 }); g.userData.parts = { hour: hr, minute: mn }; return g;
}
/** laptop. o: open (rad, 0 = shut, 1.9 = leaning back), color. parts: lid. userData.screen (board, laptopDraw) */
export function laptop(K, o = {}) {
  const { open = 1.9, color = '#9aa0aa' } = o, g = new THREE.Group(), C = mat(K, 'metal', color, { reflect: 0.25 });
  put(K, g, G.rbox(0.34, 0.016, 0.24, 0.006), C, 0, 0.008, 0); put(K, g, G.rbox(0.29, 0.004, 0.11, 0.002, 1), T(K, '#23252d'), 0, 0.018, -0.03); put(K, g, G.rbox(0.1, 0.003, 0.06, 0.002, 1), T(K, tint(color, 0.85)), 0, 0.0175, 0.075);
  const lid = pivot(g, 0, 0.017, -0.118); lid.rotation.x = Math.PI / 2 - open;   // 0 = shut, PI/2 = upright, 1.9 = leaning back
  put(K, lid, G.rbox(0.34, 0.225, 0.01, 0.005), C, 0, 0.113, 0);
  const s = board(lid, 0.31, 0.195, 2600, laptopDraw, { y: 0.115, z: 0.0065, glow: true, k: 1.25 }); s.set({ page: 0, done: 3 }); g.userData.parts = { lid }; g.userData.screen = s; return g;
}
/** phone, lying flat face up (o.stand: upright). userData.screen (board, phoneDraw) */
export function phone(K, o = {}) {
  const g = new THREE.Group(), p = pivot(g); if (!o.stand) p.rotation.x = -Math.PI / 2; else p.position.y = 0.078;
  put(K, p, G.rbox(0.075, 0.155, 0.009, 0.004), T(K, o.color || '#22242c'), 0, 0, o.stand ? 0 : 0.0045);
  const s = board(p, 0.068, 0.146, 4200, phoneDraw, { z: (o.stand ? 0 : 0.0045) + 0.0052, glow: true, k: 1.3 }); s.set({ t: '03:12', n: 2 }); g.userData.screen = s; return g;
}
/** monitor 0.6 x 0.36 on a stand. userData.screen (board, laptopDraw) */
export function monitor(K, o = {}) {
  const { w = 0.6, h = 0.36 } = o, g = new THREE.Group(), B = T(K, '#22242c');
  put(K, g, G.rbox(w, h, 0.03, 0.012), B, 0, 0.14 + h / 2, 0); put(K, g, G.rbox(0.05, 0.16, 0.03, 0.008), B, 0, 0.09, -0.02); put(K, g, G.rbox(0.24, 0.014, 0.17, 0.006), B, 0, 0.007, -0.01);
  const s = board(g, w - 0.03, h - 0.03, 1600, laptopDraw, { y: 0.14 + h / 2, z: 0.0165, glow: true, k: 1.25 }); s.set({ page: 1, done: 4 }); g.userData.screen = s; return g;
}
/** wall-hung sink (origin: floor line under it, wall face at z 0). o: color */
export function sink(K, o = {}) {
  const g = new THREE.Group(), C = T(K, o.color || '#f2f4f5'), M = mat(K, 'metal', '#c9ced6', { reflect: 0.45 });
  put(K, g, G.lathe([[0.02, 0], [0.22, 0.02], [0.27, 0.12], [0.285, 0.16], [0.27, 0.165], [0.245, 0.13], [0.2, 0.05], [0.03, 0.035]], 24), C, 0, 0.7, 0.26).scale.set(1.1, 1, 0.82);
  put(K, g, G.rbox(0.64, 0.05, 0.1, 0.02), C, 0, 0.85, 0.05); put(K, g, G.tube([[0, 0.87, 0.06], [0, 0.99, 0.07], [0, 1.0, 0.16], [0, 0.96, 0.2]], 0.014, { seg: 8 }), M);
  for (const s of [-1, 1]) put(K, g, G.cyl(0.02, 0.035, { seg: 10 }), M, s * 0.1, 0.875, 0.06);
  put(K, g, G.tube([[0, 0.7, 0.24], [0, 0.56, 0.24], [0, 0.5, 0.16], [0, 0.5, 0.02]], 0.022, { seg: 8 }), M); put(K, g, G.cyl(0.02, 0.004, { seg: 10 }), T(K, '#5a5f6a'), 0, 0.735, 0.26); return g;
}
/** toilet. parts: lid */
export function toilet(K, o = {}) {
  const g = new THREE.Group(), C = T(K, o.color || '#f2f4f5');
  put(K, g, G.lathe([[0.1, 0], [0.13, 0.02], [0.12, 0.2], [0.19, 0.36], [0.2, 0.4], [0.17, 0.4], [0.15, 0.36], [0.02, 0.3]], 22), C, 0, 0, 0.06).scale.set(1, 1, 1.25);
  put(K, g, G.lathe([[0.13, 0], [0.2, 0], [0.205, 0.012], [0.2, 0.025], [0.13, 0.025]], 22), C, 0, 0.4, 0.06).scale.set(1, 1, 1.25);
  const lid = pivot(g, 0, 0.43, -0.17); put(K, lid, G.cyl(0.2, 0.02, { seg: 22, bevel: 0.008 }), C, 0, 0, 0.24).scale.set(1, 1, 1.22); lid.rotation.x = -1.35;
  put(K, g, G.rbox(0.42, 0.36, 0.17, 0.03), C, 0, 0.6, -0.25); put(K, g, G.rbox(0.45, 0.03, 0.2, 0.012), C, 0, 0.795, -0.25); put(K, g, G.cyl(0.022, 0.012, { seg: 10 }), mat(K, 'metal', '#c9ced6'), 0, 0.81, -0.25);
  contact(g, 0, 0, 0, 0.42, 0.7, { k: 0.75 }); g.userData.parts = { lid }; return g;
}
/** wall mirror (origin: its centre, back at z 0). o: w 0.6, h 0.8, frame */
export function mirror(K, o = {}) {
  const { w = 0.6, h = 0.8, frame = '#c9a45a' } = o, g = new THREE.Group();
  put(K, g, G.extrude(G.rrect(w, h, 0.05), 0.035, { bevel: 0.008 }), T(K, frame), 0, 0, 0.018); put(K, g, G.extrude(G.rrect(w - 0.08, h - 0.08, 0.03), 0.01, { bevel: 0.002 }), T(K, '#cfe0ea'), 0, 0, 0.04, { cast: false });
  const p = put(K, g, new THREE.PlaneGeometry(w - 0.09, h - 0.09), mat(K, 'glass', '#e6f2f8', { opacity: 0.4, reflect: 1.2 }), 0, 0, 0.075, { skip: true }); p.castShadow = false; return g;
}
