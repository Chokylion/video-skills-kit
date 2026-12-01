import { SLAB, LAYOUT } from '../config.js';

/**
 * Floor navigation: an A* grid over the slab with every prop footprint
 * blocked (inflated by a body radius), then string-pulled so walks run in
 * straight legs between corners instead of stair-stepping cell to cell.
 */
const CELL = 0.2;
const PAD = 0.32;
const NX = Math.ceil((SLAB.hx * 2) / CELL);
const NZ = Math.ceil((SLAB.hz + SLAB.zf) / CELL);
const blocked = new Uint8Array(NX * NZ);

const toCell = (x, z) => [Math.floor((x + SLAB.hx) / CELL), Math.floor((z + SLAB.hz) / CELL)];
const toWorld = (i, j) => [(i + 0.5) * CELL - SLAB.hx, (j + 0.5) * CELL - SLAB.hz];
const inside = (i, j) => i >= 0 && j >= 0 && i < NX && j < NZ;
const free = (i, j) => inside(i, j) && !blocked[j * NX + i];

function block(x0, z0, x1, z1) {
  const [i0, j0] = toCell(x0 - PAD, z0 - PAD);
  const [i1, j1] = toCell(x1 + PAD, z1 + PAD);
  for (let j = Math.max(0, j0); j <= Math.min(NZ - 1, j1); j++)
    for (let i = Math.max(0, i0); i <= Math.min(NX - 1, i1); i++) blocked[j * NX + i] = 1;
}

/** Footprints, in sync with the props built in scene/room.js. */
export function obstacleRects() {
  const L = LAYOUT;
  const r = [];
  r.push([L.dieBank.x0, L.dieBank.z0, L.dieBank.x1, L.dieBank.z1]);
  r.push([L.passBox.x - 0.15, L.passBox.z - 0.4, L.passBox.x + 0.2, L.passBox.z + 0.4]);
  for (const k of ['n2', 'rack', 'ricmar', 'ricmarIn', 'bench', 'visual', 'qa']) r.push([L[k].x0, L[k].z0, L[k].x1, L[k].z1]);
  r.push([-6.3, 4.3, -5.3, 4.9], [8.2, 4.15, 9.15, 4.65]); // cart, bins
  for (const t of L.testers) r.push([t.x - 0.75, t.z - 0.65, t.x + 0.75, t.z + 0.6]);
  // Back walls and slab edge.
  r.push([-SLAB.hx, -SLAB.hz, SLAB.hx, -SLAB.hz + 0.25]);
  r.push([-SLAB.hx, -SLAB.hz, -SLAB.hx + 0.25, SLAB.zf]);
  return r;
}
for (const [x0, z0, x1, z1] of obstacleRects()) block(x0, z0, x1, z1);
// Front edges: keep walkers off the lip.
block(-SLAB.hx, SLAB.zf - 0.3, SLAB.hx, SLAB.zf);
block(SLAB.hx - 0.3, -SLAB.hz, SLAB.hx, SLAB.zf);

function nearestFree(i, j) {
  if (free(i, j)) return [i, j];
  for (let r = 1; r < 12; r++)
    for (let dj = -r; dj <= r; dj++)
      for (let di = -r; di <= r; di++) if (Math.max(Math.abs(di), Math.abs(dj)) === r && free(i + di, j + dj)) return [i + di, j + dj];
  return [i, j];
}

/** Grid line of sight (supercover walk), for string pulling. */
function los(a, b) {
  const [x0, z0] = a;
  const [x1, z1] = b;
  const d = Math.hypot(x1 - x0, z1 - z0);
  const n = Math.ceil(d / (CELL * 0.35));
  for (let k = 0; k <= n; k++) {
    const t = k / Math.max(1, n);
    const [i, j] = toCell(x0 + (x1 - x0) * t, z0 + (z1 - z0) * t);
    if (!free(i, j)) return false;
  }
  return true;
}

/** Path as [[x, z], ...] from `from` to `to`, both world points. */
export function findPath(from, to) {
  const [si, sj] = nearestFree(...toCell(from[0], from[1]));
  const [gi, gj] = nearestFree(...toCell(to[0], to[1]));
  const start = sj * NX + si;
  const goal = gj * NX + gi;
  const g = new Float32Array(NX * NZ).fill(Infinity);
  const came = new Int32Array(NX * NZ).fill(-1);
  const closed = new Uint8Array(NX * NZ);
  const open = [start];
  const f = new Float32Array(NX * NZ).fill(Infinity);
  const h = (c) => Math.hypot((c % NX) - gi, Math.floor(c / NX) - gj);
  g[start] = 0;
  f[start] = h(start);
  const DIRS = [[1, 0, 1], [-1, 0, 1], [0, 1, 1], [0, -1, 1], [1, 1, 1.414], [1, -1, 1.414], [-1, 1, 1.414], [-1, -1, 1.414]];
  while (open.length) {
    let bi = 0;
    for (let k = 1; k < open.length; k++) if (f[open[k]] < f[open[bi]]) bi = k;
    const cur = open[bi];
    open[bi] = open[open.length - 1];
    open.pop();
    if (cur === goal) break;
    if (closed[cur]) continue;
    closed[cur] = 1;
    const ci = cur % NX;
    const cj = Math.floor(cur / NX);
    for (const [di, dj, w] of DIRS) {
      const ni = ci + di;
      const nj = cj + dj;
      if (!free(ni, nj)) continue;
      if (di && dj && (!free(ci + di, cj) || !free(ci, cj + dj))) continue; // no corner cutting
      const nc = nj * NX + ni;
      const ng = g[cur] + w;
      if (ng < g[nc]) {
        g[nc] = ng;
        came[nc] = cur;
        f[nc] = ng + h(nc);
        open.push(nc);
      }
    }
  }
  const cells = [];
  for (let c = goal; c !== -1; c = came[c]) {
    cells.push(toWorld(c % NX, Math.floor(c / NX)));
    if (c === start) break;
  }
  cells.reverse();
  if (!cells.length || came[goal] === -1) return [from, to];
  // String pull from the true endpoints.
  const pts = [from, ...cells.slice(1, -1), to];
  const out = [pts[0]];
  let anchor = 0;
  for (let k = 2; k < pts.length; k++) {
    if (!los(pts[anchor], pts[k])) {
      out.push(pts[k - 1]);
      anchor = k - 1;
    }
  }
  out.push(pts[pts.length - 1]);
  return out;
}

export const pathLength = (pts) => pts.reduce((s, p, k) => (k ? s + Math.hypot(p[0] - pts[k - 1][0], p[1] - pts[k - 1][1]) : 0), 0);
