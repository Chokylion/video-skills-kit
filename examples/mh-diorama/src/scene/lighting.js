import * as THREE from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';

/**
 * Cleanroom light: a cool, high key from the front-left so shadows fall back
 * toward the walls, a soft sky/ground hemisphere and a pale fill. Static: the
 * fab has no time of day.
 */
export function createLighting(renderer, scene) {
  const hemi = new THREE.HemisphereLight(0xe8f0f8, 0x7a8696, 0.55);
  scene.add(hemi);

  const sun = new THREE.DirectionalLight(0xfffaf2, 3.1);
  sun.position.set(-6, 20, 15);
  sun.target.position.set(0, 0, 0);
  sun.castShadow = true;
  sun.shadow.mapSize.set(2048, 2048);
  Object.assign(sun.shadow.camera, { left: -14, right: 14, top: 14, bottom: -14, near: 2, far: 60 });
  sun.shadow.bias = -0.0005;
  sun.shadow.normalBias = 0.03;
  sun.shadow.camera.updateProjectionMatrix();
  scene.add(sun, sun.target);

  const fill = new THREE.DirectionalLight(0xcfe2f4, 0.6);
  fill.position.set(18, 10, -6);
  scene.add(fill, fill.target);

  const pmrem = new THREE.PMREMGenerator(renderer);
  scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.035).texture;
  scene.environmentIntensity = 0.2;
  pmrem.dispose();
  return { sun, hemi, fill };
}
