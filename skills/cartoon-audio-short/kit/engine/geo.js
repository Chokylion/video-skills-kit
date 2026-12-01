// Geometry kit (v4, kit/engine/geo.js): the shapes sets and props are built from, instead of bare boxes and flat planes.
// Everything returns a THREE.BufferGeometry in metres with normals and world-scaled UVs (one texture tile per `t` metres),
// so it can go straight into K.add(...), a B.Batch, or props.js. Rounded edges use >= 3 segments: neighbouring faces then
// meet at < 35 deg and the ink draws ONE outline round the object (no line along every bevel).
// Credits: RoundedBoxGeometry = three.js r160 addon (MIT). ribbon / sidePanel / roundBox come from our own garbage-truck
// project (truck.js). Rounded-loft and chamfer ideas: LemoLab lemo-opuscar and sloemo diorama (both MIT), re-written here.
import * as THREE from './lib/three.module.js';
import { RoundedBoxGeometry } from './lib/jsm/geometries/RoundedBoxGeometry.js';

const V2 = (x, y) => new THREE.Vector2(x, y), V3 = (x, y, z) => new THREE.Vector3(x, y, z);
/** box-projected UVs in metres / t (per vertex, by its dominant normal axis): textures keep one density on any shape */
export function uvWorld(g, t = 1) {
  const p = g.attributes.position, n = g.attributes.normal, uv = new Float32Array(p.count * 2);
  for (let i = 0; i < p.count; i++) {
    const ax = Math.abs(n.getX(i)), ay = Math.abs(n.getY(i)), az = Math.abs(n.getZ(i)), x = p.getX(i), y = p.getY(i), z = p.getZ(i);
    if (ay >= ax && ay >= az) { uv[2 * i] = x / t; uv[2 * i + 1] = z / t; } else if (ax >= az) { uv[2 * i] = z / t; uv[2 * i + 1] = y / t; } else { uv[2 * i] = x / t; uv[2 * i + 1] = y / t; }
  }
  g.setAttribute('uv', new THREE.BufferAttribute(uv, 2)); return g;
}
/** move a geometry so its bottom sits on y = 0 (origin = centre of the footprint) */
export const onFloor = (g) => { g.computeBoundingBox(); g.translate(0, -g.boundingBox.min.y, 0); return g; };
/** box with rounded edges: w x h x d, edge radius r (clamped), seg >= 3 for a clean single ink outline; centred at the origin */
export function rbox(w, h, d, r = 0.02, seg = 3, t = 1) {
  r = Math.max(0.001, Math.min(r, 0.499 * Math.min(w, h, d)));
  return uvWorld(new RoundedBoxGeometry(w, h, d, seg, r), t);
}
/** soft cushion / pillow / mattress: a rounded box whose radius is nearly half its height */
export const cushion = (w, h, d, k = 0.92, seg = 5, t = 1) => rbox(w, h, d, 0.5 * k * Math.min(w, h, d), seg, t);
/** solid of revolution from a profile [[radius, y], ...] bottom to top (vases, lamp shades, cones, cups, bollards) */
export function lathe(profile, seg = 24, t = 1) { return uvWorld(new THREE.LatheGeometry(profile.map(([r, y]) => V2(Math.max(0.0005, r), y)), seg), t); }
/** cylinder with bevelled rims (a bare CylinderGeometry has a 90 deg rim = a hard, thin ink ring): radius r, height h, on y 0..h */
export function cyl(r, h, { bevel = 0.012, seg = 20, top = r, t = 1 } = {}) {
  const b = Math.min(bevel, 0.4 * Math.min(r, top), 0.4 * h), q = b * 0.3;
  return lathe([[0, 0], [r - b, 0], [r - q, q], [r, b], [top, h - b], [top - q, h - q], [top - b, h], [0, h]], seg, t);
}
/** tube along points [[x, y, z], ...] (smooth curve through them): pipes, handles, rails, lamp arms */
export function tube(points, r = 0.02, { seg = 8, steps = 0, closed = false, t = 1 } = {}) {
  const c = points.length === 2 ? new THREE.LineCurve3(V3(...points[0]), V3(...points[1])) : new THREE.CatmullRomCurve3(points.map((p) => V3(...p)), closed, 'centripetal');
  return uvWorld(new THREE.TubeGeometry(c, steps || Math.max(2, (points.length - 1) * 6), r, seg, closed), t);
}
/** hanging cable / rope between a and b with `sag` metres of droop in the middle */
export function cable(a, b, sag = 0.3, r = 0.012, n = 14) {
  const pts = []; for (let i = 0; i <= n; i++) { const k = i / n; pts.push([a[0] + (b[0] - a[0]) * k, a[1] + (b[1] - a[1]) * k - sag * 4 * k * (1 - k), a[2] + (b[2] - a[2]) * k]); }
  return tube(pts, r, { seg: 6, steps: n * 2 });
}
/** flat outline [[x, y], ...] (counter-clockwise) pushed out along z by `depth`, with a small bevel; holes = [[[x, y], ...], ...] */
export function extrude(outline, depth, { bevel = 0.008, holes = [], seg = 2, t = 1 } = {}) {
  const s = new THREE.Shape(outline.map(([x, y]) => V2(x, y))); for (const h of holes) s.holes.push(new THREE.Path(h.map(([x, y]) => V2(x, y))));
  const g = new THREE.ExtrudeGeometry(s, { depth: Math.max(0.001, depth - 2 * bevel), bevelEnabled: bevel > 0, bevelThickness: bevel, bevelSize: bevel, bevelSegments: seg, curveSegments: 10 });
  g.translate(0, 0, -depth / 2 + bevel); return uvWorld(g, t);
}
/** rounded rectangle outline (for extrude): w x h centred, corner radius r */
export function rrect(w, h, r = 0.02, n = 5) {
  r = Math.min(r, 0.499 * Math.min(w, h)); const pts = [];
  for (const [cx, cy, a0] of [[w / 2 - r, h / 2 - r, 0], [-w / 2 + r, h / 2 - r, 90], [-w / 2 + r, -h / 2 + r, 180], [w / 2 - r, -h / 2 + r, 270]])
    for (let i = 0; i <= n; i++) { const a = ((a0 + (90 * i) / n) * Math.PI) / 180; pts.push([cx + r * Math.cos(a), cy + r * Math.sin(a)]); }
  return pts;
}
/** a wall with REAL thickness and openings: w wide, h high, t thick; holes = [{ x, y, w, h }] (x from the wall's centre,
 *  y = bottom of the opening above the floor). Stands on y 0, centred on x, its front face at z = +t/2. Doors: y = 0. */
export function wall(w, h, t = 0.12, holes = [], tile = 1) {
  const doors = holes.filter((q) => !(q.y > 0)).sort((a, b) => a.x - b.x), wins = holes.filter((q) => q.y > 0), out = [[-w / 2, 0]];
  for (const q of doors) { const x0 = q.x - q.w / 2, x1 = q.x + q.w / 2; out.push([x0, 0], [x0, q.h], [x1, q.h], [x1, 0]); }   // a door notches the bottom edge
  out.push([w / 2, 0], [w / 2, h], [-w / 2, h]);
  const hs = wins.map((q) => { const x0 = q.x - q.w / 2, x1 = q.x + q.w / 2; return [[x0, q.y], [x0, q.y + q.h], [x1, q.y + q.h], [x1, q.y]]; });
  return extrude(out, t, { bevel: 0, holes: hs, t: tile });
}
// ---- from our garbage-truck project (truck.js) ----
/** ribbon across x (x0..x1) following a side profile of [z, y] points: bent panels (awnings, hoods, troughs) */
export const ribbon = (pts, x0, x1) => {
  const pos = [], idx = [];
  pts.forEach(([z, y]) => { pos.push(x0, y, z, x1, y, z); });
  for (let i = 0; i < pts.length - 1; i++) { const a = i * 2; idx.push(a, a + 2, a + 1, a + 1, a + 2, a + 3); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setIndex(idx); g.computeVertexNormals(); return uvWorld(g);
};
/** flat side panel from a [z, y] outline at x, thickness t (truck sides, signs with a silhouette) */
export const sidePanel = (pts, t, x) => {
  const s = new THREE.Shape(pts.map(([z, y]) => V2(z, y))), g = new THREE.ExtrudeGeometry(s, { depth: t, bevelEnabled: false });
  g.rotateY(-Math.PI / 2); g.translate(x + t / 2, 0, 0); return uvWorld(g);
};
/** box rounded on its 4 long edges only (profile w x h, from z0 to z1): tanks, bodies, fridges, vending machines */
export const roundBox = (w, h, z0, z1, r, y0 = 0, seg = 4) => {
  const g = new THREE.ExtrudeGeometry(new THREE.Shape(rrect(w, h, r, seg).map(([x, y]) => V2(x, y + h / 2 + y0))), { depth: z1 - z0, bevelEnabled: false, curveSegments: 6 });
  g.translate(0, 0, z0); return uvWorld(g);
};
