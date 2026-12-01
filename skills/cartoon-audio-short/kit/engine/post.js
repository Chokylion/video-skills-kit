// Post v3 for the 2.5D engine: lens blur v2, bloom for emissive parts only, crossfade composite.
// Ported from github.com/mromidev/claude-animated-shorts (MIT): templates/bridge/lensblur.ts (thin-lens gather with the
// occlusion rule, near-field spread and the 16-tap pre-pass), Bridge.tsx (bloom: threshold, 6-level mip chain from
// 540x960, radius .6, ADD) and story.ts layersAt (crossfades). Adapted to our engine: one Playwright page, plain three r160
// render targets, depth from our normal+depth target (rtNd alpha = linear view depth, 0 = sky), output 1080x1920 only.
import * as THREE from './lib/three.module.js';

/* ───────────── lens blur v2 ─────────────
 * CoC radius (px at 1080x1920) = cInf * |1 - focus / depth|, x nearScale in front of the focus plane, clamped to maxCoC.
 * main gather: TAPS-tap Vogel disc over SPREAD x the CoC. A sample counts only if its own CoC reaches this pixel, and a
 * farther sample may never spread wider than this pixel's own CoC (sharp subjects keep clean silhouettes).
 * near field: NEAR_TAPS taps out to maxCoC, only samples in FRONT of this pixel, so a blurred foreground spreads over the
 * sharper pixels behind it (the reference's framing props). Fixed pattern: no grain, no frame-to-frame flicker.
 * pre-pass (opt-in): 16 taps over 0.287 x the CoC first, then the main pass over 0.958 x: a smooth disc instead of
 * TAPS visible copies of every edge. */
export const lensDefaults = { taps: 48, nearTaps: 32, maxCoC: 24, nearScale: 1.2, pre: false };
// jit (v4, RS >= 1.5): each internal pixel turns the tap spiral by its own angle, so the resolve pass averages 4 different
// patterns per output pixel (4x the taps for free; blur discs are twice as wide in internal pixels).
export const LENS_GLSL = ({ taps = 48, spread = 1.0, nearTaps = 32, rot = 0, jit = false } = {}) => /* glsl */ `
#define L_JIT ${jit ? 1 : 0}
#define L_TAPS ${taps | 0}
#define L_SPREAD ${spread.toFixed(4)}
#define L_NEAR ${nearTaps | 0}
#define L_ROT ${rot.toFixed(4)}
uniform sampler2D src, nd; uniform vec2 res; uniform float focus, cinf, nearScale, maxCoC;
float dep(vec2 uv){ float d = texture2D(nd, uv).a; return d <= 0. ? 2000. : d; }
float cocAt(float d){ float c = cinf * (1. - focus / max(d, 1e-3)); if (c < 0.) c *= nearScale; return clamp(c, -maxCoC, maxCoC); }
vec3 lens(vec2 uv){
  vec3 c0 = texture2D(src, uv).rgb;
  if (cinf < .25) return c0;
  float d0 = dep(uv), R = abs(cocAt(d0)) * L_SPREAD;
  float jr = 0.;
#if L_JIT
  jr = 6.2831853 * fract(52.9829189 * fract(dot(gl_FragCoord.xy, vec2(0.06711056, 0.00583715))));
#endif
  vec3 acc = c0; float wsum = 1.;
  if (R > .5) for (int i = 0; i < L_TAPS; i++) {
    float rr = sqrt((float(i) + .5) / float(L_TAPS)) * R, a = float(i) * 2.39996323 + L_ROT + jr;
    vec2 suv = uv + vec2(cos(a), sin(a)) * rr / res; float ds = dep(suv), rs = abs(cocAt(ds)) * L_SPREAD;
    if (ds > d0) rs = min(rs, R);                       // the background never bleeds over a nearer pixel
    float w = clamp(rs - rr + .5, 0., 1.);               // does the sample's disc reach us?
    acc += texture2D(src, suv).rgb * w; wsum += w; }
  vec3 col = acc / wsum;
#if L_NEAR > 0
  vec3 fg = vec3(0.); float fw = 0., cov = 0.;
  for (int i = 0; i < L_NEAR; i++) {
    float rr = sqrt((float(i) + .5) / float(L_NEAR)) * maxCoC; if (rr <= R) continue;
    float a = float(i) * 2.39996323 + 1. + jr; vec2 suv = uv + vec2(cos(a), sin(a)) * rr / res; float ds = dep(suv);
    if (ds >= d0 * .97) continue;                       // only things in front of us
    float rs = abs(cocAt(ds)), w = clamp(rs - rr + .5, 0., 1.);
    fg += texture2D(src, suv).rgb * w; fw += w; cov += w * (maxCoC * maxCoC) / max(rs * rs, 1.); }
  if (fw > 0.) col = mix(col, fg / fw, clamp(cov / float(L_NEAR), 0., 1.));
#endif
  return col; }`;
export const lensUniforms = (srcTex, ndTex, W, H, o = {}) => ({
  src: { value: srcTex }, nd: { value: ndTex }, res: { value: new THREE.Vector2(W, H) }, focus: { value: 5 }, cinf: { value: 0 },
  nearScale: { value: o.nearScale ?? lensDefaults.nearScale }, maxCoC: { value: o.maxCoC ?? lensDefaults.maxCoC } });

const FSV = `varying vec2 vUv; void main(){ vUv=uv; gl_Position=vec4(position.xy,0.,1.); }`;
const fsGeo = new THREE.PlaneGeometry(2, 2), fsCam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);
const fsScene = (mat) => { const s = new THREE.Scene(); s.add(new THREE.Mesh(fsGeo, mat)); return s; };
const rt = (w, h, o = {}) => new THREE.WebGLRenderTarget(w, h, { type: THREE.HalfFloatType, depthBuffer: false, minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter, ...o });

/** 16-tap pre-pass target + material (opt-in, +17 MB): renders lens(src) with spread .287 into rtPre */
export function makeLensPre(srcTex, ndTex, W, H) {
  const target = rt(W, H), u = lensUniforms(srcTex, ndTex, W, H);
  const mat = new THREE.ShaderMaterial({ uniforms: u, vertexShader: FSV, depthTest: false, depthWrite: false,
    fragmentShader: `varying vec2 vUv; ${LENS_GLSL({ taps: 16, spread: 0.287, nearTaps: 0, rot: 0.61 })} void main(){ gl_FragColor = vec4(lens(vUv), 1.); }` });
  const scene = fsScene(mat);
  return { target, u, render(renderer) { renderer.setRenderTarget(target); renderer.render(scene, fsCam); }, dispose() { target.dispose(); mat.dispose(); } };
}

/* ───────────── bloom, emissive parts only ─────────────
 * Reference: luminanceThreshold 1.0 on an HDR buffer whose lit surfaces stay below it, mip chain always from 540x960,
 * 6 levels, radius .6 (e-fold ~30 px at 1080p = the measured 14-21 px at 720p), ADD at intensity .5. Our two-tone lit
 * values reach ~1.6 (lit 1.58 x white), so OUR default threshold is 1.7: only emissive() materials (k >= 2) glow; white
 * heads, clouds and walls stay crisp, as in the reference. The threshold tests the BRIGHTEST CHANNEL, not luminance: a
 * saturated orange / blue emissive at k 2.5 has luminance ~1 and would never glow with the reference's luminance test.
 * Off unless the light preset (L.bloom) or window.BLOOM asks. */
export const bloomDefaults = { intensity: 0.5, threshold: 1.7, smoothing: 0.3, radius: 0.6, levels: 6 };
export function makeBloom(srcTex, o = {}, base = [540, 960]) {   // base = half the internal picture (v4)
  const k = { ...bloomDefaults, ...o }, sizes = [];
  let [w, h] = base; for (let i = 0; i < k.levels; i++) { sizes.push([w, h]); w = Math.max(1, Math.round(w / 2)); h = Math.max(1, Math.round(h / 2)); }
  const down = sizes.map(([w, h]) => rt(w, h)), up = sizes.slice(0, -1).map(([w, h]) => rt(w, h));
  const thrU = { src: { value: srcTex }, thr: { value: k.threshold }, soft: { value: k.smoothing } };
  const thr = fsScene(new THREE.ShaderMaterial({ uniforms: thrU, vertexShader: FSV, depthTest: false, depthWrite: false, fragmentShader: `
    uniform sampler2D src; uniform float thr, soft; varying vec2 vUv;
    void main(){ vec3 c = texture2D(src, vUv).rgb; float l = max(c.r, max(c.g, c.b));   // brightest channel (see note)
      gl_FragColor = vec4(min(c, vec3(64.)) * smoothstep(thr, thr + soft, l), 1.); }` }));
  const dnU = { src: { value: null }, tx: { value: new THREE.Vector2() } };
  const dn = fsScene(new THREE.ShaderMaterial({ uniforms: dnU, vertexShader: FSV, depthTest: false, depthWrite: false, fragmentShader: `
    uniform sampler2D src; uniform vec2 tx; varying vec2 vUv;
    vec3 t(float x, float y){ return texture2D(src, vUv + vec2(x, y) * tx).rgb; }
    void main(){ // 13-tap downsample (no fireflies, no box artefacts)
      vec3 o = t(0.,0.) * .125 + (t(-2.,2.) + t(2.,2.) + t(-2.,-2.) + t(2.,-2.)) * .03125 + (t(0.,2.) + t(-2.,0.) + t(2.,0.) + t(0.,-2.)) * .0625
        + (t(-1.,1.) + t(1.,1.) + t(-1.,-1.) + t(1.,-1.)) * .125;
      gl_FragColor = vec4(o, 1.); }` }));
  const upU = { src: { value: null }, sup: { value: null }, tx: { value: new THREE.Vector2() }, radius: { value: k.radius } };
  const upS = fsScene(new THREE.ShaderMaterial({ uniforms: upU, vertexShader: FSV, depthTest: false, depthWrite: false, fragmentShader: `
    uniform sampler2D src, sup; uniform vec2 tx; uniform float radius; varying vec2 vUv;
    vec3 t(float x, float y){ return texture2D(src, vUv + vec2(x, y) * tx).rgb; }
    void main(){ // 9-tap tent upsample, mixed with this level's downsample (MipmapBlurPass)
      vec3 u = (t(0.,0.) * 4. + (t(1.,0.) + t(-1.,0.) + t(0.,1.) + t(0.,-1.)) * 2. + t(1.,1.) + t(-1.,1.) + t(1.,-1.) + t(-1.,-1.)) / 16.;
      gl_FragColor = vec4(mix(texture2D(sup, vUv).rgb, u, radius), 1.); }` }));
  return {
    texture: up.length ? up[0].texture : down[0].texture, opts: k,
    wide: up.length > 3 ? up[3].texture : up.length ? up[up.length - 1].texture : down[0].texture,   // v4: 1/16-size level = the wide soft halo
    set(o2 = {}) { if (o2.threshold !== undefined) thrU.thr.value = o2.threshold; if (o2.smoothing !== undefined) thrU.soft.value = o2.smoothing; if (o2.radius !== undefined) upU.radius.value = o2.radius; },
    render(renderer) {
      renderer.setRenderTarget(down[0]); renderer.render(thr, fsCam);
      for (let i = 1; i < down.length; i++) { dnU.src.value = down[i - 1].texture; dnU.tx.value.set(1 / sizes[i - 1][0], 1 / sizes[i - 1][1]); renderer.setRenderTarget(down[i]); renderer.render(dn, fsCam); }
      for (let i = down.length - 2; i >= 0; i--) {
        const lower = i === down.length - 2 ? down[i + 1] : up[i + 1], ls = sizes[i + 1];
        upU.src.value = lower.texture; upU.sup.value = down[i].texture; upU.tx.value.set(1 / ls[0], 1 / ls[1]);
        renderer.setRenderTarget(up[i]); renderer.render(upS, fsCam);
      }
    },
    bytes: [...down, ...up].reduce((a, r) => a + r.width * r.height * 8, 0),
  };
}

/* ───────────── crossfade composite (story.ts layersAt) ─────────────
 * On crossfade frames the engine renders the outgoing shot into A and the incoming shot into B (8-bit sRGB targets,
 * 2 x 8.3 MB) and mixes them here; captions are drawn on top afterwards. 6-8 frames at place / time changes. */
export function makeXfade(W, H) {
  const mk = () => { const t = new THREE.WebGLRenderTarget(W, H, { depthBuffer: false }); t.texture.colorSpace = THREE.SRGBColorSpace; return t; };
  const A = mk(), B = mk(), u = { a: { value: A.texture }, b: { value: B.texture }, k: { value: 0 } };
  const mat = new THREE.ShaderMaterial({ uniforms: u, vertexShader: FSV, depthTest: false, depthWrite: false,
    fragmentShader: `uniform sampler2D a, b; uniform float k; varying vec2 vUv; void main(){ gl_FragColor = linearToOutputTexel(vec4(mix(texture2D(a, vUv).rgb, texture2D(b, vUv).rgb, k), 1.)); }` });
  mat.toneMapped = false;
  const scene = fsScene(mat);
  return { A, B, render(renderer, k, target = null) { u.k.value = k; renderer.setRenderTarget(target); renderer.render(scene, fsCam); } };   // target: the supersampling layer
}
