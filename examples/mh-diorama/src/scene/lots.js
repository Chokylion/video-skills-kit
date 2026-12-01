import * as THREE from 'three';
import { mat } from '../core/materials.js';
import { C } from '../core/palette.js';
import { addBox, addCylinder } from '../core/geometry.js';

/**
 * A lot arrives from Die Bank as a canister and leaves the Ricmar as a FOUP;
 * the body colour is the lot's colour, the same chip the panel shows.
 */
export function buildLotMesh(scene, hueHex) {
  const g = new THREE.Group();
  const body = mat(hueHex);
  const canister = new THREE.Group();
  addCylinder(canister, 0.12, 0.12, 0.24, body, 0, 0.12, 0, { segments: 16 });
  addCylinder(canister, 0.125, 0.125, 0.04, mat(C.n0), 0, 0.26, 0, { segments: 16 });
  addCylinder(canister, 0.04, 0.04, 0.03, mat(C.n4), 0, 0.295, 0, { segments: 10 });
  const foup = new THREE.Group();
  addBox(foup, 0.3, 0.26, 0.28, mat(C.n0), 0, 0.13, 0, { chamfer: 0.03 });
  addBox(foup, 0.31, 0.09, 0.29, body, 0, 0.12, 0, { chamfer: 0.01 });
  addBox(foup, 0.14, 0.04, 0.06, mat(C.n4), 0, 0.28, 0, { chamfer: 0.01 });
  addBox(foup, 0.1, 0.05, 0.01, mat(C.white), 0.06, 0.2, 0.145, { chamfer: 0 });
  foup.visible = false;
  g.add(canister, foup);
  g.traverse((o) => (o.userData.dynamic = true));
  scene.add(g);
  return {
    group: g,
    setForm(form) {
      canister.visible = form === 'canister';
      foup.visible = form === 'foup';
    },
    dispose() {
      scene.remove(g);
    },
  };
}
