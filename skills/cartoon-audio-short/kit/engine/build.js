// World-building helpers for the 2.5D engine: static batching, sight-line culling, foreground framing props, cartoon
// vegetation and houses with real 3D relief. Ported from github.com/mromidev/claude-animated-shorts (MIT,
// templates/bridge/build.ts + world.ts) and adapted: no BufferGeometryUtils dependency (own merge), no Kenney models,
// materials through our shade.js two-tone, textures through paint.js HD painters. Import in main.js / world.js:
//   import * as B from './build.js';
import * as THREE from './lib/three.module.js';
import { twoTone, blobMaterial } from './shade.js';
import { ctex, facadeHD, roofHD, stoneHD, rng } from './paint.js';

export const V = (x, y, z) => new THREE.Vector3(x, y, z);
const lamCache = new Map();
/** cached two-tone Lambert material by key */
export const lam = (key, make) => { let m = lamCache.get(key); if (!m) { m = twoTone(new THREE.MeshLambertMaterial(make())); lamCache.set(key, m); } return m; };

/* ───────────── static batching (port-plan 18) ─────────────
 * Merge every static piece per material into one mesh: fewer draw calls (SwiftShader / ANGLE CPU overhead) and a
 * cheaper per-frame swapForNd traverse. Keep animated meshes and set pieces that toggle `visible` out of the batch
 * (or use one Batch per set group). */
const attr = (geo, name, n) => { const a = geo.attributes[name]; if (!a) return null; const out = new Float32Array(a.count * n); for (let i = 0; i < a.count; i++) for (let k = 0; k < n; k++) out[i * n + k] = a.getComponent(i, k); return out; };
export function mergeSimple(list) {
  let nv = 0; const parts = list.map((g) => { const x = g.index ? g.toNonIndexed() : g; nv += x.attributes.position.count; return x; });
  const P = new Float32Array(nv * 3), N = new Float32Array(nv * 3), UV = new Float32Array(nv * 2); let o = 0;
  for (const g of parts) { const c = g.attributes.position.count; P.set(attr(g, 'position', 3), o * 3); if (!g.attributes.normal) g.computeVertexNormals(); N.set(attr(g, 'normal', 3), o * 3);
    const uv = attr(g, 'uv', 2); if (uv) UV.set(uv, o * 2); o += c; }
  const out = new THREE.BufferGeometry(); out.setAttribute('position', new THREE.BufferAttribute(P, 3)); out.setAttribute('normal', new THREE.BufferAttribute(N, 3)); out.setAttribute('uv', new THREE.BufferAttribute(UV, 2));
  out.computeBoundingSphere(); return out;
}
export class Batch {
  constructor() { this.g = new Map(); this.count = 0; }
  add(geo, mat, matrix) { const x = (geo.index ? geo.toNonIndexed() : geo.clone()); if (matrix) x.applyMatrix4(matrix); const l = this.g.get(mat); if (l) l.push(x); else this.g.set(mat, [x]); this.count++; return this; }
  /** add every mesh of an Object3D (with its world transform x matrix) */
  addObject(o, matrix = new THREE.Matrix4()) { o.updateMatrixWorld(true); o.traverse((c) => { if (c.isMesh) this.add(c.geometry, Array.isArray(c.material) ? c.material[0] : c.material, new THREE.Matrix4().multiplyMatrices(matrix, c.matrixWorld)); }); return this; }
  build(parent, { cast = true, receive = true } = {}) {
    const meshes = [];
    for (const [mat, list] of this.g) { const m = new THREE.Mesh(mergeSimple(list), mat); m.castShadow = cast; m.receiveShadow = receive; m.matrixAutoUpdate = false; m.updateMatrix(); parent.add(m); meshes.push(m); }
    this.g.clear(); return meshes;
  }
}

/** v4: move the plain static meshes of a prop (props.js) into a Batch and leave only what must stay a mesh of its own:
 *  glowing, glass and ndSkip parts, and everything under the prop's moving pivots (userData.parts) unless still = true.
 *  Twenty shophouses of props then cost a handful of draw calls. Call after placing the prop:  bake(batch, group). */
export function bake(batch, obj, { still = false } = {}) {
  obj.updateWorldMatrix(true, true);   // parents first (a prop put into a group that was moved in the same pass), then its children
  const moving = new Set(still ? [] : Object.values(obj.userData.parts || {}).flat().filter(Boolean)), gone = [];
  obj.traverse((c) => {
    if (!c.isMesh || Array.isArray(c.material)) return;
    const m = c.material; if (c.userData.ndSkip || m.transparent || m.userData?.glow || c.castShadow === false || !m.isMeshLambertMaterial && !m.isMeshPhongMaterial) return;
    for (let p = c.parent; p && p !== obj; p = p.parent) if (moving.has(p)) return;
    if (moving.has(c)) return;
    batch.add(c.geometry, m, c.matrixWorld); gone.push(c);
  });
  for (const c of gone) c.parent.remove(c);
  return obj;
}

/* ───────────── sight lines (port-plan 21) ─────────────
 * Every lens position of the film looking at its subject: centre, +-0.6 x, +0.6 / -0.4 y of the frame, sampled every
 * `step` frames (camAt is a pure function, so this runs at build time). Anything whose box blocks a ray is left out:
 * no camera ever sits inside a house or a bush, no hero is hidden behind a pillar. Small props test the core ray only. */
export function sightLines(SHOTS, camAt, { step = 2, pad = 8, aspect = 9 / 16 } = {}) {
  const out = [];
  for (const s of SHOTS) for (let f = Math.max(0, s.a - pad); f <= s.b + pad; f += step) {
    const c = camAt(Math.min(s.b, Math.max(s.a, f))), o = V(...c.pos), fw = V(...c.look).sub(o), len = fw.length(); fw.normalize();
    const rt = fw.clone().cross(V(0, 1, 0)).normalize(), up = rt.clone().cross(fw), ty = Math.tan(((c.fov ?? 40) * Math.PI) / 360), tx = ty * aspect;
    for (const [sx, sy] of [[0, 0], [-0.6, 0], [0.6, 0], [0, 0.6], [0, -0.4]]) out.push({ o, d: fw.clone().addScaledVector(rt, sx * tx).addScaledVector(up, sy * ty), len, core: sx === 0 && sy === 0 });
  }
  return out;
}
/** does any sight line pass through the box [x0,x1] x [y0,y1] x [z0,z1]? (slab test; coreOnly = centre rays only) */
export function inTheWay(rays, x0, x1, y0, y1, z0, z1, coreOnly = false) {
  for (const { o, d, len, core } of rays) {
    if (coreOnly && !core) continue;
    let t0 = 0, t1 = len, ok = true;
    for (const [oo, dd, a, b] of [[o.x, d.x, x0, x1], [o.y, d.y, y0, y1], [o.z, d.z, z0, z1]]) {
      if (Math.abs(dd) < 1e-9) { if (oo < a || oo > b) { ok = false; break; } continue; }
      const ta = (a - oo) / dd, tb = (b - oo) / dd; t0 = Math.max(t0, Math.min(ta, tb)); t1 = Math.min(t1, Math.max(ta, tb));
    }
    if (ok && t0 <= t1) return true;
  }
  return false;
}
/** foreground framing props (story.ts FOREGROUND): objects at 0.3-0.5 x the focus distance covering 10-25 % of one frame
 *  edge, never a face, visible only in [a, b) and inside their own shot (a crossfade layer never shows them). They are
 *  meant to stand in front of the lens, so they skip the sight-line test. Call fg.update(f, S) every frame. */
export function foregrounds() {
  const list = [];
  return { add(obj, a, b) { obj.visible = false; list.push({ obj, a, b }); return obj; },
    update(f, S) { for (const g of list) g.obj.visible = f >= g.a && f < g.b && (!S || (g.a <= S.b && g.b > S.a)); } };
}

/* ───────────── cartoon vegetation (port-plan 19) ─────────────
 * Canopies as clusters of smooth spheres (centre lobe + ring + top lobe): the two-tone terminator gives each lobe a lit cap
 * and a cool belly, smooth normals give clean ink silhouettes and lobe folds. Tapered open trunk, rounded-box hedge.
 * q = lobe detail by distance: 0 near (20x14 segments), 1 mid, 2 far. */
const LEAF = ['#5aa83c', '#4c9a37', '#69b545', '#55a243', '#3f8f3c'];
const leafTex = (i) => ctex('leafHD' + i, 256, 128, (g, r) => {
  const base = new THREE.Color(LEAF[i]), top = base.clone().offsetHSL(0.012, 0.03, 0.08), bot = base.clone().offsetHSL(-0.015, 0.0, -0.08);
  const gr = g.createLinearGradient(0, 0, 0, 128); gr.addColorStop(0, '#' + top.getHexString()); gr.addColorStop(0.42, '#' + base.getHexString()); gr.addColorStop(1, '#' + bot.getHexString());
  g.fillStyle = gr; g.fillRect(0, 0, 256, 128);
  for (let k = 0; k < 46; k++) { const x = r() * 256, y = 10 + r() * 108, rad = 5 + r() * 9, light = y < 64 ? r() < 0.7 : r() < 0.25;
    for (const ox of [-256, 0, 256]) { g.strokeStyle = light ? 'rgba(225,255,170,0.22)' : 'rgba(20,70,30,0.2)'; g.lineWidth = 2.5; g.lineCap = 'round'; g.beginPath(); g.arc(x + ox, y + rad * 0.6, rad, Math.PI * 1.15, Math.PI * 1.85); g.stroke(); } }
});
export const leafMat = (i) => lam('leafHD' + i, () => ({ map: leafTex(i) }));
const vegGeo = new Map();
const lobeGeo = (q) => { const k = 'lobe' + q; let g = vegGeo.get(k); if (!g) { g = new THREE.SphereGeometry(1, [20, 14, 10][q], [14, 10, 7][q]); vegGeo.set(k, g); } return g; };
const trunkGeo = () => { let g = vegGeo.get('trunk'); if (!g) { g = new THREE.CylinderGeometry(0.6, 1, 1, 10, 1, true).translate(0, 0.5, 0); vegGeo.set('trunk', g); } return g; };
export const hedgeGeo = () => {
  let g = vegGeo.get('hedge'); if (g) return g;
  g = new THREE.BoxGeometry(1, 1, 1, 18, 10, 10); const p = g.attributes.position, n = g.attributes.normal, R = [0.106, 0.29, 0.385], v = new THREE.Vector3(), e = new THREE.Vector3(), q = [0, 0, 0];
  for (let i = 0; i < p.count; i++) { v.fromBufferAttribute(p, i);
    for (let a = 0; a < 3; a++) { const c = v.getComponent(a), lim = a === 1 && c < 0 ? 0.5 : 0.5 - R[a]; q[a] = THREE.MathUtils.clamp(c, -lim, lim); e.setComponent(a, (c - q[a]) / R[a]); }
    const L = e.length(); if (L < 1e-6) continue; e.divideScalar(L); p.setXYZ(i, q[0] + e.x * R[0], q[1] + e.y * R[1], q[2] + e.z * R[2]);
    const nn = new THREE.Vector3(e.x / R[0], e.y / R[1], e.z / R[2]).normalize(); n.setXYZ(i, nn.x, nn.y, nn.z); }
  g.translate(0, 0.5, 0); vegGeo.set('hedge', g); return g;
};
const yawQ = (a) => new THREE.Quaternion().setFromAxisAngle(V(0, 1, 0), a);
/** half-width of a plant of kind k and height h (for inTheWay) */
export const vegRad = (k, h) => (k === 'hedge' ? 1.7 : k === 'bush' ? 0.85 * h : k === 'tall' ? 0.2 * h : k === 'cone' ? 0.27 * h : k === 'fat' ? 0.44 * h : 0.39 * h);
/** add one plant to a Batch: kind 'round' | 'fat' | 'tall' | 'cone' | 'bush' | 'hedge', base (x, y, z), height h */
export function addVeg(b, k, x, y, z, h, seed = 1, q = 0, bark = '#8f5d3b') {
  const r = rng(Math.abs(Math.floor(seed)) % 200000 + 7), U = (a, c) => a + (c - a) * r();
  const leaf = leafMat(k === 'cone' ? 4 : k === 'hedge' ? 1 : Math.floor(r() * 4)), lobe = lobeGeo(q), yaw = r() * 6.28, barkM = lam('bark' + bark, () => ({ color: bark }));
  const put = (px, py, pz, rad, sy = 0.9) => b.add(lobe, leaf, new THREE.Matrix4().compose(V(x + px, y + py, z + pz), yawQ(r() * 6.28), V(rad, rad * sy, rad)));
  const trunk = (th, tr) => b.add(trunkGeo(), barkM, new THREE.Matrix4().compose(V(x, y - 0.15, z), yawQ(yaw), V(tr, th + 0.15, tr)));
  const ring = (n, dist, r0, r1, cy, dy) => { const a0 = r() * 6.28; for (let i = 0; i < n; i++) { const a = a0 + (i * 6.28) / n + U(-0.35, 0.35), dd = dist * U(0.85, 1.12); put(Math.cos(a) * dd, cy + U(-dy, dy), Math.sin(a) * dd, U(r0, r1)); } };
  if (k === 'round' || k === 'fat') { const f = k === 'fat'; trunk((f ? 0.4 : 0.48) * h, 0.055 * h); const cy = (f ? 0.58 : 0.64) * h;
    put(0, cy, 0, (f ? 0.29 : 0.26) * h); ring(f ? 5 : 4, (f ? 0.22 : 0.18) * h, (f ? 0.19 : 0.17) * h, (f ? 0.23 : 0.21) * h, cy - 0.05 * h, 0.04 * h); put(U(-0.05, 0.05) * h, cy + (f ? 0.15 : 0.17) * h, U(-0.05, 0.05) * h, (f ? 0.19 : 0.17) * h);
  } else if (k === 'tall') { trunk(0.34 * h, 0.045 * h); put(0, 0.47 * h, 0, 0.17 * h, 1.3); put(U(-0.03, 0.03) * h, 0.65 * h, U(-0.03, 0.03) * h, 0.15 * h, 1.3); put(0, 0.82 * h, 0, 0.11 * h, 1.25); ring(3, 0.1 * h, 0.1 * h, 0.12 * h, 0.55 * h, 0.06 * h);
  } else if (k === 'cone') { trunk(0.2 * h, 0.05 * h); put(0, 0.3 * h, 0, 0.26 * h, 0.62); put(0, 0.5 * h, 0, 0.2 * h, 0.66); put(0, 0.68 * h, 0, 0.14 * h, 0.75); put(0, 0.84 * h, 0, 0.08 * h, 1.0);
  } else if (k === 'bush') { put(0, 0.46 * h, 0, 0.5 * h); ring(3, 0.42 * h, 0.32 * h, 0.38 * h, 0.32 * h, 0.04 * h);
  } else b.add(hedgeGeo(), leaf, new THREE.Matrix4().compose(V(x, y - 0.06, z), new THREE.Quaternion(), V(3.3, h + 0.06, Math.max(0.9, h * 0.78))));
}

/* ───────────── houses with relief (port-plan 20) ─────────────
 * Gabled house: painted facadeHD front + sides (72 px/m), gable ends, roofHD roof planes, and real 3D trim on the same
 * window grid as the facade (n = floor(len / 2.2) per 2.8 m floor, sill 0.9 m): stone plinth, cornice under the eaves,
 * sills and lintel hoods, door step and hood, chimney with cap and pot. Wall albedos avoid near-neutral colours (they turn
 * lilac under the blue-violet shade): warm cream, ochre, brick, terracotta. */
export const HOUSE_STYLES = [
  { wall: '#ecdab2', shutter: '#3f6fb5', roof: '#d27a62' }, { wall: '#d8a95f', shutter: '#2f6a43', roof: '#b8644f' },
  { wall: '#c47a5c', shutter: '#2f5f6a', roof: '#8f97a8' }, { wall: '#efdcb8', shutter: '#2f5f6a', roof: '#c9775a', timber: true },
  { wall: '#ddbd78', shutter: '#5a3b2a', roof: '#d27a62' }, { wall: '#cc9a6c', shutter: '#3f6fb5', roof: '#8e7aa0' },
  { wall: '#e2c49a', shutter: '#8c3b4a', roof: '#c9775a' }, { wall: '#e3d2b8', shutter: '#2f6a43', roof: '#8f97a8', brick: true },
];
export const quad = (a, b, c, d, u1 = 1, v1 = 1, u0 = 0, v0 = 0) => {
  const g = new THREE.BufferGeometry(), n = new THREE.Vector3().subVectors(b, a).cross(new THREE.Vector3().subVectors(d, a)).normalize();
  g.setAttribute('position', new THREE.Float32BufferAttribute([a, b, c, a, c, d].flatMap((v) => [v.x, v.y, v.z]), 3));
  g.setAttribute('normal', new THREE.Float32BufferAttribute([0, 1, 2, 3, 4, 5].flatMap(() => [n.x, n.y, n.z]), 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute([u0, v0, u1, v0, u1, v1, u0, v0, u1, v1, u0, v1], 2)); return g;
};
export const tri = (a, b, c) => { const g = new THREE.BufferGeometry(), n = new THREE.Vector3().subVectors(b, a).cross(new THREE.Vector3().subVectors(c, a)).normalize();
  g.setAttribute('position', new THREE.Float32BufferAttribute([a, b, c].flatMap((v) => [v.x, v.y, v.z]), 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute([0, 1, 2].flatMap(() => [n.x, n.y, n.z]), 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute([0, 0, 1, 0, 0.5, 1], 2)); return g; };
const UB = new THREE.BoxGeometry(1, 1, 1);
const ub = (b, mat, m, x0, x1, y0, y1, z0, z1) => b.add(UB, mat, m.clone().multiply(new THREE.Matrix4().compose(V((x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2), new THREE.Quaternion(), V(x1 - x0, y1 - y0, z1 - z0))));
/** gabled house into a Batch: front facade (local +z) width w, depth d, wall height h, ridge along local x.
 *  rays (from sightLines) -> left out when it would block a shot. Returns false if culled. */
export function house(b, x, z, yaw, w, d, h, si = 0, { y = 0, rays = null, lit = 0, style } = {}) {
  const across = Math.abs(Math.sin(yaw)) > 0.5, hx = (across ? d : w) / 2 + 0.6, hz = (across ? w : d) / 2 + 0.6;
  if (rays && inTheWay(rays, x - hx, x + hx, y, y + h + d * 0.42 + 1.2, z - hz, z + hz)) return false;
  const st = style || HOUSE_STYLES[si % HOUSE_STYLES.length], m = new THREE.Matrix4().makeRotationY(yaw).setPosition(x, y, z);
  si = si % HOUSE_STYLES.length; const hq = Math.round(h * 2) / 2;   // texture keys per STYLE and 0.5 m height: houses share canvases
  const front = lam(`hf${si}_${w}_${hq}_${lit}`, () => ({ map: facadeHD(`hf${si}_${w}_${hq}_${lit}`, w, hq, { ...st, door: true, lit }) }));
  const side = lam(`hs${si}_${hq}_${lit}`, () => ({ map: facadeHD(`hs${si}_${hq}_${lit}`, 8, hq, { ...st, lit }) }));
  const wall = lam('wall' + st.wall, () => ({ color: st.brick ? '#c8643f' : st.wall })), rm = lam('roof' + st.roof, () => ({ map: roofHD(st.roof, st.roof === '#8f97a8'), side: THREE.DoubleSide }));
  const hw = w / 2, hd = d / 2, rh = d * 0.42, o = 0.35;
  b.add(quad(V(-hw, 0, hd), V(hw, 0, hd), V(hw, h, hd), V(-hw, h, hd)), front, m);
  b.add(quad(V(hw, 0, -hd), V(-hw, 0, -hd), V(-hw, h, -hd), V(hw, h, -hd)), side, m);
  b.add(quad(V(-hw, 0, -hd), V(-hw, 0, hd), V(-hw, h, hd), V(-hw, h, -hd)), side, m);
  b.add(quad(V(hw, 0, hd), V(hw, 0, -hd), V(hw, h, -hd), V(hw, h, hd)), side, m);
  b.add(tri(V(-hw, h, -hd), V(-hw, h, hd), V(-hw, h + rh, 0)), wall, m); b.add(tri(V(hw, h, hd), V(hw, h, -hd), V(hw, h + rh, 0)), wall, m);
  const ru = (w + 2 * o) / 4, rv = Math.hypot(hd + o, rh) / 4;
  b.add(quad(V(-hw - o, h - 0.25, hd + o), V(hw + o, h - 0.25, hd + o), V(hw + o, h + rh, 0), V(-hw - o, h + rh, 0), ru, rv), rm, m);
  b.add(quad(V(hw + o, h - 0.25, -hd - o), V(-hw - o, h - 0.25, -hd - o), V(-hw - o, h + rh, 0), V(hw + o, h + rh, 0), ru, rv), rm, m);
  const tm = lam('trimStone', () => ({ color: '#efe3c8' })), plinth = lam('plinthHD', () => ({ map: stoneHD('copeHD') })), floors = Math.max(1, Math.floor(h / 2.8));
  ub(b, plinth, m, -hw - 0.07, hw + 0.07, -0.05, 0.45, -hd - 0.07, hd + 0.07);
  ub(b, tm, m, -hw - 0.12, hw + 0.12, h - 0.52, h - 0.25, hd, hd + 0.17); ub(b, tm, m, -hw - 0.12, hw + 0.12, h - 0.52, h - 0.25, -hd - 0.17, -hd);
  const wins = (len, door, at, out) => { const n = Math.max(1, Math.floor(len / 2.2));
    for (let fl = 0; fl < floors; fl++) for (let i = 0; i < n; i++) { const [px, pz] = at((i + 0.5) / n), yb = fl * 2.8 + 0.9;
      if (door && fl === 0 && i === Math.floor(n / 2)) { ub(b, plinth, m, px - 0.82, px + 0.82, 0, 0.2, pz, pz + 0.5); ub(b, tm, m, px - 0.78, px + 0.78, 2.3, 2.44, pz, pz + 0.34); continue; }
      for (const [y0, y1, dep, half] of [[yb - 0.2, yb - 0.08, 0.14, 0.6], [yb + 1.33, yb + 1.43, 0.08, 0.55]]) {
        const ax = px - out[1] * half, az = pz + out[0] * half, bx = px + out[1] * half, bz = pz - out[0] * half;
        ub(b, tm, m, Math.min(ax, bx, ax + out[0] * dep), Math.max(ax, bx, ax + out[0] * dep), y0, y1, Math.min(az, bz, az + out[1] * dep), Math.max(az, bz, az + out[1] * dep)); } } };
  wins(w, true, (u) => [-hw + u * w, hd], [0, 1]); wins(8, false, (u) => [-hw, -hd + u * d], [-1, 0]); wins(8, false, (u) => [hw, hd - u * d], [1, 0]);
  const cx = hw * 0.45 * (si % 2 ? 1 : -1), cz = -hd * 0.35, top = h + rh + 1.1;
  ub(b, lam('chimBrick', () => ({ color: '#b5543c' })), m, cx - 0.4, cx + 0.4, h + rh * 0.3, top, cz - 0.4, cz + 0.4);
  ub(b, lam('chimCap', () => ({ color: '#9a8778' })), m, cx - 0.52, cx + 0.52, top, top + 0.16, cz - 0.52, cz + 0.52);
  b.add(new THREE.CylinderGeometry(0.13, 0.16, 0.42, 10).translate(0, 0.21, 0), lam('chimPot', () => ({ color: '#b8684a' })), m.clone().multiply(new THREE.Matrix4().makeTranslation(cx, top + 0.16, cz)));
  return true;
}

/* ───────────── practical light pools (reference night / interior frames) ─────────────
 * The reference paints the warm pool under a lamp or the spill from a shop window as a soft bright patch on the ground
 * that the cards also stand in. A point light alone is too weak and too round in our two-tone shading, so add an additive
 * soft ellipse on the floor (no ink, no depth) next to the PointLight. k = strength (0.6-1.2), r = radius (m), sx = stretch. */
const poolTex = (() => { let t = null; return () => t || (t = ctex('lightPool', 256, 256, (g) => {
  const gr = g.createRadialGradient(128, 128, 0, 128, 128, 128); gr.addColorStop(0, 'rgba(255,255,255,1)'); gr.addColorStop(0.35, 'rgba(255,255,255,0.55)'); gr.addColorStop(1, 'rgba(255,255,255,0)');
  g.fillStyle = gr; g.fillRect(0, 0, 256, 256); })); })();
/* contact shadow under furniture and props (v4; this look has no ambient occlusion): a soft dark patch MULTIPLIED onto the
 * floor, like the pool under a card. w x d = footprint in metres, k = how dark (0.5 strong .. 0.85 faint), soft = feather (m). */
const contactCache = new Map();
export function contact(parent, x, y, z, w, d, { k = 0.66, soft = 0.2, rot = 0, tint = [0.9, 0.92, 1.08] } = {}) {
  const W_ = w + 2 * soft, D_ = d + 2 * soft, key = [Math.round((w / W_) * 20), Math.round((d / D_) * 20), k, tint].join('|');
  let m = contactCache.get(key);
  if (!m) { const c = document.createElement('canvas'); c.width = c.height = 128; const g = c.getContext('2d'); g.fillStyle = '#fff'; g.fillRect(0, 0, 128, 128);
    const px = (soft / W_) * 128, pz = (soft / D_) * 128, rgb = tint.map((v) => Math.round(255 * Math.pow(Math.min(1, v * k), 1 / 2.2)));
    g.filter = `blur(${Math.max(2, Math.min(px, pz) * 0.6).toFixed(1)}px)`; g.fillStyle = `rgb(${rgb})`; g.fillRect(px, pz, 128 - 2 * px, 128 - 2 * pz); g.filter = 'none';
    const t = new THREE.CanvasTexture(c); t.generateMipmaps = false; t.minFilter = t.magFilter = THREE.LinearFilter; t.colorSpace = THREE.SRGBColorSpace;
    m = blobMaterial(t); contactCache.set(key, m); }
  const mesh = new THREE.Mesh(new THREE.PlaneGeometry(W_, D_), m); mesh.rotation.set(-Math.PI / 2, 0, rot); mesh.position.set(x, y + 0.012, z);
  mesh.userData.ndSkip = true; mesh.renderOrder = 1; parent.add(mesh); return mesh;
}
export function lightPool(parent, x, y, z, r = 3, color = '#ffb866', k = 0.8, sx = 1, rot = 0) {
  const m = new THREE.Mesh(new THREE.PlaneGeometry(2 * r * sx, 2 * r), new THREE.MeshBasicMaterial({ map: poolTex(), color: new THREE.Color(color).multiplyScalar(k), transparent: true,
    depthWrite: false, blending: THREE.AdditiveBlending, fog: false, toneMapped: false, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 }));
  m.rotation.set(-Math.PI / 2, 0, rot); m.position.set(x, y + 0.015, z); m.userData.ndSkip = true; m.renderOrder = 0.5; parent.add(m); return m;
}
