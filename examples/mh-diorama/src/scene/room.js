import * as THREE from 'three';
import { mat } from '../core/materials.js';
import { C } from '../core/palette.js';
import { addBox, addCylinder } from '../core/geometry.js';
import { SLAB, SLAB_D, SLAB_CZ, LAYOUT } from '../config.js';

/**
 * The Wafersort room on one slab. Everything static lands in `group` (merged
 * later); anything that changes at run time (stack lights, screens) is tagged
 * userData.dynamic and returned in `dyn`. `slots` are the world points where
 * a lot rests at each station.
 */
const V = (x, y, z) => new THREE.Vector3(x, y, z);
const dynamic = (m) => ((m.userData.dynamic = true), m);

function box(g, w, h, d, m, x, y, z, o = {}) {
  return addBox(g, w, h, d, m, x, y, z, { chamfer: o.chamfer ?? Math.min(w, h, d) * 0.12, ...o });
}

/** Canvas-texture sign. Unlit so the lettering survives the palette snap. */
function sign(g, text, w, h, x, y, z, rotY = 0, o = {}) {
  const pxW = Math.round(w * 220);
  const pxH = Math.round(h * 220);
  const c = document.createElement('canvas');
  c.width = pxW;
  c.height = pxH;
  const ctx = c.getContext('2d');
  ctx.fillStyle = o.bg ?? C.blue;
  ctx.fillRect(0, 0, pxW, pxH);
  ctx.fillStyle = o.fg ?? C.white;
  ctx.font = `800 ${Math.round(pxH * (o.size ?? 0.58))}px "Leelawadee UI","Noto Sans Thai",Tahoma,sans-serif`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(text, pxW / 2, pxH * 0.54);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;
  const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ map: tex }));
  m.position.set(x, y, z);
  m.rotation.y = rotY;
  g.add(m);
  return m;
}

/** Floor: tiles, yellow aisle tape and hatched machine zones, painted once. */
function floorTexture() {
  const W = SLAB.hx * 2;
  const D = SLAB_D;
  const S = 110; // px per metre
  const c = document.createElement('canvas');
  c.width = Math.round(W * S);
  c.height = Math.round(D * S);
  const ctx = c.getContext('2d');
  const X = (x) => (x + SLAB.hx) * S;
  const Z = (z) => (z + SLAB.hz) * S;
  ctx.fillStyle = C.n1;
  ctx.fillRect(0, 0, c.width, c.height);
  // 0.6 m raised-floor tiles.
  ctx.strokeStyle = C.n2;
  ctx.lineWidth = 3;
  for (let x = -SLAB.hx; x <= SLAB.hx; x += 0.6) {
    ctx.beginPath();
    ctx.moveTo(X(x), 0);
    ctx.lineTo(X(x), c.height);
    ctx.stroke();
  }
  for (let z = -SLAB.hz; z <= SLAB.zf; z += 0.6) {
    ctx.beginPath();
    ctx.moveTo(0, Z(z));
    ctx.lineTo(c.width, Z(z));
    ctx.stroke();
  }
  // Perforated tiles in front of the testers.
  ctx.fillStyle = C.n2;
  for (const t of LAYOUT.testers) {
    for (let i = 0; i < 6; i++)
      for (let j = 0; j < 4; j++) {
        ctx.beginPath();
        ctx.arc(X(t.x - 0.5 + i * 0.2), Z(-4.25 + j * 0.16), 3, 0, Math.PI * 2);
        ctx.fill();
      }
  }
  // Aisle tape.
  ctx.strokeStyle = C.tape;
  ctx.lineWidth = 0.07 * S;
  const rect = (x0, z0, x1, z1) => ctx.strokeRect(X(x0), Z(z0), X(x1) - X(x0), Z(z1) - Z(z0));
  rect(-4.6, -3.25, 9.15, -2.25 + 0.0); // tester aisle edge
  rect(-2.4, 0.0, 5.4, 2.05); // MH station zone
  rect(5.8, 1.15, 9.15, 3.7); // QA zone
  rect(-6.3, -2.8, -3.2, 0.25); // Ricmar zone
  // Hatched keep-clear under the pass box.
  ctx.save();
  ctx.beginPath();
  ctx.rect(X(-7.0), Z(-5.3), 0.9 * S, 1.4 * S);
  ctx.clip();
  ctx.lineWidth = 0.06 * S;
  for (let k = -20; k < 20; k++) {
    ctx.beginPath();
    ctx.moveTo(X(-7.0) + k * 0.18 * S, Z(-5.3));
    ctx.lineTo(X(-7.0) + k * 0.18 * S + 1.4 * S, Z(-5.3) + 1.4 * S);
    ctx.stroke();
  }
  ctx.restore();
  // Station name stencilled on the floor.
  ctx.fillStyle = C.n3;
  ctx.font = `800 ${0.42 * S}px "Leelawadee UI",Tahoma,sans-serif`;
  ctx.textAlign = 'center';
  ctx.fillText('MH STATION', X(1.5), Z(2.0) - 0.16 * S);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.magFilter = THREE.LinearFilter;
  tex.anisotropy = 8;
  return tex;
}

/** Three-lamp stack light; returns setter for 'green' | 'amber' | 'red' | 'off'. */
function stackLight(g, x, y, z) {
  addCylinder(g, 0.022, 0.022, 0.25, mat(C.n6), x, y + 0.125, z, { segments: 8 });
  const cols = [C.green, C.amber, C.red];
  const keys = ['green', 'amber', 'red'];
  const off = cols.map((c) => mat(c, { rough: 0.5 }));
  const on = cols.map((c) => mat(ramp0(c), { emissive: c, emissiveIntensity: 1.4 }));
  const lamps = cols.map((c, i) => dynamic(addCylinder(g, 0.055, 0.055, 0.09, off[i], x, y + 0.3 + i * 0.095, z, { segments: 12 })));
  addCylinder(g, 0.05, 0.058, 0.025, mat(C.n7), x, y + 0.6, z, { segments: 12 });
  let cur = null;
  return (state) => {
    if (state === cur) return;
    cur = state;
    lamps.forEach((l, i) => (l.material = keys[i] === state ? on[i] : off[i]));
  };
}
// The lightest ramp step of a base colour (the lit lamp face).
function ramp0(hex) {
  const n = parseInt(hex.slice(1), 16);
  const c = [(n >> 16) & 255, (n >> 8) & 255, n & 255].map((v) => Math.round(v + (255 - v) * 0.55));
  return '#' + c.map((v) => v.toString(16).padStart(2, '0')).join('');
}

function screenMats() {
  return {
    off: mat(C.n8, { rough: 0.4 }),
    on: mat(C.screen, { emissive: C.screen, emissiveIntensity: 0.7 }),
    run: mat(C.green, { emissive: C.green, emissiveIntensity: 0.6 }),
  };
}

export function buildRoom(scene) {
  const group = new THREE.Group();
  scene.add(group);
  const L = LAYOUT;
  const dyn = { testers: [], ricmar: null, deskScreens: [] };
  const slots = {};

  // ---- slab + floor
  const W = SLAB.hx * 2;
  const D = SLAB_D;
  box(group, W, -SLAB.base, D, mat(C.n6), 0, SLAB.base / 2 - 0.001, SLAB_CZ, { chamfer: 0.04 });
  box(group, W + 0.06, 0.08, D + 0.06, mat(C.n7), 0, SLAB.base + 0.04, SLAB_CZ, { chamfer: 0.02 });
  const floor = new THREE.Mesh(new THREE.PlaneGeometry(W, D), new THREE.MeshStandardMaterial({ map: floorTexture(), roughness: 0.9 }));
  floor.rotation.x = -Math.PI / 2;
  floor.position.set(0, 0.001, SLAB_CZ);
  floor.receiveShadow = true;
  group.add(floor);

  // ---- back walls (cut-away diorama: only the two far sides)
  const wallM = mat(C.n0);
  const dadoM = mat(C.n2);
  const bandM = mat(C.blue);
  const WH = 2.7;
  box(group, W, WH, 0.18, wallM, 0, WH / 2, -SLAB.hz + 0.09, { chamfer: 0.02 });
  box(group, 0.18, WH, D, wallM, -SLAB.hx + 0.09, WH / 2, SLAB_CZ, { chamfer: 0.02 });
  box(group, W, 0.16, 0.2, dadoM, 0, 0.08, -SLAB.hz + 0.1, { chamfer: 0.01 });
  box(group, 0.2, 0.16, D, dadoM, -SLAB.hx + 0.1, 0.08, SLAB_CZ, { chamfer: 0.01 });
  box(group, W, 0.1, 0.2, bandM, 0, 2.2, -SLAB.hz + 0.1, { chamfer: 0.01 });
  box(group, 0.2, 0.1, D, bandM, -SLAB.hx + 0.1, 2.2, SLAB_CZ, { chamfer: 0.01 });
  // Wall caps.
  box(group, W, 0.06, 0.24, mat(C.n3), 0, WH + 0.03, -SLAB.hz + 0.09, { chamfer: 0.01 });
  box(group, 0.24, 0.06, D, mat(C.n3), -SLAB.hx + 0.09, WH + 0.03, SLAB_CZ, { chamfer: 0.01 });
  sign(group, 'WAFER SORT · ADTH', 2.6, 0.36, 1.6, 2.5 - 0.02, -SLAB.hz + 0.19, 0, { size: 0.55 });
  // Wall clock.
  addCylinder(group, 0.2, 0.2, 0.04, mat(C.n0), -5.6, 2.45, -SLAB.hz + 0.2, { rotation: [Math.PI / 2, 0, 0], segments: 20 });
  addCylinder(group, 0.17, 0.17, 0.045, mat(C.white), -5.6, 2.45, -SLAB.hz + 0.21, { rotation: [Math.PI / 2, 0, 0], segments: 20 });
  box(group, 0.02, 0.13, 0.01, mat(C.ink), -5.6, 2.49, -SLAB.hz + 0.24, { chamfer: 0 });
  box(group, 0.09, 0.02, 0.01, mat(C.ink), -5.56, 2.45, -SLAB.hz + 0.24, { chamfer: 0 });
  // 5S board on the left wall.
  box(group, 1.3, 0.8, 0.04, mat(C.n0), -5.6, 1.45, -SLAB.hz + 0.2, { chamfer: 0.01 });
  box(group, 1.22, 0.72, 0.03, mat(C.white), -5.6, 1.45, -SLAB.hz + 0.23, { chamfer: 0 });
  sign(group, '5S', 0.5, 0.2, -5.6, 1.7, -SLAB.hz + 0.25, 0, { size: 0.7 });
  for (let i = 0; i < 3; i++) box(group, 0.9 - i * 0.2, 0.06, 0.01, mat(C.n3), -5.6, 1.5 - i * 0.12, -SLAB.hz + 0.25, { chamfer: 0 });

  // ---- Die Bank: a half-height counter wall with the pass box; shelves behind.
  const db = L.dieBank;
  const dbM = mat(C.sky);
  box(group, 0.16, 1.05, db.z1 - db.z0, dbM, db.x1, 0.525, (db.z0 + db.z1) / 2, { chamfer: 0.02 });
  box(group, db.x1 - db.x0, 1.05, 0.16, dbM, (db.x0 + db.x1) / 2, 0.525, db.z1, { chamfer: 0.02 });
  box(group, 0.24, 0.05, db.z1 - db.z0 + 0.1, mat(C.n0), db.x1, 1.07, (db.z0 + db.z1) / 2, { chamfer: 0.01 });
  box(group, db.x1 - db.x0, 0.05, 0.24, mat(C.n0), (db.x0 + db.x1) / 2, 1.07, db.z1, { chamfer: 0.01 });
  // Glass-look posts above the counter.
  for (const z of [db.z0 + 0.1, db.z0 + 1.3, db.z1 - 1.3, db.z1]) box(group, 0.07, 1.5, 0.07, mat(C.n3), db.x1, 1.82, z, { chamfer: 0.01 });
  box(group, 0.08, 0.1, db.z1 - db.z0, mat(C.n3), db.x1, 2.55, (db.z0 + db.z1) / 2, { chamfer: 0.01 });
  sign(group, 'DIE BANK', 1.5, 0.3, db.x1 + 0.06, 2.3, (db.z0 + db.z1) / 2 + 0.4, Math.PI / 2, { size: 0.6 });
  // Shelves (pending lots sit here).
  slots.shelf = [];
  const shelfX = -9.1;
  for (const y of [0.55, 1.15]) {
    box(group, 0.56, 0.04, 3.2, mat(C.n4), shelfX, y, -4.6, { chamfer: 0.01 });
    for (let k = 0; k < 5; k++) slots.shelf.push(V(shelfX, y + 0.02, -5.8 + k * 0.6));
  }
  for (const z of [-6.2, -3.0]) box(group, 0.56, 1.5, 0.05, mat(C.n5), shelfX, 0.75, z, { chamfer: 0.01 });
  // Pass box: a stainless cube through the counter.
  const pb = L.passBox;
  box(group, 0.62, 0.5, 0.72, mat(C.steel, { rough: 0.45 }), pb.x, 1.22, pb.z, { chamfer: 0.04 });
  box(group, 0.03, 0.4, 0.6, mat(C.n3, { rough: 0.4 }), pb.x + 0.32, 1.22, pb.z, { chamfer: 0.01 });
  box(group, 0.03, 0.04, 0.2, mat(C.n6), pb.x + 0.345, 1.22, pb.z + 0.16, { chamfer: 0 });
  box(group, 0.5, 0.06, 0.6, mat(C.n0), pb.x, 0.97, pb.z, { chamfer: 0.01 });
  slots.passBox = V(pb.x + 0.05, 1.47 + 0.02, pb.z);

  // ---- Ricmar package-change machine
  const rc = L.ricmar;
  const rcx = (rc.x0 + rc.x1) / 2;
  const rcz = (rc.z0 + rc.z1) / 2;
  const rcw = rc.x1 - rc.x0;
  const rcd = rc.z1 - rc.z0;
  box(group, rcw, 0.85, rcd, mat(C.n0), rcx, 0.425, rcz, { chamfer: 0.05 });
  box(group, rcw + 0.04, 0.06, rcd + 0.04, mat(C.n4), rcx, 0.03, rcz, { chamfer: 0.01 });
  box(group, rcw * 0.92, 0.42, rcd * 0.9, mat(C.sky, { rough: 0.35 }), rcx, 1.06, rcz, { chamfer: 0.04 });
  box(group, rcw * 0.96, 0.05, rcd * 0.94, mat(C.n3), rcx, 1.29, rcz, { chamfer: 0.01 });
  box(group, 0.02, 0.5, rcd * 0.7, mat(C.blue), rc.x1 + 0.005, 0.5, rcz, { chamfer: 0 });
  // Control screen on an arm, toward the operator side.
  box(group, 0.05, 0.3, 0.05, mat(C.n5), rc.x1 - 0.05, 1.05, rc.z1 - 0.15, { chamfer: 0.01 });
  const rcScreen = dynamic(box(group, 0.05, 0.22, 0.3, mat(C.n8), rc.x1 + 0.02, 1.28, rc.z1 - 0.15, { chamfer: 0.01 }));
  const rcLight = stackLight(group, rc.x0 + 0.15, 1.3, rc.z0 + 0.15);
  sign(group, 'RICMAR', 0.8, 0.18, rc.x1 + 0.02, 0.68, rcz - 0.05, Math.PI / 2, { size: 0.62 });
  slots.ricmar = V(rcx + 0.15, 1.34, rcz);
  const sm = screenMats();
  dyn.ricmar = {
    set(state) {
      rcLight(state === 'run' ? 'green' : state === 'done' ? 'amber' : 'off');
      rcScreen.material = state === 'run' ? sm.run : state === 'done' ? sm.on : sm.off;
    },
  };

  // Ricmar input table: lots that passed Lot check wait here for the machine.
  const ri = L.ricmarIn;
  const rix = (ri.x0 + ri.x1) / 2;
  const riz = (ri.z0 + ri.z1) / 2;
  slots.ricmarIn = [];
  for (const y of [0.78, 0.34]) {
    box(group, ri.x1 - ri.x0, 0.04, ri.z1 - ri.z0, mat(C.n3), rix, y, riz, { chamfer: 0.01 });
    for (let k = 0; k < 3; k++) slots.ricmarIn.push(V(ri.x1 - 0.2 - k * 0.36, y + 0.02, riz));
  }
  for (const x of [ri.x0 + 0.03, ri.x1 - 0.03]) for (const z of [ri.z0 + 0.03, ri.z1 - 0.03]) box(group, 0.035, 0.8, 0.035, mat(C.n5), x, 0.4, z, { chamfer: 0 });

  // ---- WIP rack (wire shelving)
  const rk = L.rack;
  const rkx = (rk.x0 + rk.x1) / 2;
  const rkz = (rk.z0 + rk.z1) / 2;
  const postM = mat(C.n5, { rough: 0.5 });
  for (const x of [rk.x0 + 0.03, rk.x1 - 0.03]) for (const z of [rk.z0 + 0.03, rk.z1 - 0.03, rkz]) addCylinder(group, 0.022, 0.022, 1.85, postM, x, 0.925, z, { segments: 8 });
  slots.rack = [];
  for (const y of [0.42, 0.92, 1.42]) {
    box(group, rk.x1 - rk.x0, 0.035, rk.z1 - rk.z0, mat(C.n3, { rough: 0.5 }), rkx, y, rkz, { chamfer: 0.005 });
    for (let k = 0; k < 6; k++) box(group, 0.012, 0.012, rk.z1 - rk.z0, mat(C.n4), rk.x0 + 0.08 + k * 0.13, y + 0.025, rkz, { chamfer: 0 });
    for (let k = 0; k < 5; k++) slots.rack.push(V(rkx + 0.04, y + 0.02, rk.z0 + 0.42 + k * 0.69));
  }
  sign(group, 'WIP RACK', 0.9, 0.2, rk.x1 + 0.01, 1.95, rkz, Math.PI / 2, { size: 0.6 });

  // ---- N2 cabinet (open-frame doors so the lots read inside)
  const n2 = L.n2;
  const n2x = (n2.x0 + n2.x1) / 2;
  const n2z = (n2.z0 + n2.z1) / 2;
  const n2w = n2.x1 - n2.x0;
  const n2d = n2.z1 - n2.z0;
  const steel = mat(C.steel, { rough: 0.4 });
  box(group, n2w * 0.75, 1.9, n2d, steel, n2.x0 + n2w * 0.375, 0.95, n2z, { chamfer: 0.04 });
  box(group, n2w, 0.12, n2d, steel, n2x, 1.86, n2z, { chamfer: 0.03 });
  box(group, n2w, 0.12, n2d, steel, n2x, 0.06, n2z, { chamfer: 0.03 });
  box(group, n2w * 0.9, 1.6, n2d * 0.94, mat(C.n7), n2x - 0.03, 0.95, n2z, { chamfer: 0.01 });
  for (const z of [n2.z0 + 0.04, n2z, n2.z1 - 0.04]) box(group, 0.06, 1.8, 0.06, steel, n2.x1 - 0.03, 0.95, z, { chamfer: 0.01 });
  slots.n2 = [];
  for (const y of [0.42, 0.92, 1.42]) {
    box(group, n2w * 0.85, 0.03, n2d * 0.9, mat(C.n4), n2x, y, n2z, { chamfer: 0 });
    for (const dz of [-0.45, 0.45]) slots.n2.push(V(n2x + 0.05, y + 0.02, n2z + dz));
  }
  // N2 flow gauge.
  addCylinder(group, 0.06, 0.06, 0.03, mat(C.n0), n2.x1 + 0.01, 1.72, n2z, { rotation: [0, 0, Math.PI / 2], segments: 14 });
  addCylinder(group, 0.012, 0.012, 0.35, mat(C.blue), n2.x0 + 0.3, 2.1, n2z - 0.4, { segments: 6 });
  sign(group, 'N2', 0.4, 0.2, n2.x1 + 0.01, 2.04, n2z, Math.PI / 2, { size: 0.7 });

  // ---- MH station bench: three desks, PCs, printer, paperwork
  const b = L.bench;
  const bx = (b.x0 + b.x1) / 2;
  const bz = (b.z0 + b.z1) / 2;
  const topM = mat(C.desk);
  box(group, b.x1 - b.x0, 0.05, b.z1 - b.z0, topM, bx, 0.9, bz, { chamfer: 0.015 });
  box(group, b.x1 - b.x0 - 0.1, 0.5, 0.04, mat(C.n3), bx, 0.6, b.z1 - 0.05, { chamfer: 0.01 });
  for (const x of [b.x0 + 0.06, b.x1 - 0.06, -0.28, 1.27]) for (const z of [b.z0 + 0.06, b.z1 - 0.06]) box(group, 0.05, 0.88, 0.05, mat(C.n5), x, 0.44, z, { chamfer: 0.01 });
  slots.desk = [];
  for (const d of L.desks) {
    // Monitor on stand, facing the MH (-z).
    box(group, 0.2, 0.02, 0.14, mat(C.n7), d.x, 0.935, b.z1 - 0.18, { chamfer: 0.005 });
    box(group, 0.04, 0.24, 0.04, mat(C.n7), d.x, 1.05, b.z1 - 0.16, { chamfer: 0.005 });
    box(group, 0.56, 0.36, 0.04, mat(C.n8), d.x, 1.32, b.z1 - 0.2, { chamfer: 0.01 });
    const scr = dynamic(box(group, 0.5, 0.3, 0.01, mat(C.n8), d.x, 1.32, b.z1 - 0.225, { chamfer: 0 }));
    dyn.deskScreens.push(scr);
    // Keyboard, mouse, scanner, papers.
    box(group, 0.38, 0.02, 0.13, mat(C.n6), d.x - 0.05, 0.935, b.z0 + 0.2, { chamfer: 0.005 });
    box(group, 0.05, 0.02, 0.08, mat(C.n6), d.x + 0.22, 0.935, b.z0 + 0.2, { chamfer: 0.005 });
    box(group, 0.21, 0.01, 0.29, mat(C.white), d.x - 0.45, 0.93, bz, { rotation: [0, 0.12, 0], chamfer: 0 });
    box(group, 0.21, 0.01, 0.29, mat(C.n0), d.x - 0.43, 0.94, bz - 0.02, { rotation: [0, -0.08, 0], chamfer: 0 });
    slots.desk.push(V(d.x + 0.42, 0.95, bz - 0.05));
  }
  dyn.screenMats = sm;
  // Printer (setup sheet + ink map) at the right end.
  box(group, 0.46, 0.3, 0.4, mat(C.n0), b.x1 - 0.3, 1.075, bz, { chamfer: 0.04 });
  box(group, 0.4, 0.05, 0.3, mat(C.n6), b.x1 - 0.3, 1.24, bz, { chamfer: 0.01 });
  box(group, 0.28, 0.01, 0.2, mat(C.white), b.x1 - 0.3, 1.02, bz - 0.23, { rotation: [0.2, 0, 0], chamfer: 0 });
  // Stools.
  for (const d of L.desks) {
    addCylinder(group, 0.17, 0.17, 0.06, mat(C.blue), d.x + 0.5, 0.62, b.z0 - 0.35, { segments: 14 });
    addCylinder(group, 0.025, 0.025, 0.58, mat(C.n6), d.x + 0.5, 0.3, b.z0 - 0.35, { segments: 6 });
    addCylinder(group, 0.2, 0.2, 0.03, mat(C.n6), d.x + 0.5, 0.02, b.z0 - 0.35, { segments: 10 });
  }
  sign(group, 'MH', 0.42, 0.22, b.x0 - 0.02, 1.25, bz, -Math.PI / 2, { size: 0.7 });

  // ---- Visual inspection table: microscope + lamp
  const vi = L.visual;
  const vx = (vi.x0 + vi.x1) / 2;
  const vz = (vi.z0 + vi.z1) / 2;
  box(group, vi.x1 - vi.x0, 0.05, vi.z1 - vi.z0, mat(C.n0), vx, 0.9, vz, { chamfer: 0.015 });
  for (const x of [vi.x0 + 0.06, vi.x1 - 0.06]) for (const z of [vi.z0 + 0.06, vi.z1 - 0.06]) box(group, 0.05, 0.88, 0.05, mat(C.n5), x, 0.44, z, { chamfer: 0.01 });
  box(group, 0.3, 0.04, 0.3, mat(C.n7), vx - 0.25, 0.945, vz + 0.05, { chamfer: 0.01 });
  box(group, 0.06, 0.42, 0.06, mat(C.n7), vx - 0.25, 1.15, vz + 0.18, { chamfer: 0.01 });
  box(group, 0.12, 0.12, 0.26, mat(C.n0), vx - 0.25, 1.32, vz + 0.06, { rotation: [0.35, 0, 0], chamfer: 0.02 });
  for (const s of [-1, 1]) addCylinder(group, 0.022, 0.022, 0.12, mat(C.ink), vx - 0.25 + s * 0.035, 1.38, vz - 0.08, { rotation: [-0.7, 0, 0], segments: 8 });
  addCylinder(group, 0.12, 0.08, 0.06, mat(C.n0), vx + 0.45, 1.3, vz + 0.1, { segments: 14 });
  addCylinder(group, 0.015, 0.015, 0.38, mat(C.n5), vx + 0.45, 1.1, vz + 0.22, { segments: 6 });
  sign(group, 'VISUAL', 0.6, 0.16, vx, 0.72, vi.z0 - 0.01, Math.PI, { size: 0.62 });
  slots.visual = V(vx + 0.15, 0.95, vz - 0.05);

  // ---- QA counter
  const qa = L.qa;
  const qx = (qa.x0 + qa.x1) / 2;
  const qz = (qa.z0 + qa.z1) / 2;
  box(group, qa.x1 - qa.x0, 1.0, qa.z1 - qa.z0, mat(C.n0), qx, 0.5, qz, { chamfer: 0.04 });
  box(group, qa.x1 - qa.x0 + 0.08, 0.05, qa.z1 - qa.z0 + 0.08, mat(C.blue), qx, 1.03, qz, { chamfer: 0.015 });
  box(group, qa.x1 - qa.x0 - 0.3, 0.3, 0.02, mat(C.n2), qx, 0.6, qa.z0 - 0.005, { chamfer: 0 });
  sign(group, 'QA', 0.5, 0.26, qx - 0.8, 0.6, qa.z0 - 0.02, Math.PI, { size: 0.7 });
  box(group, 0.5, 0.32, 0.04, mat(C.n8), qx + 0.7, 1.25, qz + 0.15, { rotation: [0, 0.2, 0], chamfer: 0.01 });
  box(group, 0.05, 0.2, 0.05, mat(C.n7), qx + 0.7, 1.1, qz + 0.18, { chamfer: 0.01 });
  slots.qa = V(qx - 0.3, 1.07, qz - 0.15);

  // ---- Testers along the right back wall (SPEA-style cabinets + probers)
  L.testers.forEach((t, i) => {
    const g = new THREE.Group();
    g.position.set(t.x, 0, t.z);
    group.add(g);
    // Tester cabinet (back) and prober (front, lower).
    box(g, 1.4, 1.75, 0.55, mat(C.n1), 0, 0.875, -0.3, { chamfer: 0.05 });
    box(g, 1.42, 0.12, 0.57, mat(C.blue), 0, 1.5, -0.3, { chamfer: 0.02 });
    for (let k = 0; k < 5; k++) box(g, 1.1, 0.02, 0.01, mat(C.n3), 0, 0.5 + k * 0.12, -0.02, { chamfer: 0 });
    box(g, 1.3, 1.0, 0.65, mat(C.n0), 0, 0.5, 0.25, { chamfer: 0.05 });
    box(g, 1.32, 0.06, 0.67, mat(C.n4), 0, 1.02, 0.25, { chamfer: 0.015 });
    box(g, 0.5, 0.06, 0.4, mat(C.n6), -0.3, 1.06, 0.22, { chamfer: 0.01 });
    // Load port door + handle.
    box(g, 0.44, 0.36, 0.02, mat(C.n2), 0.3, 0.72, 0.585, { chamfer: 0.005 });
    box(g, 0.2, 0.025, 0.03, mat(C.n6), 0.3, 0.86, 0.6, { chamfer: 0 });
    box(g, 1.34, 0.06, 0.69, mat(C.n6), 0, 0.03, 0.25, { chamfer: 0.01 });
    // Monitor on an arm.
    box(g, 0.05, 0.4, 0.05, mat(C.n5), -0.62, 1.2, 0.45, { chamfer: 0.01 });
    box(g, 0.42, 0.3, 0.04, mat(C.n8), -0.55, 1.48, 0.52, { rotation: [0, 0.35, 0], chamfer: 0.01 });
    const scr = dynamic(box(g, 0.37, 0.25, 0.01, mat(C.n8), -0.545, 1.48, 0.545, { rotation: [0, 0.35, 0], chamfer: 0 }));
    const light = stackLight(g, 0.58, 1.75, -0.45);
    sign(g, `TESTER ${i + 1}`, 0.7, 0.16, -0.2, 1.42, 0.0, 0, { size: 0.6 });
    dyn.testers.push({
      set(state) {
        light(state === 'run' ? 'green' : state === 'done' ? 'amber' : state === 'reserved' ? 'amber' : 'off');
        scr.material = state === 'run' ? sm.run : state === 'done' || state === 'reserved' ? sm.on : sm.off;
      },
    });
  });
  slots.tester = L.testers.map((t) => V(t.x + 0.3, 1.1, t.z + 0.32));

  // Low front details so the open side doesn't read empty: trash bins, a cart.
  addCylinder(group, 0.18, 0.15, 0.45, mat(C.blue), 8.9, 0.225, 4.4, { segments: 14 });
  addCylinder(group, 0.18, 0.15, 0.45, mat(C.n4), 8.45, 0.225, 4.4, { segments: 14 });
  box(group, 0.9, 0.04, 0.55, mat(C.n3), -5.8, 0.78, 4.6, { chamfer: 0.01 });
  box(group, 0.9, 0.04, 0.55, mat(C.n3), -5.8, 0.28, 4.6, { chamfer: 0.01 });
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) {
    box(group, 0.03, 0.78, 0.03, mat(C.n5), -5.8 + sx * 0.42, 0.42, 4.6 + sz * 0.24, { chamfer: 0 });
    addCylinder(group, 0.05, 0.05, 0.03, mat(C.n8), -5.8 + sx * 0.42, 0.05, 4.6 + sz * 0.24, { rotation: [Math.PI / 2, 0, 0], segments: 10 });
  }

  return { group, dyn, slots };
}
