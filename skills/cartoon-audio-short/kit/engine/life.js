// Living sets (v4, kit/engine/life.js): small motion that keeps a set alive, all of it a pure function of the frame number
// (main.js calls LIFE.frame(f) before every render, so stills, resumes and re-renders always match).
//   LIFE.wind(group, { amp, freq, y0, span })      leaves / hedges / flags / curtains sway (shader; works on batched meshes)
//   LIFE.particles(parent, { kind, box, n, ... })   dust in a light beam, rain, snow, falling leaves, steam (one draw call)
//   LIFE.swing(f, period, amp, phase)               hanging signs, lamps, cables      LIFE.spin(obj, f, rpm, axis)   fans, wheels
import * as THREE from './lib/three.module.js';

export const TIME = { value: 0 };
/** main.js: once per rendered frame */
export const frame = (f) => { TIME.value = f / 30; };
export const swing = (f, period = 90, amp = 0.05, phase = 0) => amp * Math.sin((f / period) * Math.PI * 2 + phase);
export const spin = (obj, f, rpm = 60, axis = 'y') => { obj.rotation[axis] = (f / 30) * (rpm / 60) * Math.PI * 2; return obj; };

// ---------------------------------------------------------------- wind
const WIND_V = /* glsl */ `
{ vec4 wp = modelMatrix * vec4( transformed, 1.0 ); float wk = clamp( ( wp.y - uWind.z ) * uWind.w, 0.0, 1.0 ); wk *= wk; float ph = wp.x * 0.7 + wp.z * 0.9;
  transformed.x += ( sin( uWindT * uWind.y + ph ) + 0.5 * sin( uWindT * uWind.y * 2.3 + ph * 1.7 ) ) * uWind.x * wk;
  transformed.z += cos( uWindT * uWind.y * 0.8 + ph * 1.3 ) * uWind.x * 0.6 * wk; }`;
const windNd = new Map();
/** the normal + depth twin of a swaying mesh (the ink pass must see the same moved shape, or the outline stays behind) */
const ndFor = (u) => new THREE.ShaderMaterial({ uniforms: { uWindT: TIME, uWind: u }, side: THREE.DoubleSide,
  vertexShader: `uniform float uWindT; uniform vec4 uWind; varying vec3 vN; varying float vD;
    void main(){ vec3 transformed = position; ${WIND_V} vN = normalize(normalMatrix * normal); vec4 mv = modelViewMatrix * vec4(transformed, 1.); vD = -mv.z; gl_Position = projectionMatrix * mv; }`,
  fragmentShader: `varying vec3 vN; varying float vD; void main(){ vec3 n = normalize(vN); if(!gl_FrontFacing) n = -n; gl_FragColor = vec4(n*.5+.5, vD); }` });
/** make every mesh under `root` (or the ones whose material passes `test`) sway. amp = metres at the top, freq = rad/s,
 *  y0 = height where the sway starts, span = metres over which it reaches full strength. Call once, after a Batch is built. */
export function wind(root, { amp = 0.06, freq = 1.3, y0 = 0.6, span = 5, test = null } = {}) {
  const u = { value: new THREE.Vector4(amp, freq, y0, 1 / Math.max(0.01, span)) }, key = [amp, freq, y0, span].join('|');
  root.traverse((o) => {
    if (!o.isMesh || Array.isArray(o.material) || (test && !test(o.material, o))) return;
    const m = o.material;
    if (!m.userData.wind) {
      const prev = m.onBeforeCompile, pk = m.customProgramCacheKey ? m.customProgramCacheKey.bind(m) : () => '';
      m.onBeforeCompile = (sh, r) => { if (prev) prev(sh, r); sh.uniforms.uWindT = TIME; sh.uniforms.uWind = u;
        sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nuniform float uWindT; uniform vec4 uWind;').replace('#include <begin_vertex>', '#include <begin_vertex>\n' + WIND_V); };
      m.customProgramCacheKey = () => pk() + 'wind'; m.userData.wind = key; m.needsUpdate = true;
    }
    let nd = windNd.get(key); if (!nd) { nd = ndFor(u); windNd.set(key, nd); } o.userData.nd = nd;
  });
  return root;
}

// ---------------------------------------------------------------- particles
const KINDS = {
  dust: { size: 0.014, vel: [0.02, 0.012, 0.015], sway: 0.05, stretch: 0, color: '#fff3d6', alpha: 0.55, add: true, soft: 1 },
  rain: { size: 0.012, vel: [0.6, -9, 0.2], sway: 0, stretch: 34, color: '#cfe0f4', alpha: 0.42, add: false, soft: 0.4 },
  snow: { size: 0.03, vel: [0.15, -0.8, 0.1], sway: 0.25, stretch: 0, color: '#ffffff', alpha: 0.9, add: false, soft: 1 },
  leaves: { size: 0.07, vel: [0.5, -0.9, 0.3], sway: 0.5, stretch: 0, color: '#d98a2b', alpha: 1, add: false, soft: 0 },
  steam: { size: 0.22, vel: [0.03, 0.35, 0.02], sway: 0.08, stretch: 0, color: '#ffffff', alpha: 0.16, add: false, soft: 1, grow: 1.8, fade: 1 },
};
/** particles(parent, { kind: 'dust' | 'rain' | 'snow' | 'leaves' | 'steam', box: [x0, y0, z0, x1, y1, z1], n = 200, size, vel,
 *  color, alpha, seed }): n camera-facing specks that drift through the box and wrap round it; ONE instanced draw call, moved
 *  entirely in the shader from LIFE's time. No ink, no shadows. Returns the mesh (mesh.material.uniforms.uAlpha to fade it). */
export function particles(parent, o = {}) {
  const K = { ...KINDS[o.kind || 'dust'], ...o }, n = K.n ?? 200, b = K.box || [-2, 0, -2, 2, 3, 2];
  const g = new THREE.InstancedBufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute([-1, -1, 0, 1, -1, 0, 1, 1, 0, -1, 1, 0], 3)); g.setIndex([0, 1, 2, 0, 2, 3]);
  const seed = new Float32Array(n * 4); let s = (K.seed ?? 7) * 9301 + 49297;
  for (let i = 0; i < n * 4; i++) { s = (s * 9301 + 49297) % 233280; seed[i] = s / 233280; }
  g.setAttribute('seed', new THREE.InstancedBufferAttribute(seed, 4)); g.instanceCount = n;
  const m = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, fog: false, toneMapped: false, blending: K.add ? THREE.AdditiveBlending : THREE.NormalBlending,
    uniforms: { uT: TIME, uB0: { value: new THREE.Vector3(b[0], b[1], b[2]) }, uB1: { value: new THREE.Vector3(b[3] - b[0], b[4] - b[1], b[5] - b[2]) }, uVel: { value: new THREE.Vector3(...K.vel) },
      uSize: { value: K.size }, uSway: { value: K.sway }, uStretch: { value: K.stretch }, uCol: { value: new THREE.Color(K.color) }, uAlpha: { value: K.alpha }, uSoft: { value: K.soft }, uGrow: { value: K.grow || 0 }, uFade: { value: K.fade || 0 }, uSpin: { value: K.spin ?? ((o.kind === "leaves") ? 1 : 0) } },
    vertexShader: `attribute vec4 seed; uniform float uT, uSize, uSway, uStretch, uGrow, uFade, uSpin; uniform vec3 uB0, uB1, uVel; varying vec2 vP; varying float vA;
      void main(){ vec3 v = uVel * (0.6 + 0.8 * seed.w); vec3 q = fract(seed.xyz + v * uT / max(uB1, vec3(1e-3)));
        float life = uVel.y > 0. ? q.y : 1. - q.y;                                   // 0 at birth, 1 at the far end of the box
        vec3 c = uB0 + q * uB1; c.x += sin(uT * (0.7 + seed.w) + seed.x * 40.) * uSway; c.z += cos(uT * (0.5 + seed.z) + seed.y * 40.) * uSway;
        vec4 mv = viewMatrix * modelMatrix * vec4(c, 1.); float sz = uSize * (0.6 + 0.8 * seed.z) * (1. + uGrow * life);
        vec2 off = position.xy * sz; if (uStretch > 0.) { vec3 dv = normalize((viewMatrix * vec4(v, 0.)).xyz); vec2 d2 = normalize(dv.xy + vec2(1e-4)); off = d2 * position.y * sz * uStretch + vec2(-d2.y, d2.x) * position.x * sz; }
        float rot = uT * (1. + seed.x * 3.) * uSpin; mat2 R = mat2(cos(rot), -sin(rot), sin(rot), cos(rot));
        mv.xy += R * off; vP = position.xy; vA = 1. - uFade * life; gl_Position = projectionMatrix * mv; }`,
    fragmentShader: `uniform vec3 uCol; uniform float uAlpha, uSoft; varying vec2 vP; varying float vA;
      void main(){ float r = length(vP); float a = uSoft > 0. ? smoothstep(1., 1. - uSoft, r) : step(max(abs(vP.x), abs(vP.y) * 0.6), 0.95); if (a <= 0.003) discard; gl_FragColor = vec4(uCol, a * uAlpha * vA); }` });
  const mesh = new THREE.Mesh(g, m); mesh.frustumCulled = false; mesh.userData.ndSkip = true; mesh.castShadow = mesh.receiveShadow = false; mesh.renderOrder = 4; parent.add(mesh); return mesh;
}
