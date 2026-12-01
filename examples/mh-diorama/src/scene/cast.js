import * as THREE from 'three';
import { buildPerson, setPose } from './peopleModel-street.js';
import { STAND, CARRY, REACH_FWD, mixPose, walkPose } from './poses.js';
import { mat } from '../core/materials.js';
import { C } from '../core/palette.js';
import { contactShadow } from './detail.js';

/**
 * Wafersort people. MH wear the pale-blue smock with a coloured cap: the cap
 * colour is their identity in the bubbles and the panel. The operator wears
 * white; QA and the Die Bank clerk stand at their posts.
 */
export const MH_LOOKS = [
  { id: 'mh1', name: 'MH-1', cap: C.blue, skin: C.skin, h: 1.0 },
  { id: 'mh2', name: 'MH-2', cap: C.green, skin: C.skinDeep, h: 1.04 },
  { id: 'mh3', name: 'MH-3', cap: C.amber, skin: C.skin, h: 0.96, hairStyle: 'long' },
];

function person(scene, mats, look) {
  const p = buildPerson(mats, {
    skin: mat(look.skin),
    hair: mat(C.hair),
    hairStyle: look.hairStyle ?? 'short',
    top: mat(look.smock ?? C.sky),
    bottom: mat(look.pants ?? C.n6),
    shoe: mat(C.shoe),
    sleeve: 'long',
    topStyle: 'jacket',
    hatType: 'cap',
    hatMat: mat(look.cap),
    hatBand: mat(C.n0),
    scale: [look.h, look.h, look.h],
  });
  scene.add(p.group);
  p.shadow = contactShadow(scene, 0, 0, 0, 0.8, 0.5);
  return p;
}

export function buildCast(scene, mats) {
  const mh = MH_LOOKS.map((L) => Object.assign(person(scene, mats, L), { look: L }));
  const op = person(scene, mats, { cap: C.n7, skin: C.skinDeep, smock: C.n0, pants: C.n7, h: 1.02 });
  const qa = person(scene, mats, { cap: C.pink, skin: C.skin, smock: C.n0, pants: C.n5, h: 0.97, hairStyle: 'long' });
  const clerk = person(scene, mats, { cap: C.sky, skin: C.skinDeep, smock: C.sky, pants: C.n6, h: 1.0 });
  return { mh, op, qa, clerk };
}

// ---- poses
const DESK = {
  ...STAND,
  torso: [0.16, 0, 0],
  head: [0.18, 0, 0],
  shoulderL: [-0.62, 0, -0.08],
  shoulderR: [-0.62, 0, 0.08],
  elbowL: [-0.95, 0, 0],
  elbowR: [-0.95, 0, 0],
};
const PICK = { ...REACH_FWD, torso: [0.32, 0, 0], head: [0.2, 0, 0], shoulderL: [-1.0, 0, -0.1], shoulderR: [-1.0, 0, 0.1], elbowL: [-0.4, 0, 0], elbowR: [-0.4, 0, 0] };
const CARRY_STAND = { ...STAND, ...CARRY, shoulderL: [-0.55, 0, -0.1], shoulderR: [-0.55, 0, 0.1], elbowL: [-1.05, 0, 0], elbowR: [-1.05, 0, 0] };
const LOOK = { ...STAND, head: [0.28, 0, 0], torso: [0.1, 0, 0], shoulderL: [-0.3, 0, -0.1], shoulderR: [-0.75, 0, 0.12], elbowL: [-0.5, 0, 0], elbowR: [-1.2, 0, 0] };

/**
 * Pose a person for this frame. kind: idle | walk | desk | pick | look.
 * `carry` keeps both forearms up around the lot.
 */
export function poseFor(p, kind, t, opts = {}) {
  let pose;
  if (kind === 'walk') {
    pose = walkPose(opts.phase ?? 0, { amp: 0.34, armAmp: 0.4 });
    if (opts.carry) {
      pose.shoulderL = [-0.55, 0, -0.1];
      pose.shoulderR = [-0.55, 0, 0.1];
      pose.elbowL = [-1.05, 0, 0];
      pose.elbowR = [-1.05, 0, 0];
    }
  } else if (kind === 'desk') {
    // Typing / keying: forearms tick, head nods between screen and paper.
    const k = Math.sin(t * 9) * 0.5 + 0.5;
    pose = mixPose(DESK, { ...DESK, elbowL: [-1.08, 0, 0], elbowR: [-0.85, 0, 0] }, k);
    pose.head = [0.18 + 0.12 * Math.max(0, Math.sin(t * 0.9)), 0.1 * Math.sin(t * 0.6), 0];
  } else if (kind === 'pick') {
    const k = 0.5 - 0.5 * Math.cos(Math.min(1, opts.p ?? 0) * Math.PI * 2);
    pose = mixPose(opts.carry ? CARRY_STAND : STAND, PICK, k);
  } else if (kind === 'look') {
    pose = { ...LOOK, head: [0.28 + 0.06 * Math.sin(t * 1.7), 0.12 * Math.sin(t * 0.8), 0] };
  } else {
    pose = { ...(opts.carry ? CARRY_STAND : STAND) };
    pose.torso = [pose.torso[0] + 0.015 * Math.sin(t * 1.6), 0, 0];
    pose.head = [0.03 * Math.sin(t * 0.7 + 1), 0.25 * Math.sin(t * 0.25), 0];
  }
  setPose(p, pose);
}

/** Place a person and its contact shadow. */
export function place(p, x, z, heading) {
  p.group.position.set(x, 0, z);
  p.group.rotation.y = heading;
  p.shadow.position.set(x, 0.018, z);
}

export const HEAD = new THREE.Vector3(0, 2.02, 0);
export const CARRY_AT = new THREE.Vector3(0, 1.02, 0.3);
