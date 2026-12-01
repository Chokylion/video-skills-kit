// Real models as props (v4, kit/engine/glb.js): load a .glb / .gltf and turn it into this look. CC0 models only (Poly Haven,
// Kenney, or a hero prop exported from Blender); list every file in assets/models/SOURCES.md. At most ~3 per episode: the
// procedural props (props.js) stay the default.
//   const lamp = await loadGLB(K, './assets/models/desk_lamp.glb', { h: 0.45, colors: { shade: '#e8c05a' } });  group.add(lamp);
// world.js `build` may be async (main.js awaits it). Materials become two-tone toon materials (their base colour and map are
// kept, or replaced by name through `colors`), the model is scaled to height h and stands on y 0 at the origin.
import * as THREE from './lib/three.module.js';
import { GLTFLoader } from './lib/jsm/loaders/GLTFLoader.js';

const cache = new Map();
export async function loadGLB(K, url, { h = 1, colors = {}, yaw = 0, smooth = false, cast = true } = {}) {
  let p = cache.get(url); if (!p) { p = new GLTFLoader().loadAsync(url); cache.set(url, p); }
  const root = (await p).scene.clone(true), mats = new Map();
  root.traverse((o) => {
    if (!o.isMesh) return;
    const src = Array.isArray(o.material) ? o.material[0] : o.material; let m = mats.get(src);
    if (!m) { const c = colors[src.name] ?? colors[o.name]; m = K.toon({ color: c ? new THREE.Color(c) : src.color ? src.color.clone() : new THREE.Color('#bbbbbb'), map: c ? null : src.map || null, side: src.side });
      if (src.transparent) { m.transparent = true; m.opacity = src.opacity; } mats.set(src, m); }
    o.material = m; o.castShadow = cast; o.receiveShadow = true;
    if (smooth && o.geometry) o.geometry.computeVertexNormals();
  });
  const g = new THREE.Group(); g.add(root); root.rotation.y = yaw; root.updateMatrixWorld(true);
  const box = new THREE.Box3().setFromObject(root), size = box.getSize(new THREE.Vector3()), s = h / Math.max(1e-6, size.y);
  root.scale.setScalar(s); root.position.set(-(box.min.x + size.x / 2) * s, -box.min.y * s, -(box.min.z + size.z / 2) * s);
  g.userData.size = [size.x * s, h, size.z * s]; return g;
}
