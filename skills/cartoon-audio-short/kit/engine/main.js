import * as THREE from './lib/three.module.js';
import * as T from './toon.js';
import * as P from './paint.js';
// LOOK_V2: two-tone world, lit cards, contact shadows, ink v2, Neutral tone map + fitted grade (engine/shade.js)
import { TONE, CHAR, CARD_K, PILLOW_FLAT, twoTone, cardShade, blobMaterial, blobTex, untone, NEUTRAL_GLSL, GRADE_GLSL, gradeUniforms, setGrade, INK_MASK_GLSL, INK_COMP_GLSL, inkUniforms, light2D, tier, SKY5, CLOUDS, emissive, metal, glass, ENV, xrayMaterial } from './shade.js';
// LOOK_V3 (2026-11-11, ported from mromidev/claude-animated-shorts, MIT): lens blur v2, bloom (emissive only), crossfades,
// 5-stop sky + sun sprites, painted clouds, shadow fit, world plugins (world.js) with batching / sight lines / foreground
import { LENS_GLSL, lensUniforms, lensDefaults, makeLensPre, makeBloom, bloomDefaults, makeXfade } from './post.js';
import * as B from './build.js';
import * as G from './geo.js';       // v4: rounded boxes, lathe, tubes, thick walls (geometry kit)
import * as LIFE from './life.js';  // v4: wind, particles, swing / spin
import { SHOTS, TOTAL, shotAt, camAt, dofAt, LIGHTS, lightFor, actorsAt, worldAt, fxAt } from './story.js';
import * as STORY from './story.js';
window.STORY = STORY;
// caption + sign font (Mitr, see the caption section): loaded first, so world.js signs painted at build time get it too
for (const [file, weight] of [['Mitr-SemiBold.ttf', '600'], ['Mitr-Bold.ttf', '700']]) {
  try { const ff = new FontFace('Mitr', await (await fetch('./fonts/' + file)).arrayBuffer(), { weight }); await ff.load(); document.fonts.add(ff); }
  catch (e) { console.log('font missing, using Leelawadee UI: ' + file); }
}/** feature switches for A/B stills and cost measurements: index.html#off=bloom,lens2,xfade,clouds,sky5,fit */
const OFF = new Set(((location.hash.match(/off=([\w,]+)/) || [])[1] || '').split(',').filter(Boolean));
/** ...and opt-in switches for the same purpose: #on=lenspre,fit (pre-pass lens / fitted shadow frustum on every preset) */
const ON = new Set(((location.hash.match(/on=([\w,]+)/) || [])[1] || '').split(',').filter(Boolean));

// v4 picture size. Output = OW x OH (#res=1080|1440|2160 = output width, always 9:16). Every scene pass renders ONCE at the
// internal size W x H = output x RS (#rs=, default 2 / 1.5 / 1) and the resolve pass shrinks it: true supersampling (finer
// ink, card and texture detail) instead of the old 4 jittered 1080 passes. '#off=ss2' = RS 1 (the v3 pipeline).
// CW x CH = the 1080x1920 design space (captions, film); PX = output px per design px; IPX = internal px per design px.
const hashNum = (k, d) => { const m = location.hash.match(new RegExp('[#&]' + k + '=([\\d.]+)')); return m ? +m[1] : d; };
const hashObj = (k) => Object.fromEntries((((location.hash.match(new RegExp('[#&]' + k + '=([\w.:,-]+)')) || [])[1]) || '').split(',').filter(Boolean).map((p) => { const [a, b] = p.split(':'); return [a, +b]; }));   // #ink=concaveGain:0,widthNear:5
const CW = 1080, CH = 1920, OW = Math.round(hashNum('res', CW)), OH = Math.round(OW * CH / CW), PX = OH / CH;
const RS = OFF.has('ss2') ? 1 : hashNum('rs', OW <= 1080 ? 2 : OW <= 1440 ? 1.5 : 1), IPX = RS * PX;
const W = Math.round(OW * RS), H = Math.round(OH * RS);
const MSAA = Math.round(hashNum('msaa', RS >= 2 ? 2 : 4));   // RS 2 + MSAA 2 = 8 geometry samples per output pixel, 2.0 GB; MSAA 4 there costs +0.2 s/f and +320 MB
const canvas = document.getElementById('c'); canvas.width = OW; canvas.height = OH;
const renderer = new THREE.WebGLRenderer({ canvas, antialias: false, preserveDrawingBuffer: true });
renderer.setPixelRatio(1); renderer.setSize(OW, OH, false);
// v4 shadows ('#off=soft' = the v3 2048 PCF-soft map): a 4096 map read with the 17-tap PCF kernel, whose width follows
// shadow.radius (r160's PCF-soft ignores radius). Presets set the softness in centimetres: shadowSoft (default 2).
const SOFT = !OFF.has('soft');
renderer.shadowMap.enabled = true; renderer.shadowMap.type = SOFT ? THREE.PCFShadowMap : THREE.PCFSoftShadowMap;
renderer.outputColorSpace = THREE.SRGBColorSpace;
renderer.toneMapping = THREE.NoToneMapping;

const scene = new THREE.Scene();
const camera = new THREE.PerspectiveCamera(40, W / H, 0.08, 1500);
const rx = (a) => a * Math.PI / 180;

// ---------- materials ----------
const grad = (() => { const d = new Uint8Array([90, 90, 90, 255, 255, 255, 255, 255]); const t = new THREE.DataTexture(d, 2, 1); t.minFilter = t.magFilter = THREE.NearestFilter; t.needsUpdate = true; return t; })();
const toon = (opts = {}) => { const { gradientMap, ...o } = opts; return twoTone(new THREE.MeshLambertMaterial(o)); }; // v2: soft two-tone (gradientMap ignored)
const texM = (c, rx_ = 1, ry_ = 1, color = '#ffffff') => toon({ map: P.tex(c, rx_, ry_), color });
const M = {
  plank: texM(P.planks(1), 1, 6), beam: texM(P.beam(2), 1, 2), beamDark: texM(P.beam(3, [28, 36, 30]), 1, 2),
  rot: texM(P.rotten(4), 1, 1), rotB: texM(P.rotten(14), 1, 1),
  stone: texM(P.stone(4), 1, 1), stoneMoss: texM(P.mossy(P.stone(4), 5, 1.2), 1, 1),
  grass: texM(P.grass(6), 40, 40), dirt: texM(P.dirt(7), 6, 30), plaster: texM(P.plaster(8), 1, 1), plaster2: texM(P.plaster(18, 28), 1, 1),
  roof: texM(P.roof(9), 2, 2), marble: texM(P.marble(10), 1, 1), marbleTop: toon({ color: '#ece2cf' }),
  trunk: toon({ color: '#6a4a32' }), cypress: toon({ color: '#3f6b36' }), pine: toon({ color: '#5c8a3c' }), bush: toon({ color: '#6c9a42' }),
  hill: toon({ color: '#7aa64c' }), hillFar: toon({ color: '#86ad60' }), mount: toon({ color: '#8fa7b8' }), snow: toon({ color: '#f4f6fa' }),
  iron: toon({ color: '#5c5a57' }), bronze: toon({ color: '#b08a4a' }), wood: toon({ color: '#7a5434' }), door: toon({ color: '#5a3a24' }),
  window: toon({ color: '#2b2430' }), red: toon({ color: '#b8282b' }),
};
M.banner = new THREE.MeshToonMaterial({ gradientMap: grad, map: P.tex(P.banner()), alphaTest: 0.5, side: THREE.DoubleSide });
// helmet
const helmetIn = P.tex(P.helmetInside()); helmetIn.wrapS = helmetIn.wrapT = THREE.ClampToEdgeWrapping;
M.helmIn = new THREE.MeshToonMaterial({ gradientMap: grad, map: helmetIn, side: THREE.BackSide });
M.helmOut = toon({ color: '#8f8a7e' });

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
// v3: L.sky5 = 'day' | 'golden' | 'dawn' | 'night' | { c: [5 hex], e: [5 deg] } -> 5 colour stops by elevation (world.ts),
// smoothstep between them, written as untone(target). Without it: the old 2-colour top/horizon mix.
const skyU = { top: { value: new THREE.Color() }, hor: { value: new THREE.Color() }, sunDir: { value: new THREE.Vector3() }, sunCol: { value: new THREE.Color() }, sunSize: { value: 0 },
  five: { value: 0 }, c0: { value: new THREE.Color() }, c1: { value: new THREE.Color() }, c2: { value: new THREE.Color() }, c3: { value: new THREE.Color() }, c4: { value: new THREE.Color() }, e: { value: new THREE.Vector4() } };
const sky = new THREE.Mesh(new THREE.SphereGeometry(1200, 48, 24), new THREE.ShaderMaterial({
  uniforms: skyU, side: THREE.BackSide, depthWrite: false, fog: false,
  vertexShader: `varying vec3 vP; void main(){ vP = normalize(position); gl_Position = projectionMatrix*modelViewMatrix*vec4(position,1.); }`,
  fragmentShader: `uniform vec3 top, hor, sunDir, sunCol, c0, c1, c2, c3, c4; uniform float sunSize, five; uniform vec4 e; varying vec3 vP;
    void main(){ vec3 c;
      if (five > .5) { float el = asin(clamp(normalize(vP).y, -1., 1.));
        c = mix(c0, c1, smoothstep(0., e.x, el)); c = mix(c, c2, smoothstep(e.x, e.y, el)); c = mix(c, c3, smoothstep(e.y, e.z, el)); c = mix(c, c4, smoothstep(e.z, e.w, el)); }
      else { float h = clamp(vP.y,0.,1.); c = mix(hor, top, pow(h, .55)); if(vP.y<0.) c = hor; }
      float s = dot(normalize(vP), normalize(sunDir)); c += sunCol * (smoothstep(1.-sunSize, 1.-sunSize*.6, s) + .35*pow(max(s,0.), 24.)*step(.001,sunSize));
      gl_FragColor = vec4(c,1.); }`,
}));
sky.userData.sky = true; scene.add(sky);
// sun disc (HDR (6, 4.4, 2.4), 1.7 deg: blooms when bloom is on) + flat additive halo (24 deg), golden shots: L.sunSprite
const sunQuad = (map, col, add) => { const m = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), new THREE.MeshBasicMaterial({ map, color: col, transparent: true, depthWrite: false, fog: false, toneMapped: false, ...(add ? { blending: THREE.AdditiveBlending } : {}) }));
  m.userData.ndSkip = true; m.frustumCulled = false; m.visible = false; scene.add(m); return m; };
const sunDisc = sunQuad(P.sunDiscTex(), new THREE.Color(6.0, 4.4, 2.4), false), sunHalo = sunQuad(P.sunHaloTex(), new THREE.Color(1, 1, 1), true);
sunDisc.renderOrder = -0.5; sunHalo.renderOrder = 5; sunDisc.material.userData.glow = 1;

// ---------- lights ----------
const hemi = new THREE.HemisphereLight('#ffffff', '#ffffff', 1); scene.add(hemi);
const sun = new THREE.DirectionalLight('#ffffff', 2); sun.castShadow = true;
const SUN_MAP = SOFT ? 4096 : 2048;
sun.shadow.mapSize.set(SUN_MAP, SUN_MAP); sun.shadow.bias = -0.0006; sun.shadow.normalBias = 0.03; sun.shadow.radius = 2;
scene.add(sun); scene.add(sun.target);
// v4 lamps: practical lights a preset (or worldAt) asks for:  lamps: [{ kind: 'spot' | 'point', pos, to, color, I, dist,
// decay, angle (deg), pen, shadow, soft, flick }]. The pool is made ONCE, sized from the story's presets (or STORY.LAMPS =
// { spot, point, shadow }), and unused lamps just get intensity 0, so shaders never recompile between shots. Spots with
// shadow: true come first and cast real shadows (cards cast through their light-facing proxy). I is in candela: a desk
// lamp ~15-30, a street lamp ~60 at 5 m (I ~ 4.5 x d^1.6 for what stands d metres away; default decay 1.6, and nothing is lit
// beyond `dist`), a phone on a face (point) ~4-8. flick = index into worldAt().flick.
const lampNeed = STORY.LAMPS || Object.values(LIGHTS).reduce((n, L) => { const a = Array.isArray(L.lamps) ? L.lamps : [], sp = a.filter((x) => x.kind !== 'point');
  return { spot: Math.max(n.spot, sp.length), point: Math.max(n.point, a.length - sp.length), shadow: Math.max(n.shadow, sp.filter((x) => x.shadow).length) }; }, { spot: 0, point: 0, shadow: 0 });
const lampSpots = [], lampPoints = [];
for (let i = 0; i < (OFF.has('lamps') ? 0 : lampNeed.spot); i++) { const l = new THREE.SpotLight('#ffffff', 0, 8, 0.6, 0.6, 1.6);
  if (i < lampNeed.shadow) { l.castShadow = true; l.shadow.mapSize.set(1024, 1024); l.shadow.bias = -0.0006; l.shadow.normalBias = 0.02; l.shadow.radius = 2.5; l.shadow.camera.near = 0.15; }
  scene.add(l); scene.add(l.target); lampSpots.push(l); }
for (let i = 0; i < (OFF.has('lamps') ? 0 : lampNeed.point); i++) { const l = new THREE.PointLight('#ffffff', 0, 4, 1.6); scene.add(l); lampPoints.push(l); }
scene.fog = new THREE.Fog('#ffffff', 40, 600);

// ---------- world ----------
// World plugin (v3): if the project has web/world.js { build(K), state(S, f, K, W), ground }, it replaces the example
// bridge below (which is then never built). K gives the plugin the engine helpers, build.js (batching, sight lines,
// vegetation, houses) and paint.js HD painters. Old projects without world.js keep the inline world exactly as before.
const WORLDP = await import('./world.js').catch(() => null);
const DECK = 6, HALF = 26, BW = 2.3; // deck top height, half length, half width (example world)
const waterU = { t: { value: 0 }, deep: { value: new THREE.Color('#2f6f8f') }, shal: { value: new THREE.Color('#5fa8bf') }, glint: { value: new THREE.Color('#e9f6ff') } };
const FG = B.foregrounds();
const K = { THREE, scene, P, T, toon, texM, add, box, tbox, uvScale, M, untone, emissive, metal, glass, xray: xrayMaterial, twoTone, B, G, LIFE, FG, SHOTS, camAt, STORY, renderer };
const GROUND = WORLDP ? (WORLDP.ground ?? 0) : DECK;
const BRIDGE = WORLDP ? null : (() => {
const world = new THREE.Group(); scene.add(world);
// river
const waterMat = new THREE.ShaderMaterial({
  uniforms: { ...THREE.UniformsUtils.clone(THREE.UniformsLib.fog), ...waterU }, fog: true,
  vertexShader: `#include <fog_pars_vertex>
    varying vec3 vW; void main(){ vec4 w = modelMatrix*vec4(position,1.); vW = w.xyz; vec4 mvPosition = viewMatrix*w; gl_Position = projectionMatrix*mvPosition;
    #include <fog_vertex>
    }`,
  fragmentShader: `#include <fog_pars_fragment>
    uniform float t; uniform vec3 deep, shal, glint; varying vec3 vW;
    float hash(vec2 p){ return fract(sin(dot(p, vec2(127.1,311.7)))*43758.5453); }
    float noise(vec2 p){ vec2 i=floor(p), f=fract(p); f=f*f*(3.-2.*f); return mix(mix(hash(i),hash(i+vec2(1,0)),f.x), mix(hash(i+vec2(0,1)),hash(i+vec2(1,1)),f.x), f.y); }
    void main(){ vec2 p = vW.xz*vec2(.35,.12) + vec2(0., -t*.25);
      float n = noise(p) * .6 + noise(p*2.3 + 7.) * .4; float edge = smoothstep(10., 17., abs(vW.x));
      vec3 c = mix(deep, shal, .35 + .4*n + .4*edge);
      float streak = smoothstep(.72, .78, noise(vW.xz*vec2(.8,.09) + vec2(0., -t*.6))) * (1.-edge*.5);
      c = mix(c, glint, streak*.75);
      gl_FragColor = vec4(c,1.);
      #include <fog_fragment>
    }`,
});
const water = new THREE.Mesh(new THREE.PlaneGeometry(60, 2300), waterMat); water.rotation.x = -Math.PI / 2; water.position.y = 0;
water.userData.nd = waterNd; water.receiveShadow = false; scene.add(water);
// banks: flat top at DECK, slope to the water
const bankGeo = (s) => { // s=-1 near (x<0), +1 far
  const shape = new THREE.Shape(); shape.moveTo(14.5 * s, -1.2); shape.lineTo(20.5 * s, DECK - 0.02); shape.lineTo(1150 * s, DECK - 0.02); shape.lineTo(1150 * s, -1.2);
  const g = new THREE.ExtrudeGeometry(shape, { depth: 2300, bevelEnabled: false }); g.translate(0, 0, -1150); return g;
};
const bankMat = M.grass.clone(); bankMat.map = M.grass.map.clone(); bankMat.map.repeat.set(0.25, 0.25); bankMat.map.needsUpdate = true;
for (const s of [-1, 1]) add(bankGeo(s), [M.dirt, bankMat], 0, 0, 0, world, { cast: false });
// path from the gate to the village (near bank)
const road = add(new THREE.PlaneGeometry(40, 4.2), M.dirt, -46, DECK + 0.01, 0, world, { cast: false }); road.rotation.x = -Math.PI / 2;
const road2 = add(new THREE.PlaneGeometry(40, 4.2), M.dirt, 46, DECK + 0.01, 0, world, { cast: false }); road2.rotation.x = -Math.PI / 2;
// stone abutments
for (const s of [-1, 1]) add(tbox(7, DECK + 1.5, 6.4, 2.4), M.stone, s * 21.2, (DECK - 1.5) / 2 - 0.25, 0, world);
// deck
const deck = add(tbox(HALF * 2 - 2, 0.28, BW * 2, 1), M.plank, 0, DECK - 0.14, 0, world);
{ const uv = deck.geometry.attributes.uv; for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i), uv.getY(i)); }
M.plank.map.rotation = Math.PI / 2;
// stringers and cap beams
for (const z of [-1.6, 0, 1.6]) add(tbox(HALF * 2 - 4, 0.45, 0.35, 2), M.beam, 0, DECK - 0.5, z, world);
const PILES_X = [-12, -6, 0, 6, 12], piles = [];
for (const x of PILES_X) {
  add(tbox(0.5, 0.45, BW * 2 + 0.6, 2), M.beam, x, DECK - 0.95, 0, world);
  for (const z of [-1.8, 0, 1.8]) {
    const g = new THREE.CylinderGeometry(0.3, 0.34, DECK + 1.2, 12, 1); const pm = add(g, z === 0 ? M.rotB : M.rot, x, (DECK - 1.2) / 2 - 0.6, z, world);
    piles.push(pm);
  }
  // X braces across the bent
  for (const s of [-1, 1]) { const b = add(tbox(0.18, 6.0, 0.22, 2), M.beamDark, x + 0.32, 2.8, 0, world); b.rotation.x = s * Math.atan2(3.6, 5.6); }
}
// longitudinal diagonal braces between bents (one breaks in shot 8)
const braces = [];
for (let i = 0; i < PILES_X.length - 1; i++) for (const z of [-1.8, 1.8]) {
  const x0 = PILES_X[i], x1 = PILES_X[i + 1], L = Math.hypot(6, 3.4);
  const b = add(tbox(L, 0.22, 0.18, 2), M.beamDark, (x0 + x1) / 2, 3.2, z + Math.sign(z) * 0.36, world); b.rotation.z = (i % 2 ? 1 : -1) * Math.atan2(3.4, 6);
  braces.push(b);
}
// bracket fungus + hanging moss on piles (3D, inked)
const fung = toon({ color: '#e9dcb8' }), mossM = toon({ color: '#557a2e' });
{ const r = P.rng(31); for (const pm of piles) for (let k = 0; k < 4; k++) {
  const y = 1 + r() * 3.5, a = r() * 6.28, f = add(new THREE.SphereGeometry(0.22 + r() * 0.12, 12, 6, 0, Math.PI * 2, 0, Math.PI / 2), fung, pm.position.x + Math.cos(a) * 0.3, y, pm.position.z + Math.sin(a) * 0.3, world);
  f.scale.set(1, 0.35, 1); f.rotation.y = a;
  if (k < 2) { const mo = add(new THREE.ConeGeometry(0.12, 0.6 + r() * 0.5, 5), mossM, pm.position.x + Math.cos(a + 2) * 0.32, DECK - 1.4 - r() * 0.4, pm.position.z + Math.sin(a + 2) * 0.32, world); mo.rotation.x = Math.PI; }
} }
// railings
for (let x = -HALF + 2; x <= HALF - 2; x += 2.5) for (const z of [-BW + 0.12, BW - 0.12]) add(tbox(0.16, 1.15, 0.16, 1), M.beam, x, DECK + 0.57, z, world);
for (const z of [-BW + 0.12, BW - 0.12]) { add(tbox(HALF * 2 - 4, 0.16, 0.2, 2), M.beam, 0, DECK + 1.12, z, world); add(tbox(HALF * 2 - 4, 0.1, 0.12, 2), M.beam, 0, DECK + 0.6, z, world); }
// gate at the near end (x=-20.2)
const gate = new THREE.Group(); world.add(gate);
const gateStone = [];
for (const z of [-2.95, 2.95]) { gateStone.push(add(tbox(1.1, 5.2, 1.1, 1.6), M.stone, -20.2, DECK + 2.6, z, gate)); gateStone.push(add(tbox(1.4, 0.4, 1.4, 1.6), M.stone, -20.2, DECK + 5.3, z, gate)); }
gateStone.push(add(tbox(1.2, 0.9, 7.2, 1.6), M.stone, -20.2, DECK + 5.9, 0, gate));
const eagle = add(new THREE.ConeGeometry(0.35, 0.9, 4), M.bronze, -20.2, DECK + 6.8, 0, gate);
// banner pole + banner
const bannerG = new THREE.Group(); bannerG.position.set(-22.6, DECK, -3.3); world.add(bannerG);
add(new THREE.CylinderGeometry(0.07, 0.07, 6.2, 8), M.wood, 0, 3.1, 0, bannerG);
add(new THREE.CylinderGeometry(0.05, 0.05, 1.6, 8), M.wood, 0, 5.9, 0, bannerG).rotation.x = Math.PI / 2;
const bannerCloth = add(new THREE.PlaneGeometry(1.4, 2.8, 8, 8), M.banner, 0.06, 4.4, 0, bannerG); bannerCloth.rotation.y = Math.PI / 2;
bannerCloth.userData.cloth = bannerCloth.geometry.attributes.position.array.slice();
// guard hut next to the gate
const hut = new THREE.Group(); hut.position.set(-25.5, DECK, -6.2); world.add(hut);
add(tbox(4, 3.2, 3.4, 2), M.stone, 0, 1.6, 0, hut);
const hr = add(new THREE.ConeGeometry(3.2, 1.6, 4), M.roof, 0, 4.0, 0, hut); hr.rotation.y = Math.PI / 4; hr.scale.set(1, 1, 0.85);
add(box(1, 1.9, 0.1), M.door, 0.6, 0.95, 1.72, hut);
// temple on the far hill
const TEMPLE = new THREE.Vector3(62, 0, -16);
const hill = add(new THREE.SphereGeometry(30, 32, 16), M.hill, TEMPLE.x + 4, -10, TEMPLE.z - 4, world, { cast: false }); hill.scale.set(1, 0.85, 0.8);
const temple = new THREE.Group(); temple.position.set(TEMPLE.x, 15.2, TEMPLE.z); temple.rotation.y = rx(-80); world.add(temple);
add(tbox(14, 1.6, 22, 2), M.marbleTop, 0, 0.8, 0, temple);
for (let i = 0; i < 4; i++) add(tbox(14 - i * 0.0, 0.3, 1.4, 2), M.marbleTop, 0, 0.15 + i * 0.3, 11.3 + i * -0.0 + 0.7 - i * 0.35, temple);
const cella = add(tbox(9, 7, 13, 2), M.plaster, 0, 5.1, -3.5, temple);
const columns = [];
const colGeo = new THREE.CylinderGeometry(0.55, 0.62, 7, 14); colGeo.translate(0, 3.5, 0);
const colPos = [];
for (let i = 0; i < 6; i++) colPos.push([-5.6 + i * 2.24, 9.5]);
for (let i = 0; i < 5; i++) { colPos.push([-5.6, 7 - i * 3.6]); colPos.push([5.6, 7 - i * 3.6]); }
for (const [x, z] of colPos) { const c = add(colGeo, M.marble, x, 1.6, z, temple); c.userData.base = c.position.clone(); columns.push(c); }
const entab = add(tbox(13, 1.1, 21, 2), M.marbleTop, 0, 9.15, -0.5, temple);
const pedShape = new THREE.Shape(); pedShape.moveTo(-6.8, 0); pedShape.lineTo(6.8, 0); pedShape.lineTo(0, 2.6); pedShape.closePath();
const roofG = new THREE.Group(); roofG.position.set(0, 9.7, -0.5); temple.add(roofG);
const ped = add(new THREE.ExtrudeGeometry(pedShape, { depth: 21.6, bevelEnabled: false }), M.marbleTop, 0, 0, -10.8, roofG);
for (const s of [-1, 1]) { const rf = add(tbox(7.4, 0.35, 22.2, 2), M.roof, s * 3.35, 1.3, 0, roofG); rf.rotation.z = -s * Math.atan2(2.6, 6.8); }
entab.userData.base = entab.position.clone(); roofG.userData.base = roofG.position.clone();
// village houses (near bank) + a few far ones
const houses = [];
const house = (x, z, w, d, h, rot, mat = M.plaster) => {
  const g = new THREE.Group(); g.position.set(x, DECK, z); g.rotation.y = rot; world.add(g);
  add(tbox(w, h, d, 2), mat, 0, h / 2, 0, g);
  const rf = add(new THREE.ConeGeometry(Math.hypot(w, d) / 2 + 0.5, 1.8, 4), M.roof, 0, h + 0.9, 0, g); rf.rotation.y = Math.PI / 4; rf.scale.set(w / Math.hypot(w, d) * 1.414, 1, d / Math.hypot(w, d) * 1.414);
  add(box(0.9, 1.8, 0.1), M.door, 0, 0.9, d / 2 + 0.03, g, { cast: false });
  for (const s of [-1, 1]) add(box(0.6, 0.7, 0.1), M.window, s * w * 0.3, h * 0.62, d / 2 + 0.03, g, { cast: false });
  houses.push(g); return g;
};
const rh = P.rng(12);
[[-34, -12], [-41, 9], [-48, -14], [-56, 6], [-63, -20], [-70, 0], [-52, 24], [-75, 18]].forEach(([x, z], i) =>
  house(x, z, 4 + rh() * 3, 4 + rh() * 2.5, 3.2 + rh() * 2.4, rh() * 0.6 - 0.3 + (z > 0 ? Math.PI : 0), i % 2 ? M.plaster : M.plaster2));
[[34, 14], [42, 24], [36, -30], [48, 32], [30, 30]].forEach(([x, z], i) => house(x, z, 4 + rh() * 3, 4 + rh() * 2, 3 + rh() * 2, rh() * 3, i % 2 ? M.plaster2 : M.plaster));
// trees
const cypress = (x, z, h = 7, y = DECK) => { const g = new THREE.Group(); g.position.set(x, y, z); world.add(g); add(new THREE.CylinderGeometry(0.15, 0.2, 1, 6), M.trunk, 0, 0.5, 0, g); const c = add(new THREE.SphereGeometry(1, 10, 10), M.cypress, 0, 0.9 + h / 2, 0, g); c.scale.set(0.95, h / 2, 0.95); return g; };
const pine = (x, z, h = 6, y = DECK) => { const g = new THREE.Group(); g.position.set(x, y, z); world.add(g); const t = add(new THREE.CylinderGeometry(0.2, 0.3, h, 6), M.trunk, 0, h / 2, 0, g); t.rotation.z = 0.08; const c = add(new THREE.SphereGeometry(1, 12, 8), M.pine, 0.3, h + 0.3, 0, g); c.scale.set(3.2, 1.1, 3.2); return g; };
const rt = P.rng(44);
for (let i = 0; i < 34; i++) { const x = -(24 + rt() * 70), z = (rt() - 0.5) * 120; if (Math.abs(z) < 5 && x > -60) continue; (i % 3 ? cypress : pine)(x, z, 5 + rt() * 4); }
for (let i = 0; i < 30; i++) { const x = 24 + rt() * 70, z = (rt() - 0.5) * 140; if (Math.abs(z) < 5 && x < 60) continue; if (Math.hypot(x - TEMPLE.x, z - TEMPLE.z) < 22) continue; (i % 3 ? cypress : pine)(x, z, 5 + rt() * 4); }
for (let i = 0; i < 8; i++) { const a = rt() * 6.28; cypress(TEMPLE.x + Math.cos(a) * 16, TEMPLE.z + Math.sin(a) * 14, 6 + rt() * 3, 13); }
for (let i = 0; i < 26; i++) { const s = i % 2 ? 1 : -1; if (s < 0) { rt(); rt(); rt(); continue; } add(new THREE.SphereGeometry(0.9 + rt() * 0.8, 10, 8), M.bush, s * (21.5 + rt() * 12), DECK + 0.3, (rt() - 0.5) * 60, world).scale.y = 0.7; }
// rolling hills + mountains (far)
for (let i = 0; i < 16; i++) { const a = rt() * Math.PI * 2, d = 160 + rt() * 160; const h = add(new THREE.SphereGeometry(40 + rt() * 40, 20, 10), i % 2 ? M.hill : M.hillFar, Math.cos(a) * d, -12, Math.sin(a) * d, world, { cast: false }); h.scale.y = 0.5 + rt() * 0.3; }
for (let i = 0; i < 14; i++) { const a = rt() * Math.PI * 2, d = 520 + rt() * 200, hh = 120 + rt() * 120, r_ = 110 + rt() * 70; const g = new THREE.Group(); g.position.set(Math.cos(a) * d, -5, Math.sin(a) * d); world.add(g); add(new THREE.ConeGeometry(r_, hh, 7), M.mount, 0, hh / 2, 0, g, { cast: false }); add(new THREE.ConeGeometry(r_ * 0.3, hh * 0.3, 7), M.snow, 0, hh * 0.86, 0, g, { cast: false }); }
function worldState(S, f) {
  // temple collapse
  const k = S.collapse; // 0..1+
  columns.forEach((c, i) => {
    const ord = (i * 7) % columns.length, t = Math.min(1, Math.max(0, (k * 1.6 - ord / columns.length * 0.6)));
    const e = t * t; c.rotation.set(0, 0, 0); c.position.copy(c.userData.base);
    if (t > 0) { const dir = (i % 3) - 1 || 1; c.rotation.z = dir * e * 1.45; c.rotation.x = ((i % 2) * 2 - 1) * e * 0.35; c.position.y -= e * 0.4; }
  });
  const kr = Math.min(1, Math.max(0, k * 1.4 - 0.15)), er = kr * kr;
  entab.position.copy(entab.userData.base); entab.position.y -= er * 7.6; entab.rotation.set(er * 0.1, 0, er * 0.22);
  roofG.position.copy(roofG.userData.base); roofG.position.y -= er * 8.2; roofG.rotation.set(-er * 0.12, 0, -er * 0.38);
  cella.scale.y = 1 - er * 0.45; cella.position.y = 5.1 - er * 1.6;
  // banner: waves, falls in the collapse, gone later
  bannerG.visible = S.banner !== 'gone';
  bannerG.rotation.x = S.banner === 'fall' ? -Math.min(1.45, Math.pow(Math.max(0, S.bannerFall), 2) * 1.45) : 0;
  const pa = bannerCloth.geometry.attributes.position, base = bannerCloth.userData.cloth;
  for (let i = 0; i < pa.count; i++) { const x = base[i * 3], y = base[i * 3 + 1]; const amp = (1.4 - (y + 1.4)) * 0; pa.setZ(i, Math.sin(f * 0.18 + x * 3.2 + y * 1.3) * 0.08 * (x + 0.7)); }
  pa.needsUpdate = true;
  // age: moss / ivy on the gate and the hut
  for (const m of gateStone) m.material = S.old ? M.stoneMoss : M.stone;
  eagle.visible = !S.old;
  // broken brace in shot 8
  const br = braces[2]; br.userData.p0 = br.userData.p0 || br.position.clone(); br.userData.r0 = br.userData.r0 ?? br.rotation.z;
  br.position.copy(br.userData.p0); br.rotation.set(0, 0, br.userData.r0);
  if (S.braceFall > 0) { const t = S.braceFall; br.position.y -= 0.5 * 9.8 * t * t * 0.55; br.position.x += t * 0.6; br.rotation.z = br.userData.r0 + t * 1.3; br.rotation.x = t * 0.5; br.visible = br.position.y > -0.4; }
  else br.visible = true;
  waterU.t.value = f / 30;
}
return { worldState };
})();
if (WORLDP) await WORLDP.build(K);   // v4: build may be async (glb.js loadGLB)

// clouds: painted billboards far away (no fog, no ink)
// v3 (cloudHD, paint.ts): three painted tones + flat soft bottom, a separate palette per light (L.cloud = 'day' | 'golden' |
// 'night' | {lit, mid, shade}; default from the grade name), 4 shapes x 512x256 per palette, made lazily. L.clouds = false
// hides them (interiors). '#off=clouds' or window.LEGACY_CLOUDS = the old one-tone fxCloud sprites.
const clouds = [], cloudMaps = {}, cloudsHD = !(window.LEGACY_CLOUDS || OFF.has('clouds'));
const cloudSet = (pal) => { const key = typeof pal === 'string' ? pal : JSON.stringify(pal);
  return cloudMaps[key] || (cloudMaps[key] = [1, 2, 3, 4].map((k) => P.cloudHD(k, typeof pal === 'string' ? CLOUDS[pal] || CLOUDS.day : pal))); };
{ const r = P.rng(90);
  for (let i = 0; i < 14; i++) {
    let map, asp = 0.5;
    if (cloudsHD) map = cloudSet('day')[i % 4];
    else { const c = document.createElement('canvas'); c.width = 600; c.height = 400; const pen = new T.Pen(c.getContext('2d')); pen.ol = 0;
      pen.g.translate(300, 200); pen.g.scale(1.4, 1.2); pen.g.translate(-300, -200); T.fxCloud(pen, i + 1); map = P.tex(c); asp = 0.667; }
    const m = new THREE.Mesh(new THREE.PlaneGeometry(1, asp), new THREE.MeshBasicMaterial({ map, transparent: true, fog: false, depthWrite: false }));
    const a = r() * Math.PI * 2, d = 650 + r() * 250; m.position.set(Math.cos(a) * d, 120 + r() * 160, Math.sin(a) * d); m.scale.setScalar(cloudsHD ? 190 + r() * 150 : 160 + r() * 140);
    m.userData.ndSkip = true; m.userData.ci = i; m.userData.a = a; m.userData.d = d; m.renderOrder = -1; scene.add(m); clouds.push(m);
  } }
if (WORLDP) for (const c of clouds) c.visible = WORLDP.clouds !== false;

// ---------- helmet prop (3D) ----------
const helmet = new THREE.Group(); scene.add(helmet); helmet.visible = false;
{
  const inGeo = new THREE.SphereGeometry(0.98, 48, 24, 0, Math.PI * 2, 0, Math.PI / 2);
  const uv = inGeo.attributes.uv, pos = inGeo.attributes.position;
  for (let i = 0; i < uv.count; i++) uv.setXY(i, 0.5 - pos.getX(i) / 2.1, 0.5 - pos.getZ(i) / 2.1);
  add(inGeo, M.helmIn, 0, 0, 0, helmet);
  add(new THREE.SphereGeometry(1.0, 48, 24, 0, Math.PI * 2, 0, Math.PI / 2), M.helmOut, 0, 0, 0, helmet);
  const band = add(new THREE.TorusGeometry(1.0, 0.07, 8, 48), toon({ color: '#a88a4a' }), 0, 0.02, 0, helmet); band.rotation.x = Math.PI / 2;
  const crest = add(new THREE.CylinderGeometry(1.3, 1.3, 0.22, 32, 1, false, 0, Math.PI), toon({ color: '#8d4b3f' }), 0, 0.95, 0, helmet);
  crest.rotation.z = Math.PI / 2; crest.rotation.y = Math.PI / 2; crest.scale.set(1, 1, 0.6);
}

// ---------- cards (v2: lit by the scene, canvas size by distance, multiply contact pool + sun tail) ----------
const CM = 2.25; // card height in metres (design 600x1000 -> 2.25 m)
const cardGeo = new THREE.PlaneGeometry(CM * 0.6, CM); cardGeo.translate(0, CM / 2 - CM * 0.025, 0);
CARD_K.uPx.value = IPX; // rim offset: 2 design px, in internal px
{ const b = hashObj('bev'); if (b.w) CARD_K.uBevW.value = b.w; if (b.w2) CARD_K.uBevW2.value = b.w2; if (b.k) CARD_K.uBevK.value = b.k; if (b.v !== undefined) CARD_K.uBevV.value = b.v; }   // #bev=w:0.012,w2:0.05,k:2,v:0.4 (tuning)
// pillow map (v4): per drawing, a 120x200 texture with the gradients of the card's blurred alpha (wide blur in rg, narrow
// in ba), baked on the CPU when the card is drawn. The card shader reads it with ONE tap (the first version took 20 taps of
// the card's mips per pixel: +150 ms on a close-up).
const PMW = 120, PMH = 200, pmC = document.createElement('canvas'); pmC.width = PMW; pmC.height = PMH; const pmG = pmC.getContext('2d', { willReadFrequently: true });
const pmA = new Float32Array(PMW * PMH), pmB = new Float32Array(PMW * PMH), pmT = new Float32Array(PMW * PMH);
const pmBox = (src, r) => {   // one box-blur pass (rows then columns); three passes ~ a Gaussian. Floats: 8-bit blurred alpha gave blotchy gradients
  const w = PMW, h = PMH, k = 1 / (2 * r + 1), cx = (x) => (x < 0 ? 0 : x >= w ? w - 1 : x), cy = (y) => (y < 0 ? 0 : y >= h ? h - 1 : y);
  for (let y = 0; y < h; y++) { const row = y * w; let acc = 0; for (let x = -r; x <= r; x++) acc += src[row + cx(x)];
    for (let x = 0; x < w; x++) { pmT[row + x] = acc * k; acc += src[row + cx(x + r + 1)] - src[row + cx(x - r)]; } }
  for (let x = 0; x < w; x++) { let acc = 0; for (let y = -r; y <= r; y++) acc += pmT[cy(y) * w + x];
    for (let y = 0; y < h; y++) { src[y * w + x] = acc * k; acc += pmT[cy(y + r + 1) * w + x] - pmT[cy(y - r) * w + x]; } }
};
function bakePillow(e) {
  if (!e.pm) { e.pm = new THREE.DataTexture(new Uint8Array(PMW * PMH * 4), PMW, PMH); e.pm.minFilter = e.pm.magFilter = THREE.LinearFilter; }
  pmG.clearRect(0, 0, PMW, PMH); pmG.drawImage(e.c, 0, 0, PMW, PMH); const src = pmG.getImageData(0, 0, PMW, PMH).data;
  for (let i = 0; i < PMW * PMH; i++) pmB[i] = src[i * 4 + 3] / 255;
  const sn = Math.max(1, CARD_K.uBevW.value * PMH), sw = Math.max(sn + 1, CARD_K.uBevW2.value * PMH), rOf = (s) => Math.max(1, Math.round((Math.sqrt(4 * s * s + 1) - 1) / 2));
  for (let k = 0; k < 3; k++) pmBox(pmB, rOf(sn));                                   // narrow: lamp rims
  pmA.set(pmB); for (let k = 0; k < 3; k++) pmBox(pmA, rOf(Math.sqrt(sw * sw - sn * sn)));   // wide: side shading of a whole head / torso
  const out = e.pm.image.data, at = (D, x, y) => D[(y < 0 ? 0 : y >= PMH ? PMH - 1 : y) * PMW + (x < 0 ? 0 : x >= PMW ? PMW - 1 : x)], enc = (v) => Math.max(0, Math.min(255, Math.round(127.5 + 127.5 * v)));
  for (let y = 0; y < PMH; y++) for (let x = 0; x < PMW; x++) { const o = ((PMH - 1 - y) * PMW + x) * 4;    // texture row 0 = the BOTTOM of the card (v = 0)
    out[o] = enc((at(pmA, x + 1, y) - at(pmA, x - 1, y)) * 1.25 * sw); out[o + 1] = enc((at(pmA, x, y - 1) - at(pmA, x, y + 1)) * 1.25 * sw);
    out[o + 2] = enc((at(pmB, x + 1, y) - at(pmB, x - 1, y)) * 1.25 * sn); out[o + 3] = enc((at(pmB, x, y - 1) - at(pmB, x, y + 1)) * 1.25 * sn); }
  e.pm.needsUpdate = true;
}
// v4 card textures: sized by what the lens sees, shared through an LRU pool keyed by drawing key @ size. (v3 kept one
// canvas per actor slot: close-ups were capped at 1200x2000 and stretched 1.5-2.5x, and a crossfade redrew the same card
// up to 8 times per frame.) Soft edges: alpha-to-coverage on the MSAA colour target ('#off=a2c' = hard alpha test).
const CARD_H = [300, 500, 750, 1000, 1500, 2000, 3000, 4000];      // canvas heights; width = 0.6 x height (600x1000 design)
const CARD_CAP = (window.CARD_MB ?? 320) * 2 ** 20, cardPool = new Map(); let cardBytes = 0, cardTick = 0;
const A2C = MSAA > 0 && !OFF.has('a2c'), maxAniso = renderer.capabilities.getMaxAnisotropy();
// v4 orbit-proof cards. CARDN ('#off=cardn'): the drawings are painted with a fixed top light and the side shading / lamp
// rim comes from a silhouette "pillow" normal in the card shader, so the light slides over a character while the camera
// orbits and no card is redrawn for it (v3 repainted the crescent in 45 deg steps). PROXY ('#off=proxy'): the shadow is cast
// by an invisible copy of the card that faces the key light, so it never thins to a line when the card turns edge-on.
const CARDN = !OFF.has('cardn'), PROXY = !OFF.has('proxy');
window.__redraws = 0;
function cardTex(key, fn, h) {
  const id = key + '@' + h; let e = cardPool.get(id);
  if (e) { e.used = cardTick; return e; }
  const w = Math.round(h * 0.6), bytes = w * h * 9.33;               // canvas RGBA + GPU RGBA with mips
  if (cardBytes + bytes > CARD_CAP) {                                // over budget: recycle or drop the least recently used
    for (const [k, v] of [...cardPool.entries()].sort((a, b) => a[1].used - b[1].used)) {
      if (v.used >= cardTick) break;                                 // never a texture this frame already uses
      cardPool.delete(k);
      if (v.h === h) { e = v; break; }
      v.t.dispose(); v.c.width = v.c.height = 1; cardBytes -= v.bytes;
      if (cardBytes + bytes <= CARD_CAP) break;
    }
  }
  if (!e) {
    const c = document.createElement('canvas'); c.width = w; c.height = h;
    const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = Math.min(2, maxAniso);   // a card faces the lens: no need for 16x
    e = { c, g: c.getContext('2d'), t, h, bytes }; cardBytes += bytes;
  }
  const g = e.g; g.setTransform(1, 0, 0, 1, 0, 0); g.clearRect(0, 0, w, h); g.setTransform(w / 600, 0, 0, h / 1000, 0, 0);
  fn(new T.Pen(g)); e.t.needsUpdate = true; e.used = cardTick; cardPool.set(id, e); window.__redraws++;
  if (CARDN) bakePillow(e);
  return e;
}
class Card {
  constructor() {
    this.liftW = { value: new THREE.Vector3() };
    this.lit = new THREE.MeshLambertMaterial({ alphaTest: 0.5, side: THREE.DoubleSide, alphaToCoverage: A2C });
    this.pmU = { value: PILLOW_FLAT }; this.lit.userData.pillow = this.pmU;
    this.lit.userData.liftW = this.liftW; cardShade(this.lit, { pillow: CARDN, debug: ON.has('cardnormal') });
    this.basic = new THREE.MeshBasicMaterial({ transparent: true, alphaTest: 0.02, side: THREE.DoubleSide, fog: true });
    this.mesh = new THREE.Mesh(cardGeo, this.lit); this.nd = cardNd(null); this.mesh.userData.nd = this.nd; this.mesh.receiveShadow = true;
    this.depth = new THREE.MeshDepthMaterial({ depthPacking: THREE.RGBADepthPacking, alphaTest: 0.5 }); this.mesh.customDepthMaterial = this.depth;
    this.blob = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), blobMaterial(blobTex([0.62, 0.58, 0.58])));
    this.tail = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), blobMaterial(blobTex([0.42, 0.44, 0.62], 'tail')));
    for (const b of [this.blob, this.tail]) { b.userData.ndSkip = true; b.renderOrder = 1; scene.add(b); }
    // its own material: three copies map + alphaTest from the object's material onto the depth material in the shadow pass
    this.shMat = new THREE.MeshBasicMaterial({ colorWrite: false, depthWrite: false, side: THREE.DoubleSide, alphaTest: 0.5 });
    this.blk = new THREE.MeshBasicMaterial({ color: 0x000000, alphaTest: 0.5, side: THREE.DoubleSide, fog: false }); this.mesh.userData.cardBlk = this.blk;   // glow pass: a black silhouette
    this.sh = new THREE.Mesh(cardGeo, this.shMat); this.sh.customDepthMaterial = this.depth; this.sh.castShadow = true; this.sh.userData.ndSkip = this.sh.userData.proxy = true; scene.add(this.sh);
    scene.add(this.mesh); this.tex = null; this.h = 0; this.mesh.visible = this.blob.visible = this.tail.visible = this.sh.visible = false;
  }
  /** bind the pooled texture of this drawing; px = the card's projected height in internal pixels */
  draw(key, fn, px) {
    const want = px * 0.6; let h = this.h;                           // ~1.2 texels per OUTPUT pixel at RS 2
    if (!(h >= want * 0.9 && h <= want * 1.7)) h = CARD_H.find((x) => x >= want) || CARD_H[CARD_H.length - 1];   // hysteresis: no size ping-pong on slow pushes
    this.h = h; const e = cardTex(key, fn, h);
    if (e.t !== this.tex) {
      const first = !this.tex; this.tex = e.t;
      this.lit.map = this.basic.map = this.depth.map = this.shMat.map = this.blk.map = e.t; this.nd.uniforms.map.value = e.t; this.pmU.value = e.pm || PILLOW_FLAT;
      if (first) this.lit.needsUpdate = this.basic.needsUpdate = this.depth.needsUpdate = this.shMat.needsUpdate = this.blk.needsUpdate = true;
    }
  }
}
const cards = []; const getCard = (i) => cards[i] || (cards[i] = new Card());

// ---------- render targets & post ----------
const rtColor = new THREE.WebGLRenderTarget(W, H, { samples: MSAA, type: THREE.HalfFloatType });
const rtNd = new THREE.WebGLRenderTarget(W, H, { type: THREE.HalfFloatType, minFilter: THREE.NearestFilter, magFilter: THREE.NearestFilter });
const rtInk = new THREE.WebGLRenderTarget(W, H, { type: THREE.HalfFloatType, depthBuffer: false });
const fsCam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1), fsGeo = new THREE.PlaneGeometry(2, 2);
const fs = (mat) => { const s = new THREE.Scene(); s.add(new THREE.Mesh(fsGeo, mat)); return s; };
const FSV = `varying vec2 vUv; void main(){ vUv=uv; gl_Position=vec4(position.xy,0.,1.); }`;
// ink options (shade.js inkDefaults): story.js `export const INK = { concaveGain: 0 }` (interiors), world.js `export const ink`,
// window.INK, or '#ink=k:v,...' for tests. color and fogInk are wired too (v4).
const INKO = { ...(STORY.INK || {}), ...(WORLDP?.ink || {}), ...(window.INK || {}), ...hashObj('ink') };
const rtMask = new THREE.WebGLRenderTarget(W, H, { type: THREE.UnsignedByteType, minFilter: THREE.NearestFilter, magFilter: THREE.NearestFilter, depthBuffer: false });
const maskU = { nd: { value: rtNd.texture }, texel: { value: new THREE.Vector2(1 / W, 1 / H) }, ...inkUniforms(INKO, IPX) };   // widths are design px
// v4 ink skip ('#off=inkskip'): the ink mask costs ~100 texture reads per pixel, and most pixels are nowhere near an edge.
// A quarter-size map first marks every 4x4 block that holds ANY depth step, normal break or sky boundary (5x5 exact texels,
// second differences at 1 and 2 px, so a 1-pixel cable still counts), then spreads the marks by the ink's reach. The mask
// shader returns at once where the map is empty: the same picture for a fraction of the time (225 -> ~50 ms at RS 2).
const INKSKIP = !OFF.has('inkskip'), EW = Math.ceil(W / 4), EH = Math.ceil(H / 4);
const edgeRT = () => new THREE.WebGLRenderTarget(EW, EH, { depthBuffer: false, minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter });
const rtEdgeA = INKSKIP ? edgeRT() : null, rtEdgeB = INKSKIP ? edgeRT() : null, rtEdgeC = INKSKIP ? edgeRT() : null;
const edgeU = { nd: { value: rtNd.texture }, lo: { value: 0.5 * maskU.depthLo.value }, cosT: { value: Math.cos(0.8 * Math.acos(maskU.cosLo.value)) } };
const edgeScene = INKSKIP ? fs(new THREE.ShaderMaterial({ uniforms: edgeU, vertexShader: FSV, depthTest: false, depthWrite: false, fragmentShader: `
  uniform sampler2D nd; uniform float lo, cosT;
  void main(){ ivec2 b = ivec2(gl_FragCoord.xy) * 4, mx = textureSize(nd, 0) - 1; float w[25]; vec3 n[25]; bool sky = false, solid = false;
    for (int j = 0; j < 5; j++) for (int i = 0; i < 5; i++) { vec4 s = texelFetch(nd, clamp(b + ivec2(i, j), ivec2(0), mx), 0); int k = j * 5 + i;
      if (s.a <= 0.) { sky = true; w[k] = -1.; n[k] = vec3(0.); } else if (dot(s.rgb, s.rgb) < 0.01) { w[k] = -1.; n[k] = vec3(0.); } else { solid = true; w[k] = 1. / s.a; n[k] = s.rgb * 2. - 1.; } }
    float e = sky && solid ? 1. : 0.;
    for (int j = 0; j < 5; j++) for (int i = 0; i < 5; i++) { int k = j * 5 + i; if (w[k] < 0.) continue;
      if (i < 4 && w[k + 1] > 0.) { if (dot(n[k], n[k + 1]) < cosT) e = 1.; if (i < 3 && w[k + 2] > 0. && abs(w[k] + w[k + 2] - 2. * w[k + 1]) > lo * w[k + 1]) e = 1.; }
      if (j < 4 && w[k + 5] > 0.) { if (dot(n[k], n[k + 5]) < cosT) e = 1.; if (j < 3 && w[k + 10] > 0. && abs(w[k] + w[k + 10] - 2. * w[k + 5]) > lo * w[k + 5]) e = 1.; }
      if (i == 0 && w[k + 2] > 0. && w[k + 4] > 0. && abs(w[k] + w[k + 4] - 2. * w[k + 2]) > lo * w[k + 2]) e = 1.;
      if (j == 0 && w[k + 10] > 0. && w[k + 20] > 0. && abs(w[k] + w[k + 20] - 2. * w[k + 10]) > lo * w[k + 10]) e = 1.; }
    gl_FragColor = vec4(e, 0., 0., 1.); }` })) : null;
const dilU = { src: { value: null }, d: { value: new THREE.Vector2() } }, EDGE_R = Math.ceil((1.42 * Math.ceil(6 * IPX) + 5) / 4);
const dilScene = INKSKIP ? fs(new THREE.ShaderMaterial({ uniforms: dilU, vertexShader: FSV, depthTest: false, depthWrite: false, fragmentShader: `
  uniform sampler2D src; uniform vec2 d; varying vec2 vUv;
  void main(){ float e = 0.; for (int i = -${EDGE_R}; i <= ${EDGE_R}; i++) e = max(e, textureLod(src, vUv + d * float(i), 0.).r); gl_FragColor = vec4(e, 0., 0., 1.); }` })) : null;
if (INKSKIP) maskU.edgeMap = { value: rtEdgeC.texture };
function renderEdgeMap() {
  renderer.setRenderTarget(rtEdgeA); renderer.render(edgeScene, fsCam);
  dilU.src.value = rtEdgeA.texture; dilU.d.value.set(1 / EW, 0); renderer.setRenderTarget(rtEdgeB); renderer.render(dilScene, fsCam);
  dilU.src.value = rtEdgeB.texture; dilU.d.value.set(0, 1 / EH); renderer.setRenderTarget(rtEdgeC); renderer.render(dilScene, fsCam);
}
const maskScene = fs(new THREE.ShaderMaterial({ uniforms: maskU, vertexShader: FSV, fragmentShader: (INKSKIP ? '#define INK_SKIP\n' : '') + (OFF.has('ink4') ? '#define INK_V3\n' : '') + INK_MASK_GLSL.replace('#define RMAX 6', '#define RMAX ' + Math.ceil(6 * IPX)), depthTest: false, depthWrite: false }));
const INK_AA = window.INK_AA ?? hashNum('inkaa', 1 + 0.5 * (RS - 1));   // ink edge filter width in internal px (1.5 at RS 2: smooth line edges without sub-pixel wobble)
const inkU = { col: { value: rtColor.texture }, tMask: { value: rtMask.texture }, texel: { value: new THREE.Vector2(INK_AA / W, INK_AA / H) }, inkColor: { value: new THREE.Color(INKO.color || '#030303') },
  fogColor: { value: new THREE.Color() }, fogInk: { value: INKO.fogInk ?? 0.3 }, sat: { value: 1 }, lift: { value: new THREE.Color(0, 0, 0) }, gain: { value: new THREE.Color(1, 1, 1) }, flash: { value: 0 } };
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
// v3 lens (lensblur.ts): occlusion rule + near-field spread (blurred foregrounds spread over sharper pixels behind) +
// maxCoC; optional 16-tap pre-pass. window.LENS = { taps: 48, nearTaps: 32, maxCoC: 24, nearScale: 1.2, pre: false }.
// '#off=lens2' (or window.LENS.v1) renders the old v2 48-tap gather for A/B stills. Bloom (emissive only) is added
// here, after the lens and before the Neutral tone map, like the reference composer (lens -> bloom -> tone -> grade).
const LENS = { ...lensDefaults, ...(window.LENS || {}), ...(ON.has('lenspre') ? { pre: true } : {}) }, lens2 = !(OFF.has('lens2') || LENS.v1);
LENS.maxCoC *= IPX;   // design px -> internal px (dofAt's cinf is scaled the same way in renderLayer)
const lensPre = LENS.pre && lens2 ? makeLensPre(rtInk.texture, rtNd.texture, W, H) : null;
const dofU = { ...lensUniforms(lensPre ? lensPre.target.texture : rtInk.texture, rtNd.texture, W, H, LENS), near: { value: 1 }, tBloom: { value: null }, bloomI: { value: 0 }, tHalo: { value: null }, haloI: { value: 0 }, ...gradeUniforms() };
setGrade(dofU, 'day');
const LENS_V1 = `uniform sampler2D src, nd; uniform vec2 res; uniform float focus, cinf, near, nearScale, maxCoC;
  float dep(vec2 uv){ float d = texture2D(nd, uv).a; return d <= 0. ? 2000. : d; }
  float coc(float d){ float k = 1. - focus/d; return k > 0. ? cinf*k : min(-k*cinf*near, cinf*1.4); }
  vec3 lens(vec2 uv){ float d0 = dep(uv), c0 = coc(d0);
    if (cinf < .5 || c0 < .6) return texture2D(src, uv).rgb;
    vec3 acc = vec3(0.); float wsum = 0.;
    for (int i=0;i<48;i++){ float fi = float(i); float r = sqrt((fi+.5)/48.); float a = fi*2.39996;
      vec2 o = vec2(cos(a), sin(a))*r*c0/res; float ds = dep(uv+o), cs = coc(ds);
      float w = smoothstep(r*c0-1.5, r*c0+.5, cs + .5);
      if (ds > d0 * 1.03) w *= clamp(c0 / max(cs, 1e-3), 0., 1.);
      acc += texture2D(src, uv+o).rgb*w; wsum += w; }
    return acc/max(wsum,1e-3); }`;
const dofScene = fs(new THREE.ShaderMaterial({ uniforms: dofU, vertexShader: FSV,
  fragmentShader: `varying vec2 vUv; uniform sampler2D tBloom, tHalo; uniform float bloomI, haloI;
  ${NEUTRAL_GLSL}
  ${GRADE_GLSL}
  ${lens2 ? LENS_GLSL({ taps: RS >= 1.5 ? Math.round(LENS.taps / 2) : LENS.taps, spread: lensPre ? 0.958 : 1.0, nearTaps: RS >= 1.5 ? Math.round(LENS.nearTaps / 2) : LENS.nearTaps, jit: RS >= 1.5 }) : LENS_V1}
  void main(){
    vec3 c = lens(vUv);
    if (bloomI > 0.) c += bloomI * texture2D(tBloom, vUv).rgb;
    if (haloI > 0.) c += haloI * vec3(1.0, 0.93, 0.85) * texture2D(tHalo, vUv).rgb;   // wide warm halo (replaces the film pass's 8-tap ring)
    gl_FragColor = linearToOutputTexel(vec4(grade(neutralTM(c), vUv), 1.)); }` }));
dofScene.children[0].material.toneMapped = false;
// bloom (made on first use: ~11 MB of half-res targets). Per light preset: L.bloom = intensity (reference .5) or
// { intensity, threshold, smoothing, radius }; or globally window.BLOOM = { ... }. '#off=bloom' disables it.
let bloomFX = null;
// v4 glow ('#off=glow2' = the v3 brightness threshold): what glows is DECLARED, not guessed. The scene is drawn once more
// at half size with every material black except the ones with userData.glow (emissive(), the sun disc, X-ray shells), so
// only real lights reach the blur and they keep their occlusion. No threshold = nothing pops when a tube flickers.
const GLOW2 = !OFF.has('glow2');
const rtGlow = GLOW2 ? new THREE.WebGLRenderTarget(W >> 1, H >> 1, { type: THREE.HalfFloatType }) : null;
const glowBlack = new THREE.MeshBasicMaterial({ color: 0x000000, fog: false, side: THREE.DoubleSide }), glowTwins = new WeakMap();
const swapForGlow = (on) => scene.traverse((o) => {
  if (!o.isMesh) return;
  if (!on) { o.material = o.userData.mat0; if (o.userData.vis0 !== undefined) { o.visible = o.userData.vis0; delete o.userData.vis0; } return; }
  const m = o.material, g = Array.isArray(m) ? 0 : m.userData?.glow || 0; o.userData.mat0 = m;
  if (g > 0) { if (m.isMeshBasicMaterial) { let t = glowTwins.get(m); if (!t) { t = m.clone(); glowTwins.set(m, t); } t.color.copy(m.color).multiplyScalar(g); t.map = m.map; t.opacity = m.opacity; o.material = t; } return; }
  if (o.userData.cardBlk && !o.userData.cardFx) { o.material = o.userData.cardBlk; return; }
  if (o === sky || o.userData.sky || o.userData.ndSkip || o.userData.cardFx || m.transparent) { o.userData.vis0 = o.visible; o.visible = false; return; }
  o.material = glowBlack;
});
function renderGlow() {
  const fog = scene.fog; scene.fog = null; const au = renderer.shadowMap.autoUpdate; renderer.shadowMap.autoUpdate = false;
  swapForGlow(true); renderer.setRenderTarget(rtGlow); renderer.setClearColor(0x000000, 1); renderer.clear(); renderer.render(scene, camera); swapForGlow(false);
  scene.fog = fog; renderer.shadowMap.autoUpdate = au;
}
// v4 reflections for metal() / glass(): world.js `export const probe = (shot) => [x, y, z]` names a point per set; the
// scene is captured there into a 128 px cube once per set + light preset (cards hidden) and shade.js ENV hands it out.
const envCache = new Map();
function envFor(S, L) {
  if (OFF.has('env') || !WORLDP?.probe) return;
  const p = WORLDP.probe(S); if (!p) return ENV.set(null);
  const key = (p.key ?? S.set ?? S.id) + '|' + S.light; let t = envCache.get(key);
  if (!t) {
    const rt = new THREE.WebGLCubeRenderTarget(128, { type: THREE.HalfFloatType, generateMipmaps: true, minFilter: THREE.LinearMipmapLinearFilter }), cc = new THREE.CubeCamera(0.05, 400, rt);
    cc.position.set(p[0], p[1], p[2]); cards.forEach((c) => { c.mesh.visible = c.blob.visible = c.tail.visible = c.sh.visible = false; });
    ENV.set(null); sky.position.copy(cc.position); cc.update(renderer, scene); t = rt.texture;
    if (envCache.size >= 12) { const k0 = envCache.keys().next().value; envCache.get(k0).dispose(); envCache.delete(k0); }
    envCache.set(key, t);
  }
  ENV.set(t);
}
/** lamps for this frame: the preset's (array, or function of the world state) plus worldAt(f).lamps */
function applyLamps(L, W_) {
  keyLamp = null; if (!lampSpots.length && !lampPoints.length) return;
  const specs = [...((typeof L.lamps === 'function' ? L.lamps(W_) : L.lamps) || []), ...(W_.lamps || [])], fl = W_.flick || [];
  const sp = specs.filter((x) => x.kind !== 'point').sort((a, b) => (b.shadow ? 1 : 0) - (a.shadow ? 1 : 0)), pt = specs.filter((x) => x.kind === 'point');
  const I = (s, d) => (s.I ?? d) * (s.flick !== undefined ? fl[s.flick] ?? 1 : 1);
  lampSpots.forEach((l, i) => { const s = sp[i]; if (!s) { l.intensity = 0; if (l.castShadow) l.shadow.autoUpdate = false; return; }
    l.position.set(...s.pos); l.target.position.set(...(s.to || [s.pos[0], 0, s.pos[2]])); l.target.updateMatrixWorld(); l.color.set(s.color || '#ffe2b8');
    l.intensity = I(s, 20); l.distance = s.dist ?? 8; l.decay = s.decay ?? 1.6; l.angle = rx(s.angle ?? 38); l.penumbra = s.pen ?? 0.6;
    if (l.castShadow) { l.shadow.autoUpdate = true; l.shadow.radius = s.soft ?? 2.5; if (s.shadow && l.intensity > 0.01 && !keyLamp) keyLamp = l; } });
  lampPoints.forEach((l, i) => { const s = pt[i]; if (!s) { l.intensity = 0; return; }
    l.position.set(...s.pos); l.color.set(s.color || '#cfe4ff'); l.intensity = I(s, 6); l.distance = s.dist ?? 4; l.decay = s.decay ?? 1.6; });
}
const bloomFor = (L) => { if (OFF.has('bloom')) return null; const b = L.bloom ?? window.BLOOM; if (!b) return null; return typeof b === 'number' ? { intensity: b } : b; };
// crossfades (made on first use: 2 x 8.3 MB): story.layersAt(f) -> [{ shot, alpha }, { shot, alpha }] or null, with
// story.withShot(shot, fn) forcing shotAt() for the outgoing layer (motion.js makeShots builds both).
let xfadeFX = null;

// ---------- caption + subtitle overlay (2D, drawn last, after the grade) ----------
// capsAt(f) -> [{ text, k, out, y, size, style }] big styled hook captions;  subsAt(f) -> { th, en } the spoken line (EVERY line).
// Optional subtitles for every voice line (story.subsAt, built from tools/lines2js.py). The skill's rule is DESIGNED text
// (capsAt); add subtitles only when the owner asks for them.
const capsAt = STORY.capsAt || (() => []), subsAt = STORY.subsAt || (() => null);
const capC = document.createElement('canvas'); capC.width = OW; capC.height = OH; const capG = capC.getContext('2d'); capG.setTransform(PX, 0, 0, PX, 0, 0);   // laid out in 1080x1920 design px
const capT = new THREE.CanvasTexture(capC); capT.colorSpace = THREE.SRGBColorSpace;
const capScene = fs(new THREE.MeshBasicMaterial({ map: capT, transparent: true, depthTest: false, toneMapped: false }));
// caption font (2026-11-12): Mitr (Cadson Demak, OFL, fonts/OFL-Mitr.txt), rounded and friendly with clean stacked tone marks;
// the user found Leelawadee UI (the Windows system font) ugly. 600 = SemiBold, 700 = Bold ('900' requests get the Bold).
// Loaded from bytes so the font is ready before window.ready, whatever MIME type the local server sends.

const TH = 'Mitr, "Leelawadee UI", "Leelawadee", Tahoma, sans-serif', EN = 'Mitr, "Segoe UI", Arial, sans-serif';
let capKey = '';
const pill = (g, text, y, size, { bg = '#fffdf6', fg = '#241726', ink = '#241726', a = 1, pad = 0.55, accent = null } = {}) => {
  g.save(); g.globalAlpha = a; g.font = `bold ${size}px ${TH}`; const w = g.measureText(text).width, h = size * 1.55, x = CW / 2 - w / 2 - size * pad;
  g.fillStyle = 'rgba(20,14,30,.35)'; g.beginPath(); g.roundRect(x + 8, y - h / 2 + 10, w + size * pad * 2, h, h / 2); g.fill();
  g.fillStyle = bg; g.strokeStyle = ink; g.lineWidth = 7; g.beginPath(); g.roundRect(x, y - h / 2, w + size * pad * 2, h, h / 2); g.fill(); g.stroke();
  g.fillStyle = fg; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(text, CW / 2, y + size * 0.06);
  if (accent) { g.fillStyle = accent; g.beginPath(); g.roundRect(x + h * 0.3, y + h / 2 - 12, w + size * pad * 2 - h * 0.6, 6, 3); g.fill(); }
  g.restore();
};
/** wrap text to maxW (Thai has no spaces: break on spaces first, then by characters) */
const wrap = (g, t, maxW) => { const out = []; let cur = '';
  for (const ch of (t.includes(' ') ? t.split(/(\s+)/) : [...t])) { const nx = cur + ch; if (g.measureText(nx).width > maxW && cur.trim()) { out.push(cur.trim()); cur = ch.trimStart(); } else cur = nx; }
  if (cur.trim()) out.push(cur.trim()); return out; };
function drawSub(g, sub) {
  const y0 = sub.y ?? 1480; g.save(); g.textAlign = 'center'; g.textBaseline = 'middle';
  g.font = `bold ${sub.size || 58}px ${TH}`; const th = wrap(g, sub.th, 940);
  g.font = `600 34px ${EN}`; const en = sub.en ? wrap(g, sub.en, 920) : [];
  const hTh = th.length * (sub.size || 58) * 1.3, hEn = en.length * 42, hh = hTh + hEn + 46;
  g.fillStyle = 'rgba(14,12,20,0.62)'; g.beginPath(); g.roundRect(40, y0 - 23, CW - 80, hh, 26); g.fill();
  g.font = `bold ${sub.size || 58}px ${TH}`; g.lineJoin = 'round'; g.lineWidth = 8; g.strokeStyle = 'rgba(20,14,30,0.85)'; g.fillStyle = '#fffaf0';
  th.forEach((l, i) => { const y = y0 + (sub.size || 58) * 0.62 + i * (sub.size || 58) * 1.3; g.strokeText(l, CW / 2, y); g.fillText(l, CW / 2, y); });
  g.font = `600 34px ${EN}`; g.fillStyle = '#d8d2c6'; en.forEach((l, i) => g.fillText(l, CW / 2, y0 + hTh + 20 + i * 42));
  g.restore();
}
/* text styles beyond the pill (capsAt kind): 'box' = comic callout with a tail pointing at something on screen,
   'tag' = small place/time/name chip, 'word' = big outlined punch word. Mix them freely; subtitles (subsAt) are optional. */
function callout(g, c, a) {
  const size = c.size || 48, x = c.x ?? CW / 2, y = c.y ?? 400; g.save(); g.globalAlpha = a; g.font = `bold ${size}px ${TH}`;
  const lines = wrap(g, c.text, c.w || 760), w = Math.max(...lines.map((l) => g.measureText(l).width)) + size * 1.2, h = lines.length * size * 1.3 + size * 0.8;
  const x0 = Math.max(30, Math.min(CW - 30 - w, x - w / 2)), y0 = y - h / 2;
  g.fillStyle = 'rgba(20,14,30,.3)'; g.beginPath(); g.roundRect(x0 + 8, y0 + 10, w, h, 22); g.fill();
  g.fillStyle = c.bg || '#fffdf6'; g.strokeStyle = c.ink || '#241726'; g.lineWidth = 6; g.lineJoin = 'round';
  if (c.tail) { const [tx, ty] = c.tail, bx = Math.max(x0 + 40, Math.min(x0 + w - 40, tx)), by = ty > y ? y0 + h : y0;
    g.beginPath(); g.moveTo(bx - 24, by); g.lineTo(tx, ty); g.lineTo(bx + 24, by); g.closePath(); g.fill(); g.stroke(); }
  g.beginPath(); g.roundRect(x0, y0, w, h, 22); g.fill(); g.stroke();
  if (c.tail) { const [tx, ty] = c.tail, bx = Math.max(x0 + 40, Math.min(x0 + w - 40, tx)), by = ty > y ? y0 + h : y0; g.fillStyle = c.bg || '#fffdf6'; g.fillRect(bx - 21, by - 4, 42, 8); }
  g.fillStyle = c.fg || '#241726'; g.textAlign = 'center'; g.textBaseline = 'middle';
  lines.forEach((l, i) => g.fillText(l, x0 + w / 2, y0 + size * 0.4 + size * 0.65 + i * size * 1.3)); g.restore();
}
function tag(g, c, a) {
  const size = c.size || 40, x = c.x ?? 60, y = c.y ?? 170; g.save(); g.globalAlpha = a; g.font = `bold ${size}px ${TH}`;
  const w = g.measureText(c.text).width + size * 1.3, h = size * 1.5;
  g.fillStyle = c.bg || 'rgba(18,17,22,0.85)'; g.beginPath(); g.roundRect(x, y - h / 2, w, h, h / 2); g.fill();
  g.fillStyle = c.fg || '#f4eee2'; g.textBaseline = 'middle'; g.fillText(c.text, x + size * 0.65, y + size * 0.05); g.restore();
}
function word(g, c, a) {
  const size = c.size || 120, x = c.x ?? CW / 2, y = c.y ?? 420; g.save(); g.globalAlpha = a; g.translate(x, y); g.rotate((c.rot ?? -5) * Math.PI / 180);
  g.font = `900 ${size}px ${TH}`; g.textAlign = 'center'; g.textBaseline = 'middle'; g.lineJoin = 'round';
  g.lineWidth = size * 0.16; g.strokeStyle = c.ink || '#241726'; g.strokeText(c.text, 0, 0); g.fillStyle = c.fg || '#ffd23a'; g.fillText(c.text, 0, 0); g.restore();
}
/* calm styles (2026-11-13, the user picked Mitr on the font sheet but disliked the heavy comic look): 'soft' = white Mitr
   with a soft shadow, no box, optional small English line (en) and a dim second line (note); 'chip' = small dark
   translucent pill (time / place / count); 'ai' = the tiny "made with AI" label. Optional: x, y, size, fg, align, track. */
function soft(g, c, a) {
  const size = c.size || 50, x = c.x ?? CW / 2, y = c.y ?? 1400; g.save(); g.globalAlpha = a; g.textAlign = c.align || 'center'; g.textBaseline = 'middle';
  g.font = `600 ${size}px ${TH}`; const lines = c.text.split('\n').flatMap((t) => wrap(g, t, c.w || 920)); const lh = size * 1.42;
  const sh = (blur, al, oy) => { g.shadowColor = `rgba(4,8,14,${al})`; g.shadowBlur = blur; g.shadowOffsetY = oy; };
  if (c.haze !== false) { // a soft dark haze behind the text: readable on the pale dream rooms, invisible on dark ones
    const wmax = Math.max(...lines.map((l) => g.measureText(l).width)), hh = lines.length * lh + (c.note ? size * 0.8 : 0) + (c.en ? size * 0.7 : 0), cy = y - size * 0.1 + (hh - lh) / 2;
    g.save(); g.translate(x, cy); g.scale((wmax / 2 + size * 1.4) / 100, (hh / 2 + size * 0.9) / 100); const rg = g.createRadialGradient(0, 0, 0, 0, 0, 100);
    rg.addColorStop(0, 'rgba(6,14,22,0.36)'); rg.addColorStop(0.6, 'rgba(6,14,22,0.2)'); rg.addColorStop(1, 'rgba(6,14,22,0)'); g.fillStyle = rg; g.fillRect(-100, -100, 200, 200); g.restore(); }
  lines.forEach((l, i) => { const yy = y + i * lh; sh(size * 0.5, 0.75, size * 0.05); g.fillStyle = c.fg || '#ffffff'; g.fillText(l, x, yy); sh(3, 0.6, 1); g.fillText(l, x, yy); });
  let yy = y + (lines.length - 1) * lh + size * 0.95;
  if (c.note) { g.font = `600 ${Math.round(size * 0.56)}px ${TH}`; sh(10, 0.7, 1); g.fillStyle = 'rgba(255,255,255,0.78)'; g.fillText(c.note, x, yy); yy += size * 0.75; }
  if (c.en) { g.font = `500 ${Math.round(size * 0.5)}px ${EN}`; sh(10, 0.7, 1); g.fillStyle = 'rgba(255,255,255,0.72)'; g.fillText(c.en, x, yy); }
  g.restore();
}
function chip(g, c, a) {
  const size = c.size || 34, y = c.y ?? 300; g.save(); g.globalAlpha = a; g.font = `600 ${size}px ${TH}`; g.textBaseline = 'middle';
  const w = g.measureText(c.text).width + size * 1.4, h = size * 1.7, x = c.x ?? CW / 2 - w / 2;
  g.shadowColor = 'rgba(0,0,0,0.35)'; g.shadowBlur = 18; g.fillStyle = c.bg || 'rgba(10,18,26,0.55)'; g.beginPath(); g.roundRect(x, y - h / 2, w, h, h / 2); g.fill();
  g.shadowBlur = 0; g.strokeStyle = 'rgba(255,255,255,0.16)'; g.lineWidth = 2; g.stroke();
  g.fillStyle = c.fg || '#ffffff'; g.fillText(c.text, x + size * 0.7, y + size * 0.04); g.restore();
}
function aiTag(g, c, a) {
  const size = c.size || 24; g.save(); g.globalAlpha = a * (c.op ?? 0.8); g.font = `600 ${size}px ${TH}`; g.textBaseline = 'middle'; g.textAlign = 'right';
  const w = g.measureText(c.text).width + size * 1.1, h = size * 1.6, x1 = c.x ?? CW - 44, y = c.y ?? 176;
  g.fillStyle = 'rgba(10,14,20,0.42)'; g.beginPath(); g.roundRect(x1 - w, y - h / 2, w, h, 8); g.fill();
  g.fillStyle = 'rgba(255,255,255,0.88)'; g.fillText(c.text, x1 - size * 0.55, y + 1); g.restore();
}
function drawCaps(list, sub) {
  const key = JSON.stringify([list, sub]); if (key === capKey) return !!(list.length || sub); capKey = key;
  capG.clearRect(0, 0, CW, CH);
  if (sub) drawSub(capG, sub);
  for (const c of list) {
    if (c.kind === 'soft' || c.kind === 'chip' || c.kind === 'ai') { // calm styles fade (and drift up 14 px) instead of popping
      const k = c.k ?? 1, a = Math.min(1, k * 1.6) * (c.out ?? 1), d = (1 - Math.min(1, k * 1.6)) * 14;
      capG.save(); capG.translate(0, d); (c.kind === 'soft' ? soft : c.kind === 'chip' ? chip : aiTag)(capG, c, a); capG.restore(); continue; }
    const k = c.k ?? 1, pop = 1 + 0.12 * Math.max(0, 1 - k * 1.6) * Math.sin(k * 9), y = c.y ?? 1300;
    capG.save(); capG.translate(CW / 2, y); capG.scale(pop * (0.85 + 0.15 * Math.min(1, k * 3)), pop * (0.85 + 0.15 * Math.min(1, k * 3))); capG.translate(-CW / 2, -y);
    const a = Math.min(1, k * 4) * (c.out ?? 1);
    if (c.kind === 'box') callout(capG, c, a); else if (c.kind === 'tag') tag(capG, c, a); else if (c.kind === 'word') word(capG, c, a);
    else pill(capG, c.text, y, c.size || 62, { ...c.style, a });
    capG.restore();
  }
  capT.needsUpdate = true; return !!(list.length || sub);
}

// ---------- per-frame state ----------
const tmpV = new THREE.Vector3();
function applyLight(L, f) {
  hemi.color.set(L.sky); hemi.groundColor.set(L.ground); hemi.intensity = L.hemi;
  sun.color.set(L.sun); sun.intensity = L.sunI;
  scene.fog.near = L.fogNear; scene.fog.far = L.fogFar;
  skyU.sunCol.value.set(L.sunDisc || '#000'); skyU.sunSize.value = L.sunSize || 0;
  inkU.sat.value = L.sat ?? 1; inkU.gain.value.set(L.gain || '#ffffff'); inkU.lift.value.set(L.lift || '#000000');
  // v2 two-tone world + lit cards (lights.ts schema). Interiors without a real sun: weak sun + bright violet-blue shade.
  const V3 = (u, v, d) => u.value.set(...(v || d));
  V3(TONE.uLitCol, L.lit, [1.4, 1.36, 1.28]); V3(TONE.uShadeCol, L.shade, [0.45, 0.47, 0.62]); V3(TONE.uShadeLo, L.shadeLo, L.shade || [0.45, 0.47, 0.62]); V3(TONE.uShadeLift, L.lift3, [0.04, 0.05, 0.09]); V3(TONE.uBounce, L.bounce, [0, 0, 0]);
  TONE.uLambert.value = L.lambert ?? 0.35; TONE.uSideK.value = L.sideK ?? 0.84; TONE.uTerm.value = L.term ?? 0.2; TONE.uSat.value = L.wsat ?? 1.05; TONE.uPtK.value = L.ptK ?? 1;
  V3(CHAR.uCharTint, L.charTint, [1, 0.96, 0.94]); CHAR.uCharShade.value = L.charShade ?? 0.86; CHAR.uGrad.value = L.charGrad ?? 0.07; CHAR.uBodyGrad.value = L.bodyGrad ?? 0.2;
  V3(CHAR.uSideTint, L.sideTint, [0.92, 0.9, 0.96]); CHAR.uCardPt.value = L.cardPt ?? 0.6; CARD_K.uGain.value = L.cardGain ?? 1.03;
  untone(L.fog, scene.fog.color); untone(L.skyTop, skyU.top.value); untone(L.skyHor, skyU.hor.value);
  // v3 sky: 5 stops by elevation when the preset names one (L.sky5)
  const s5 = OFF.has('sky5') ? null : typeof L.sky5 === 'string' ? SKY5[L.sky5] : L.sky5;
  skyU.five.value = s5 ? 1 : 0;
  if (s5) { s5.c.forEach((h, i) => untone(h, skyU['c' + i].value)); const e = s5.e.map(rx); skyU.e.value.set(e[1], e[2], e[3], e[4]); }
  // v3 clouds: palette per light
  if (cloudsHD) { const pal = L.cloud ?? (L.grade === 'golden' ? 'golden' : L.grade === 'night' ? 'night' : 'day'), maps = cloudSet(pal);
    for (const c of clouds) { c.material.map = maps[c.userData.ci % 4]; c.visible = L.clouds !== false && (!WORLDP || WORLDP.clouds !== false); } }
  inkU.fogColor.value.copy(scene.fog.color); maskU.fogRange.value.set(scene.fog.near, scene.fog.far);
  setGrade(dofU, L.grade || 'day', L.gradeAmt ?? 1);
  if (L.waterDeep) { waterU.deep.value.set(L.waterDeep); waterU.shal.value.set(L.waterShal); waterU.glint.value.set(L.glint); }
}
const sunCache = new Map();
/** sun direction (towards the sun). L.rel = camera-relative, frozen per shot (lights.ts / world.ts shotSun): az 0 = backlight,
 *  +90 = screen right, 180 = from behind the camera. Otherwise az/el are world angles (interiors: the window).
 *  Per-shot override: SHOTS entry { sunAz, sunEl }. */
function sunDirFor(S, L) {
  const az = rx(S.sunAz ?? L.az), el = rx(S.sunEl ?? L.el);
  if (!L.rel) return tmpV.set(Math.cos(el) * Math.cos(az), Math.sin(el), Math.cos(el) * Math.sin(az));
  const key = S.id + '|' + az + '|' + el; let d = sunCache.get(key);
  if (!d) { let fx = 0, fz = 0; for (let f = S.a; f <= S.b; f += 3) { const C = camAt(f), x = C.look[0] - C.pos[0], z = C.look[2] - C.pos[2], l = Math.hypot(x, z) || 1; fx += x / l; fz += z / l; }
    const l = Math.hypot(fx, fz) || 1; fx /= l; fz /= l; const hx = fx * Math.cos(az) - fz * Math.sin(az), hz = fz * Math.cos(az) + fx * Math.sin(az);
    d = [hx * Math.cos(el), Math.sin(el), hz * Math.cos(el)]; sunCache.set(key, d); }
  return tmpV.set(...d);
}
/** shadow camera. v3 (world.ts, port-plan 23): when the preset gives no shadowExt (or L.shadowFit), the frustum is fitted
 *  to the camera distance: Rr = clamp(dist x 1.15 + 7, 12, 95) m (>= 30 when cards cast shadows at golden hour), sun 220 m
 *  out, near 20 / far 480, normalBias scaled by Rr / 12. A preset shadowExt keeps the old fixed frustum. */
function placeSun(L, focus, S) {
  sunDirFor(S, L); skyU.sunDir.value.copy(tmpV);
  const sc = sun.shadow.camera;
  if (!OFF.has('fit') && (L.shadowFit || ON.has('fit') || L.shadowExt === undefined)) {
    let Rr = Math.min(95, Math.max(12, camera.position.distanceTo(focus) * 1.15 + 7)); if (L.actorShadow) Rr = Math.max(Rr, 30);
    sun.position.copy(focus).addScaledVector(tmpV, 220); sun.target.position.copy(focus);
    sun.shadow.bias = L.bias ?? -0.00025; sun.shadow.normalBias = (L.normalBias ?? 0.015) * (Rr / 12);
    sc.left = -Rr; sc.right = Rr; sc.top = Rr; sc.bottom = -Rr; sc.near = 20; sc.far = 480; sc.updateProjectionMatrix();
    if (SOFT) sun.shadow.radius = Math.max(1, Math.min(5, (L.shadowSoft ?? 2) / 100 / (2 * Rr / SUN_MAP)));
    return;
  }
  sun.position.copy(focus).addScaledVector(tmpV, 30); sun.target.position.copy(focus);
  sun.shadow.bias = L.bias ?? -0.0004; sun.shadow.normalBias = L.normalBias ?? 0.02;
  const ext = L.shadowExt || 6; sc.left = -ext; sc.right = ext; sc.top = ext; sc.bottom = -ext; sc.near = 1; sc.far = 80; sc.updateProjectionMatrix();
  if (SOFT) sun.shadow.radius = Math.max(1, Math.min(5, (L.shadowSoft ?? 2) / 100 / (2 * ext / SUN_MAP)));
}
/** golden sun disc + halo sprites (world.ts): L.sunSprite = true; halo colour = L.sunDisc x 1.3 */
function placeSunSprites(L) {
  const on = !!L.sunSprite && !OFF.has('sunsprite') && tmpV.y > -0.05; sunDisc.visible = sunHalo.visible = on; if (!on) return;
  sunDisc.position.copy(camera.position).addScaledVector(tmpV, 900); sunDisc.scale.setScalar(2 * 900 * Math.tan(rx(1.7)));
  sunHalo.position.copy(sunDisc.position); sunHalo.scale.setScalar(2 * 900 * Math.tan(rx(24)));
  sunHalo.material.color.set(L.sunDisc || '#ffcf9e').multiplyScalar(1.3);
  sunDisc.quaternion.copy(camera.quaternion); sunHalo.quaternion.copy(camera.quaternion);
}

const ONE2 = [1, 1], tmpK = new THREE.Vector3(); let keyLamp = null;   // keyLamp: the shadow-casting lamp cards answer to (set by applyLamps, P4)
/** unit vector from actor a toward the key shadow light: the first shadow lamp if there is one, else the sun */
function keyDir(a, out) {
  if (keyLamp) return out.set(keyLamp.position.x - a.x, keyLamp.position.y - (a.y + 1.1 * (a.s || 1)), keyLamp.position.z - a.z).normalize();
  return out.copy(tmpV);
}
function drawActors(list, cam, L) {
  cards.forEach((c) => { c.mesh.visible = c.blob.visible = c.tail.visible = c.sh.visible = false; });
  cardTick++; const pxK = H / (2 * Math.tan(rx(cam.fov) / 2));     // internal px per metre at 1 m
  const blobT = blobTex(L.blob || [0.62, 0.58, 0.58]), tailT = blobTex(L.tailCol || [0.42, 0.44, 0.62], 'tail');
  const ax = -tmpV.x, az = -tmpV.z, al = Math.hypot(ax, az) || 1, tailOn = !L.actorShadow && L.tail !== false && tmpV.y > 0.05;
  list.forEach((a, i) => {
    const c = getCard(i), s = a.s || 1;
    const dist = Math.hypot(cam.position.x - a.x, cam.position.y - (a.y + 1.1 * s), cam.position.z - a.z) / s;
    c.draw(a.key, a.draw, CM / dist * pxK);
    const fx = (a.alpha ?? 1) < 1 || (a.order || 2) >= 5 || a.unlit;   // fades + effect cards stay unlit (they glow)
    c.mesh.material = fx ? c.basic : c.lit; c.mesh.userData.cardFx = fx;
    c.basic.color.set(a.tint || '#ffffff'); c.basic.opacity = a.alpha ?? 1; c.lit.color.set(a.litTint || '#ffffff');
    c.mesh.visible = true; c.mesh.position.set(a.x, a.y, a.z);
    const sq = a.sq || ONE2; c.mesh.scale.set(s * sq[0] * (a.flip ? -1 : 1), s * sq[1], s);      // a.sq = [sx, sy]: squash / stretch about the soles, no redraw
    let yaw = Math.atan2(cam.position.x - a.x, cam.position.z - a.z);                              // the card faces the lens (yaw only)
    if (a.turn && a.turn !== 'cam') {   // v4: a.turn = { az, max }: it may turn at most `max` deg away from the compass direction it faces (seated / prop-bound actors)
      const hd = Math.PI - (a.turn.az ?? 180) * Math.PI / 180, mx = (a.turn.max ?? 35) * Math.PI / 180, d = Math.atan2(Math.sin(yaw - hd), Math.cos(yaw - hd));
      yaw = hd + Math.max(-mx, Math.min(mx, d)); }
    yaw += a.yaw || 0;
    c.mesh.rotation.set(0, yaw, a.roll || 0); c.mesh.renderOrder = a.order || 2;
    const casts = !fx && (a.shadow ?? !!(L.actorShadow || keyLamp));
    if (PROXY) {
      c.mesh.castShadow = false; c.sh.visible = casts;
      if (casts) { keyDir(a, tmpK); c.sh.position.copy(c.mesh.position); c.sh.scale.copy(c.mesh.scale); c.sh.rotation.set(0, Math.atan2(tmpK.x, tmpK.z), a.roll || 0);
        c.liftW.value.copy(tmpK).multiplyScalar(0.9 * s); }                                         // the visible card looks up its shadow 0.9 m nearer the light: past its own proxy
      else c.liftW.value.set(0, 0, 0);
    } else { c.mesh.castShadow = casts; c.liftW.value.set(0, 0, 0); }
    const g0 = a.ground ?? GROUND;                       // v3 fix: the contact pool is placed when the feet are ON the ground
    if (a.blob !== false && a.y - g0 < 0.15) {
      const gy = g0 + 0.012;
      c.blob.material.map = blobT; c.blob.visible = true; c.blob.rotation.set(-Math.PI / 2, 0, yaw);   // v4: turns with the card, so its width on screen is the same from every side
      c.blob.position.set(a.x + ax / al * 0.12 * s, gy, a.z + az / al * 0.12 * s); c.blob.scale.set(0.72 * s, 0.5 * s, 1);
      if (tailOn) { const len = Math.min(2.4, Math.max(0.5, 1.6 / Math.tan(Math.asin(Math.min(0.99, tmpV.y))))) * s;
        c.tail.material.map = tailT; c.tail.visible = true; c.tail.rotation.set(-Math.PI / 2, 0, Math.atan2(-ax / al, -az / al));
        c.tail.position.set(a.x + ax / al * len * 0.5, gy - 0.002, a.z + az / al * len * 0.5); c.tail.scale.set(0.72 * s, len, 1); }
    }
  });
}


const helmetState = (h) => {
  helmet.visible = !!h; if (!h) return;
  helmet.position.set(h.x, h.y, h.z); helmet.rotation.set(h.rx || 0, h.ry || 0, h.rz || 0); helmet.scale.setScalar(h.s || 0.17);
};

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

// '#on=prof': time every pass (the GPU is forced to finish after each one by reading one pixel of a 1x1 copy of its
// output). window.__prof = { pass: total ms }, window.__profN = frames; prof.mjs prints the table. Costs time itself: tests only.
const PROF = ON.has('prof'); window.__prof = {}; window.__profN = 0;
const profRT = PROF ? new THREE.WebGLRenderTarget(1, 1, { depthBuffer: false }) : null, profU = { t: { value: null } }, profPx = new Uint8Array(4);
const profScene = PROF ? fs(new THREE.ShaderMaterial({ uniforms: profU, vertexShader: FSV, fragmentShader: 'uniform sampler2D t; void main(){ gl_FragColor = texture2D(t, vec2(.5)); }', depthTest: false, depthWrite: false })) : null;
let profT = 0;
const tick = PROF ? (name, tex) => { if (tex) { profU.t.value = tex; renderer.setRenderTarget(profRT); renderer.render(profScene, fsCam); renderer.readRenderTargetPixels(profRT, 0, 0, 1, 1, profPx); }
  const t = performance.now(); if (name) window.__prof[name] = (window.__prof[name] || 0) + t - profT; profT = t; } : () => {};
/** one complete picture of frame f (colour -> normal/depth -> ink -> [bloom] -> lens -> tone -> grade) into target */
function renderLayer(f, target) {
  tick();
  const S = shotAt(f), L = lightFor(S, f), C = camAt(f);
  applyLight(L, f);
  camera.position.set(...C.pos); camera.up.set(0, 1, 0); camera.lookAt(...C.look); camera.rotateZ(rx(C.roll || 0));
  camera.fov = C.fov; camera.updateProjectionMatrix(); camera.updateMatrixWorld();
  LIFE.frame(f);
  const W_ = worldAt(f); if (WORLDP) WORLDP.state?.(S, f, K, W_); else BRIDGE.worldState(W_, f);
  FG.update(f, S);
  applyLamps(L, W_);
  placeSun(L, new THREE.Vector3(...(C.shadowAt || C.look)), S);
  envFor(S, L);
  placeSunSprites(L);
  const ctx = { light: CARDN ? -Math.PI / 2 : light2D(tmpV, camera), L, S, cam: camera };   // v4: fixed top light in the drawing, the shader does the direction
  drawActors([...actorsAt(f, T, ctx), ...fxAt(f, T, ctx)], camera, L);
  tick('state + cards');
  helmetState(W_.helmet);
  sky.position.copy(camera.position);
  for (const c of clouds) { c.quaternion.copy(camera.quaternion);   // v4: clouds drift (L.cloudDrift, default 1 = about 1 deg per 30 s)
    const a = c.userData.a + f * 0.00002 * (L.cloudDrift ?? 1) * (1 + (c.userData.ci % 3) * 0.35); c.position.x = Math.cos(a) * c.userData.d; c.position.z = Math.sin(a) * c.userData.d; }
  // pass A: colour
  renderer.setRenderTarget(rtColor); renderer.setClearColor(0x000000, 1); renderer.clear(); renderer.render(scene, camera);
  window.__calls = renderer.info.render.calls; window.__tris = renderer.info.render.triangles;   // render.mjs MEM=1 prints them
  tick('shadow + colour', rtColor.texture);
  // pass B: normal + depth
  const fog = scene.fog; scene.fog = null; const sm = renderer.shadowMap.enabled; renderer.shadowMap.enabled = false; renderer.shadowMap.autoUpdate = false;
  swapForNd(true); renderer.setRenderTarget(rtNd); renderer.setClearColor(0x000000, 0); renderer.clear(); renderer.render(scene, camera); swapForNd(false);
  scene.fog = fog; renderer.shadowMap.enabled = sm; renderer.shadowMap.autoUpdate = true;
  tick('normal + depth', rtNd.texture);
  if (window.DEBUG_ND) { const dm = new THREE.MeshBasicMaterial({ map: rtNd.texture }); const ds = fs(dm); renderer.setRenderTarget(target); renderer.render(ds, fsCam); return; }
  // ink
  const D = dofAt(f);
  inkU.flash.value = window.DEBUG_E ? -1 : (C.flash || 0);
  maskU.p00.value = camera.projectionMatrix.elements[0]; maskU.p11.value = camera.projectionMatrix.elements[5];
  if (INKSKIP) renderEdgeMap();
  renderer.setRenderTarget(rtMask); renderer.render(maskScene, fsCam);
  tick('ink mask', rtMask.texture);
  renderer.setRenderTarget(rtInk); renderer.render(inkScene, fsCam);
  tick('ink composite', rtInk.texture);
  // bloom (emissive only)
  const Fh = (filmAt(f) || {}).halo || 0; let bl = bloomFor(L); if (!bl && GLOW2 && Fh > 0 && !OFF.has('bloom')) bl = { intensity: 0 };
  if (bl) {
    if (GLOW2) renderGlow();
    if (!bloomFX) bloomFX = makeBloom(GLOW2 ? rtGlow.texture : rtInk.texture, { levels: bloomDefaults.levels + Math.round(Math.log2(IPX)), ...bl, ...(GLOW2 ? { threshold: -1e3 } : {}) }, [W >> 1, H >> 1]);
    bloomFX.set(GLOW2 ? { radius: bl.radius ?? bloomDefaults.radius } : bl); bloomFX.render(renderer);
    dofU.tBloom.value = bloomFX.texture; dofU.bloomI.value = bl.intensity ?? bloomDefaults.intensity;
    dofU.tHalo.value = bloomFX.wide; dofU.haloI.value = GLOW2 ? (bl.halo ?? 0.1) + Fh * 0.6 : 0;   // an old story's filmAt().halo lands on the wide halo
  } else { dofU.bloomI.value = 0; dofU.haloI.value = 0; }
  if (bl) tick('glow + blur', bloomFX.texture);
  // lens + tone map + grade
  dofU.focus.value = D.focus; dofU.cinf.value = D.cinf * IPX; dofU.near.value = D.near ?? 1;
  dofU.nearScale.value = D.nearScale ?? (D.near !== undefined ? D.near * 1.2 : LENS.nearScale);
  if (lensPre) { for (const k of ['focus', 'cinf', 'nearScale', 'maxCoC']) lensPre.u[k].value = dofU[k].value; lensPre.render(renderer); }
  renderer.setRenderTarget(target); renderer.render(dofScene, fsCam);
  if (PROF && target) tick('lens + tone + grade', target.texture);
}
// sub-pixel supersampling (2026-11-12): SS_N renders with rotated-grid sub-pixel camera offsets, averaged. Stops thin far detail
// (ink on cables/poles/grilles, lit slivers) from popping on and off while the camera creeps. Measured on the garbage-truck end
// shot: building flicker -25..-33 % alone, -47..-52 % after the z-fight fix; +0.1-0.2 s/f on d3d11, +33 MB.
// '#off=ss' = one render; window.SS = 1 | 2 | 4.
// resolve (v4): internal picture(s) -> output size, gentle sharpen, film look. RS >= 1.5: ONE internal picture, shrunk with
// a 4-tap box per output pixel (the exact 2x2 average at RS 2). RS 1 keeps the 2026-11-12 jitter: SS_N pictures averaged
// ('#off=ss' = one; #ssj=N or window.SS forces N at any RS). Sharpen = contrast-adaptive (strong edges such as ink are left
// alone, so nothing rings): window.SHARP = unsharp amount, default 0.3, '#off=sharp'. The pass always runs.
const SS_N = OFF.has('ss') ? 1 : Math.min(4, window.SS ?? hashNum('ssj', RS >= 1.5 ? 1 : 4)), SS_J = [[-0.125, -0.375], [0.375, -0.125], [0.125, 0.375], [-0.375, 0.125]];
const SHARP = OFF.has('sharp') ? 0 : (window.SHARP ?? 0.3);
let ssFX = null;
function makeSS(n) {
  const T = []; for (let i = 0; i < n; i++) { const t = new THREE.WebGLRenderTarget(W, H, { depthBuffer: false }); t.texture.colorSpace = THREE.SRGBColorSpace; T.push(t); }
  const u = { t0: { value: T[0].texture }, t1: { value: T[1 % n].texture }, t2: { value: T[2 % n].texture }, t3: { value: T[3 % n].texture },
    ires: { value: new THREE.Vector2(W, H) }, ores: { value: new THREE.Vector2(OW, OH) }, sharpT: { value: SHARP / (1 + SHARP) },
    nd: { value: rtNd.texture }, mbK: { value: 0 }, mPrev: { value: new THREE.Matrix4() }, mNext: { value: new THREE.Matrix4() }, p00: { value: 1 }, p11: { value: 1 }, ...filmU };
  // textureLod everywhere in this shader: with plain texture2D the HLSL compiler has to FLATTEN every branch (it cannot take
  // derivatives inside one), so the unused film / motion-blur paths all ran: 376 ms per frame instead of ~30.
  const jit = n === 1 ? 'textureLod(t0, p, 0.).rgb' : n === 2 ? '0.5 * (textureLod(t0, p, 0.).rgb + textureLod(t1, p, 0.).rgb)'
    : '0.25 * (textureLod(t0, p, 0.).rgb + textureLod(t1, p, 0.).rgb + textureLod(t2, p, 0.).rgb + textureLod(t3, p, 0.).rgb)';
  const box = RS > 1.01 ? `vec2 o = ${(0.25 * RS).toFixed(4)} / ires; return 0.25 * (jit(p + o) + jit(p - o) + jit(p + vec2(o.x, -o.y)) + jit(p + vec2(-o.x, o.y)));` : 'return jit(p);';
  const mat = new THREE.ShaderMaterial({ uniforms: u, vertexShader: 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = vec4(position.xy, 0., 1.); }', depthTest: false, depthWrite: false,
    fragmentShader: `uniform sampler2D t0, t1, t2, t3, nd; uniform vec2 ires, ores; uniform float sharpT, mbK, p00, p11; uniform mat4 mPrev, mNext; varying vec2 vUv; ${FILM_GLSL}
    vec3 jit(vec2 p){ return ${jit}; }
    vec3 box(vec2 p){ ${box} }
    // camera motion blur (v4, orbits): where this pixel's surface sits on screen at the shutter's start and end, from its depth
    vec2 vel(vec2 p, out float d){ d = textureLod(nd, p, 0.).a; if (d <= 0.) d = 4000.; vec2 q = p * 2. - 1.;
      vec4 vp = vec4(q.x * d / p00, q.y * d / p11, -d, 1.), a = mPrev * vp, b = mNext * vp;
      if (a.w <= 0. || b.w <= 0.) return vec2(0.); return (b.xy / b.w - a.xy / a.w) * 0.5; }
    vec3 avg(vec2 p){
      if (mbK > 0.) { float d0; vec2 v = vel(p, d0); float l = length(v * ores);
        if (l >= 1.) { v *= min(1., 72. * ores.y / 1920. / l); l = length(v * ores); vec3 acc = vec3(0.); float ws = 0.;
          for (int i = 0; i < 13; i++) { vec2 q = p + v * (float(i) / 12. - 0.5); float ds; vec2 vs = vel(q, ds);
            float w = ds >= d0 * 0.97 ? 1. : clamp(length(vs * ores) / l, 0., 1.);   // a nearer, slower thing (the locked subject) never smears into the background
            if (q.x < 0. || q.x > 1. || q.y < 0. || q.y > 1.) w = 0.;
            acc += box(q) * w; ws += w; }
          return acc / max(ws, 1e-3); } }
      vec3 c = box(p); if (sharpT <= 0.) return c;
      vec2 d = 1. / ores; vec3 n = box(p + vec2(0., d.y)), s = box(p - vec2(0., d.y)), e = box(p + vec2(d.x, 0.)), w = box(p - vec2(d.x, 0.));
      vec3 mn = min(c, min(min(n, s), min(e, w))), mx = max(c, max(max(n, s), max(e, w)));
      vec3 wk = -0.25 * sharpT * sqrt(clamp(min(mn, 1. - mx) / max(mx, vec3(1e-3)), 0., 1.));
      return clamp((c + (n + s + e + w) * wk) / (1. + 4. * wk), 0., 1.); }
    void main(){ gl_FragColor = linearToOutputTexel(vec4(film(vUv), 1.)); }` });
  mat.toneMapped = false; const sc = fs(mat);
  return { T, u, render() { renderer.setRenderTarget(null); renderer.render(sc, fsCam); } };
}
// ---------- film look (2026-11-13, "make it perfect"): story.filmAt(f) -> { grain, vig, ca, halo } (all 0 = off) ----------
// grain: animated luma grain (0.02-0.05 = 35 mm), vig: corner darkening (0.2-0.45), ca: lateral colour fringe at the edges
// in pixels (0.6-1.5, dream shots), halo: soft glow of the brightest areas (halation, 0.1-0.3). Applied on the averaged SS
// picture (after the tone map + grade, before the captions, so text stays sharp). '#off=film' renders without it.
const filmAt = OFF.has('film') ? () => null : STORY.filmAt || (() => window.FILM || null);
const filmU = { grain: { value: 0 }, vig: { value: 0 }, ca: { value: 0 }, halo: { value: 0 }, seed: { value: 0 }, res: { value: new THREE.Vector2(CW, CH) } };   // design px: the film look is the same at every output size
const FILM_GLSL = `uniform float grain, vig, ca, halo, seed; uniform vec2 res;
  vec3 avg(vec2 p);
  float h21(vec2 p){ p = fract(p * vec2(123.34, 456.21)); p += dot(p, p + 45.32); return fract(p.x * p.y); }
  vec3 film(vec2 uv){
    vec2 d = uv - 0.5; vec3 c;
    if (ca > 0.) { vec2 o = d * ca * 2. / res; c = vec3(avg(uv + o).r, avg(uv).g, avg(uv - o).b); } else c = avg(uv);
    ${GLOW2 ? '' : `if (halo > 0.) { vec3 b = vec3(0.); for (int i = 0; i < 8; i++) { float a = float(i) * 0.785; b += max(avg(uv + vec2(cos(a), sin(a)) * 14. / res) - 0.72, 0.); }
      c += b * 0.125 * halo * vec3(1.0, 0.92, 0.85) * 2.2; }`}
    float r2 = dot(d * vec2(0.62, 1.), d * vec2(0.62, 1.)); c *= 1. - vig * smoothstep(0.08, 0.42, r2);
    if (grain > 0.) { vec2 px = floor(uv * res * 0.5); float n = h21(px + seed * 17.13) + h21(px * 1.37 + seed * 3.7) - 1.;
      vec3 g = pow(max(c, 0.), vec3(1. / 2.2)); float l = dot(g, vec3(0.299, 0.587, 0.114));   // in display space: this pass is linear (sRGB comes after), and linear grain boiled in the darks
      c = pow(max(g + n * grain * (0.35 + 0.65 * (1. - l)), 0.), vec3(2.2)); }
    return c; }`;
/** the graded picture of frame f (single layer or crossfade) into target (null = screen) */
function renderPicture(f, target) {
  const layers = !OFF.has('xfade') && STORY.layersAt ? STORY.layersAt(f) : null;
  if (layers && layers.length > 1) {
    if (!xfadeFX) xfadeFX = makeXfade(W, H);
    const run = (l, t) => (l.shot && STORY.withShot ? STORY.withShot(l.shot, () => renderLayer(l.f ?? f, t)) : renderLayer(l.f ?? f, t));
    run(layers[0], xfadeFX.A); run(layers[layers.length - 1], xfadeFX.B); xfadeFX.render(renderer, layers[layers.length - 1].alpha, target);
  } else renderLayer(f, target);
}
// camera motion blur (v4). shot.mb = shutter as a fraction of the frame (0 = off, 0.5 = 180 deg). Left out, it switches itself
// on for shots whose lens TURNS fast (orbits, whip pans): 0.3 x smoothstep(0.25, 0.5 deg per frame). Off on crossfade frames
// and with '#off=mb'. It runs in the resolve pass at output size: each pixel is re-projected with its depth into the lens
// positions at f - shutter/2 and f + shutter/2 and smeared between the two; the subject an orbit is locked on stays sharp.
const mbCam = new THREE.PerspectiveCamera(40, W / H, 0.08, 1500), mbA = new THREE.Vector3(), mbB = new THREE.Vector3();
function mbPose(ff, out, fwd) {
  const C = camAt(ff); mbCam.position.set(...C.pos); mbCam.up.set(0, 1, 0); mbCam.lookAt(...C.look); mbCam.rotateZ(rx(C.roll || 0));
  mbCam.fov = C.fov; mbCam.updateProjectionMatrix(); mbCam.updateMatrixWorld();
  if (fwd) mbCam.getWorldDirection(fwd);
  if (out) out.multiplyMatrices(mbCam.projectionMatrix, mbCam.matrixWorldInverse).multiply(camera.matrixWorld);   // this frame's view space -> that pose's clip space
}
function mbSetup(f, u) {
  u.mbK.value = 0; if (OFF.has('mb')) return;
  const S = shotAt(f); let sh = S.mb;
  if (STORY.layersAt && !OFF.has('xfade')) { const ly = STORY.layersAt(f); if (ly && ly.length > 1) return; }
  const cl = (x) => Math.max(S.a, Math.min(S.b, x));
  if (sh === undefined) { mbPose(cl(f - 0.5), null, mbA); mbPose(cl(f + 0.5), null, mbB);
    const deg = Math.acos(Math.min(1, mbA.dot(mbB))) * 180 / Math.PI / Math.max(1e-3, cl(f + 0.5) - cl(f - 0.5)), k = Math.min(1, Math.max(0, (deg - 0.25) / 0.25));
    sh = 0.3 * k * k * (3 - 2 * k); }
  if (!(sh > 0.01)) return;
  mbPose(cl(f - sh / 2), u.mPrev.value); mbPose(cl(f + sh / 2), u.mNext.value);
  u.p00.value = camera.projectionMatrix.elements[0]; u.p11.value = camera.projectionMatrix.elements[5]; u.mbK.value = 1;
}
window.renderFrame = (f) => {
  if (!ssFX) ssFX = makeSS(SS_N);
  for (let i = 0; i < SS_N; i++) {
    if (SS_N > 1) { const [jx, jy] = SS_J[(i * 4) / SS_N]; camera.setViewOffset(W, H, jx, jy, W, H); }
    renderPicture(f, ssFX.T[i]);
  }
  camera.clearViewOffset();
  const F = filmAt(f) || {}; filmU.grain.value = F.grain || 0; filmU.vig.value = F.vig || 0; filmU.ca.value = F.ca || 0; filmU.halo.value = GLOW2 ? 0 : F.halo || 0; filmU.seed.value = (f * 0.6180339) % 1;
  mbSetup(f, ssFX.u);
  ssFX.render();
  if (PROF) { const gl = renderer.getContext(); renderer.setRenderTarget(null); gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, profPx); tick('resolve + film'); window.__profN++; }
  if (drawCaps(capsAt(f), subsAt(f))) { renderer.autoClear = false; renderer.setRenderTarget(null); renderer.render(capScene, fsCam); renderer.autoClear = true; }
  return true;
};
// ---------- stage tools (v4.1; owner, 16 Nov 2026: "think where you place the character and build the map that way, so it
// is not blank"). bgStats(f): how much of the picture shows NOTHING behind the subject. stageSheet(i): the plan of shot i
// (north up) with the actors, the camera path and what the lens covers, plus its first / middle / last frame with the empty
// pixels in magenta. Both read a small normal + depth render (the ink contract), so light, fog colour and DOF do not
// matter. Driver: tools/stage.mjs. A shot that is open on purpose says why: SHOTS entry `open: 'sky reveal'`. ----------
const STG = { rt: {}, W: 54, H: 96, u: { nd: { value: null }, camW: { value: new THREE.Matrix4() }, k: { value: new THREE.Vector4() }, ground: { value: 0 }, cut: { value: 25.5 } } };
STG.plan = new THREE.ShaderMaterial({ side: THREE.DoubleSide,   // plan pass: a BACK face seen from above = the inside of a solid that the cut plane opened (a wall under a ceiling)
  vertexShader: 'varying float vD; void main(){ vec4 mv = modelViewMatrix * vec4(position, 1.); vD = -mv.z; gl_Position = projectionMatrix * mv; }',
  fragmentShader: 'varying float vD; void main(){ gl_FragColor = vec4(gl_FrontFacing ? 1. : 0., 1., 1., vD); }' });
// k = (half width, half height at 1 m, 0) for a lens, (half width, half height, 1) for the plan camera.
// out: R = class (0 nothing, .25 ground, .5 set, .75 card), G = height over the ground / 25.5 m, B = distance / 127.5 m
STG.mat = new THREE.ShaderMaterial({ uniforms: STG.u, vertexShader: 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = vec4(position.xy, 0., 1.); }',
  fragmentShader: `uniform sampler2D nd; uniform mat4 camW; uniform vec4 k; uniform float ground, cut; varying vec2 vUv;
    void main(){ vec4 s = texture2D(nd, vUv); vec2 n = vUv * 2. - 1.; bool plan = k.z > .5;
      if (s.a <= 0.) { gl_FragColor = vec4(0., (mat3(camW) * vec3(n * k.xy, -1.)).y > 0. ? 1. : 0., 1., 1.); return; }   // nothing: G = 1 the ray goes up (sky), 0 it goes down (a hole: the ground ends there)
      vec3 v = vec3(n * k.xy * (plan ? 1. : s.a), -s.a);
      float y = (camW * vec4(v, 1.)).y - ground; if (plan && s.r < .5) y = cut;
      bool card = !plan && s.r + s.g + s.b < .01;
      gl_FragColor = vec4(card ? .75 : y < .3 ? .25 : .5, clamp(y / 25.5, 0., 1.), clamp(s.a / 127.5, 0., 1.), 1.); }` });
STG.sc = fs(STG.mat);
/** class map of what `cam` sees: w x h RGBA bytes, row 0 = bottom (an orthographic `cam` = the plan, cards hidden) */
function stageClass(cam, w, h, ground, cut) {
  const key = w + 'x' + h, T = STG.rt[key] || (STG.rt[key] = { nd: new THREE.WebGLRenderTarget(w, h, { type: THREE.HalfFloatType, minFilter: THREE.NearestFilter, magFilter: THREE.NearestFilter }), out: new THREE.WebGLRenderTarget(w, h), px: new Uint8Array(w * h * 4) });
  const cc = renderer.getClearColor(new THREE.Color()), ca = renderer.getClearAlpha(), plan = !!cam.isOrthographicCamera;
  const hid = plan ? cards.filter((c) => c.mesh.visible) : []; hid.forEach((c) => { c.mesh.visible = false; });
  cam.updateMatrixWorld(); swapForNd(true); if (plan) scene.overrideMaterial = STG.plan;
  renderer.setRenderTarget(T.nd); renderer.setClearColor(0x000000, 0); renderer.clear(); renderer.render(scene, cam);
  scene.overrideMaterial = null; swapForNd(false); hid.forEach((c) => { c.mesh.visible = true; });
  STG.u.nd.value = T.nd.texture; STG.u.camW.value.copy(cam.matrixWorld); STG.u.ground.value = ground; STG.u.cut.value = cut || 25.5;
  if (plan) STG.u.k.value.set(cam.right, cam.top, 1, 0); else { const t = Math.tan(rx(cam.fov) / 2); STG.u.k.value.set(t * cam.aspect, t, 0, 0); }
  renderer.setRenderTarget(T.out); renderer.render(STG.sc, fsCam); renderer.readRenderTargetPixels(T.out, 0, 0, w, h, T.px);
  renderer.setRenderTarget(null); renderer.setClearColor(cc, ca); return T.px;
}
/** frame f: % of the picture that shows nothing (= sky + hole: nothing below the horizon, the ground ends) / bare ground /
 *  set / cards, and `open` = % of its width with no set at all behind the subject.
 *  flag = nothing > 45 or open > 25 or hole > 4 (limits printed on the sheet) */
window.bgStats = (f) => {
  window.renderFrame(f);
  const S = shotAt(f), far = lightFor(S, f).fogFar || 1e9, w = STG.W, h = STG.H, px = stageClass(camera, w, h, S.ground ?? GROUND), cls = STG.cls || (STG.cls = new Uint8Array(w * h)), n = [0, 0, 0, 0, 0]; let open = 0;
  for (let x = 0; x < w; x++) { let no = 0, set = 0;
    for (let y = 0; y < h; y++) { const i = y * w + x; let c = Math.round(px[i * 4] / 64); if (c && px[i * 4 + 2] * 0.5 > far) c = 0;   // set that the fog has swallowed is nothing too
      else if (!c && px[i * 4 + 1] < 128) c = 4;                                                                             // nothing BELOW the horizon: a hole
      cls[i] = c; n[c]++; if (c === 0 || c === 4) no++; else if (c === 2) set++; }
    if (no > 0.03 * h && set < 0.03 * h) open++; }
  const p = (v) => Math.round(v / (w * h) * 100), r = { f, shot: S.id, nothing: p(n[0] + n[4]), sky: p(n[0]), hole: p(n[4]), ground: p(n[1]), set: p(n[2]), card: p(n[3]), open: Math.round(open / w * 100) };
  r.flag = r.nothing > 45 || r.open > 25 || r.hole > 4; return r;
};
window.stageSheet = (i) => {
  const S = SHOTS[i], m = Math.min(6, (S.b - S.a) >> 3), fr = [S.a + m, Math.round((S.a + S.b) / 2), S.b - m], PW = 640, FW = 270, FH = 480, N = 480, g0 = S.ground ?? GROUND;   // m: stay clear of the crossfades at both ends
  const cv = document.createElement('canvas'); cv.width = PW + FW * 3; cv.height = PW; const g = cv.getContext('2d'); g.fillStyle = '#15151c'; g.fillRect(0, 0, cv.width, cv.height);
  const rows = [], cams = [], acts = [], COL = ['#2fbf71', '#f2c14e', '#e4572e'];
  for (const j of [0, 2, 1]) {   // the middle frame last: the plan shows its world state
    const r = window.bgStats(fr[j]), x0 = PW + j * FW, cell = FW / STG.W; rows[j] = r;
    g.drawImage(canvas, x0, 0, FW, FH);
    for (let y = 0; y < STG.H; y++) for (let x = 0; x < STG.W; x++) { const c = STG.cls[(STG.H - 1 - y) * STG.W + x];
      if (c === 0 || c === 4) { g.fillStyle = c ? 'rgba(255,90,0,0.7)' : 'rgba(255,0,200,0.55)'; g.fillRect(x0 + x * cell, y * cell, cell, cell); } }
    cams[j] = { p: camera.position.clone(), d: camera.getWorldDirection(new THREE.Vector3()), fov: camera.fov };
    if (j === 1) cards.forEach((c) => { if (c.mesh.visible) acts.push(c.mesh.position.clone()); });
  }
  // the plan: round the middle look target, north (-z) up, east (+x) right
  const Cm = camAt(fr[1]), cx = Cm.look[0], cz = Cm.look[2], path = []; let R = 0;
  for (let k = 0; k <= 16; k++) { const C = camAt(Math.round(S.a + (S.b - S.a) * k / 16)); path.push(C.pos); R = Math.max(R, Math.hypot(C.pos[0] - cx, C.pos[2] - cz)); }
  const camR = R, oc = new THREE.OrthographicCamera(-1, 1, 1, -1, 1, 400); oc.up.set(0, 0, -1);
  const plan = (cut) => { oc.left = oc.bottom = -R; oc.right = oc.top = R; oc.position.set(cx, g0 + 150, cz); oc.lookAt(cx, g0, cz); oc.near = cut ? 150 - cut : 1; oc.updateProjectionMatrix(); return stageClass(oc, N, N, g0, cut); };
  R = 70; let pp = plan(0), ext = 0;   // first pass, 140 m wide: how far does the set reach from the subject?
  for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) if (Math.round(pp[(y * N + x) * 4] / 64) === 2) ext = Math.max(ext, Math.abs(x - N / 2), Math.abs(y - N / 2));
  R = S.planR || Math.min(70, Math.max(8, ext / (N / 2) * 70 + 3, camR + 3)); pp = plan(0);   // then the plan is fitted to the whole set (shot field planR = half width in metres)
  let cut = S.planCut || 0; const mid = ((N >> 1) * N + (N >> 1)) * 4, camY = Cm.pos[1] - g0;
  if (!cut && Math.round(pp[mid] / 64) === 2 && pp[mid + 1] / 10 > camY + 0.25) cut = camY + 0.5;   // something hangs over the subject (a ceiling, a roof): open the plan just above the lens
  if (cut) pp = plan(cut);
  const im = g.createImageData(N, N);
  for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) { const s = ((N - 1 - y) * N + x) * 4, d = (y * N + x) * 4, c = Math.round(pp[s] / 64), hgt = pp[s + 1] / 10;
    const col = c === 0 ? [34, 34, 44] : c === 2 ? (hgt > 3 ? [62, 76, 124] : hgt > 1 ? [112, 130, 176] : [168, 180, 208]) : [232, 228, 218];
    im.data[d] = col[0]; im.data[d + 1] = col[1]; im.data[d + 2] = col[2]; im.data[d + 3] = 255; }
  const tc = document.createElement('canvas'); tc.width = tc.height = N; tc.getContext('2d').putImageData(im, 0, 0);
  g.imageSmoothingEnabled = false; g.drawImage(tc, 0, 0, PW, PW); g.imageSmoothingEnabled = true;
  const X = (x) => (x - cx + R) / (2 * R) * PW, Z = (z) => (z - cz + R) / (2 * R) * PW;
  g.save(); g.beginPath(); g.rect(0, 0, PW, PW); g.clip();
  cams.forEach((c, j) => { const a = Math.atan2(c.d.x, c.d.z), hh = Math.atan(Math.tan(rx(c.fov) / 2) * camera.aspect), D = 3 * R;   // what the lens covers (width only)
    g.beginPath(); g.moveTo(X(c.p.x), Z(c.p.z)); for (const s of [-1, 1]) g.lineTo(X(c.p.x + Math.sin(a + s * hh) * D), Z(c.p.z + Math.cos(a + s * hh) * D)); g.closePath();
    g.globalAlpha = 0.22; g.fillStyle = COL[j]; g.fill(); g.globalAlpha = 1; g.strokeStyle = COL[j]; g.lineWidth = 2; g.stroke(); });
  g.strokeStyle = '#111'; g.lineWidth = 3; g.beginPath(); path.forEach((p, k) => g[k ? 'lineTo' : 'moveTo'](X(p[0]), Z(p[2]))); g.stroke();
  const dot = (x, z, r, col) => { g.fillStyle = col; g.strokeStyle = '#111'; g.lineWidth = 2; g.beginPath(); g.arc(X(x), Z(z), r, 0, 7); g.fill(); g.stroke(); };
  cams.forEach((c, j) => dot(c.p.x, c.p.z, 7, COL[j])); acts.forEach((p) => dot(p.x, p.z, 6, '#ff7a1a'));
  g.restore();
  const tx = (s, x, y, col = '#fff') => { g.font = '600 15px sans-serif'; const w = g.measureText(s).width; g.fillStyle = 'rgba(0,0,0,0.62)'; g.fillRect(x - 4, y - 15, w + 8, 21); g.fillStyle = col; g.fillText(s, x, y); return x + w + 14; };
  tx(`${S.id}   f ${S.a}-${S.b}   plan ${Math.round(2 * R)} m wide, north up${cut ? `, cut ${cut.toFixed(1)} m over the floor` : ''}`, 10, 22);
  let lx = tx('lens at the start', 10, PW - 44, COL[0]); lx = tx('middle', lx, PW - 44, COL[1]); lx = tx('end', lx, PW - 44, COL[2]); tx('actor', lx, PW - 44, '#ff7a1a');
  const bar = 5 / (2 * R) * PW; g.fillStyle = '#111'; g.fillRect(10, PW - 24, bar, 6); lx = tx('5 m', 18 + bar, PW - 14); lx = tx('dark = no ground at all', lx, PW - 14, '#b8b8c8'); tx('blue = things that stand (darker = taller)', lx, PW - 14, '#aebcf0');
  rows.forEach((r, j) => { const x0 = PW + j * FW + 8; tx(`f ${r.f}   sky ${r.sky} %`, x0, FH + 24, COL[j]); tx(`nothing ${r.nothing} %  (limit 45)`, x0, FH + 48); tx(`open width ${r.open} %  (limit 25)`, x0, FH + 72);
    tx(`ground ends ${r.hole} %  (limit 4)`, x0, FH + 96);
    tx(!r.flag ? 'ok' : S.open ? 'open on purpose: ' + S.open : 'BLANK BACKGROUND', x0, FH + 120, !r.flag ? '#7fe0a0' : S.open ? '#f2c14e' : '#ff5a8a'); });
  tx('magenta = nothing there (sky, void)', PW + 8, FH + 150, '#ff9be0'); tx('orange = the ground ends (a hole)', PW + 290, FH + 150, '#ffb070');
  return { url: cv.toDataURL('image/jpeg', 0.9), id: S.id, a: S.a, b: S.b, open: S.open || null, rows };
};
window.TOTAL = TOTAL;
window.ready = true;
