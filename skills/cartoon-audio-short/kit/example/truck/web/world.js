// World of the v4 proof scene: STREET (origin) with the one truck rig, and the X-RAY stage at x 600.
// story.js worldAt(f) drives everything that moves; layout.js holds the shared positions.
import * as THREE from './lib/three.module.js';
import { buildTruck, buildXray } from './truck.js';
import { buildStreet } from './street.js';
import { board, ledDraw } from './boards.js';
import { PROPS } from './props.js';
import * as G from './geo.js';
import { XR } from './layout.js';

export const ground = 0;
export const clouds = true;
/** reflection probe per set (metal + glass): head height, between the truck's rear and the worker / over the hopper */
export const probe = (S) => Object.assign(S.set === 'xray' ? [XR[0] + 2.4, 1.8, 4.2] : [2.4, 1.7, 6.4], { key: S.set });
const W = {};

export function build(K) {
  const { toon, add, P, emissive: E } = K;
  W.street = buildStreet(K); K.scene.add(W.street.g);
  W.truck = buildTruck(K); W.street.g.add(W.truck.g);
  // every lamp of the truck feeds the glow pass in proportion to how bright the story makes it
  for (const m of [W.truck.cabBeacon, ...(W.truck.bodyBeacon || []), ...(W.truck.tail || []), ...(W.truck.rev || []), ...(W.truck.head || []), W.truck.estop, W.truck.estopCap]) if (m?.material) m.material.userData.glow = 0.55;
  // rubbish bags in the hopper: the blade flattens them (state: Wd.bags 0..1)
  W.bags = PROPS.trashBags(K, { n: 4, seed: 6 }); W.bags.position.set(0, 1.02, 3.42); W.truck.g.add(W.bags);
  // ---- X-ray stage ----
  const x = new THREE.Group(); x.position.set(XR[0], 0, XR[2]); K.scene.add(x); W.xg = x;
  const grid = toon({ map: P.ctex('v4grid', 1024, 1024, (c) => { c.fillStyle = '#141a44'; c.fillRect(0, 0, 1024, 1024); c.strokeStyle = 'rgba(110,150,255,0.5)'; c.lineWidth = 3;
    for (let k = 0; k <= 8; k++) { c.beginPath(); c.moveTo(k * 128, 0); c.lineTo(k * 128, 1024); c.moveTo(0, k * 128); c.lineTo(1024, k * 128); c.stroke(); } }) });
  // the floor is wide enough that it never ends inside the picture (stage.mjs "ground ends")
  const fl = new THREE.PlaneGeometry(320, 320).rotateX(-Math.PI / 2); G.uvWorld(fl, 4); add(fl, grid, 0, 0, 0, x, { cast: false });
  W.xr = buildXray(K); x.add(W.xr.g);
  W.xr.g.traverse((o) => { if (o.isMesh && o.material.isShaderMaterial) o.material.userData.glow = 0.45; });   // the X-ray shell glows a little
  // the force counter: a framed LED board floating over the hopper, turned to the lens arc
  const cg = new THREE.Group(); cg.position.set(-0.9, 3.85, 2.2); cg.rotation.y = 0.88; x.add(cg);
  add(G.rbox(2.3, 0.86, 0.12, 0.05), K.metal('#2a2f42', { reflect: 0.4 }), 0, 0, 0, cg, { cast: false });
  W.counter = board(cg, 2.05, 0.64, 220, ledDraw('#ffb03a', 'rgba(8,8,18,0.96)'), { z: 0.075, k: 1.9, glow: true }); W.counter.mat.userData.glow = 0.6;
}

export function state(S, f, K, Wd) {
  const st = S.set === 'street'; W.street.g.visible = st; W.xg.visible = S.set === 'xray';
  const T = Wd.truck || {}; W.truck.g.position.set(T.x ?? -0.4, 0, T.z ?? 0); W.truck.set(T);
  W.xr.set(Wd.xr || {});
  const bk = Wd.bags ?? 0; W.bags.visible = bk < 0.97; W.bags.scale.set(1.0, 1 - 0.85 * bk, 1 - 0.35 * bk); W.bags.position.set(0, 1.02 - 0.45 * bk, 3.42 - 0.5 * bk);
  W.counter.set(`${(Wd.count || 0).toFixed(1)} t`);
  const U = W.street.U, lit = Wd.lit ?? 1;
  const lid = U.bins[0]?.userData.parts?.lid; if (lid) lid.rotation.x = -(Wd.binLid || 0) * 1.25;
  U.dust.visible = lit > 0.5; U.leaves.visible = lit < 0.5;
  for (const p of U.posts) { const b = p.userData.bulb; if (b) { b.material.color.set('#fff0d0').multiplyScalar(lit > 0.5 ? 2.6 : 0.9); } }
  for (const m of U.lit) m.visible = lit > 0.5 || m.userData.keep;
}
