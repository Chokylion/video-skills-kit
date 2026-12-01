import * as THREE from './lib/three.module.js';
import * as T from './toon.js';
import * as P from './paint.js';
// LOOK_V2: two-tone world, lit cards, contact shadows, ink v2, Neutral tone map + fitted grade (engine/shade.js)
import { TONE, CHAR, CARD_K, twoTone, cardShade, blobMaterial, blobTex, untone, NEUTRAL_GLSL, GRADE_GLSL, gradeUniforms, setGrade, INK_MASK_GLSL, INK_COMP_GLSL, inkUniforms, light2D, tier } from './shade.js';
import * as SC from './screens.js';
import { SHOTS, TOTAL, shotAt, camAt, dofAt, LIGHTS, lightFor, actorsAt, worldAt, fxAt, capsAt } from './story.js';

const W = 1080, H = 1920;
const canvas = document.getElementById('c');
const renderer = new THREE.WebGLRenderer({ canvas, antialias: false, preserveDrawingBuffer: true });
renderer.setPixelRatio(1); renderer.setSize(W, H, false);
renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFSoftShadowMap;
renderer.outputColorSpace = THREE.SRGBColorSpace;
renderer.toneMapping = THREE.NoToneMapping;

const scene = new THREE.Scene();
const camera = new THREE.PerspectiveCamera(40, W / H, 0.08, 1500);
const rx = (a) => a * Math.PI / 180;

// ---------- materials ----------
const grad = (() => { const d = new Uint8Array([90, 90, 90, 255, 255, 255, 255, 255]); const t = new THREE.DataTexture(d, 2, 1); t.minFilter = t.magFilter = THREE.NearestFilter; t.needsUpdate = true; return t; })();
const toon = (opts = {}) => { const { gradientMap, ...o } = opts; return twoTone(new THREE.MeshLambertMaterial(o)); }; // v2: soft two-tone (gradientMap ignored)
const texM = (c, rx_ = 1, ry_ = 1, color = '#ffffff') => toon({ map: P.tex(c, rx_, ry_), color });
const M = {};
const cm = (k, c, rx_ = 1, ry_ = 1, col) => (M[k] = texM(c, rx_, ry_, col));
const flat = (k, col) => (M[k] = toon({ color: col }));
const glow = (col) => new THREE.MeshBasicMaterial({ color: col, fog: false, toneMapped: false });

// ---------- ink / normal-depth contract ----------
const NOINK = 'noink'; // userData flag: never outlined (cards, fx, water handled specially)
const ndMat = new THREE.ShaderMaterial({
  vertexShader: `varying vec3 vN; varying float vD; void main(){ vN = normalize(normalMatrix*normal); vec4 mv = modelViewMatrix*vec4(position,1.); vD = -mv.z; gl_Position = projectionMatrix*mv; }`,
  fragmentShader: `varying vec3 vN; varying float vD; void main(){ vec3 n = normalize(vN); if(!gl_FrontFacing) n = -n; gl_FragColor = vec4(n*.5+.5, vD); }`,
  side: THREE.DoubleSide,
});
const cardNd = (map) => new THREE.ShaderMaterial({
  uniforms: { map: { value: map } },
  vertexShader: `varying vec2 vUv; varying float vD; void main(){ vUv=uv; vec4 mv = modelViewMatrix*vec4(position,1.); vD=-mv.z; gl_Position=projectionMatrix*mv; }`,
  fragmentShader: `uniform sampler2D map; varying vec2 vUv; varying float vD; void main(){ if(texture2D(map,vUv).a<.5) discard; gl_FragColor=vec4(0.,0.,0.,vD); }`,
  side: THREE.DoubleSide,
});
const waterNd = new THREE.ShaderMaterial({
  vertexShader: `varying float vD; void main(){ vec4 mv = modelViewMatrix*vec4(position,1.); vD=-mv.z; gl_Position=projectionMatrix*mv; }`,
  fragmentShader: `varying float vD; void main(){ gl_FragColor=vec4(.5,1.,.5,vD); }`,
});

// ---------- helpers ----------
const add = (geo, mat, x = 0, y = 0, z = 0, parent = scene, opts = {}) => {
  const m = new THREE.Mesh(geo, mat); m.position.set(x, y, z); m.castShadow = opts.cast ?? true; m.receiveShadow = true; parent.add(m); return m;
};
const box = (w, h, d) => new THREE.BoxGeometry(w, h, d);
const uvScale = (geo, su, sv) => { const uv = geo.attributes.uv; for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) * su, uv.getY(i) * sv); return geo; };
/** box with world-scaled UVs per face (texel density 1 tile per `t` metres) */
const tbox = (w, h, d, t = 2) => {
  const g = box(w, h, d), uv = g.attributes.uv;
  const dims = [[d, h], [d, h], [w, d], [w, d], [w, h], [w, h]];
  for (let f = 0; f < 6; f++) for (let k = 0; k < 4; k++) { const i = f * 4 + k; uv.setXY(i, uv.getX(i) * dims[f][0] / t, uv.getY(i) * dims[f][1] / t); }
  return g;
};

// ---------- sky ----------
const skyU = { top: { value: new THREE.Color() }, hor: { value: new THREE.Color() }, sunDir: { value: new THREE.Vector3() }, sunCol: { value: new THREE.Color() }, sunSize: { value: 0 } };
const sky = new THREE.Mesh(new THREE.SphereGeometry(1200, 32, 16), new THREE.ShaderMaterial({
  uniforms: skyU, side: THREE.BackSide, depthWrite: false, fog: false,
  vertexShader: `varying vec3 vP; void main(){ vP = normalize(position); gl_Position = projectionMatrix*modelViewMatrix*vec4(position,1.); }`,
  fragmentShader: `uniform vec3 top, hor, sunDir, sunCol; uniform float sunSize; varying vec3 vP;
    void main(){ float h = clamp(vP.y,0.,1.); vec3 c = mix(hor, top, pow(h, .55)); if(vP.y<0.) c = hor;
      float s = dot(normalize(vP), normalize(sunDir)); c += sunCol * (smoothstep(1.-sunSize, 1.-sunSize*.6, s) + .35*pow(max(s,0.), 24.)*step(.001,sunSize));
      gl_FragColor = vec4(c,1.); }`,
}));
sky.userData.sky = true; scene.add(sky);

// ---------- lights ----------
const hemi = new THREE.HemisphereLight('#ffffff', '#ffffff', 1); scene.add(hemi);
const sun = new THREE.DirectionalLight('#ffffff', 2); sun.castShadow = true;
sun.shadow.mapSize.set(2048, 2048); sun.shadow.bias = -0.0006; sun.shadow.normalBias = 0.03; sun.shadow.radius = 2;
scene.add(sun); scene.add(sun.target);
scene.fog = new THREE.Fog('#ffffff', 40, 600);

// ---------- world ----------
// Seven interior sets, all built around the origin; only the active set is visible. Floor at y = 0.
const DECK = 0;
const pt = new THREE.PointLight('#ffffff', 0, 8, 1.6); pt.castShadow = false; scene.add(pt);
cm('tileFloor', P.tiles(20, [205, 10, 80], '#8a9096', 4), 1, 1); cm('tileWarm', P.tiles(27, [34, 22, 70], '#7a6a5a', 4), 1, 1);
cm('tileBath', P.tiles(28, [190, 18, 92], '#9aa6ae', 6), 1, 1); cm('tileCT', P.tiles(29, [210, 14, 72], '#556070', 4), 1, 1);
cm('wallCream', P.wall(21, 44, 40, 84)); cm('wallMint', P.wall(31, 160, 26, 80)); cm('wallBlue', P.wall(32, 212, 30, 74));
cm('wallNight', P.wall(33, 226, 26, 52)); cm('wallWard', P.wall(34, 190, 22, 84)); cm('wallDesk', P.wall(35, 30, 26, 58));
cm('wood', P.wood(26), 1, 1); cm('woodDark', P.wood(36, 22, 30), 1, 1); cm('curtainBlue', P.curtain(22, [196, 40, 64]), 1, 1);
cm('curtainNight', P.curtain(37, [232, 28, 40]), 1, 1); cm('cork', P.cork(23), 1, 1); cm('books', P.books(25), 1, 1);
flat('white', '#eef1f4'); flat('offwhite', '#e4e2da'); flat('steel', '#a9b2bc'); flat('steelDark', '#5d6670'); flat('alu', '#c9d0d6');
flat('ink', '#2a2630'); flat('blanket', '#7fa6cf'); flat('blanketWard', '#9cc9d8'); flat('pillow', '#f6f4ee'); flat('mattress', '#d9e6ee');
flat('blueStripe', '#3a7bd5'); flat('lampShade', '#f0d9a8'); flat('green', '#4f8a52'); flat('mug', '#f2efe8'); flat('laptop', '#7c8592');
flat('red', '#c0392b'); flat('door', '#8a6040'); flat('sink', '#f4f6f8'); flat('chair', '#5a6a8a');
M.glass = new THREE.MeshBasicMaterial({ color: '#cdeefa', transparent: true, opacity: 0.22, depthWrite: false, side: THREE.DoubleSide });
M.mirror = new THREE.MeshBasicMaterial({ color: '#dff4ff', transparent: true, opacity: 0.1, depthWrite: false });
const plane = (w, h, mat, x, y, z, ry = 0, parent, nd = true) => { const m = add(new THREE.PlaneGeometry(w, h), mat, x, y, z, parent, { cast: false }); m.rotation.y = ry; if (!nd) m.userData.ndSkip = true; return m; };
const canvasTex = (w, h) => { const c = document.createElement('canvas'); c.width = w; c.height = h; const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; return { c, g: c.getContext('2d'), t }; };
const screenMat = (S) => new THREE.MeshBasicMaterial({ map: S.t, fog: false, toneMapped: false });
const labelMat = (lines, o) => toon({ map: P.tex(P.label(lines, o)) });
/** room shell: floor, ceiling and walls that never cast shadows (the sun is the window key light) */
const room = (parent, x0, x1, z0, z1, h, floor, wallM, ceil = M.white, skip = {}) => {
  const w = x1 - x0, d = z1 - z0, cx = (x0 + x1) / 2, cz = (z0 + z1) / 2;
  add(tbox(w, 0.1, d, 1.2), floor, cx, -0.05, cz, parent, { cast: false });
  if (!skip.ceil) add(tbox(w, 0.1, d, 2), ceil, cx, h + 0.05, cz, parent, { cast: false });
  if (!skip.back) add(tbox(w, h, 0.1, 2.6), wallM, cx, h / 2, z0 - 0.05, parent, { cast: false });
  if (!skip.front) add(tbox(w, h, 0.1, 2.6), wallM, cx, h / 2, z1 + 0.05, parent, { cast: false });
  if (!skip.left) add(tbox(0.1, h, d, 2.6), wallM, x0 - 0.05, h / 2, cz, parent, { cast: false });
  if (!skip.right) add(tbox(0.1, h, d, 2.6), wallM, x1 + 0.05, h / 2, cz, parent, { cast: false });
};
const panelLight = (parent, x, y, z, w = 1.2, d = 0.5) => { add(tbox(w + 0.08, 0.05, d + 0.08, 1), M.alu, x, y, z, parent, { cast: false }); const m = add(box(w, 0.02, d), glow('#f4fbff'), x, y - 0.03, z, parent, { cast: false }); m.userData.ndSkip = true; };
const SETS = {}; const set = (k) => { const g = new THREE.Group(); g.visible = false; scene.add(g); SETS[k] = g; return g; };
const winView = { day: P.tex(P.windowView(false)), night: P.tex(P.windowView(true)) };
const windowOn = (parent, x, y, z, w, h, ry, night) => {
  const g = new THREE.Group(); g.position.set(x, y, z); g.rotation.y = ry; parent.add(g);
  const v = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ map: night ? winView.night : winView.day, fog: false, toneMapped: false })); v.position.z = 0.0; g.add(v);
  for (const [bw, bh, bx, by] of [[w + 0.16, 0.08, 0, h / 2], [w + 0.16, 0.1, 0, -h / 2], [0.08, h, -w / 2, 0], [0.08, h, w / 2, 0], [0.05, h, 0, 0], [w, 0.05, 0, 0.1]]) add(tbox(bw, bh, 0.1, 1), M.offwhite, bx, by, 0.05, g);
  add(tbox(w + 0.3, 0.05, 0.22, 1), M.offwhite, 0, -h / 2 - 0.06, 0.1, g);
  return g;
};

// ===== HALL: university corridor along -z, glass door at z = DOOR_Z =====
const hall = set('hall'), DOOR_Z = -6.3;
room(hall, -2, 2, -34, 6, 3.3, M.tileWarm, M.wallCream, M.white);
M.tileWarm.map.repeat.set(1, 1);
for (let z = 2; z > -34; z -= 4) windowOn(hall, -1.94, 1.75, z, 1.7, 1.4, Math.PI / 2, false);
for (let z = 0; z > -34; z -= 3) panelLight(hall, 0, 3.27, z);
for (let z = -1; z > -34; z -= 6) { // doors with room plates, cork boards between
  const d = add(tbox(1.0, 2.2, 0.06, 1), M.door, 1.96, 1.1, z, hall); d.rotation.y = Math.PI / 2;
  add(tbox(0.06, 0.06, 0.12, 1), M.alu, 1.9, 1.05, z - 0.35, hall);
  plane(0.42, 0.16, labelMat(['ห้อง ' + (301 + Math.round(-z / 6))], { w: 256, h: 96, font: 'bold 48px "Leelawadee UI", Tahoma, sans-serif' }), 1.92, 1.95, z + 0.75, -Math.PI / 2, hall);
  plane(1.5, 0.94, M.cork, 1.93, 1.55, z - 3, -Math.PI / 2, hall);
}
for (let z = 1; z > -34; z -= 8) { add(tbox(0.5, 0.45, 1.6, 1), M.woodDark, -1.7, 0.225, z, hall); } // benches
const doorG = new THREE.Group(); doorG.position.set(0, 0, DOOR_Z); hall.add(doorG);
for (const x of [-1.96, 0, 1.96]) add(tbox(0.1, 2.6, 0.12, 1), M.alu, x, 1.3, 0, doorG);
add(tbox(4, 0.12, 0.12, 1), M.alu, 0, 2.6, 0, doorG); add(tbox(4, 0.7, 0.1, 1), M.wallCream, 0, 2.95, 0, doorG);
for (const x of [-0.2, 0.2]) add(tbox(0.04, 0.5, 0.06, 1), M.steelDark, x, 1.1, 0.08, doorG);
const paneL = plane(1.86, 2.5, M.glass, -0.98, 1.3, 0, 0, doorG, false), paneR = plane(1.86, 2.5, M.glass, 0.98, 1.3, 0, 0, doorG, false);
const frost = new THREE.MeshBasicMaterial({ color: '#ffffff', transparent: true, opacity: 0.5, depthWrite: false });
const bandL = plane(1.86, 0.08, frost, -0.98, 1.5, 0.01, 0, doorG, false), bandR = plane(1.86, 0.08, frost, 0.98, 1.5, 0.01, 0, doorG, false);
const streaks = []; for (const x of [-1.3, -0.6, 0.6, 1.3]) { const st = plane(0.06, 1.1, frost, x, 1.4, 0.012, 0, doorG, false); st.rotation.z = 0.5; streaks.push(st); }
const pushT = plane(0.3, 0.12, new THREE.MeshBasicMaterial({ map: P.tex(P.label(['ผลัก  PUSH'], { w: 256, h: 96, bg: '#ffffff', font: 'bold 40px "Leelawadee UI", Tahoma, sans-serif', border: null })), transparent: true, opacity: 0.85 }), 0.5, 1.15, 0.013, 0, doorG, false);
// broken remnants around the right frame (shown after the hit)
const jag = new THREE.Group(); doorG.add(jag); jag.visible = false;
{ const r = P.rng(55); const tri = (pts) => { const sh = new THREE.Shape(); sh.moveTo(...pts[0]); for (const q of pts.slice(1)) sh.lineTo(...q); sh.closePath(); const m = new THREE.Mesh(new THREE.ShapeGeometry(sh), new THREE.MeshBasicMaterial({ color: '#d8f4ff', transparent: true, opacity: 0.45, side: THREE.DoubleSide, depthWrite: false })); m.userData.ndSkip = true; jag.add(m); };
  for (let i = 0; i < 9; i++) { const y = 0.1 + i * 0.28; tri([[0.05, y], [0.05, y + 0.3], [0.2 + r() * 0.35, y + 0.1 + r() * 0.15]]); tri([[1.91, y], [1.91, y + 0.3], [1.7 - r() * 0.35, y + 0.12 + r() * 0.1]]); }
  for (let i = 0; i < 6; i++) { const x = 0.1 + i * 0.3; tri([[x, 2.55], [x + 0.3, 2.55], [x + 0.1 + r() * 0.15, 2.2 - r() * 0.3]]); tri([[x, 0.05], [x + 0.3, 0.05], [x + 0.12, 0.25 + r() * 0.2]]); }
}
// shards on the floor beyond the door (after)
const floorShards = new THREE.Group(); hall.add(floorShards); floorShards.visible = false;
{ const r = P.rng(56); for (let i = 0; i < 70; i++) { const s = 0.04 + r() * 0.12, m = add(new THREE.CircleGeometry(s, 3), new THREE.MeshBasicMaterial({ color: '#e6f8ff', transparent: true, opacity: 0.8 }), 0.9 + (r() - 0.5) * 2.6, 0.012, DOOR_Z + (r() - 0.3) * 2.4, floorShards, { cast: false }); m.rotation.x = -Math.PI / 2; m.rotation.z = r() * 6; m.userData.ndSkip = true; } }

// ===== ER: gurney, curtain, surgical lamp =====
const er = set('er');
room(er, -3.5, 3.5, -3.5, 3.5, 3.2, M.tileFloor, M.wallMint, M.white);
M.tileFloor.map.repeat.set(1, 1);
for (const x of [-2.2, 0, 2.2]) plane(2.3, 2.5, M.curtainBlue, x, 1.4, -2.45, 0, er);
add(new THREE.CylinderGeometry(0.02, 0.02, 7, 6), M.alu, 0, 2.68, -2.45, er).rotation.z = Math.PI / 2;
const gurney = (parent, x, z, rot = 0, matTop = M.mattress) => {
  const g = new THREE.Group(); g.position.set(x, 0, z); g.rotation.y = rot; parent.add(g);
  add(tbox(2.0, 0.18, 0.86, 1), matTop, 0, 0.72, 0, g); add(tbox(2.05, 0.06, 0.9, 1), M.steel, 0, 0.6, 0, g);
  for (const sx of [-0.9, 0.9]) for (const sz of [-0.36, 0.36]) { add(tbox(0.05, 0.55, 0.05, 1), M.steelDark, sx, 0.31, sz, g); add(new THREE.SphereGeometry(0.06, 8, 6), M.ink, sx, 0.06, sz, g); }
  add(tbox(0.5, 0.12, 0.6, 1), M.pillow, -0.7, 0.86, 0, g);
  return g;
};
gurney(er, 0.2, -1.15);
const lampArm = new THREE.Group(); lampArm.position.set(-0.4, 3.2, -0.6); er.add(lampArm);
add(new THREE.CylinderGeometry(0.03, 0.03, 0.9, 8), M.steel, 0, -0.45, 0, lampArm);
const lampHead = add(new THREE.CylinderGeometry(0.42, 0.3, 0.16, 24), M.offwhite, 0, -0.95, 0, lampArm);
const lampFace = add(new THREE.CircleGeometry(0.3, 24), glow('#fffbe8'), 0, -1.035, 0, lampArm, { cast: false }); lampFace.rotation.x = Math.PI / 2; lampFace.userData.ndSkip = true;
const tray = new THREE.Group(); tray.position.set(-1.5, 0, -0.9); er.add(tray);
add(new THREE.CylinderGeometry(0.025, 0.025, 0.95, 6), M.steelDark, 0, 0.48, 0, tray); add(tbox(0.6, 0.03, 0.4, 1), M.steel, 0, 0.96, 0, tray);
for (let i = 0; i < 4; i++) add(tbox(0.16, 0.015, 0.03, 1), M.alu, -0.18 + i * 0.12, 0.985, 0.05 * (i % 2), tray);
add(tbox(1.1, 1.9, 0.5, 1), M.offwhite, 2.6, 0.95, -2.9, er); for (let i = 0; i < 3; i++) add(tbox(0.3, 0.2, 0.3, 1), [M.blueStripe, M.white, M.green][i], 2.3 + i * 0.32, 2.0, -2.9, er);
plane(1.4, 0.36, labelMat(['ห้องฉุกเฉิน'], { w: 512, h: 132, bg: '#c0392b', fg: '#ffffff', font: 'bold 72px "Leelawadee UI", Tahoma, sans-serif' }), -2.2, 2.75, -3.44, 0, er);
panelLight(er, 1.5, 3.17, 0.5); panelLight(er, -1.5, 3.17, 0.5);
add(new THREE.CylinderGeometry(0.02, 0.02, 1.9, 6), M.steel, 1.4, 0.95, -1.6, er); // IV stand
add(tbox(0.18, 0.28, 0.06, 1), new THREE.MeshToonMaterial({ gradientMap: grad, color: '#d9f0ff', transparent: true, opacity: 0.8 }), 1.4, 1.75, -1.6, er);

// ===== NIGHT: bedroom =====
const night = set('night');
room(night, -2.6, 2.6, -2.6, 2.6, 2.9, M.wood, M.wallNight, M.wallNight);
windowOn(night, 1.0, 1.6, -2.54, 1.3, 1.2, 0, true);
for (const x of [0.15, 1.85]) plane(0.55, 2.0, M.curtainNight, x, 1.55, -2.5, 0, night);
add(tbox(2.0, 0.42, 1.5, 1), M.woodDark, -0.6, 0.21, -1.7, night); add(tbox(1.95, 0.2, 1.45, 1), M.mattress, -0.6, 0.52, -1.7, night);
add(tbox(1.95, 0.08, 1.0, 1), M.blanket, -0.6, 0.66, -1.45, night); add(tbox(0.7, 0.16, 0.4, 1), M.pillow, -0.6, 0.7, -2.25, night);
add(tbox(2.0, 1.0, 0.08, 1), M.woodDark, -0.6, 0.5, -2.48, night);
const nlamp = new THREE.Group(); nlamp.position.set(0.95, 0, -2.1); night.add(nlamp);
add(tbox(0.5, 0.55, 0.45, 1), M.wood, 0, 0.275, 0, nlamp); add(new THREE.CylinderGeometry(0.04, 0.08, 0.32, 8), M.ink, 0, 0.71, 0, nlamp);
add(new THREE.CylinderGeometry(0.13, 0.22, 0.26, 16, 1, true), M.lampShade, 0, 0.96, 0, nlamp);
const bulb = add(new THREE.SphereGeometry(0.07, 10, 8), glow('#ffd690'), 0, 0.9, 0, nlamp, { cast: false }); bulb.userData.ndSkip = true;
add(tbox(0.12, 0.02, 0.08, 1), M.ink, 0.12, 0.56, 0.08, nlamp); // phone

// ===== CT room =====
const ct = set('ct');
room(ct, -3.2, 3.2, -3.2, 3.2, 3.0, M.tileCT, M.wallBlue, M.wallBlue);
{ const sh = new THREE.Shape(); sh.moveTo(-1.25, 0); sh.lineTo(1.25, 0); sh.lineTo(1.25, 2.1); sh.absarc(0, 2.1, 1.25, 0, Math.PI, false); sh.lineTo(-1.25, 0);
  const hole = new THREE.Path(); hole.absarc(0, 1.45, 0.62, 0, Math.PI * 2, true); sh.holes.push(hole);
  const gg = new THREE.ExtrudeGeometry(sh, { depth: 0.9, bevelEnabled: true, bevelSize: 0.05, bevelThickness: 0.05, curveSegments: 40 }); gg.translate(0, 0, -0.45);
  const gant = add(gg, M.offwhite, 0, 0, -1.2, ct);
  const ring = add(new THREE.TorusGeometry(0.95, 0.035, 8, 48), M.blueStripe, 0, 1.45, -0.72, ct, { cast: false });
  const ringIn = add(new THREE.TorusGeometry(0.63, 0.03, 8, 48), M.steelDark, 0, 1.45, -0.72, ct, { cast: false });
  const dot = add(new THREE.CircleGeometry(0.05, 12), glow('#5fff9a'), 0.75, 2.55, -0.69, ct, { cast: false }); dot.userData.ndSkip = true; }
add(tbox(0.6, 0.8, 1.6, 1), M.offwhite, 0, 0.4, 0.4, ct);
const couch = add(tbox(0.55, 0.08, 2.6, 1), M.mattress, 0, 0.88, 0.0, ct); couch.userData.z0 = 0.0;
add(tbox(0.9, 0.78, 0.6, 1), M.steelDark, 2.0, 0.39, 1.6, ct); // console desk
const ctS = canvasTex(600, 900), ctScreen = add(new THREE.PlaneGeometry(0.62, 0.93), screenMat(ctS), 2.0, 1.48, 1.62, ct, { cast: false });
add(tbox(0.7, 1.02, 0.05, 1), M.ink, 2.0, 1.48, 1.585, ct); add(tbox(0.06, 0.26, 0.06, 1), M.ink, 2.0, 0.9, 1.56, ct);
plane(1.6, 0.3, labelMat(['CT SCAN'], { w: 512, h: 96, bg: '#1d2e4a', fg: '#9fd7ff', font: 'bold 60px Consolas, monospace', border: null }), -1.6, 2.5, -3.14, 0, ct);
panelLight(ct, 0, 2.97, 0.8, 1.6, 0.6);
const warn = plane(0.6, 0.6, labelMat(['☢', 'X-RAY'], { w: 256, h: 256, bg: '#f2c230', fg: '#241726', font: 'bold 70px Arial, sans-serif' }), 3.14, 1.7, -1.0, -Math.PI / 2, ct);

// ===== WARD: bed with raised head, IV, heart monitor, chair =====
const ward = set('ward');
room(ward, -3, 3, -3, 3, 3.0, M.tileFloor, M.wallWard, M.white);
windowOn(ward, 1.6, 1.65, -2.94, 1.5, 1.3, 0, false);
add(tbox(1.1, 0.12, 2.1, 1), M.steel, 0, 0.55, -1.25, ward); add(tbox(1.05, 0.2, 2.05, 1), M.mattress, 0, 0.71, -1.25, ward);
add(tbox(1.15, 1.1, 0.08, 1), M.offwhite, 0, 0.75, -2.32, ward); add(tbox(0.8, 0.5, 0.18, 1), M.pillow, 0, 1.05, -2.15, ward);
const wardBlanket = add(tbox(1.08, 0.16, 1.4, 1), M.blanketWard, 0, 0.86, -0.85, ward);
for (const sx of [-0.5, 0.5]) for (const sz of [-2.2, -0.25]) add(tbox(0.05, 0.5, 0.05, 1), M.steelDark, sx, 0.25, sz, ward);
add(tbox(0.04, 0.22, 1.2, 1), M.alu, 0.58, 0.95, -1.1, ward);
add(new THREE.CylinderGeometry(0.02, 0.02, 1.9, 6), M.steel, -0.9, 0.95, -1.9, ward);
add(tbox(0.18, 0.28, 0.06, 1), new THREE.MeshToonMaterial({ gradientMap: grad, color: '#d9f0ff', transparent: true, opacity: 0.85 }), -0.9, 1.75, -1.9, ward);
const ecgS = canvasTex(400, 260), ecgScreen = add(new THREE.PlaneGeometry(0.5, 0.32), screenMat(ecgS), -1.25, 1.5, -2.86, ward, { cast: false });
add(tbox(0.58, 0.4, 0.08, 1), M.ink, -1.25, 1.5, -2.92, ward);
const chairG = new THREE.Group(); chairG.position.set(0.78, 0, 0.1); ward.add(chairG);
add(tbox(0.5, 0.06, 0.5, 1), M.chair, 0, 0.42, 0, chairG); add(tbox(0.5, 0.55, 0.05, 1), M.chair, 0, 0.72, -0.24, chairG);
for (const sx of [-0.22, 0.22]) for (const sz of [-0.22, 0.22]) add(tbox(0.04, 0.42, 0.04, 1), M.steelDark, sx, 0.21, sz, chairG);
add(tbox(0.5, 0.7, 0.45, 1), M.wood, -1.0, 0.35, -0.9, ward); // bedside cabinet
add(new THREE.CylinderGeometry(0.05, 0.05, 0.18, 10), M.white, -1.05, 0.8, -0.95, ward); // cup
{ const fl = add(new THREE.SphereGeometry(0.12, 10, 8), M.red, -0.85, 0.85, -0.85, ward); fl.scale.y = 0.8; add(new THREE.CylinderGeometry(0.06, 0.05, 0.14, 8), M.green, -0.85, 0.75, -0.85, ward); }
panelLight(ward, 0, 2.97, 0, 1.4, 0.5);

// ===== BATH: mirror (window into a mirrored room) =====
const bath = set('bath'), MZ = -1.4;
room(bath, -1.5, 1.5, -1.4, 1.6, 2.8, M.tileBath, M.tileBath, M.white, { back: true });
for (const [w, h, x, y] of [[3.0, 1.05, 0, 0.525], [3.0, 0.65, 0, 2.475], [1.05, 1.1, -0.975, 1.6], [1.05, 1.1, 0.975, 1.6]]) add(tbox(w, h, 0.1, 0.5), M.tileBath, x, y, MZ - 0.05, bath, { cast: false });
for (const [w, h, x, y] of [[1.0, 0.06, 0, 2.17], [1.0, 0.06, 0, 1.03], [0.06, 1.2, -0.47, 1.6], [0.06, 1.2, 0.47, 1.6]]) add(tbox(w, h, 0.06, 1), M.ink, x, y, MZ + 0.03, bath);
plane(0.9, 1.1, M.mirror, 0, 1.6, MZ, 0, bath, false);
const mStreak = plane(0.05, 0.8, new THREE.MeshBasicMaterial({ color: '#ffffff', transparent: true, opacity: 0.25, depthWrite: false }), -0.25, 1.7, MZ + 0.005, 0, bath, false); mStreak.rotation.z = 0.5;
// mirrored room behind (mirror image: z' = 2*MZ - z)
room(bath, -1.5, 1.5, 2 * MZ - 1.6, MZ, 2.8, M.tileBath, M.tileBath, M.white, { front: true });
add(tbox(0.7, 0.16, 0.5, 1), M.sink, 0, 0.85, MZ + 0.25, bath); add(new THREE.CylinderGeometry(0.03, 0.03, 0.18, 8), M.alu, 0, 1.0, MZ + 0.08, bath);
add(tbox(0.9, 0.05, 0.12, 1), glow('#f4fbff'), 0, 2.3, MZ + 0.06, bath).userData.ndSkip = true;
add(tbox(0.7, 0.16, 0.5, 1), M.sink, 0, 0.85, MZ - 0.25, bath); add(tbox(0.9, 0.05, 0.12, 1), glow('#f4fbff'), 0, 2.3, MZ - 0.06, bath).userData.ndSkip = true;
add(tbox(0.6, 0.9, 0.04, 1), M.curtainBlue, 1.1, 1.3, 2 * MZ - 1.2, bath); // towel seen in the mirror
add(new THREE.CylinderGeometry(0.02, 0.02, 0.7, 6), M.alu, 1.1, 1.78, 2 * MZ - 1.2, bath).rotation.z = Math.PI / 2;

// ===== DESK: night study, laptop + IE reveal =====
const desk = set('desk');
room(desk, -2.6, 2.6, -2.6, 2.6, 2.8, M.wood, M.wallDesk, M.wallDesk);
windowOn(desk, -1.4, 1.65, -2.54, 1.2, 1.1, 0, true);
add(tbox(1.7, 0.06, 0.85, 1), M.wood, 0, 0.78, -1.15, desk); for (const sx of [-0.8, 0.8]) for (const sz of [-1.5, -0.8]) add(tbox(0.05, 0.75, 0.05, 1), M.woodDark, sx, 0.375, sz, desk);
add(tbox(1.6, 0.05, 0.3, 1), M.woodDark, 0.6, 1.6, -2.45, desk); plane(1.5, 0.75, M.books, 0.6, 1.98, -2.44, 0, desk);
const lapG = new THREE.Group(); lapG.position.set(0, 0.81, -1.05); lapG.rotation.y = Math.PI; desk.add(lapG);
add(tbox(0.46, 0.022, 0.32, 1), M.laptop, 0, 0.011, 0, lapG);
const lid = new THREE.Group(); lid.position.set(0, 0.02, -0.15); lid.rotation.x = -0.25; lapG.add(lid);
add(tbox(0.46, 0.3, 0.015, 1), M.laptop, 0, 0.15, 0, lid);
const lapS = canvasTex(800, 500), lapScreen = add(new THREE.PlaneGeometry(0.42, 0.262), screenMat(lapS), 0, 0.152, 0.009, lid, { cast: false });
const logo = add(new THREE.CircleGeometry(0.03, 16), glow('#dfe8ff'), 0, 0.16, -0.009, lid, { cast: false }); logo.rotation.y = Math.PI; logo.userData.ndSkip = true;
const mugG = new THREE.Group(); mugG.position.set(-0.16, 0.81, -0.68); desk.add(mugG);
add(new THREE.CylinderGeometry(0.06, 0.055, 0.14, 16), M.mug, 0, 0.07, 0, mugG); const hdl = add(new THREE.TorusGeometry(0.035, 0.012, 6, 12), M.mug, 0.065, 0.075, 0, mugG); hdl.rotation.y = Math.PI / 2;
{ const t = new THREE.Mesh(new THREE.CylinderGeometry(0.0605, 0.0605, 0.08, 24, 1, true, -0.9, 1.8), toon({ map: P.tex(P.label(['IE'], { w: 256, h: 128, bg: '#f2efe8', fg: '#2f5fa8', font: 'bold 86px Arial Black, Arial', border: null })) })); t.position.y = 0.075; mugG.add(t); }
const plate = new THREE.Group(); plate.position.set(-0.4, 0.81, -0.78); plate.rotation.y = 0.12; desk.add(plate);
add(tbox(0.32, 0.03, 0.1, 1), M.woodDark, 0, 0.015, 0, plate);
const plateFace = add(new THREE.PlaneGeometry(0.32, 0.13), labelMat(['ภาควิชา', 'วิศวกรรมอุตสาหการ'], { w: 768, h: 312, bg: '#1f2433', fg: '#e6c068', font: 'bold 74px "Leelawadee UI", Tahoma, sans-serif', border: '#e6c068' }), 0, 0.09, 0.02, plate, { cast: false }); plateFace.rotation.x = -0.35;
add(tbox(0.32, 0.13, 0.02, 1), M.ink, 0, 0.09, 0.005, plate).rotation.x = -0.35;
for (let i = 0; i < 4; i++) add(tbox(0.3 - i * 0.02, 0.04, 0.22, 1), [M.red, M.blueStripe, M.green, M.offwhite][i], -0.62, 0.83 + i * 0.04, -1.3, desk);
add(tbox(0.21, 0.004, 0.3, 1), M.offwhite, 0.32, 0.812, -1.25, desk); // paper with notes
const deskChair = add(tbox(0.5, 0.9, 0.08, 1), M.chair, 0, 0.9, -1.95, desk);

const SET_LIST = Object.keys(SETS);

// ---------- cards (v2: lit by the scene, canvas size by distance, multiply contact pool + sun tail) ----------
const CM = 2.25; // card height in metres (design 600x1000 -> 2.25 m)
const cardGeo = new THREE.PlaneGeometry(CM * 0.6, CM); cardGeo.translate(0, CM / 2 - CM * 0.025, 0);
CARD_K.uPx.value = 1; // output is 1080x1920
class Card {
  constructor() {
    this.c = document.createElement('canvas'); this.c.width = this.c.height = 2; this.g = this.c.getContext('2d'); this.size = ''; this.t = null;
    this.lit = cardShade(new THREE.MeshLambertMaterial({ alphaTest: 0.5, side: THREE.DoubleSide }));
    this.basic = new THREE.MeshBasicMaterial({ transparent: true, alphaTest: 0.02, side: THREE.DoubleSide, fog: true });
    this.mesh = new THREE.Mesh(cardGeo, this.lit); this.nd = cardNd(null); this.mesh.userData.nd = this.nd; this.mesh.receiveShadow = true;
    this.depth = new THREE.MeshDepthMaterial({ depthPacking: THREE.RGBADepthPacking, alphaTest: 0.5 }); this.mesh.customDepthMaterial = this.depth;
    this.blob = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), blobMaterial(blobTex([0.62, 0.58, 0.58])));
    this.tail = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), blobMaterial(blobTex([0.42, 0.44, 0.62], 'tail')));
    for (const b of [this.blob, this.tail]) { b.userData.ndSkip = true; b.renderOrder = 1; scene.add(b); }
    scene.add(this.mesh); this.key = ''; this.mesh.visible = this.blob.visible = this.tail.visible = false;
  }
  setSize(w, h) {
    const k = w + 'x' + h; if (k === this.size) return; this.size = k; this.c.width = w; this.c.height = h; if (this.t) this.t.dispose();
    this.t = new THREE.CanvasTexture(this.c); this.t.colorSpace = THREE.SRGBColorSpace; this.t.anisotropy = 8;
    this.lit.map = this.basic.map = this.depth.map = this.t; this.nd.uniforms.map.value = this.t;
    this.lit.needsUpdate = this.basic.needsUpdate = this.depth.needsUpdate = true; this.key = '';
  }
  draw(key, fn, dist) {
    const [w, h] = tier(dist); this.setSize(w, h); if (key === this.key) return; this.key = key;
    const g = this.g; g.setTransform(1, 0, 0, 1, 0, 0); g.clearRect(0, 0, w, h); g.setTransform(w / 600, 0, 0, h / 1000, 0, 0);
    fn(new T.Pen(g)); this.t.needsUpdate = true;
  }
}
const cards = []; const getCard = (i) => cards[i] || (cards[i] = new Card());

// ---------- render targets & post ----------
const rtColor = new THREE.WebGLRenderTarget(W, H, { samples: 4, type: THREE.HalfFloatType });
const rtNd = new THREE.WebGLRenderTarget(W, H, { type: THREE.HalfFloatType, minFilter: THREE.NearestFilter, magFilter: THREE.NearestFilter });
const rtInk = new THREE.WebGLRenderTarget(W, H, { type: THREE.HalfFloatType });
const fsCam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1), fsGeo = new THREE.PlaneGeometry(2, 2);
const fs = (mat) => { const s = new THREE.Scene(); s.add(new THREE.Mesh(fsGeo, mat)); return s; };
const FSV = `varying vec2 vUv; void main(){ vUv=uv; gl_Position=vec4(position.xy,0.,1.); }`;
const rtMask = new THREE.WebGLRenderTarget(W, H, { type: THREE.UnsignedByteType, minFilter: THREE.NearestFilter, magFilter: THREE.NearestFilter, depthBuffer: false });
const maskU = { nd: { value: rtNd.texture }, texel: { value: new THREE.Vector2(1 / W, 1 / H) }, ...inkUniforms(window.INK || {}) };
const maskScene = fs(new THREE.ShaderMaterial({ uniforms: maskU, vertexShader: FSV, fragmentShader: INK_MASK_GLSL, depthTest: false, depthWrite: false }));
const inkU = { col: { value: rtColor.texture }, tMask: { value: rtMask.texture }, texel: { value: new THREE.Vector2(1 / W, 1 / H) }, inkColor: { value: new THREE.Color('#030303') },
  fogColor: { value: new THREE.Color() }, fogInk: { value: 0.3 }, sat: { value: 1 }, lift: { value: new THREE.Color(0, 0, 0) }, gain: { value: new THREE.Color(1, 1, 1) }, flash: { value: 0 } };
const inkScene = fs(new THREE.ShaderMaterial({ uniforms: inkU, vertexShader: FSV,
  fragmentShader: `uniform sampler2D col; uniform vec2 texel; uniform float sat, flash; uniform vec3 lift, gain; varying vec2 vUv;
  ${INK_COMP_GLSL}
  void main(){
    float a; vec3 c = inkComposite(texture2D(col, vUv).rgb, vUv, texel, a);
    if (flash < -0.5) c = vec3(1. - a);
    float l = dot(c, vec3(.2126,.7152,.0722)); c = mix(vec3(l), c, sat);   // per-preset creative sat/gain/lift (keep near 1 / 0)
    c = c*gain + lift;
    c = mix(c, vec3(1.), max(flash, 0.));
    gl_FragColor = vec4(c,1.); }` }));
const dofU = { src: { value: rtInk.texture }, nd: { value: rtNd.texture }, res: { value: new THREE.Vector2(W, H) }, focus: { value: 5 }, cinf: { value: 0 }, near: { value: 1 }, ...gradeUniforms() };
setGrade(dofU, 'day');
const dofScene = fs(new THREE.ShaderMaterial({ uniforms: dofU, vertexShader: FSV,
  fragmentShader: `uniform sampler2D src, nd; uniform vec2 res; uniform float focus, cinf, near; varying vec2 vUv;
  ${NEUTRAL_GLSL}
  ${GRADE_GLSL}
  float dep(vec2 uv){ float d = texture2D(nd, uv).a; return d <= 0. ? 2000. : d; }
  float coc(float d){ float k = 1. - focus/d; return k > 0. ? cinf*k : min(-k*cinf*near, cinf*1.4); }
  vec3 finish(vec3 c){ return grade(neutralTM(c), vUv); }
  void main(){
    float d0 = dep(vUv), c0 = coc(d0);
    if (cinf < .5 || c0 < .6) { gl_FragColor = linearToOutputTexel(vec4(finish(texture2D(src, vUv).rgb), 1.)); return; }
    vec3 acc = vec3(0.); float wsum = 0.;
    for (int i=0;i<48;i++){ float fi = float(i); float r = sqrt((fi+.5)/48.); float a = fi*2.39996;
      vec2 o = vec2(cos(a), sin(a))*r*c0/res; float ds = dep(vUv+o), cs = coc(ds);
      float w = smoothstep(r*c0-1.5, r*c0+.5, cs + .5);
      if (ds > d0 * 1.03) w *= clamp(c0 / max(cs, 1e-3), 0., 1.);      // the far background never bleeds over nearer pixels
      acc += texture2D(src, vUv+o).rgb*w; wsum += w; }
    gl_FragColor = linearToOutputTexel(vec4(finish(acc/max(wsum,1e-3)), 1.)); }` }));
dofScene.children[0].material.toneMapped = false;

// ---------- caption overlay (2D, drawn last) ----------
const capC = document.createElement('canvas'); capC.width = W; capC.height = H; const capG = capC.getContext('2d');
const capT = new THREE.CanvasTexture(capC); capT.colorSpace = THREE.SRGBColorSpace;
const capScene = fs(new THREE.MeshBasicMaterial({ map: capT, transparent: true, depthTest: false, toneMapped: false }));
const TH = '"Leelawadee UI", "Leelawadee", Tahoma, sans-serif';
let capKey = '';
const pill = (g, text, y, size, { bg = '#fffdf6', fg = '#241726', ink = '#241726', a = 1, pad = 0.55, accent = null } = {}) => {
  g.save(); g.globalAlpha = a; g.font = `bold ${size}px ${TH}`; const w = g.measureText(text).width, h = size * 1.55, x = W / 2 - w / 2 - size * pad;
  g.fillStyle = 'rgba(20,14,30,.35)'; g.beginPath(); g.roundRect(x + 8, y - h / 2 + 10, w + size * pad * 2, h, h / 2); g.fill();
  g.fillStyle = bg; g.strokeStyle = ink; g.lineWidth = 7; g.beginPath(); g.roundRect(x, y - h / 2, w + size * pad * 2, h, h / 2); g.fill(); g.stroke();
  g.fillStyle = fg; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(text, W / 2, y + size * 0.06);
  if (accent) { g.fillStyle = accent; g.beginPath(); g.roundRect(x + h * 0.3, y + h / 2 - 12, w + size * pad * 2 - h * 0.6, 6, 3); g.fill(); }
  g.restore();
};
function drawCaps(list) {
  const key = JSON.stringify(list); if (key === capKey) return !!list.length; capKey = key;
  capG.clearRect(0, 0, W, H);
  for (const c of list) {
    const k = c.k ?? 1, pop = 1 + 0.12 * Math.max(0, 1 - k * 1.6) * Math.sin(k * 9), y = c.y ?? 1500;
    capG.save(); capG.translate(W / 2, y); capG.scale(pop * (0.85 + 0.15 * Math.min(1, k * 3)), pop * (0.85 + 0.15 * Math.min(1, k * 3))); capG.translate(-W / 2, -y);
    pill(capG, c.text, y, c.size || 62, { ...c.style, a: Math.min(1, k * 4) * (c.out ?? 1) });
    capG.restore();
  }
  capT.needsUpdate = true; return !!list.length;
}

// ---------- per-frame state ----------
const tmpV = new THREE.Vector3();
function applyLight(L, f) {
  hemi.color.set(L.sky); hemi.groundColor.set(L.ground); hemi.intensity = L.hemi;
  sun.color.set(L.sun); sun.intensity = L.sunI;
  scene.fog.near = L.fogNear ?? 200; scene.fog.far = L.fogFar ?? 900;
  skyU.sunCol.value.set(L.sunDisc || '#000'); skyU.sunSize.value = L.sunSize || 0;
  inkU.sat.value = L.sat ?? 1; inkU.gain.value.set(L.gain || '#ffffff'); inkU.lift.value.set(L.lift || '#000000');
  // v2 two-tone world + lit cards (lights.ts schema). Interiors without a real sun: weak sun + bright violet-blue shade.
  const V3 = (u, v, d) => u.value.set(...(v || d));
  V3(TONE.uLitCol, L.lit, [1.4, 1.36, 1.28]); V3(TONE.uShadeCol, L.shade, [0.45, 0.47, 0.62]); V3(TONE.uShadeLift, L.lift3, [0.04, 0.05, 0.09]); V3(TONE.uBounce, L.bounce, [0, 0, 0]);
  TONE.uLambert.value = L.lambert ?? 0.35; TONE.uSideK.value = L.sideK ?? 0.84; TONE.uTerm.value = L.term ?? 0.2; TONE.uSat.value = L.wsat ?? 1.05; TONE.uPtK.value = L.ptK ?? 1;
  V3(CHAR.uCharTint, L.charTint, [1, 0.96, 0.94]); CHAR.uCharShade.value = L.charShade ?? 0.86; CHAR.uGrad.value = L.charGrad ?? 0.07; CHAR.uBodyGrad.value = L.bodyGrad ?? 0.2;
  V3(CHAR.uSideTint, L.sideTint, [0.92, 0.9, 0.96]); CHAR.uCardPt.value = L.cardPt ?? 0.6; CARD_K.uGain.value = L.cardGain ?? 1.03;
  untone(L.fog, scene.fog.color); untone(L.skyTop, skyU.top.value); untone(L.skyHor, skyU.hor.value);
  inkU.fogColor.value.copy(scene.fog.color); maskU.fogRange.value.set(scene.fog.near, scene.fog.far);
  setGrade(dofU, L.grade || 'day', L.gradeAmt ?? 1);
  if (L.pt) { pt.color.set(L.pt.col); pt.intensity = L.pt.i; pt.position.set(...L.pt.pos); pt.distance = L.pt.d ?? 8; } else pt.intensity = 0;
}
const sunCache = new Map();
/** sun direction (towards the sun). L.rel = camera-relative, frozen per shot (lights.ts / world.ts shotSun): az 0 = backlight,
 *  +90 = screen right, 180 = from behind the camera. Otherwise az/el are world angles (interiors: the window). */
function sunDirFor(S, L) {
  const az = rx(L.az), el = rx(L.el);
  if (!L.rel) return tmpV.set(Math.cos(el) * Math.cos(az), Math.sin(el), Math.cos(el) * Math.sin(az));
  const key = S.id + '|' + L.az + '|' + L.el; let d = sunCache.get(key);
  if (!d) { let fx = 0, fz = 0; for (let f = S.a; f <= S.b; f += 3) { const C = camAt(f), x = C.look[0] - C.pos[0], z = C.look[2] - C.pos[2], l = Math.hypot(x, z) || 1; fx += x / l; fz += z / l; }
    const l = Math.hypot(fx, fz) || 1; fx /= l; fz /= l; const hx = fx * Math.cos(az) - fz * Math.sin(az), hz = fz * Math.cos(az) + fx * Math.sin(az);
    d = [hx * Math.cos(el), Math.sin(el), hz * Math.cos(el)]; sunCache.set(key, d); }
  return tmpV.set(...d);
}
function placeSun(L, focus, S) {
  sunDirFor(S, L); skyU.sunDir.value.copy(tmpV);
  sun.position.copy(focus).addScaledVector(tmpV, 30); sun.target.position.copy(focus);
  sun.shadow.bias = L.bias ?? -0.0004; sun.shadow.normalBias = L.normalBias ?? 0.02;
  const ext = L.shadowExt || 6, sc = sun.shadow.camera; sc.left = -ext; sc.right = ext; sc.top = ext; sc.bottom = -ext; sc.near = 1; sc.far = 80; sc.updateProjectionMatrix();
}

function worldState(S, Wd, f) {
  for (const k of SET_LIST) SETS[k].visible = k === S.set;
  // hall: glass door state
  const broken = Wd.shatter > 0;
  paneR.visible = bandR.visible = !broken; streaks[2].visible = streaks[3].visible = !broken; pushT.visible = !broken;
  jag.visible = broken; floorShards.visible = Wd.shatter > 0.6;
  // CT couch slides into the gantry
  couch.position.z = couch.userData.z0 - (Wd.couch || 0) * 1.3;
  // screens
  if (S.set === 'ct') SC.ctScan(ctS.g, 600, 900, Wd.ct || 'full', f, Wd.ctGlow ?? 1), ctS.t.needsUpdate = true;
  if (S.set === 'ward') SC.ecg(ecgS.g, 400, 260, f, Wd.hr || 72), ecgS.t.needsUpdate = true;
  if (S.set === 'desk') SC.laptop(lapS.g, 800, 500, f), lapS.t.needsUpdate = true;
  lampFace.material.color.set(S.id === 'or' ? '#f4efd8' : '#fffbe8');
}

function drawActors(list, cam, L) {
  cards.forEach((c) => { c.mesh.visible = c.blob.visible = c.tail.visible = false; });
  const blobT = blobTex(L.blob || [0.62, 0.58, 0.58]), tailT = blobTex(L.tailCol || [0.42, 0.44, 0.62], 'tail');
  const ax = -tmpV.x, az = -tmpV.z, al = Math.hypot(ax, az) || 1, tailOn = !L.actorShadow && L.tail !== false && tmpV.y > 0.05;
  list.forEach((a, i) => {
    const c = getCard(i), s = a.s || 1;
    const dist = Math.hypot(cam.position.x - a.x, cam.position.y - (a.y + 1.1 * s), cam.position.z - a.z) / s;
    c.draw(a.key, a.draw, dist);
    const fx = (a.alpha ?? 1) < 1 || (a.order || 2) >= 5 || a.unlit;   // fades + effect cards stay unlit (they glow)
    c.mesh.material = fx ? c.basic : c.lit;
    c.basic.color.set(a.tint || '#ffffff'); c.basic.opacity = a.alpha ?? 1; c.lit.color.set(a.litTint || '#ffffff');
    c.mesh.visible = true; c.mesh.position.set(a.x, a.y, a.z); c.mesh.scale.set(s * (a.flip ? -1 : 1), s, s);
    c.mesh.rotation.set(0, Math.atan2(cam.position.x - a.x, cam.position.z - a.z) + (a.yaw || 0), a.roll || 0);
    c.mesh.castShadow = a.shadow ?? !!L.actorShadow; c.mesh.renderOrder = a.order || 2;
    if (a.blob !== false && a.y < 0.15) {
      const gy = (a.ground ?? DECK) + 0.012;
      c.blob.material.map = blobT; c.blob.visible = true; c.blob.rotation.set(-Math.PI / 2, 0, 0);
      c.blob.position.set(a.x + ax / al * 0.12 * s, gy, a.z + az / al * 0.12 * s); c.blob.scale.set(0.72 * s, 0.5 * s, 1);
      if (tailOn) { const len = Math.min(2.4, Math.max(0.5, 1.6 / Math.tan(Math.asin(Math.min(0.99, tmpV.y))))) * s;
        c.tail.material.map = tailT; c.tail.visible = true; c.tail.rotation.set(-Math.PI / 2, 0, Math.atan2(-ax / al, -az / al));
        c.tail.position.set(a.x + ax / al * len * 0.5, gy - 0.002, a.z + az / al * len * 0.5); c.tail.scale.set(0.72 * s, len, 1); }
    }
  });
}

const swapForNd = (on) => {
  scene.traverse((o) => {
    if (!o.isMesh) return;
    if (on) {
      o.userData.mat0 = o.material;
      if (o.userData.ndSkip) { o.userData.vis0 = o.visible; o.visible = false; return; }
      if (o === sky || o.userData.sky) { o.userData.vis0 = o.visible; o.visible = false; return; }
      o.material = o.userData.nd || ndMat;
    } else {
      o.material = o.userData.mat0; if (o.userData.vis0 !== undefined) { o.visible = o.userData.vis0; delete o.userData.vis0; }
    }
  });
};

window.renderFrame = (f) => {
  const S = shotAt(f), L = lightFor(S, f), C = camAt(f);
  applyLight(L, f);
  camera.position.set(...C.pos); camera.up.set(0, 1, 0); camera.lookAt(...C.look); camera.rotateZ(rx(C.roll || 0));
  camera.fov = C.fov; camera.updateProjectionMatrix(); camera.updateMatrixWorld();
  const W_ = worldAt(f); worldState(S, W_, f);
  placeSun(L, new THREE.Vector3(...(C.shadowAt || C.look)), S);
  const ctx = { light: light2D(tmpV, camera), L };   // the drawings' painted light follows the sun on screen
  drawActors([...actorsAt(f, T, ctx), ...fxAt(f, T, ctx)], camera, L);
  sky.position.copy(camera.position);
  renderer.autoClear = true;
  renderer.setRenderTarget(rtColor); renderer.setClearColor(0x000000, 1); renderer.clear(); renderer.render(scene, camera);
  const fog = scene.fog; scene.fog = null; const sm = renderer.shadowMap.enabled; renderer.shadowMap.enabled = false; renderer.shadowMap.autoUpdate = false;
  swapForNd(true); renderer.setRenderTarget(rtNd); renderer.setClearColor(0x000000, 0); renderer.clear(); renderer.render(scene, camera); swapForNd(false);
  scene.fog = fog; renderer.shadowMap.enabled = sm; renderer.shadowMap.autoUpdate = true;
  if (window.DEBUG_ND) { const dm = new THREE.MeshBasicMaterial({ map: rtNd.texture }); const ds = fs(dm); renderer.setRenderTarget(null); renderer.render(ds, fsCam); return true; }
  const D = dofAt(f);
  inkU.flash.value = window.DEBUG_E ? -1 : (C.flash || 0);
  maskU.p00.value = camera.projectionMatrix.elements[0]; maskU.p11.value = camera.projectionMatrix.elements[5];
  renderer.setRenderTarget(rtMask); renderer.render(maskScene, fsCam);
  renderer.setRenderTarget(rtInk); renderer.render(inkScene, fsCam);
  dofU.focus.value = D.focus; dofU.cinf.value = D.cinf; dofU.near.value = D.near ?? 1;
  renderer.setRenderTarget(null); renderer.render(dofScene, fsCam);
  if (drawCaps(capsAt(f))) { renderer.autoClear = false; renderer.render(capScene, fsCam); renderer.autoClear = true; }
  return true;
};
window.TOTAL = TOTAL;
window.ready = true;
