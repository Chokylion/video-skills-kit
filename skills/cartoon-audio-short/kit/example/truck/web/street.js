// The street of the v4 proof scene: a Thai shophouse street at 4 a.m. / dawn, built from the geometry kit and the prop
// library (thick walls with real openings, roll shutters, awnings, window frames with glass, lamp posts, power poles with
// cables, bins and bags). Rules kept: nothing coplanar (>= 3 cm apart), no thin slab ends showing, static pieces baked
// into one Batch, glowing / glass / moving pieces left as their own meshes.
import * as THREE from './lib/three.module.js';
import * as G from './geo.js';
import { PROPS as PR } from './props.js';
import { board, signDraw } from './boards.js';
import { Batch, bake, contact, lightPool, addVeg } from './build.js';
import { LAMP_POSTS, LAMP_H, LAMP_REACH, WK } from './layout.js';

const hash = (n) => { const x = Math.sin(n * 127.1 + 311.7) * 43758.5453; return x - Math.floor(x); };
const WALLS = ['#e8d9b8', '#cfe0d4', '#e6c8b4', '#d6d4e6', '#e9e2cc', '#c9dce6', '#e4cfc0'];
const SHUT = ['#9aa3ad', '#7f8c99', '#a9a39a', '#8e99a6'], AWN = ['#c8473a', '#2f7a66', '#d09a2e', '#3f66a8'];
const SIGNS = ['NOODLES', 'LAUNDRY', 'TEA & TOAST', 'HARDWARE', 'TAILOR', 'PHARMACY', 'BOOKS', 'REPAIRS', 'RICE SHOP', 'FLOWERS'];

export function buildStreet(K) {
  const { toon, add, P, emissive: E, metal, glass } = K, g = new THREE.Group(), bat = new Batch(), U = { lit: [], shutters: [], bins: [] };
  const use = (name, o) => (PR[name] ? PR[name](K, o) : new THREE.Group());
  const put = (obj, x, y, z, ry = 0, parent = g) => { obj.position.set(x, y, z); obj.rotation.y = ry; parent.add(obj); return obj; };
  const M4 = (x, y, z, ry = 0) => new THREE.Matrix4().compose(new THREE.Vector3(x, y, z), new THREE.Quaternion().setFromEuler(new THREE.Euler(0, ry, 0)), new THREE.Vector3(1, 1, 1));
  // ---- road + sidewalks ----
  const asphalt = toon({ map: P.ctex('v4asphalt', 1024, 1024, (c, r) => { c.fillStyle = '#4b4d57'; c.fillRect(0, 0, 1024, 1024);
    for (let i = 0; i < 2600; i++) { const v = 60 + r() * 60; c.fillStyle = `rgba(${v},${v},${v + 8},${0.1 + r() * 0.2})`; c.fillRect(r() * 1024, r() * 1024, 2 + r() * 3, 2 + r() * 3); }
    for (let i = 0; i < 9; i++) { c.strokeStyle = 'rgba(30,30,38,0.35)'; c.lineWidth = 2 + r() * 3; c.beginPath(); let x = r() * 1024, y = r() * 1024; c.moveTo(x, y); for (let k = 0; k < 5; k++) { x += (r() - 0.5) * 220; y += (r() - 0.5) * 220; c.lineTo(x, y); } c.stroke(); } }) });
  const paver = toon({ map: P.ctex('v4paver', 1024, 1024, (c, r) => { c.fillStyle = '#b9b2a6'; c.fillRect(0, 0, 1024, 1024);
    for (let y = 0; y < 8; y++) for (let x = 0; x < 8; x++) { const v = 168 + r() * 26; c.fillStyle = `rgb(${v},${v - 5},${v - 14})`; c.fillRect(x * 128 + 3, y * 128 + 3, 122, 122); } c.strokeStyle = 'rgba(70,64,58,0.5)'; c.lineWidth = 3;
    for (let k = 0; k <= 8; k++) { c.beginPath(); c.moveTo(k * 128, 0); c.lineTo(k * 128, 1024); c.moveTo(0, k * 128); c.lineTo(1024, k * 128); c.stroke(); } }) });
  const road = new THREE.PlaneGeometry(9, 76).rotateX(-Math.PI / 2); G.uvWorld(road, 3); bat.add(road, asphalt, M4(0, 0, -11));
  const paint = toon({ color: '#a9a696' }); for (let z = -44; z < 26; z += 6) bat.add(G.rbox(0.1, 0.012, 2.0, 0.005, 1), paint, M4(0.15, 0.012, z));   // centre-line dashes, 1 cm proud
  for (const s of [-1, 1]) { bat.add(G.uvWorld(G.rbox(2.6, 0.2, 76, 0.03), 2.2), paver, M4(s * 5.75, 0.07, -11));
    bat.add(G.rbox(0.3, 0.22, 76, 0.05), toon({ color: '#8f8a84' }), M4(s * 4.42, 0.08, -11)); }
  // ---- shophouses ----
  const H = 9.6, dark = toon({ color: '#1b1d28' }), trim = toon({ color: '#f1ece0' }), frameM = toon({ color: '#4a4f5c' });
  const condenser = (parent, x, y, z) => { const c = new THREE.Group(); add(G.rbox(0.8, 0.56, 0.3, 0.03), toon({ color: '#d9dde2' }), 0, 0, 0, c); add(G.cyl(0.2, 0.03, { seg: 14 }).rotateX(Math.PI / 2), frameM, -0.12, 0, 0.14, c);
    add(G.rbox(0.9, 0.04, 0.36, 0.01, 1), frameM, 0, -0.3, -0.02, c); c.position.set(x, y, z); parent.add(c); return c; };
  // Every unit: [x, z, ry, near]. Two rows along the street, then a cross row at each end. STAGE RULE (stage.mjs): close every
  // axis a lens looks along. Without the cross rows the lens looked down an open road to an empty horizon (orbit, close-up, dawn).
  const units = []; for (const s of [1, -1]) for (let z0 = -34; z0 <= 18; z0 += 4) units.push([s * 7.05, z0, s > 0 ? -Math.PI / 2 : Math.PI / 2, Math.abs(z0 - 4) < 13]);
  for (let x = -10; x <= 10; x += 4) units.push([x, -38.6, 0, false], [x, 22.6, Math.PI, false]);
  const far = new Batch();   // the cross rows and the far layer: built without shadows (a 10 m row at the street's end would shade the whole road at sunrise)
  units.forEach(([ux, uz, ury, near], n) => {
    const u = new THREE.Group(), wallM = toon({ color: WALLS[n % WALLS.length] }), lit = hash(n * 3.1) < 0.3;
    put(u, ux, 0, uz, ury);
    const wins = [[-0.95, 4.2], [0.95, 4.2], [-0.95, 7.2], [0.95, 7.2]];
    add(G.wall(4.0, H, 0.18, [{ x: 0, y: 0, w: 3.1, h: 2.86 }, ...wins.map(([x, y]) => ({ x, y, w: 1.1, h: 1.3 }))], 2), wallM, 0, 0, -0.09, u);
    add(G.rbox(3.9, H - 0.2, 0.06, 0.01, 1), dark, 0, H / 2, -0.62, u);                                    // the dark inside behind every opening
    add(G.rbox(0.36, H, 0.3, 0.035), trim, -2.0, H / 2, 0.05, u); add(G.rbox(4.0, 0.22, 0.34, 0.03), trim, 0, 3.32, 0.06, u); add(G.rbox(4.1, 0.3, 0.46, 0.04), trim, 0, H - 0.05, 0.1, u);
    add(G.tube([[1.72, H - 0.4, 0.12], [1.72, 0.3, 0.12]], 0.05, { seg: 8 }), frameM, 0, 0, 0, u);          // drain pipe
    if (near) {
      const open = n === 3 ? 0.55 : 0, sh = use('shutter', { w: 3.06, h: 2.84, open, color: SHUT[n % 4] }); put(sh, 0, 0, -0.1, 0, u); U.shutters.push(sh);
      if (open) { const inside = add(new THREE.PlaneGeometry(3.0, 2.8), E('#ffd89a', 1.5, { glow: 0.4 }), 0, 1.42, -0.5, u, { cast: false }); inside.userData.ndSkip = true; U.lit.push(inside); }
      for (const [x, y] of wins) { put(use('windowFrame', { w: 1.12, h: 1.32 }), x, y + 0.65, -0.02, 0, u);   // 1 cm wider than the opening and 4 cm proud of its reveal (flush frames drew dashed ink)
        if (hash(n * 7.7 + x + y) < 0.28) { const p = add(new THREE.PlaneGeometry(1.04, 1.24), E('#ffd89a', 1.45, { glow: 0.35 }), x, y + 0.65, -0.3, u, { cast: false }); p.userData.ndSkip = true; U.lit.push(p); } }
      if (n % 2 === 0) put(use('awning', { w: 3.4, color: AWN[n % 4] }), 0, 2.96, 0.14, 0, u);
      add(G.rbox(2.8, 0.66, 0.08, 0.02), frameM, 0, 3.72, 0.1, u);
      const sg = board(u, 2.6, 0.5, 200, signDraw({ bg: ['#f4ead2', '#243a5a', '#7a2e2a', '#e9f0e4'][n % 4], fg: ['#2a2a34', '#f4ead2', '#f6e7c8', '#27402f'][n % 4] }), { x: 0, y: 3.72, z: 0.16, k: lit ? 1.25 : 1.0, glow: lit }); sg.set({ text: SIGNS[n % SIGNS.length] });
      if (n % 3 === 1) { add(G.rbox(3.5, 0.12, 0.95, 0.03), trim, 0, 4.0, 0.56, u); put(use('railing', { len: 3.4 }), 0, 4.06, 0.96, 0, u); }
      condenser(u, 1.35, 6.3, 0.26); if (n % 2) condenser(u, -1.4, 3.75 + 5.2, 0.26);
    } else {   // far units: the same wall, a plain rounded shutter panel, a few lit panes
      add(G.rbox(3.06, 2.84, 0.1, 0.02), toon({ color: SHUT[n % 4] }), 0, 1.42, -0.16, u);
      for (const [x, y] of wins) if (hash(n * 7.7 + x + y) < 0.22) { const p = add(new THREE.PlaneGeometry(1.04, 1.24), E('#ffd89a', 1.45, { glow: 0.3 }), x, y + 0.65, -0.3, u, { cast: false }); p.userData.ndSkip = true; U.lit.push(p); }
    }
    bake(n < 28 ? bat : far, u);
  });
  for (const z of [-36.7, 20.7]) bat.add(G.uvWorld(G.rbox(24, 0.2, 2.8, 0.03), 2.2), paver, M4(0, 0.1, z));   // the cross sidewalks: the road ends in a T (3 cm over the long sidewalks)
  // ---- far layer: taller blocks behind every row (own batch, no shadows), and dark ground under the whole block, so a
  // lens that rises or turns still finds a city and the plan has no hole ----
  const skyM = [0, 1, 2].map((k) => toon({ map: P.ctex('v4sky' + k, 512, 512, (c, r) => { c.fillStyle = ['#59607e', '#4c5574', '#666a86'][k]; c.fillRect(0, 0, 512, 512);
    for (let y = 0; y < 4; y++) for (let x = 0; x < 6; x++) { c.fillStyle = r() < 0.14 ? '#f2d79a' : 'rgba(22,26,44,0.55)'; c.fillRect(22 + x * 85, 30 + y * 128, 44, 62); } }) }));
  const tower = (x, z, w, h, k) => far.add(G.rbox(w, h, 8, 0.08, 2, 12), skyM[k % 3], M4(x, h / 2, z));
  let tk = 0; for (const s of [1, -1]) for (let z = -42; z <= 26; z += 11.5, tk++) tower(s * (16 + 5 * hash(tk * 2.3)), z + 3 * hash(tk * 5.1), 8 + 3 * hash(tk), 12 + 6 * hash(tk * 1.7), tk);
  for (const [z, s] of [[-47, 1], [31, -1]]) for (let x = -15; x <= 15; x += 10, tk++) tower(x + 2 * hash(tk * 3.3), z - s * 4 * hash(tk * 1.3), 8.5 + 2 * hash(tk), 11 + 5 * hash(tk * 2.9), tk);   // low enough to leave the sky over the street's end (the dawn shot lives on it)
  far.add(new THREE.PlaneGeometry(130, 140).rotateX(-Math.PI / 2), toon({ color: '#3c3e48' }), M4(0, -0.03, -8));
  far.build(g, { cast: false });
  // ---- street furniture ----
  U.posts = LAMP_POSTS.map(([x, z, s]) => { const p = use('lampPost', { h: LAMP_H, reach: LAMP_REACH }); put(p, x, 0.17, z, s > 0 ? -Math.PI / 2 : Math.PI / 2); bake(bat, p);
    lightPool(g, x - s * LAMP_REACH, 0.01, z, 3.4, '#ffcf8a', 0.3); return p; });
  const poles = [-22, -6, 10].map((z) => put(use('powerPole', {}), 6.2, 0.17, z, -Math.PI / 2)); const cab = toon({ color: '#22232b' });
  for (let i = 0; i < poles.length - 1; i++) { poles[i].updateMatrixWorld(true); poles[i + 1].updateMatrixWorld(true);
    const A = poles[i].userData.tips || [[0, 7.6, 0]], B = poles[i + 1].userData.tips || [[0, 7.6, 0]];
    A.forEach((t, k) => { const a = poles[i].localToWorld(new THREE.Vector3(...t)), b = poles[i + 1].localToWorld(new THREE.Vector3(...(B[k] || B[0]))); const c = add(G.cable([a.x, a.y, a.z], [b.x, b.y, b.z], 0.55 + 0.1 * k, 0.016), cab, 0, 0, 0, g); c.castShadow = false; }); }
  poles.forEach((p) => bake(bat, p));
  for (const [i, [x, z, ry, col]] of [[3.55, 5.9, 0.3, '#2f8f55'], [3.75, 6.75, -0.2, '#2f6fa8'], [-3.7, 9.4, 1.9, '#2f8f55']].entries()) { const b = use('wheelieBin', { color: col }); put(b, x, 0, z, ry); U.bins.push(b); if (i > 0) bake(bat, b, { still: true }); }
  bake(bat, put(use('trashBags', { n: 5, seed: 3 }), 3.3, 0, 7.7, 0.4)); bake(bat, put(use('trashBags', { n: 3, seed: 8 }), -3.5, 0, 10.6, 1.2));
  bake(bat, put(use('cone', {}), 2.5, 0, 8.6)); bake(bat, put(use('cone', {}), -2.4, 0, 6.9));
  bake(bat, put(use('crate', {}), 5.4, 0.17, 1.2, 0.2)); bake(bat, put(use('crate', {}), 5.45, 0.47, 1.25, -0.3)); bake(bat, put(use('bench', {}), -5.9, 0.17, 3.2, Math.PI / 2));
  bake(bat, put(use('planter', {}), 5.6, 0.17, 9.2)); bake(bat, put(use('planter', {}), -5.6, 0.17, -1.5));
  bake(bat, put(use('car', { color: '#b8483c' }), -3.25, 0, -9, Math.PI), { still: true });
  // two small street trees (wind) on the west sidewalk
  const veg = new Batch(); addVeg(veg, 'round', -5.2, 0.17, 6.2, 4.6, 11, 1); addVeg(veg, 'tall', -5.3, 0.17, -11.5, 5.4, 23, 1); addVeg(veg, 'round', 5.3, 0.17, -20, 4.8, 31, 1);
  U.trees = new THREE.Group(); g.add(U.trees); veg.build(U.trees, { cast: true }); K.LIFE.wind(U.trees, { amp: 0.07, freq: 1.2, y0: 1.6, span: 3.5 });
  bat.build(g, { cast: true });
  // dust in the lamp beam over the worker, drifting leaves for the dawn shot
  U.dust = K.LIFE.particles(g, { kind: 'dust', box: [WK[0] - 2.2, 0.6, WK[2] - 2.4, WK[0] + 1.6, 4.4, WK[2] + 1.0], n: 70, size: 0.008, alpha: 0.26 });
  U.leaves = K.LIFE.particles(g, { kind: 'leaves', box: [-6, 0.2, -6, 5, 4.5, 10], n: 12, color: '#b9772a', alpha: 0.9, size: 0.035 });
  return { g, U };
}
