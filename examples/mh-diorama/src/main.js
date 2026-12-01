import * as THREE from 'three';
import { PixelPost } from './core/post.js';
import { createMaterials } from './core/materials.js';
import { createCamera, updateCamera } from './scene/camera.js';
import { createLighting } from './scene/lighting.js';
import { buildRoom } from './scene/room.js';
import { buildCast } from './scene/cast.js';
import { buildLotMesh } from './scene/lots.js';
import { mergeStatic, mergeSiblings } from './core/merge.js';
import { createSim } from './sim/sim.js';
import { createBubbles } from './ui/bubbles.js';
import { createPanel } from './ui/panel.js';
import { createLotTags } from './ui/lotTags.js';
import { SLAB, SLAB_CZ } from './config.js';
import { CAMERA } from './scene/camera.js';

/**
 * Wafersort MH simulation: a live pixel diorama of the lot flow, Die Bank →
 * MH station → Ricmar → rack → tester → N2 → Check Map → Visual/QA → Die
 * Bank. Click "+ เพิ่ม 1 ลอต" (or the Die Bank) and an idle MH goes to withdraw it.
 */
const canvas = document.getElementById('stage');
const renderer = new THREE.WebGLRenderer({ canvas, antialias: false, alpha: true });
renderer.setPixelRatio(1);
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFShadowMap;
renderer.outputColorSpace = THREE.LinearSRGBColorSpace;
renderer.toneMapping = THREE.NoToneMapping;

const scene = new THREE.Scene();
scene.background = null;

// Fit the slab bottom at all four corners and the wall tops on the back three.
const FIT = [];
for (const [x, z] of [[-SLAB.hx, -SLAB.hz], [SLAB.hx, -SLAB.hz], [SLAB.hx, SLAB.zf], [-SLAB.hx, SLAB.zf]]) {
  FIT.push(new THREE.Vector3(x, SLAB.base, z));
  if (x < 0 || z < 0) FIT.push(new THREE.Vector3(x, 2.75, z));
}
CAMERA.target.set(0, 0.2, SLAB_CZ);
const camera = createCamera(1.6, FIT);
// One target pixel per CSS pixel (1920×1080 on a full-HD screen), capped.
const post = new PixelPost(renderer, 1920, 1.0);
renderer.clippingPlanes = [
  new THREE.Plane(new THREE.Vector3(-1, 0, 0), SLAB.hx + 0.02),
  new THREE.Plane(new THREE.Vector3(1, 0, 0), SLAB.hx + 0.02),
  new THREE.Plane(new THREE.Vector3(0, 0, -1), SLAB.zf + 0.02),
  new THREE.Plane(new THREE.Vector3(0, 0, 1), SLAB.hz + 0.02),
];

createLighting(renderer, scene);
const mats = createMaterials();
const room = buildRoom(scene);
const cast = buildCast(scene, mats);
const merged = mergeStatic(room.group) + mergeSiblings(room.group) + [...cast.mh, cast.op, cast.qa, cast.clerk].reduce((n, p) => n + mergeSiblings(p.group), 0);

const sim = createSim({ cast, room, buildLotMesh, scene });
const bubbles = createBubbles(document.getElementById('bubbles'), sim.actors);
const lotTags = createLotTags(document.getElementById('tags'), sim);
const panel = createPanel(document.getElementById('panel'), sim, (lot, on) => lotTags.highlight(lot, on));

// ---- controls
let speed = 1;
let paused = false;
let lotType = 'RND';
const $ = (s) => document.querySelector(s);
const addBtn = $('#add');
function addLot() {
  const lot = sim.addLot(lotType === 'RND' ? undefined : lotType);
  if (!lot) {
    addBtn.classList.add('shake');
    setTimeout(() => addBtn.classList.remove('shake'), 400);
  }
  return lot;
}
addBtn.addEventListener('click', addLot);
document.querySelectorAll('[data-type]').forEach((b) =>
  b.addEventListener('click', () => {
    lotType = b.dataset.type;
    document.querySelectorAll('[data-type]').forEach((x) => x.classList.toggle('on', x === b));
  })
);
document.querySelectorAll('[data-speed]').forEach((b) =>
  b.addEventListener('click', () => {
    speed = +b.dataset.speed;
    document.querySelectorAll('[data-speed]').forEach((x) => x.classList.toggle('on', x === b));
  })
);
document.querySelectorAll('[data-px]').forEach((b) =>
  b.addEventListener('click', () => {
    post.renderScale = +b.dataset.px;
    resize();
    document.querySelectorAll('[data-px]').forEach((x) => x.classList.toggle('on', x === b));
  })
);
const playBtn = $('#play');
playBtn.addEventListener('click', () => {
  paused = !paused;
  playBtn.classList.toggle('paused', paused);
  playBtn.setAttribute('aria-label', paused ? 'เล่น' : 'หยุด');
});
$('#reset').addEventListener('click', () => sim.reset());
window.addEventListener('keydown', (e) => {
  if (e.target.closest?.('button')) return;
  if (e.code === 'Space') {
    e.preventDefault();
    playBtn.click();
  } else if (e.key === 'a' || e.key === 'A' || e.key === '+') addLot();
});

// Clicking the Die Bank (or its shelves) also adds a lot.
const ray = new THREE.Raycaster();
const ndc = new THREE.Vector2();
const floorPlane = new THREE.Plane(new THREE.Vector3(0, 1, 0), -1.0);
const hit = new THREE.Vector3();
function overDieBank(e) {
  const r = canvas.getBoundingClientRect();
  ndc.set(((e.clientX - r.left) / r.width) * 2 - 1, -((e.clientY - r.top) / r.height) * 2 + 1);
  ray.setFromCamera(ndc, camera);
  for (const y of [0.6, 1.2, 1.8]) {
    floorPlane.constant = -y;
    if (ray.ray.intersectPlane(floorPlane, hit) && hit.x < -6.7 && hit.x > -SLAB.hx && hit.z > -SLAB.hz && hit.z < -2.5) return true;
  }
  return false;
}
canvas.addEventListener('pointermove', (e) => {
  const over = overDieBank(e);
  canvas.style.cursor = over ? 'pointer' : 'default';
  $('#hint').classList.toggle('show', over);
});
canvas.addEventListener('click', (e) => overDieBank(e) && addLot());

// ---- loop
function resize() {
  const rect = canvas.getBoundingClientRect();
  if (rect.width < 2 || rect.height < 2) return;
  updateCamera(camera, Math.max(0.3, rect.width / rect.height), FIT);
  post.setSize(rect.width, rect.height);
}
window.addEventListener('resize', resize);

let last = performance.now();
let frameNo = 0;
renderer.shadowMap.autoUpdate = false;
renderer.shadowMap.needsUpdate = true;
let realT = 0;
let uiT = 0;
function frame(dtReal) {
  realT += dtReal;
  if (!paused) {
    let simDt = dtReal * speed;
    while (simDt > 1e-6) {
      const h = Math.min(simDt, 1 / 30);
      sim.update(h);
      simDt -= h;
    }
  }
  sim.sync(realT, paused ? 0 : dtReal * speed);
  // Shadows refresh every other frame: people walk ~2 m/s, so a one-frame lag
  // is invisible, and the shadow pass is the most expensive part of a frame.
  renderer.shadowMap.needsUpdate = (frameNo++ & 1) === 0;
  post.render(scene, camera);
  lotTags.update(camera, canvas);
  bubbles.update(camera, canvas);
  uiT += dtReal;
  if (uiT > 0.08) {
    uiT = 0;
    panel.update();
  }
}
function tick(now) {
  const dt = Math.max(0, Math.min(0.1, (now - last) / 1000));
  last = now;
  frame(dt);
  requestAnimationFrame(tick);
}

resize();
frame(0);
panel.update();
requestAnimationFrame(tick);

window.__diorama = { THREE, scene, camera, renderer, post, cast, room, merged };
window.__sim = {
  sim,
  add: (type) => sim.addLot(type),
  /** Fast-forward the sim (fixed steps) and redraw; for QA. */
  advance(seconds) {
    for (let t = 0; t < seconds; t += 1 / 30) sim.update(1 / 30);
    for (let i = 0; i < 40; i++) sim.sync(realT, 1 / 30);
    renderer.shadowMap.needsUpdate = true;
    post.render(scene, camera);
    lotTags.update(camera, canvas);
  bubbles.update(camera, canvas);
    panel.update();
  },
  pause(v = true) {
    paused = v;
  },
};
window.__dioramaReady = true;
