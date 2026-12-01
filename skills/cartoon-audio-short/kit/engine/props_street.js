// Prop library, part 2 (v4): public places and the street. See props.js for the rules and the index.
import * as THREE from './lib/three.module.js';
import * as G from './geo.js';
import { contact } from './build.js';
import { board, signDraw } from './boards.js';
import { mat, T, put, pivot, rnd, tint, bulb } from './props_home.js';

const sph = (r, d = 1) => new THREE.IcosahedronGeometry(r, d);
/** lumpy blob: a low-poly sphere pushed about by a seeded noise (bushes, bags, rocks) */
const lump = (r, seed, amp = 0.18, d = 2) => { const g = new THREE.IcosahedronGeometry(r, d), p = g.attributes.position, v = new THREE.Vector3();
  for (let i = 0; i < p.count; i++) { v.fromBufferAttribute(p, i); const n = Math.sin(v.x * 9.1 / r + seed) * Math.cos(v.y * 7.3 / r + seed * 1.7) * Math.sin(v.z * 8.2 / r + seed * 0.6); v.multiplyScalar(1 + amp * n); p.setXYZ(i, v.x, v.y, v.z); }
  g.computeVertexNormals(); return G.uvWorld(g); };

/** park / mall bench. o: len 1.6, wood, metal */
export function bench(K, o = {}) {
  const { len = 1.6, wood = '#9c7a5a', metal = '#3c404c' } = o, g = new THREE.Group(), W = T(K, wood), M = mat(K, 'metal', metal);
  for (const s of [-1, 1]) { const x = s * (len / 2 - 0.14); put(K, g, G.tube([[x, 0, 0.2], [x, 0.4, 0.18], [x, 0.44, -0.16], [x, 0.84, -0.26]], 0.022, { seg: 8 }), M); put(K, g, G.tube([[x, 0, -0.2], [x, 0.42, -0.16]], 0.022, { seg: 8 }), M); }
  for (let i = 0; i < 4; i++) put(K, g, G.rbox(len, 0.035, 0.085, 0.012), W, 0, 0.46, 0.17 - i * 0.105);
  for (let i = 0; i < 3; i++) put(K, g, G.rbox(len, 0.085, 0.035, 0.012), W, 0, 0.56 + i * 0.115, -0.2 - i * 0.03, { rx: -0.22 });
  contact(g, 0, 0, 0, len, 0.5, { k: 0.75 }); return g;
}
/** planter with a bush. o: w 0.7, h 0.5, color, seed */
export function planter(K, o = {}) {
  const { w = 0.7, h = 0.5, color = '#c8c0ac', seed = 2 } = o, g = new THREE.Group(), r = rnd(seed), C = T(K, color);
  put(K, g, G.rbox(w, h, w, 0.04), C, 0, h / 2, 0); put(K, g, G.rbox(w + 0.06, 0.07, w + 0.06, 0.025), C, 0, h - 0.02, 0); put(K, g, G.rbox(w - 0.1, 0.02, w - 0.1, 0.005, 1), T(K, '#4a3a2e'), 0, h + 0.012, 0);
  for (let i = 0; i < 6; i++) { const a = r() * 6.28, d = i ? 0.1 + r() * 0.14 : 0, rr = 0.2 + r() * 0.1; put(K, g, lump(rr, seed + i, 0.14), T(K, i % 2 ? '#5f8a5a' : '#4f7a4e'), Math.cos(a) * d, h + 0.16 + r() * 0.2, Math.sin(a) * d); }
  contact(g, 0, 0, 0, w, w, { k: 0.72 }); return g;
}
/** row of lockers. o: n 4, color */
export function lockers(K, o = {}) {
  const { n = 4, color = '#7fa6b8' } = o, g = new THREE.Group(), C = T(K, color), D = T(K, tint(color, 1.12)), V = T(K, '#2c3a44'), M = mat(K, 'metal', '#c9ced6'), w = 0.38;
  put(K, g, G.rbox(n * w + 0.02, 0.08, 0.46, 0.01), V, 0, 0.04, -0.01);
  for (let i = 0; i < n; i++) { const x = (i - (n - 1) / 2) * w; put(K, g, G.rbox(w - 0.004, 1.72, 0.48, 0.012), C, x, 0.94, 0);
    put(K, g, G.rbox(w - 0.05, 1.62, 0.02, 0.01), D, x, 0.94, 0.25); for (let k = 0; k < 3; k++) put(K, g, G.rbox(w - 0.14, 0.012, 0.006, 0.003, 1), V, x, 1.56 - k * 0.04, 0.263);
    put(K, g, G.rbox(0.02, 0.09, 0.02, 0.006), M, x + w / 2 - 0.07, 0.95, 0.27); put(K, g, G.rbox(0.08, 0.04, 0.006, 0.003, 1), T(K, '#f1ece0'), x, 1.38, 0.263); }
  contact(g, 0, 0, 0, n * w, 0.5); return g;
}
/** two-wheel bin 0.58 x 0.74 x 1.07. o: color. parts: lid (hinge at the back: rotation.x negative = open) */
export function wheelieBin(K, o = {}) {
  const { color = '#2f8f55' } = o, g = new THREE.Group(), C = T(K, color), D = T(K, tint(color, 0.72)), M = T(K, '#23252b');
  const body = G.extrude([[-0.2, 0], [0.2, 0], [0.33, 0.9], [-0.33, 0.9]].map(([z, y]) => [z, y]), 0.56, { bevel: 0.025, seg: 3 }); put(K, g, body, C, 0, 0.1, 0.02, { ry: Math.PI / 2 });
  put(K, g, G.rbox(0.62, 0.05, 0.72, 0.02), D, 0, 0.99, 0.02); put(K, g, G.rbox(0.5, 0.03, 0.04, 0.012), D, 0, 0.9, 0.39);
  for (const s of [-1, 1]) put(K, g, G.cyl(0.1, 0.045, { seg: 16, bevel: 0.012 }), M, s * 0.31, 0.1, -0.24, { rz: Math.PI / 2 });
  put(K, g, G.tube([[-0.3, 0.1, -0.24], [0.3, 0.1, -0.24]], 0.014, { seg: 6 }), M); put(K, g, G.tube([[-0.24, 1.0, -0.36], [-0.24, 1.04, -0.42], [0.24, 1.04, -0.42], [0.24, 1.0, -0.36]], 0.016, { seg: 6 }), D);
  const lid = pivot(g, 0, 1.02, -0.33); put(K, lid, G.rbox(0.64, 0.045, 0.74, 0.02), D, 0, 0.012, 0.36);
  contact(g, 0, 0, 0, 0.58, 0.7, { k: 0.72 }); g.userData.parts = { lid }; return g;
}
/** pile of knotted rubbish bags. o: n 4, seed */
export function trashBags(K, o = {}) {
  const { n = 4, seed = 1 } = o, g = new THREE.Group(), r = rnd(seed), cols = ['#23252d', '#2c3e6a', '#23252d', '#3a3d47'];
  for (let i = 0; i < n; i++) { const a = r() * 6.28, d = i ? 0.25 + r() * 0.3 : 0, s = 0.26 + r() * 0.1, x = Math.cos(a) * d, z = Math.sin(a) * d, m = T(K, cols[i % 4]);
    const b = put(K, g, lump(s, seed * 3 + i, 0.2), m, x, s * 0.78, z); b.scale.set(1.05, 0.82, 1); put(K, g, G.lathe([[0.01, 0], [0.05, 0.06], [0.03, 0.1], [0.07, 0.15]], 8), m, x + 0.03, s * 1.42, z); }
  contact(g, 0, 0, 0, 0.9, 0.9, { k: 0.7 }); return g;
}
/** railing on posts (origin: the middle of its foot line). o: len 2, h 1.0, color */
export function railing(K, o = {}) {
  const { len = 2, h = 1.0, color = '#3c404c' } = o, g = new THREE.Group(), M = mat(K, 'metal', color), n = Math.max(2, Math.round(len / 1.0) + 1);
  for (let i = 0; i < n; i++) { const x = -len / 2 + (len * i) / (n - 1); put(K, g, G.cyl(0.026, h, { seg: 8, bevel: 0.006 }), M, x, 0, 0); put(K, g, G.rbox(0.1, 0.02, 0.1, 0.006), M, x, 0.01, 0); }
  put(K, g, G.tube([[-len / 2, h, 0], [len / 2, h, 0]], 0.03, { seg: 8 }), M); put(K, g, G.tube([[-len / 2, h * 0.52, 0], [len / 2, h * 0.52, 0]], 0.022, { seg: 8 }), M); return g;
}
/** straight stairs rising toward -z. o: n 6, w 1.2, rise 0.17, run 0.28, color */
export function stairs(K, o = {}) {
  const { n = 6, w = 1.2, rise = 0.17, run = 0.28, color = '#b9b2a6' } = o, g = new THREE.Group(), C = T(K, color), D = T(K, tint(color, 0.85));
  for (let i = 0; i < n; i++) put(K, g, G.rbox(w, rise * (i + 1), run + 0.02, 0.015), C, 0, (rise * (i + 1)) / 2, -run * (i + 0.5));
  for (const s of [-1, 1]) put(K, g, G.extrude([[0, 0], [-n * run, 0], [-n * run, n * rise + 0.12], [-n * run + 0.08, n * rise + 0.12], [0.05, 0.14]].map(([z, y]) => [-z, y]), 0.08, { bevel: 0.012 }), D, s * (w / 2 + 0.04), 0, 0, { ry: Math.PI / 2 });
  contact(g, 0, 0, -n * run / 2, w, n * run, { k: 0.75 }); return g;
}
/** sign on a pole. o: text, h 2.4, w 0.6, bg, fg. userData.screen (board, signDraw: screen.set({ text })) */
export function signPost(K, o = {}) {
  const { text = 'STOP', h = 2.4, w = 0.6, bg = '#f4ead2', fg = '#2a2a34' } = o, g = new THREE.Group(), M = mat(K, 'metal', '#8a9099');
  put(K, g, G.cyl(0.03, h, { seg: 10, bevel: 0.008 }), M); put(K, g, G.cyl(0.08, 0.03, { seg: 12, bevel: 0.008 }), M);
  put(K, g, G.extrude(G.rrect(w, w * 0.62, 0.04), 0.03, { bevel: 0.006 }), T(K, '#3c404c'), 0, h - w * 0.36, 0.045);
  const s = board(g, w - 0.06, w * 0.62 - 0.06, 500, signDraw({ bg, fg, border: fg }), { y: h - w * 0.36, z: 0.064 }); s.set({ text }); g.userData.screen = s; contact(g, 0, 0, 0, 0.2, 0.2, { k: 0.8 }); return g;
}
/** vending machine 1.0 x 0.8 x 1.85 with a lit window. o: color */
export function vending(K, o = {}) {
  const { color = '#c8473a' } = o, g = new THREE.Group(), C = T(K, color), D = T(K, '#23252d'), r = rnd(5);
  put(K, g, G.rbox(1.0, 1.8, 0.78, 0.045), C, 0, 0.93, 0); put(K, g, G.rbox(0.96, 0.06, 0.74, 0.01), D, 0, 0.03, 0);
  const win = put(K, g, new THREE.PlaneGeometry(0.62, 1.0), K.emissive('#eaf4ff', 1.5, { glow: 0.35 }), -0.14, 1.2, 0.36, { glow: true }); g.userData.bulb = win;
  for (let ry = 0; ry < 3; ry++) for (let c = 0; c < 4; c++) put(K, g, G.cyl(0.045, 0.14, { seg: 10, bevel: 0.008 }), T(K, ['#e9c34a', '#4a9ae9', '#e96a4a', '#6ac98a'][Math.floor(r() * 4)]), -0.37 + c * 0.153, 0.82 + ry * 0.31, 0.395, { cast: false });
  for (const s of [-1, 1]) put(K, g, G.rbox(0.03, 1.06, 0.06, 0.01), D, -0.14 + s * 0.325, 1.2, 0.4); for (const y of [0.685, 1.715]) put(K, g, G.rbox(0.68, 0.03, 0.06, 0.01), D, -0.14, y, 0.4);
  for (let i = 0; i < 5; i++) put(K, g, G.rbox(0.09, 0.05, 0.02, 0.008), T(K, '#e6e8ee'), 0.34, 1.5 - i * 0.09, 0.4); put(K, g, G.rbox(0.14, 0.2, 0.02, 0.008), D, 0.34, 0.9, 0.4);
  put(K, g, G.rbox(0.6, 0.2, 0.03, 0.012), D, -0.14, 0.42, 0.4); contact(g, 0, 0, 0, 1.0, 0.8); return g;
}
/** street lamp: the arm reaches toward +z. o: h 5.2, reach 1.2, color. userData.lamp (bulb, local), userData.bulb */
export function lampPost(K, o = {}) {
  const { h = 5.2, reach = 1.2, color = '#4a5260' } = o, g = new THREE.Group(), M = mat(K, 'metal', color, { reflect: 0.12 });
  put(K, g, G.cyl(0.13, 0.5, { seg: 14, bevel: 0.03, top: 0.09 }), M); put(K, g, G.cyl(0.07, h - 0.9, { seg: 12, bevel: 0.01, top: 0.05 }), M, 0, 0.45, 0);
  put(K, g, G.tube([[0, h - 0.5, 0], [0, h - 0.12, 0.08], [0, h + 0.02, reach * 0.5], [0, h - 0.04, reach - 0.2]], 0.045, { seg: 8 }), M);
  put(K, g, G.rbox(0.26, 0.11, 0.56, 0.04), M, 0, h - 0.06, reach - 0.02);
  const b = bulb(K, g, G.rbox(0.18, 0.03, 0.4, 0.012), 0, h - 0.125, reach - 0.02, '#fff0d0', 2.6);
  contact(g, 0, 0, 0, 0.34, 0.34, { k: 0.75 }); g.userData.lamp = [0, h - 0.12, reach - 0.02]; g.userData.bulb = b; return g;
}
/** traffic cone 0.72 m */
export function cone(K, o = {}) {
  const g = new THREE.Group(), C = T(K, o.color || '#f0702a'), W = T(K, '#f4f1e6');
  put(K, g, G.rbox(0.36, 0.035, 0.36, 0.012), C, 0, 0.0175, 0); put(K, g, G.lathe([[0.13, 0], [0.135, 0.02], [0.035, 0.66], [0.03, 0.69], [0.0, 0.69]], 16), C, 0, 0.03, 0);
  for (const [y, r0, r1] of [[0.26, 0.106, 0.09], [0.44, 0.079, 0.064]]) put(K, g, G.lathe([[r0 + 0.004, 0], [r1 + 0.004, 0.1], [r1, 0.1], [r0, 0]], 16), W, 0, y, 0);
  contact(g, 0, 0, 0, 0.36, 0.36, { k: 0.75 }); return g;
}
/** generic small hatchback (no marks), nose toward +z. o: color. parts: wheels [4] */
export function car(K, o = {}) {
  const { color = '#3f78c9' } = o, g = new THREE.Group(), C = mat(K, 'metal', color, { reflect: 0.1, shininess: 50 }), D = T(K, '#23252d'), GL = T(K, '#34465e'), wheels = [];
  const side = [[-1.9, 0.32], [-1.95, 0.72], [-1.6, 0.86], [-1.15, 1.42], [0.35, 1.46], [1.05, 0.98], [1.85, 0.86], [1.95, 0.6], [1.9, 0.32]];   // [z, y] silhouette, nose at +z
  put(K, g, G.extrude(side, 1.66, { bevel: 0.07, seg: 3 }), C, 0, 0, 0, { ry: -Math.PI / 2 });
  put(K, g, G.extrude([[-1.5, 0.92], [-1.12, 1.36], [0.3, 1.4], [0.9, 0.98]], 1.7, { bevel: 0.02 }), GL, 0, 0, 0, { ry: -Math.PI / 2 });                       // window band, 2 cm proud each side
  for (const z of [-1.2, 1.25]) for (const s of [-1, 1]) { const p = pivot(g, s * 0.78, 0.31, z); put(K, p, G.cyl(0.31, 0.2, { seg: 18, bevel: 0.03 }), D, s * -0.1, 0, 0, { rz: Math.PI / 2 * s }); put(K, p, G.cyl(0.17, 0.03, { seg: 14, bevel: 0.008 }), T(K, '#c9ced6'), s * 0.1, 0, 0, { rz: Math.PI / 2 * s }); wheels.push(p); }
  for (const s of [-1, 1]) { bulb(K, g, G.rbox(0.3, 0.1, 0.04, 0.02), s * 0.55, 0.7, 1.93, '#fff6e0', 1.5); bulb(K, g, G.rbox(0.26, 0.09, 0.04, 0.02), s * 0.58, 0.8, -1.94, '#ff3a2a', 1.4);
    put(K, g, G.rbox(0.12, 0.08, 0.06, 0.02), C, s * 0.9, 1.0, 0.75); }
  put(K, g, G.rbox(1.6, 0.14, 0.1, 0.04), D, 0, 0.38, 1.93); put(K, g, G.rbox(1.6, 0.14, 0.1, 0.04), D, 0, 0.38, -1.93);
  contact(g, 0, 0, 0, 1.7, 3.9, { k: 0.6, soft: 0.3 }); g.userData.parts = { wheels }; return g;
}
/** concrete power pole 8 m with cross-arms and a transformer. userData.tips = [[x, y, z] x 3] wire points of the top arm (string G.cable between poles) */
export function powerPole(K, o = {}) {
  const { h = 8 } = o, g = new THREE.Group(), C = T(K, '#a8a39a'), M = T(K, '#5c5f68'), I = T(K, '#e6e2d6'), tips = [];
  put(K, g, G.cyl(0.16, h, { seg: 12, bevel: 0.02, top: 0.1 }), C);
  for (const [y, w] of [[h - 0.5, 1.8], [h - 1.5, 1.3]]) { put(K, g, G.rbox(w, 0.09, 0.09, 0.02), M, 0, y, 0.1);
    for (const x of [-w / 2 + 0.1, 0, w / 2 - 0.1]) { put(K, g, G.lathe([[0.02, 0], [0.05, 0.03], [0.03, 0.06], [0.05, 0.09], [0.02, 0.13]], 10), I, x, y + 0.045, 0.1); if (y > h - 1) tips.push([x, y + 0.18, 0.1]); } }
  put(K, g, G.cyl(0.26, 0.6, { seg: 16, bevel: 0.04 }), M, 0, h - 2.9, 0.34); put(K, g, G.rbox(0.3, 0.06, 0.4, 0.015), M, 0, h - 2.95, 0.2);
  contact(g, 0, 0, 0, 0.4, 0.4, { k: 0.75 }); g.userData.tips = tips; return g;
}
/** roll-down shop shutter for an opening (origin: floor line, centre; it sits just inside the wall's front face). o: w 3, h 2.8, open 0..1, color. parts: curtain */
export function shutter(K, o = {}) {
  const { w = 3, h = 2.8, open = 0, color = '#9aa3ad' } = o, g = new THREE.Group(), C = mat(K, 'metal', color, { reflect: 0.12, shininess: 20 }), D = T(K, tint(color, 0.7)), pitch = 0.09;
  for (const s of [-1, 1]) put(K, g, G.rbox(0.07, h, 0.09, 0.012), D, s * (w / 2 - 0.035), h / 2, 0); put(K, g, G.rbox(w, 0.26, 0.22, 0.04), D, 0, h - 0.13, 0.02);
  const cur = pivot(g, 0, 0, -0.01), vis = Math.max(0.12, (h - 0.26) * (1 - open)), n = Math.ceil(vis / pitch), y1 = h - 0.26;
  for (let i = 0; i < n; i++) put(K, cur, G.cyl(pitch * 0.56, w - 0.1, { seg: 8, bevel: 0.004 }), C, -(w - 0.1) / 2, y1 - (i + 0.5) * pitch, -0.03, { rz: -Math.PI / 2 }).scale.set(1, 1, 0.45);
  put(K, cur, G.rbox(w - 0.1, 0.07, 0.05, 0.015), D, 0, y1 - n * pitch - 0.02, 0); put(K, cur, G.rbox(0.22, 0.03, 0.04, 0.01), D, 0, y1 - n * pitch - 0.02, 0.04);
  g.userData.parts = { curtain: cur }; return g;
}
/** striped fabric awning over a shop front (origin: where it meets the wall, centre). o: w 3, d 1.1, color, stripe */
export function awning(K, o = {}) {
  const { w = 3, d = 1.1, color = '#c8473a', stripe = '#f4ead2' } = o, g = new THREE.Group(), n = Math.max(3, Math.round(w / 0.42)), sw = w / n, M = mat(K, 'metal', '#8a9099');
  for (let i = 0; i < n; i++) { const x0 = -w / 2 + i * sw, m = T(K, i % 2 ? stripe : color, { side: THREE.DoubleSide });
    put(K, g, G.ribbon([[0, 0], [d * 0.5, -0.16], [d, -0.42]], x0, x0 + sw), m, 0, 0, 0); put(K, g, G.rbox(sw - 0.01, 0.16, 0.025, 0.012), m, x0 + sw / 2, -0.5, d); }
  for (const s of [-1, 1]) put(K, g, G.tube([[s * (w / 2 - 0.05), -0.55, 0.02], [s * (w / 2 - 0.05), -0.44, d - 0.02]], 0.014, { seg: 6 }), M); return g;
}
/** plastic crate 0.5 x 0.35 x 0.3. o: color */
export function crate(K, o = {}) {
  const { color = '#3f78c9' } = o, g = new THREE.Group(), C = T(K, color);
  put(K, g, G.rbox(0.5, 0.03, 0.35, 0.01), C, 0, 0.015, 0); for (const y of [0.15, 0.285]) { for (const s of [-1, 1]) { put(K, g, G.rbox(0.5, 0.045, 0.025, 0.01), C, 0, y, s * 0.163); put(K, g, G.rbox(0.025, 0.045, 0.35, 0.01), C, s * 0.238, y, 0); } }
  for (const x of [-1, 1]) for (const z of [-1, 1]) put(K, g, G.rbox(0.035, 0.3, 0.035, 0.01), C, x * 0.232, 0.15, z * 0.157);
  contact(g, 0, 0, 0, 0.5, 0.35, { k: 0.78 }); return g;
}
/** kerb stone. o: len 2 */
export function curbStone(K, o = {}) { const { len = 2 } = o, g = new THREE.Group(); put(K, g, G.rbox(0.3, 0.2, len, 0.04), T(K, o.color || '#8f8a84'), 0, 0.06, 0); return g; }
/** rock. o: s 0.5, seed, color */
export function rock(K, o = {}) {
  const { s = 0.5, seed = 4, color = '#8c8a86' } = o, g = new THREE.Group(), m = put(K, g, lump(s, seed, 0.22, 1), T(K, color), 0, s * 0.55, 0); m.scale.set(1.2, 0.75, 1);
  contact(g, 0, 0, 0, s * 2, s * 1.7, { k: 0.72 }); return g;
}
