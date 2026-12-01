"""Upgrade a project's web/main.js (built from the 2.5D kit engine) to look v2 (engine/shade.js).
   python upgrade_look_v2.py <project>/web/main.js      (refuses to run twice; keeps main.v1.js as backup)"""
import sys, re, shutil, pathlib

p = pathlib.Path(sys.argv[1]); s = p.read_text(encoding='utf-8')
if 'LOOK_V2' in s: sys.exit('already v2')
shutil.copy(p, p.with_name('main.v1.js'))

def sub(old, new):
    global s
    if old not in s: sys.exit('pattern not found:\n' + old[:200])
    s = s.replace(old, new, 1)

def cutfn(a, new):  # replace a whole top-level function starting at marker a
    global s
    i = s.index(a); j = s.index('\n}\n', i) + 3
    s = s[:i] + new + s[j:]

def cut(a, b, new):  # replace from marker a (inclusive) to marker b (exclusive); b may be a list (first found wins)
    global s
    i = s.index(a); bs = b if isinstance(b, list) else [b]
    j = min(s.index(x, i) for x in bs if x in s[i:])
    s = s[:i] + new + s[j:]

sub("import * as P from './paint.js';",
    "import * as P from './paint.js';\n// LOOK_V2: two-tone world, lit cards, contact shadows, ink v2, Neutral tone map + fitted grade (engine/shade.js)\n"
    "import { TONE, CHAR, CARD_K, twoTone, cardShade, blobMaterial, blobTex, untone, NEUTRAL_GLSL, GRADE_GLSL, gradeUniforms, setGrade, INK_MASK_GLSL, INK_COMP_GLSL, inkUniforms, light2D, tier } from './shade.js';")
s, n = re.subn(r"const toon = \(opts\) => new THREE\.MeshToonMaterial\(\{ gradientMap: grad, \.\.\.opts \}\);",
  "const toon = (opts = {}) => { const { gradientMap, ...o } = opts; return twoTone(new THREE.MeshLambertMaterial(o)); }; // v2: soft two-tone (gradientMap ignored)", s)
if n != 1: sys.exit('toon() not found')

cut("// ---------- cards ----------", "// ---------- render targets & post ----------", r'''// ---------- cards (v2: lit by the scene, canvas size by distance, multiply contact pool + sun tail) ----------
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

''')

cut("const inkU = {", ["// ---------- caption overlay", "// ---------- per-frame state"], r'''const FSV = `varying vec2 vUv; void main(){ vUv=uv; gl_Position=vec4(position.xy,0.,1.); }`;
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

''')

sub("  inkU.sat.value = L.sat; inkU.gain.value.set(L.gain || '#ffffff'); inkU.lift.value.set(L.lift || '#000000');", r'''  inkU.sat.value = L.sat ?? 1; inkU.gain.value.set(L.gain || '#ffffff'); inkU.lift.value.set(L.lift || '#000000');
  // v2 two-tone world + lit cards (lights.ts schema). Interiors without a real sun: weak sun + bright violet-blue shade.
  const V3 = (u, v, d) => u.value.set(...(v || d));
  V3(TONE.uLitCol, L.lit, [1.4, 1.36, 1.28]); V3(TONE.uShadeCol, L.shade, [0.45, 0.47, 0.62]); V3(TONE.uShadeLift, L.lift3, [0.04, 0.05, 0.09]); V3(TONE.uBounce, L.bounce, [0, 0, 0]);
  TONE.uLambert.value = L.lambert ?? 0.35; TONE.uSideK.value = L.sideK ?? 0.84; TONE.uTerm.value = L.term ?? 0.2; TONE.uSat.value = L.wsat ?? 1.05; TONE.uPtK.value = L.ptK ?? 1;
  V3(CHAR.uCharTint, L.charTint, [1, 0.96, 0.94]); CHAR.uCharShade.value = L.charShade ?? 0.86; CHAR.uGrad.value = L.charGrad ?? 0.07; CHAR.uBodyGrad.value = L.bodyGrad ?? 0.2;
  V3(CHAR.uSideTint, L.sideTint, [0.92, 0.9, 0.96]); CHAR.uCardPt.value = L.cardPt ?? 0.6;
  untone(L.fog, scene.fog.color); untone(L.skyTop, skyU.top.value); untone(L.skyHor, skyU.hor.value);
  inkU.fogColor.value.copy(scene.fog.color); maskU.fogRange.value.set(scene.fog.near, scene.fog.far);
  setGrade(dofU, L.grade || 'day', L.gradeAmt ?? 1);''')
s = re.sub(r"  scene\.fog\.color\.set\(L\.fog\); scene\.fog\.near", "  scene.fog.near", s, count=1)
s = re.sub(r"  skyU\.top\.value\.set\(L\.skyTop\); skyU\.hor\.value\.set\(L\.skyHor\); skyU\.sunCol", "  skyU.sunCol", s, count=1)

cut("function placeSun(L, focus) {", "function worldState(", r'''const sunCache = new Map();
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

''')

cutfn("function drawActors(list, cam) {", r'''function drawActors(list, cam, L) {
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

''')

sub("  placeSun(L, new THREE.Vector3(...(C.shadowAt || C.look)));\n  drawActors([...actorsAt(f, T), ...fxAt(f, T)], camera);",
    "  placeSun(L, new THREE.Vector3(...(C.shadowAt || C.look)), S);\n  const ctx = { light: light2D(tmpV, camera), L };   // the drawings' painted light follows the sun on screen\n"
    "  drawActors([...actorsAt(f, T, ctx), ...fxAt(f, T, ctx)], camera, L);")
s, n = re.subn(r"  inkU\.px\.value = 2\.5; inkU\.flash\.value = window\.DEBUG_E \? -1 : \(C\.flash \|\| 0\); inkU\.vig\.value = L\.vig \?\? 0\.22;\n",
  "  inkU.flash.value = window.DEBUG_E ? -1 : (C.flash || 0);\n  maskU.p00.value = camera.projectionMatrix.elements[0]; maskU.p11.value = camera.projectionMatrix.elements[5];\n"
  "  renderer.setRenderTarget(rtMask); renderer.render(maskScene, fsCam);\n", s)
if n != 1: sys.exit('ink frame wiring not found')
p.write_text(s, encoding='utf-8'); print('upgraded', p)
