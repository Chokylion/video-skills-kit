// Look v2 for the 2.5D engine — ported from github.com/mromidev/claude-animated-shorts (MIT, templates/bridge:
// shade.ts, cardshade.ts, ink.ts, grade.ts, lights.ts) and adapted to our engine (plain three r160 ES modules, one
// normal+depth pass that also masks the character cards, interiors with a point light). See references/port-plan.md.
//   twoTone(mat)       world materials: albedo x mix(shadeCol, litCol, sunTerm) — soft painted terminator, coloured shade
//   cardShade(mat)     character cards lit by the scene: tint, bright shadow floor, side gradient toward the sun, golden rim
//   blobMaterial/…     multiply contact pool + sun-direction tail
//   untone(hex)        the linear value the Neutral tone map turns into an on-screen colour (sky, fog)
//   NEUTRAL_GLSL, GRADE_GLSL, gradeUniforms/setGrade   final pass: PBR-Neutral tone map + fitted grade
//   INK_MASK_GLSL, INK_COMP_GLSL                         ink v2: 2nd-difference depth, log-distance width, AA, gamma blend
import * as THREE from './lib/three.module.js';

/* ───────────── uniforms shared by every patched material (applyLight() sets them per frame) ───────────── */
export const TONE = {
  uLitCol: { value: new THREE.Vector3(1.5, 1.44, 1.32) }, uShadeCol: { value: new THREE.Vector3(0.6, 0.58, 0.86) },
  uShadeLift: { value: new THREE.Vector3() }, uLambert: { value: 0.35 }, uSideK: { value: 0.84 }, uTerm: { value: 0.2 },
  uBounce: { value: new THREE.Vector3() }, uSat: { value: 1 }, uPtK: { value: 1 },
  uShadeLo: { value: new THREE.Vector3(0.6, 0.58, 0.86) },   // v4: the shade colour of faces that look DOWN (ground bounce); preset shadeLo, default = shade
};
export const CHAR = {
  uCharTint: { value: new THREE.Vector3(1, 0.94, 0.92) }, uCharShade: { value: 0.86 }, uGrad: { value: 0.07 },
  uBodyGrad: { value: 0.2 }, uSideTint: { value: new THREE.Vector3(0.92, 0.9, 0.96) }, uCardPt: { value: 0.6 },
};
export const CARD_K = { uGradK: { value: 5.5 }, uGradKB: { value: 1.6 }, uTintK: { value: 0.55 }, uNorm: { value: 0.7 }, uGain: { value: 1.03 }, uPx: { value: 1 },
  // v4 pillow normal: uBevW = bevel width as a fraction of the card height, uBevK = how far the edge normal tips over (lamp
  // rims), uBevV = how much of the sun's up/down direction shades the card (0 = left/right only, as v3)
  uBevW: { value: 0.012 }, uBevK: { value: 1.6 }, uBevV: { value: 0.45 }, uBevW2: { value: 0.05 } };   // uBevW / uBevW2 = blur (fraction of the card height) of the narrow / wide pillow, read by main.js when it bakes the map
/** neutral pillow map (flat card) until main.js bakes one */
export const PILLOW_FLAT = (() => { const t = new THREE.DataTexture(new Uint8Array([128, 128, 128, 128]), 1, 1); t.needsUpdate = true; return t; })();

// Directional light 0 = the sun = the only shadow caster. Capture its shadow visibility (sunVis) inside three's own light
// loop, and DROP the directional RE_Direct call so that after the loops directDiffuse holds only point/spot lights
// (our interiors keep their lamp). Verified against three r160 lights_fragment_begin.
const SRC = THREE.ShaderChunk.lights_fragment_begin;
const DIR_AT = SRC.indexOf('#if ( NUM_DIR_LIGHTS > 0 ) && defined( RE_Direct )');
const RE_AT = SRC.indexOf('RE_Direct(', DIR_AT), RE_END = SRC.indexOf(');', RE_AT) + 2;
export const LFB = (SRC.slice(0, RE_AT) + '/* sun: two-tone below */' + SRC.slice(RE_END))
  .replace('directLight.color *= ( directLight.visible && receiveShadow ) ? getShadow( directionalShadowMap[ i ]',
    'sunVis = ( directLight.visible && receiveShadow ) ? getShadow( directionalShadowMap[ i ]');
if (DIR_AT < 0 || !LFB.includes('sunVis = ( directLight.visible')) throw new Error('shade.js: three lights_fragment_begin changed');

const TWO_TONE = /* glsl */ `
#if NUM_DIR_LIGHTS > 0
{
  vec3 sunV = directionalLights[ 0 ].direction;
  vec3 upV = normalize( ( viewMatrix * vec4( 0.0, 1.0, 0.0, 0.0 ) ).xyz );
  float ndl = max( dot( geometryNormal, sunV ), 0.0 );
  float sunTerm = sunVis * smoothstep( 0.0, uTerm, ndl );
  float skyK = mix( uSideK, 1.0, 0.5 + 0.5 * dot( geometryNormal, upV ) );
  vec3 lit = uLitCol * directionalLights[ 0 ].color / max( 1e-3, max( directionalLights[ 0 ].color.r, max( directionalLights[ 0 ].color.g, directionalLights[ 0 ].color.b ) ) ) * mix( 1.0, ndl, uLambert );
  float facing = max( dot( geometryNormal, geometryViewDir ), 0.0 );
  vec3 alb = max( mix( vec3( dot( diffuseColor.rgb, vec3( 0.2126, 0.7152, 0.0722 ) ) ), diffuseColor.rgb, uSat ), 0.0 );
  vec3 pt = reflectedLight.directDiffuse;   // point / spot lamps only (the sun's RE_Direct was removed in LFB)
  vec3 shadeC = mix( uShadeLo, uShadeCol, 0.5 + 0.5 * dot( geometryNormal, upV ) );   // v4 shade with form: sky shade from above, ground bounce from below
  reflectedLight.directDiffuse = alb * ( mix( shadeC, lit, sunTerm ) * skyK + uBounce * facing * clamp( 1.0 - dot( geometryNormal, upV ), 0.0, 1.0 ) * ( 1.0 - sunTerm ) )
    + uShadeLift * LIFT_K * ( 1.0 - sunTerm ) + pt * uPtK;
  reflectedLight.indirectDiffuse = vec3( 0.0 );
}
#endif
`;
const DECL = '#include <common>\nuniform vec3 uLitCol; uniform vec3 uShadeCol; uniform vec3 uShadeLift; uniform float uLambert; uniform float uSideK; uniform float uTerm; uniform vec3 uBounce; uniform float uSat; uniform float uPtK; uniform vec3 uShadeLo;';
// keepSun variant (Phong metal, shade.ts original): the sun's RE_Direct stays so Phong keeps its specular, masked by the
// shadow (directLight.color *= sunVis). Point lamps are then not added on top (pt would contain the sun's Lambert term).
// v4: the lamps' diffuse (point + spot loops run before the directional one) is saved first, so metal is lit by lamps too.
export const LFB_KEEP = SRC.replace('#if ( NUM_DIR_LIGHTS > 0 ) && defined( RE_Direct )', 'lampDiffuse = reflectedLight.directDiffuse;\n#if ( NUM_DIR_LIGHTS > 0 ) && defined( RE_Direct )')
  .replace('directLight.color *= ( directLight.visible && receiveShadow ) ? getShadow( directionalShadowMap[ i ]',
    'sunVis = ( directLight.visible && receiveShadow ) ? getShadow( directionalShadowMap[ i ]')
  .replace('vDirectionalShadowCoord[ i ] ) : 1.0;', 'vDirectionalShadowCoord[ i ] ) : 1.0;\n\t\tdirectLight.color *= sunVis;');
if (!LFB_KEEP.includes('directLight.color *= sunVis')) throw new Error('shade.js: three lights_fragment_begin changed (keepSun)');
/* v4 reflections for metal() and glass() only: one small cube map per set, baked by main.js from the set's own sky and
 * lights (world.js: export const probe = (shot) => [x, y, z]). Until a probe is baked the map is black: no change. */
const blackCube = (() => { const mk = () => { const c = document.createElement('canvas'); c.width = c.height = 2; const g = c.getContext('2d'); g.fillStyle = '#000'; g.fillRect(0, 0, 2, 2); return c; };
  const t = new THREE.CubeTexture([mk(), mk(), mk(), mk(), mk(), mk()]); t.needsUpdate = true; return t; })();
export const ENV = { tex: blackCube, black: blackCube, users: new Set(), set(t) { t = t || blackCube; if (t === ENV.tex) return; ENV.tex = t; for (const m of ENV.users) m.envMap = t; } };
/** MeshLambertMaterial (or MeshPhongMaterial with { keepSun: true }) -> two-tone world material (call once per material) */
export function twoTone(m, liftK = 1, { keepSun = false } = {}) {
  m.onBeforeCompile = (sh) => {
    Object.assign(sh.uniforms, TONE);
    sh.fragmentShader = sh.fragmentShader
      .replace('#include <common>', DECL + `\n#define LIFT_K ${liftK.toFixed(3)}`)
      .replace('#include <lights_fragment_begin>', 'float sunVis = 1.0; vec3 lampDiffuse = vec3( 0.0 );\n' + (keepSun ? LFB_KEEP : LFB))
      .replace('#include <lights_fragment_end>', '#include <lights_fragment_end>\n' + (keepSun ? TWO_TONE.replace('vec3 pt = reflectedLight.directDiffuse;', 'vec3 pt = lampDiffuse;') : TWO_TONE));
    if (m.userData.fresnel) sh.fragmentShader = sh.fragmentShader   // glass(): reflections grow toward grazing angles
      .replace('#include <envmap_fragment>', 'float glassFr = 0.2 + 0.8 * pow( 1.0 - clamp( dot( normalize( normal ), normalize( vViewPosition ) ), 0.0, 1.0 ), 3.0 );\n'
        + THREE.ShaderChunk.envmap_fragment.replace('specularStrength * reflectivity', 'specularStrength * reflectivity * glassFr'));
  };
  m.customProgramCacheKey = () => (keepSun ? 'twoToneKS4_' : 'twoToneK4_') + liftK.toFixed(3) + (m.userData.fresnel ? 'f' : '');
  return m;
}
/** metal / iron / steel (world.ts, port-plan item 22): a coloured dark (never black) with one soft highlight masked by the
 *  shadow. iron '#3d414c' (reference) / '#4b5468' (textures.md lift), steel '#7d8088'. */
export const metal = (color = '#3d414c', { specular = '#8a8a8a', shininess = 60, liftK = 0.15, reflect = 0.16, ...o } = {}) => {
  const m = new THREE.MeshPhongMaterial({ color, specular, shininess, envMap: ENV.tex, combine: THREE.AddOperation, reflectivity: reflect, ...o });
  ENV.users.add(m); return twoTone(m, liftK, { keepSun: true });
};
/** glass / glossy screens / water panes (v4): a thin tinted pane with the set's reflection (stronger at grazing angles) and
 *  the sun's glint. Put it 3+ cm in front of what it covers and give the mesh userData.ndSkip = true (frames carry the ink). */
export const glass = (color = '#bcd6e6', { opacity = 0.22, reflect = 0.9, shininess = 110, specular = '#ffffff', ...o } = {}) => {
  const m = new THREE.MeshPhongMaterial({ color, specular, shininess, transparent: true, opacity, depthWrite: false, envMap: ENV.tex, combine: THREE.AddOperation, reflectivity: reflect, ...o });
  m.userData.fresnel = true; ENV.users.add(m); return twoTone(m, 0.15, { keepSun: true });
};
/** emissive material for practicals (lamps, screens, windows, LEDs, hydraulic glow). Brightest channel x k > 1.7 crosses
 *  the bloom threshold (lit surfaces never exceed ~1.6 linear). k 2-2.5 keeps saturated colours (orange, blue) saturated
 *  after the Neutral tone map; k 4-6 for white-hot bulbs, the sun disc and sparks (they roll off to white, like the ref). */
/** glow (v4): how much of this material's light goes into the glow pass, 0..1+. Default from k: k 1.4 = none (screens,
 *  boards), k 2.4+ = full (tubes, bulbs). The glow pass has no threshold, so a flickering light fades instead of popping. */
export const emissive = (hex = '#ffd9a0', k = 3, { glow, ...o } = {}) => {
  const m = new THREE.MeshBasicMaterial({ color: new THREE.Color(hex).multiplyScalar(k), toneMapped: false, fog: false, ...o });
  m.userData.glow = glow ?? Math.max(0, Math.min(1, k - 1.4)); return m;
};

/* ───────────── sky (world.ts): 5 colour stops by elevation (deg), ON-SCREEN targets (applyLight untones them) ───────────── */
export const SKY5 = {
  day: { c: ['#b8d0ec', '#9cbfea', '#6a9fe0', '#4f8cdb', '#3373cc'], e: [0, 3, 8, 16, 40] },
  golden: { c: ['#ffc47c', '#f7ae78', '#e8967c', '#c4848e', '#8a6f8a'], e: [0, 4, 10, 20, 40] },
  // ours (not in the reference code): pre-dawn / 4 a.m. and deep night, from the night frames (sheets 05, 07, 16)
  dawn: { c: ['#f2a27e', '#c9849a', '#7f6fa8', '#3f4a8c', '#1c2a66'], e: [0, 3, 9, 20, 45] },
  night: { c: ['#2c3478', '#24306e', '#1a2560', '#101a4a', '#070c2c'], e: [0, 4, 10, 22, 45] },
};
/** painted cloud palettes (paint.ts CLOUD_DAY / CLOUD_GOLD + ours for night) */
export const CLOUDS = {
  day: { lit: '#fbf8f1', mid: '#e1e5f3', shade: '#c3cbe9' },
  golden: { lit: '#ffd2a8', mid: '#f2a08f', shade: '#a98fc4' },
  night: { lit: '#414889', mid: '#30366e', shade: '#232756' },
};

/* ───────────── character cards (cardshade.ts). UV zones = the 600x1000 design card, soles at y 975 ───────────── */
const CARD = /* glsl */ `
vec3 tintK = mix( vec3( 1.0 ), uCharTint, uTintK );
tintK /= pow( max( dot( tintK, vec3( 0.2126, 0.7152, 0.0722 ) ), 0.2 ), uNorm );
vec3 outgoingLight = diffuseColor.rgb * tintK;
#if NUM_DIR_LIGHTS > 0
{
  vec3 sunV = directionalLights[ 0 ].direction;
  vec3 upV = normalize( ( viewMatrix * vec4( 0.0, 1.0, 0.0, 0.0 ) ).xyz );
  float side = sign( sunV.x ) * smoothstep( 0.0, 0.35, abs( sunV.x ) );
  float head = smoothstep( 0.565, 0.6, vMapUv.y );
  float hw = mix( 0.15, 0.2, head );
  float uu = clamp( ( vMapUv.x - 0.5 ) / hw, -1.0, 1.0 ) * sign( dFdx( vMapUv.x ) + 1e-7 );
  float t = uu * side;
  float g = mix( uBodyGrad * uGradKB, min( uGrad * uGradK, 0.4 ), head );
  float dark = smoothstep( -0.15, 0.9, -t );
  vec3 sideK = mix( vec3( 1.0 ), uSideTint, dark * clamp( g / max( min( uGrad * uGradK, 0.4 ), 1e-3 ), 0.0, 1.5 ) * 0.5 );
  float top = 1.0 + 0.05 * clamp( ( vMapUv.y - 0.69 ) / 0.11, -1.0, 1.0 ) * clamp( dot( sunV, upV ) * 2.0, 0.0, 1.0 ) * head;
  float lift = 1.0 + 0.04 * smoothstep( 0.0, 0.9, t );
  outgoingLight *= mix( uCharShade, 1.0, sunVis ) * ( 1.0 - g * dark ) * sideK * top * lift * uGain;
  #ifdef USE_MAP
  {
    float warm = smoothstep( 0.2, 0.4, 1.0 - uCharTint.b );
    float sl = length( sunV.xy );
    vec2 d2 = sunV.xy / max( sl, 1e-4 );
    vec2 duv = 2.0 * uPx * ( d2.x * dFdx( vMapUv ) + d2.y * dFdy( vMapUv ) );
    float edge = step( texture2D( map, vMapUv + duv ).a, 0.5 );
    vec2 dirU = normalize( duv + vec2( 1e-9 ) );
    vec4 c1 = texture2D( map, vMapUv - dirU * vec2( 0.027, 0.016 ) );
    vec4 c2 = texture2D( map, vMapUv - dirU * vec2( 0.067, 0.04 ) );
    float skin = step( 0.5, c1.a ) * step( 0.3, c1.r ) * step( c1.b + 0.12, c1.r ) * step( c1.g, c1.r + 0.02 );
    float torso = step( 0.27, vMapUv.y ) * step( vMapUv.y, 0.57 ) * step( 0.5, c1.a ) * step( 0.5, c2.a ) * step( 0.04, max( c1.r, max( c1.g, c1.b ) ) );
    float rim = warm * smoothstep( 0.1, 0.4, sl ) * edge * max( skin * head, torso ) * mix( 0.6, 1.0, sunVis );
    outgoingLight += vec3( 0.95, 0.52, 0.16 ) * rim;
  }
  #endif
}
#endif
outgoingLight += diffuseColor.rgb * reflectedLight.directDiffuse * uCardPt;   // lamps warm the faces (interiors)
`;
const CDECL = '#include <common>\nuniform vec3 uCharTint; uniform float uCharShade; uniform float uGrad; uniform float uBodyGrad; uniform vec3 uSideTint; uniform float uCardPt;'
  + ' uniform float uGradK; uniform float uGradKB; uniform float uTintK; uniform float uNorm; uniform float uGain; uniform float uPx;'
  + ' uniform float uBevK; uniform float uBevV; uniform sampler2D uPillow; varying vec3 vCardT; varying vec3 vCardB;';
/* v4 pillow normal (after normal_fragment_maps, before the lights). The card is flat, but its silhouette says where its
 * edges are: the gradient of the alpha, read from a blurred mip (no extra texture), tips the normal outward near every
 * edge. Three's own lamp loops then light the edge that faces a lamp (a rim, even from behind), and the sun's side shading
 * below slides smoothly as the camera orbits, with no card redraw. cardTilt = (toward the outside) in card axes (x, y). */
const PILLOW = /* glsl */ `
vec3 cardFlat = normal; vec2 cardTilt = vec2( 0.0 ), cardWide = vec2( 0.0 );
#ifdef USE_MAP
{
  vec4 pm = texture2D( uPillow, vMapUv ) * 2.0 - 1.0;               // baked per drawing (main.js cardTex): gradients of the blurred alpha
  cardWide = -pm.rg;                                                // wide blur: a whole head / torso turns from lit side to shade side
  cardTilt = -pm.ba;                                                // narrow blur: the rim that lamps catch
  normal = normalize( cardFlat + ( cardTilt.x * normalize( vCardT ) + cardTilt.y * normalize( vCardB ) ) * uBevK );
}
#endif
`;
const CARD_SIDE_V3 = `  float side = sign( sunV.x ) * smoothstep( 0.0, 0.35, abs( sunV.x ) );
  float head = smoothstep( 0.565, 0.6, vMapUv.y );
  float hw = mix( 0.15, 0.2, head );
  float uu = clamp( ( vMapUv.x - 0.5 ) / hw, -1.0, 1.0 ) * sign( dFdx( vMapUv.x ) + 1e-7 );
  float t = uu * side;
  float g = mix( uBodyGrad * uGradKB, min( uGrad * uGradK, 0.4 ), head );
  float dark = smoothstep( -0.15, 0.9, -t );`;
const CARD_SIDE_V4 = `  float head = smoothstep( 0.565, 0.6, vMapUv.y );
  float g = mix( uBodyGrad * uGradKB, min( uGrad * uGradK, 0.4 ), head );
  float t = ( cardWide.x * dot( sunV, normalize( vCardT ) ) + cardWide.y * dot( sunV, normalize( vCardB ) ) * uBevV ) * 1.8;   // + on the side that faces the sun
  float dark = smoothstep( -0.1, 0.8, -t );`;
/** MeshLambertMaterial(map) -> lit character card. pillow (v4) = silhouette normal for smooth side shading and lamp rims. */
export function cardShade(m, { pillow = false, debug = false } = {}) {
  m.onBeforeCompile = (sh) => {
    Object.assign(sh.uniforms, CHAR, CARD_K); sh.uniforms.uLiftW = m.userData.liftW || { value: new THREE.Vector3() };
    sh.uniforms.uPillow = m.userData.pillow || { value: PILLOW_FLAT };
    // the tangent axes of the card in view space (mirrored cards flip by themselves) + the shadow look-up moved toward the
    // key light by uLiftW (main.js: past the card's own light-facing shadow proxy)
    sh.vertexShader = sh.vertexShader
      .replace('#include <common>', '#include <common>\nuniform vec3 uLiftW; varying vec3 vCardT; varying vec3 vCardB;')
      .replace('#include <shadowmap_vertex>', `#if defined( USE_SHADOWMAP ) || ( NUM_SPOT_LIGHT_COORDS > 0 )
  vec4 cardWp = worldPosition; worldPosition.xyz += uLiftW;
#endif
#include <shadowmap_vertex>
#if defined( USE_SHADOWMAP ) || ( NUM_SPOT_LIGHT_COORDS > 0 )
  worldPosition = cardWp;
#endif
  vCardT = normalize( ( modelViewMatrix * vec4( 1.0, 0.0, 0.0, 0.0 ) ).xyz ); vCardB = normalize( ( modelViewMatrix * vec4( 0.0, 1.0, 0.0, 0.0 ) ).xyz );`);
    if (!CARD.includes(CARD_SIDE_V3)) throw new Error('shade.js: card side-shading block changed');
    sh.fragmentShader = sh.fragmentShader
      .replace('#include <common>', CDECL)
      .replace('#include <normal_fragment_maps>', '#include <normal_fragment_maps>\n' + (pillow ? PILLOW : ''))
      .replace('#include <lights_fragment_begin>', 'float sunVis = 1.0;\n' + LFB)
      .replace('vec3 outgoingLight = reflectedLight.directDiffuse + reflectedLight.indirectDiffuse + totalEmissiveRadiance;', (pillow ? CARD.replace(CARD_SIDE_V3, CARD_SIDE_V4) : CARD)
        + (debug ? '\noutgoingLight = normal * 0.5 + 0.5;' : ''));   // '#on=cardnormal': show the pillow normal
    // v4 soft silhouettes: r160 only switches SAMPLE_ALPHA_TO_COVERAGE on and then writes alpha 1 (OPAQUE), so sharpen the
    // texture alpha to a one-pixel ramp ourselves and write it out as the coverage.
    if (m.alphaToCoverage) sh.fragmentShader = sh.fragmentShader
      .replace('#include <alphatest_fragment>', 'float cardA = clamp( ( diffuseColor.a - 0.5 ) / max( fwidth( diffuseColor.a ), 1e-4 ) + 0.5, 0.0, 1.0 );\nif ( cardA <= 0.0 ) discard;')
      .replace('#include <opaque_fragment>', 'gl_FragColor = vec4( outgoingLight, cardA );');
  };
  m.customProgramCacheKey = () => 'cardK4' + (m.alphaToCoverage ? 'a' : '') + (pillow ? 'p' : '') + (debug ? 'd' : '');
  return m;
}

/* ───────────── contact shadows: multiply blob + sun tail (cast.ts / cardshade.ts blobMaterial) ───────────── */
export const blobMaterial = (map) => new THREE.MeshBasicMaterial({
  map, transparent: false, depthWrite: false, fog: false, toneMapped: false,
  blending: THREE.CustomBlending, blendEquation: THREE.AddEquation, blendSrc: THREE.ZeroFactor, blendDst: THREE.SrcColorFactor,
  polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2, side: THREE.DoubleSide,
});
const blobCache = new Map();
/** white surround -> col in the centre (multiply). kind 'pool' = round contact, 'tail' = long soft shadow */
export function blobTex(col, kind = 'pool') {
  const key = kind + col.join(','); if (blobCache.has(key)) return blobCache.get(key);
  const c = document.createElement('canvas'); c.width = kind === 'pool' ? 128 : 128; c.height = kind === 'pool' ? 128 : 256;
  const g = c.getContext('2d'); g.fillStyle = '#fff'; g.fillRect(0, 0, c.width, c.height);
  const rgb = col.map((v) => Math.round(255 * Math.pow(Math.min(1, v), 1 / 2.2)));
  const gr = kind === 'pool' ? g.createRadialGradient(64, 64, 0, 64, 64, 62) : g.createLinearGradient(0, 8, 0, 248);
  gr.addColorStop(0, `rgb(${rgb})`); gr.addColorStop(kind === 'pool' ? 0.45 : 0.15, `rgb(${rgb})`); gr.addColorStop(1, '#fff');
  if (kind === 'pool') { g.fillStyle = gr; g.fillRect(0, 0, 128, 128); }
  else { g.save(); g.beginPath(); g.ellipse(64, 128, 48, 120, 0, 0, Math.PI * 2); g.clip(); g.fillStyle = gr; g.fillRect(0, 0, 128, 256); g.restore(); }
  const t = new THREE.CanvasTexture(c); t.generateMipmaps = false; t.minFilter = t.magFilter = THREE.LinearFilter; t.colorSpace = THREE.SRGBColorSpace;
  blobCache.set(key, t); return t;
}

/* ───────────── tone map: PBR Neutral (r160 has none) + untone() for sky / fog ───────────── */
const neutral = (c) => {
  const x = Math.min(c[0], c[1], c[2]), off = x < 0.08 ? x - 6.25 * x * x : 0.04;
  const v = c.map((k) => k - off), peak = Math.max(v[0], v[1], v[2]), S = 0.76;
  if (peak < S) return v;
  const d = 1 - S, np = 1 - (d * d) / (peak + d - S), g = 1 - 1 / (0.15 * (peak - np) + 1);
  return v.map((k) => (k * np) / peak * (1 - g) + np * g);
};
const untoneCache = new Map();
export const untone = (target, out = new THREE.Color()) => {
  const key = String(target); if (untoneCache.has(key)) return out.copy(untoneCache.get(key));
  const t = new THREE.Color(target), tt = [t.r, t.g, t.b].map((k) => Math.min(k, 0.985));
  let c = tt.slice();
  for (let i = 0; i < 60; i++) { const y = neutral(c); c = c.map((k, j) => Math.max(0, k + (tt[j] - y[j]))); }
  const r = new THREE.Color().setRGB(c[0], c[1], c[2]); untoneCache.set(key, r); return out.copy(r);
};
export const NEUTRAL_GLSL = /* glsl */ `
vec3 neutralTM( vec3 color ) {
  const float startCompression = 0.8 - 0.04; const float desaturation = 0.15;
  float x = min( color.r, min( color.g, color.b ) );
  float offset = x < 0.08 ? x - 6.25 * x * x : 0.04;
  color -= offset;
  float peak = max( color.r, max( color.g, color.b ) );
  if ( peak < startCompression ) return color;
  float d = 1. - startCompression;
  float newPeak = 1. - d * d / ( peak + d - startCompression );
  color *= newPeak / peak;
  float g = 1. - 1. / ( desaturation * ( peak - newPeak ) + 1. );
  return mix( color, vec3( newPeak ), g );
}`;

/* ───────────── grade (grade.ts): 7-knot curve, 3-zone saturation, split tone, vignette, on display values ───────────── */
export const GRADE_GLSL = /* glsl */ `
uniform float gKy[7]; uniform float gKm[7]; uniform vec3 gSat; uniform vec3 gTS; uniform vec3 gTM; uniform vec3 gTH; uniform vec2 gVig; uniform float gAmt;
vec3 gEnc( vec3 c ) { c = clamp( c, 0.0, 1.0 ); return mix( c * 12.92, 1.055 * pow( c, vec3( 1.0 / 2.4 ) ) - 0.055, step( vec3( 0.0031308 ), c ) ); }
vec3 gDec( vec3 c ) { return mix( c / 12.92, pow( ( c + 0.055 ) / 1.055, vec3( 2.4 ) ), step( vec3( 0.04045 ), c ) ); }
float gH( float v, float x0, float x1, float y0, float y1, float m0, float m1 ) { float h = x1 - x0, t = ( v - x0 ) / h, t2 = t * t, t3 = t2 * t;
  return ( 2.0 * t3 - 3.0 * t2 + 1.0 ) * y0 + ( t3 - 2.0 * t2 + t ) * h * m0 + ( -2.0 * t3 + 3.0 * t2 ) * y1 + ( t3 - t2 ) * h * m1; }
float gC( float v ) { v = clamp( v, 0.0, 1.0 );
  if ( v < 0.1 ) return gH( v, 0.0, 0.1, gKy[0], gKy[1], gKm[0], gKm[1] );
  if ( v < 0.25 ) return gH( v, 0.1, 0.25, gKy[1], gKy[2], gKm[1], gKm[2] );
  if ( v < 0.5 ) return gH( v, 0.25, 0.5, gKy[2], gKy[3], gKm[2], gKm[3] );
  if ( v < 0.75 ) return gH( v, 0.5, 0.75, gKy[3], gKy[4], gKm[3], gKm[4] );
  if ( v < 0.9 ) return gH( v, 0.75, 0.9, gKy[4], gKy[5], gKm[4], gKm[5] );
  return gH( v, 0.9, 1.0, gKy[5], gKy[6], gKm[5], gKm[6] ); }
vec3 grade( vec3 lin, vec2 uv ) {
  vec3 src = gEnc( lin ); vec3 c = vec3( gC( src.r ), gC( src.g ), gC( src.b ) );
  const vec3 W = vec3( 0.2126, 0.7152, 0.0722 ); float y = dot( c, W );
  float wS = 1.0 - smoothstep( 0.0, 0.55, y ), wH = smoothstep( 0.45, 1.0, y ), wM = 1.0 - wS - wH;
  float s = gSat.y + ( gSat.x - gSat.y ) * wS + ( gSat.z - gSat.y ) * wH;
  c = vec3( y ) + s * ( c - vec3( y ) ); c += wS * gTS + wM * gTM + wH * gTH;
  vec2 p = uv * 2.0 - 1.0; float r = length( p ) * 0.70710678; c *= 1.0 - gVig.x * smoothstep( gVig.y, 1.0, r );
  return gDec( mix( src, clamp( c, 0.0, 1.0 ), gAmt ) ); }`;
const KX = [0, 0.1, 0.25, 0.5, 0.75, 0.9, 1];
export function monoTangents(ky) {
  const n = KX.length, h = [], d = [], m = new Array(n).fill(0);
  for (let k = 0; k < n - 1; k++) { h.push(KX[k + 1] - KX[k]); d.push((ky[k + 1] - ky[k]) / h[k]); }
  m[0] = d[0]; m[n - 1] = d[n - 2];
  for (let k = 1; k < n - 1; k++) { if (d[k - 1] * d[k] <= 0) { m[k] = 0; continue; } const w1 = 2 * h[k] + h[k - 1], w2 = h[k] + 2 * h[k - 1]; m[k] = (w1 + w2) / (w1 / d[k - 1] + w2 / d[k]); }
  return m;
}
const E_CB = [0, -0.18733, 1.8556], E_CR = [1.5748, -0.46813, 0];
const tintRGB = (cb, cr) => new THREE.Vector3(cb * E_CB[0] + cr * E_CR[0], cb * E_CB[1] + cr * E_CR[1], cb * E_CB[2] + cr * E_CR[2]);
/** presets: day / golden from the reference (GRADE_DAY2 / GRADE_GOLDEN2); night + interior are our own starting points */
export const GRADES = {
  day: { ky: [0, 0.1, 0.28, 0.6, 0.835, 0.945, 1], sat: [1.0, 1.05, 1.0], tintS: [0.01, 0.002], tintM: [0, 0], tintH: [0.006, 0], vig: [0.12, 0.45] },
  golden: { ky: [0, 0.09, 0.245, 0.54, 0.8, 0.93, 1], sat: [1.0, 1.12, 1.15], tintS: [0.02, 0.002], tintM: [0, 0], tintH: [-0.012, 0.006], vig: [0.2, 0.4] },
  interior: { ky: [0, 0.1, 0.27, 0.58, 0.83, 0.945, 1], sat: [1.0, 1.06, 1.0], tintS: [0.02, -0.004], tintM: [0, 0], tintH: [-0.006, 0.004], vig: [0.18, 0.42] },
  night: { ky: [0, 0.09, 0.25, 0.55, 0.8, 0.93, 1], sat: [0.95, 1.0, 1.0], tintS: [0.035, -0.006], tintM: [0.012, -0.002], tintH: [-0.01, 0.008], vig: [0.3, 0.38] },
};
export const gradeUniforms = () => ({ gKy: { value: new Array(7).fill(0) }, gKm: { value: new Array(7).fill(1) }, gSat: { value: new THREE.Vector3(1, 1, 1) },
  gTS: { value: new THREE.Vector3() }, gTM: { value: new THREE.Vector3() }, gTH: { value: new THREE.Vector3() }, gVig: { value: new THREE.Vector2() }, gAmt: { value: 1 } });
export function setGrade(u, name = 'day', amount = 1) {
  const p = typeof name === 'string' ? (GRADES[name] || GRADES.day) : name;
  u.gKy.value = p.ky.slice(); u.gKm.value = monoTangents(p.ky); u.gSat.value.set(...p.sat);
  u.gTS.value.copy(tintRGB(...p.tintS)); u.gTM.value.copy(tintRGB(...p.tintM)); u.gTH.value.copy(tintRGB(...p.tintH)); u.gVig.value.set(...p.vig); u.gAmt.value = amount;
}

/* ───────────── ink v2 (ink.ts) on OUR normal+depth target: rgb = n*.5+.5, a = linear view depth; cards rgb 0 / a>0; sky a 0 ───────────── */
export const inkDefaults = { widthNear: 4.4, widthFar: 2.8, distNear: 4, distFar: 80, creaseScale: 0.8, depthLo: 0.01, depthHi: 0.03,
  angleLo: 35, angleHi: 50, concaveGain: 0.7, farOpacity: 0.95, fadeNear: 150, fadeFar: 450, strength: 1, fogStart: 60, fogInk: 0.3, color: '#030303' };
export const INK_MASK_GLSL = /* glsl */ `
uniform sampler2D nd; uniform vec2 texel; uniform float p00; uniform float p11;
uniform float wNear; uniform float wFar; uniform float dNear; uniform float dFar; uniform float creaseScale; uniform float depthLo; uniform float depthHi;
uniform float cosLo; uniform float cosHi; uniform float concaveGain; uniform float farOpacity; uniform float fadeNear; uniform float fadeFar; uniform float strength;
uniform vec2 fogRange; uniform float fogStart; varying vec2 vUv;
#ifdef INK_SKIP
uniform sampler2D edgeMap;   // quarter-size map of blocks that hold an edge, spread by the ink's reach (main.js renderEdgeMap)
#endif
const vec2 STEP[4] = vec2[4]( vec2( 1.0, 0.0 ), vec2( 0.0, 1.0 ), vec2( 1.0, 1.0 ), vec2( 1.0, -1.0 ) );
const float SLEN[4] = float[4]( 1.0, 1.0, 1.41421, 1.41421 );
#define RMAX 6
bool isCard( vec4 s ) { return dot( s.rgb, s.rgb ) < 0.01 && s.a > 0.0; }
vec3 viewPos( vec2 uv, float d ) { vec2 n = uv * 2.0 - 1.0; return vec3( n.x * d / p00, n.y * d / p11, -d ); }
// v4: a sample on a card or outside the picture says nothing about this surface (-1 = skip the depth test). v3 returned the
// centre depth for it, which on a floor seen at a slant read as a step: a dirty halo round card legs, a line down the frame edge.
float depthAt( vec2 uv, float zc ) { if ( uv.x < 0.0 || uv.x > 1.0 || uv.y < 0.0 || uv.y > 1.0 ) return -1.0;
  vec4 s = textureLod( nd, uv, 0.0 ); if ( s.a <= 0.0 ) return 1e4; if ( isCard( s ) ) return -1.0; return s.a; }
float crease( vec3 n0, vec3 P0, float zc, vec2 uq, float zq ) {
  vec4 s = textureLod( nd, uq, 0.0 ); if ( s.a <= 0.0 || isCard( s ) || abs( zq - zc ) > zc * depthLo ) return 0.0;
  vec3 nq = s.rgb * 2.0 - 1.0; float k = 1.0 - smoothstep( cosHi, cosLo, dot( n0, nq ) );
  if ( dot( viewPos( uq, zq ) - P0, n0 ) > 0.0 ) k *= concaveGain; return k; }
void main() {
#ifdef INK_SKIP
  if ( textureLod( edgeMap, vUv, 0.0 ).r <= 0.0 ) { gl_FragColor = vec4( 0.0 ); return; }
#endif
  vec4 nc = textureLod( nd, vUv, 0.0 );
  if ( nc.a <= 0.0 || isCard( nc ) ) { gl_FragColor = vec4( 0.0 ); return; }
  float zc = nc.a; float t = clamp( log( zc / dNear ) / log( dFar / dNear ), 0.0, 1.0 );
  float w = mix( wNear, wFar, t ); float hc = 0.5 * w * creaseScale; float Wc = 1.0 / zc;
  vec3 n0 = normalize( nc.rgb * 2.0 - 1.0 ); vec3 P0 = viewPos( vUv, zc ); float eD = 0.0, eN = 0.0;
#ifdef INK_V3
  for ( int a = 0; a < 4; a++ ) for ( int r = 1; r <= RMAX; r++ ) {
    vec2 o = STEP[a] * texel * float( r ); float d = ( float( r ) - 0.5 ) * SLEN[a];
    float cw = clamp( w + 0.5 - d, 0.0, 1.0 ), ch = clamp( hc + 0.5 - d, 0.0, 1.0 ); if ( cw <= 0.0 && ch <= 0.0 ) break;
    float z1 = depthAt( vUv - o, zc ), z2 = depthAt( vUv + o, zc );
    float s = ( 1.0 / z1 + 1.0 / z2 - 2.0 * Wc ) / Wc; eD = max( eD, smoothstep( depthLo, depthHi, -s ) * cw );
    if ( ch > 0.0 ) eN = max( eN, max( crease( n0, P0, zc, vUv - o, z1 ), crease( n0, P0, zc, vUv + o, z2 ) ) * ch ); }
#else
  // v4: a depth edge's STRENGTH is the largest step found within 3 more pixels of where the edge starts, and its COVERAGE
  // is the distance to that start. (v3 multiplied the two per sample, so a shallow recess seen at a slant, whose thin side
  // face is only a pixel or two wide, drew a dashed line that changed every frame.)
  for ( int a = 0; a < 4; a++ ) { float cw0 = -1.0, smax = 0.0; int more = 3;
    for ( int r = 1; r <= RMAX; r++ ) {
      vec2 o = STEP[a] * texel * float( r ); float d = ( float( r ) - 0.5 ) * SLEN[a];
      float cw = clamp( w + 0.5 - d, 0.0, 1.0 ), ch = clamp( hc + 0.5 - d, 0.0, 1.0 ); if ( cw0 < 0.0 && cw <= 0.0 && ch <= 0.0 ) break;
      float z1 = depthAt( vUv - o, zc ), z2 = depthAt( vUv + o, zc );
      float s = ( z1 < 0.0 || z2 < 0.0 ) ? 0.0 : ( 1.0 / z1 + 1.0 / z2 - 2.0 * Wc ) / Wc;
      if ( cw0 < 0.0 && -s > depthLo && cw > 0.0 ) cw0 = cw;
      if ( cw0 >= 0.0 ) { smax = max( smax, -s ); if ( --more < 0 ) break; }
      if ( ch > 0.0 ) eN = max( eN, max( crease( n0, P0, zc, vUv - o, z1 ), crease( n0, P0, zc, vUv + o, z2 ) ) * ch ); }
    if ( cw0 > 0.0 ) eD = max( eD, smoothstep( depthLo, depthHi, smax ) * cw0 ); }
#endif
  float ink = max( eD, eN ) * strength * mix( 1.0, farOpacity, t ) * ( 1.0 - smoothstep( fadeNear, fadeFar, zc ) );
  float f0 = max( fogRange.x, fogStart ); float fogK = fogRange.y > f0 ? clamp( ( zc - f0 ) / ( fogRange.y - f0 ), 0.0, 1.0 ) : 0.0;
  gl_FragColor = vec4( ink, fogK, 0.0, 1.0 ); }`;
/** composite helper: call inkComposite(col) in the ink/grade pass (needs uniforms tMask, texel, inkColor, fogColor, fogInk) */
export const INK_COMP_GLSL = /* glsl */ `
uniform sampler2D tMask; uniform vec3 inkColor; uniform vec3 fogColor; uniform float fogInk;
float mk( vec2 uv, float x, float y, vec2 tx ) { return texture2D( tMask, uv + vec2( x, y ) * tx ).r; }
vec3 inkComposite( vec3 c, vec2 uv, vec2 tx, out float a ) {
  a = ( 4.0 * mk( uv, 0.0, 0.0, tx ) + 2.0 * ( mk( uv, 1.0, 0.0, tx ) + mk( uv, -1.0, 0.0, tx ) + mk( uv, 0.0, 1.0, tx ) + mk( uv, 0.0, -1.0, tx ) )
    + mk( uv, 1.0, 1.0, tx ) + mk( uv, -1.0, 1.0, tx ) + mk( uv, 1.0, -1.0, tx ) + mk( uv, -1.0, -1.0, tx ) ) / 16.0;
  float fk = texture2D( tMask, uv ).g;
  fk = max( fk, max( texture2D( tMask, uv + vec2( tx.x, 0.0 ) ).g, texture2D( tMask, uv - vec2( tx.x, 0.0 ) ).g ) );
  vec3 inkC = mix( inkColor, fogColor, fk * fogInk );
  vec3 g = pow( max( c, 0.0 ), vec3( 1.0 / 2.2 ) );
  return pow( mix( g, pow( inkC, vec3( 1.0 / 2.2 ) ), a ), vec3( 2.2 ) ); }`;
/** px = internal pixels per 1080-design pixel (v4): the widths above are design px, so lines keep their look at any render size */
export function inkUniforms(o = {}, px = 1) {
  const k = { ...inkDefaults, ...o };
  return { wNear: { value: k.widthNear * px }, wFar: { value: k.widthFar * px }, dNear: { value: k.distNear }, dFar: { value: k.distFar }, creaseScale: { value: k.creaseScale },
    depthLo: { value: k.depthLo }, depthHi: { value: k.depthHi }, cosLo: { value: Math.cos(k.angleLo * Math.PI / 180) }, cosHi: { value: Math.cos(k.angleHi * Math.PI / 180) },
    concaveGain: { value: k.concaveGain }, farOpacity: { value: k.farOpacity }, fadeNear: { value: k.fadeNear }, fadeFar: { value: k.fadeFar }, strength: { value: k.strength },
    fogRange: { value: new THREE.Vector2(0, 0) }, fogStart: { value: k.fogStart }, p00: { value: 1 }, p11: { value: 1 } };
}

/** the drawing light angle for Pen (romanFront/personFront opts.light) from the sun direction on screen, quantised to 45° */
export function light2D(sunDir, camera, mirror = false) {
  const right = new THREE.Vector3().setFromMatrixColumn(camera.matrixWorld, 0), up = new THREE.Vector3().setFromMatrixColumn(camera.matrixWorld, 1);
  const sx = sunDir.dot(right) * (mirror ? -1 : 1), sy = -sunDir.dot(up);
  return Math.round(Math.atan2(sy, sx) / (Math.PI / 4)) * (Math.PI / 4);
}
/** canvas size tier by camera distance (cast.ts tier, capped for 1080 output) */
export const tier = (d) => (d < 3.2 ? [1200, 2000] : d < 6.5 ? [720, 1200] : d < 16 ? [360, 600] : [180, 300]);

/** X-ray / hologram shell (reference sheets 17 + 20): translucent additive fill with a brighter fresnel RIM, so a body
 *  reads as a glowing glass volume and the opaque inner parts (lit, inked) read through it. Mark the mesh
 *  userData.ndSkip = true (no ink, no depth). k > 1 lets the rim bloom. opts: { fill: .18, rim: 1.2, power: 2.2 } */
export const xrayMaterial = (hex = '#4f9bff', k = 1.6, { fill = 0.18, rim = 1.2, power = 2.2 } = {}) => new THREE.ShaderMaterial({
  uniforms: { col: { value: new THREE.Color(hex).multiplyScalar(k) }, fill: { value: fill }, rim: { value: rim }, pw: { value: power } },
  vertexShader: `varying vec3 vN; varying vec3 vV; void main(){ vec4 mv = modelViewMatrix * vec4(position, 1.); vN = normalize(normalMatrix * normal); vV = normalize(-mv.xyz); gl_Position = projectionMatrix * mv; }`,
  fragmentShader: `uniform vec3 col; uniform float fill, rim, pw; varying vec3 vN; varying vec3 vV;
    void main(){ float f = pow(1. - abs(dot(normalize(vN), normalize(vV))), pw); gl_FragColor = vec4(col * (fill + rim * f), 1.); }`,
  transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide, toneMapped: false,
});
