// Prop library (v4, kit/engine/props.js): parametric props for sets, built from the geometry kit so nothing is a bare box.
//   import { PROPS } from './props.js';   const bed = PROPS.bed(K, { w: 1.6, duvet: '#5a6a9a' });   group.add(bed);
// Every builder is  name(K, options) -> THREE.Group.
//   - origin = centre of the footprint on the floor, front toward +z. Wall-hung props (acUnit, wallClock, mirror, tv with
//     { wall: true }, windowFrame): origin = their own centre, back at z 0. door / shutter / sink: floor line, wall face at z 0.
//     pendant / ceilingFan: origin = the ceiling point.
//   - moving parts are pivots in group.userData.parts (lid, leaf, rotor, curtain, doorL …): turn them in world.state.
//   - lamps: userData.lamp = [x, y, z] of the bulb (local) for a matching `lamps` entry in the light preset; userData.bulb = its mesh.
//   - screens: userData.screen = a board (boards.js): screen.set(value).
//   - floor-standing props bring their own contact shadow. Static props: B.bake(batch, prop) after placing them.
// Rules they follow (keep them when adding one): rounded edges (G.rbox / cushion / cyl / lathe), nothing coplanar (>= 2 cm
// proud), no thin slab ends showing, >= 6 parts, shared materials by colour (mat / T), real sizes in metres.
import * as H from './props_home.js';
import * as S from './props_street.js';
export * from './props_home.js';
export * from './props_street.js';
const HELPERS = new Set(['mat', 'T', 'put', 'pivot', 'rnd', 'tint', 'bulb']);
/** every builder by name */
export const PROPS = Object.fromEntries([...Object.entries(H), ...Object.entries(S)].filter(([k, v]) => typeof v === 'function' && !HELPERS.has(k)));
/** [name, options, kind] for the catalog render; kind: 'floor' | 'wall' (needs a wall behind) | 'ceil' (hangs) */
export const CATALOG = [
  ['bed', {}], ['nightstand', {}], ['desk', {}], ['chair', {}], ['sofa', {}], ['shelf', {}], ['wardrobe', {}], ['door', {}, 'wall'], ['windowFrame', { curtains: '#3a4a78' }, 'wall'], ['rug', {}],
  ['deskLamp', {}], ['floorLamp', {}], ['pendant', {}, 'ceil'], ['ceilingFan', {}, 'ceil'], ['acUnit', {}, 'wall'], ['fridge', {}], ['tv', {}], ['wallClock', {}, 'wall'],
  ['laptop', {}], ['phone', {}], ['monitor', {}], ['sink', {}, 'wall'], ['toilet', {}], ['mirror', {}, 'wall'],
  ['bench', {}], ['planter', {}], ['lockers', {}], ['wheelieBin', {}], ['trashBags', {}], ['railing', {}], ['stairs', {}], ['signPost', { text: 'EXIT' }], ['vending', {}],
  ['lampPost', {}], ['cone', {}], ['car', {}], ['powerPole', {}], ['shutter', {}, 'wall'], ['awning', {}, 'wall'], ['crate', {}], ['curbStone', {}], ['rock', {}],
];
