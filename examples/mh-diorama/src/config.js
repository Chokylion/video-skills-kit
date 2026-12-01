/**
 * Wafersort floor, metres. The locked camera sits at +x/+z, so the two back
 * walls run along x = -hx (screen left) and z = -hz (screen right). Tall
 * equipment hugs those walls; the open front stays low so nobody is hidden.
 *
 * Every duration here is ILLUSTRATIVE (a few seconds so the flow reads), not a
 * measured or standard time. The UI says so in a badge.
 */
// hz = distance to the back wall; zf = the open front edge (shallower, so the
// slab fills the frame instead of showing an empty apron).
export const SLAB = { hx: 9.6, hz: 6.6, zf: 4.9, base: -0.6 };
export const SLAB_D = SLAB.hz + SLAB.zf;
export const SLAB_CZ = (SLAB.zf - SLAB.hz) / 2;

export const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
export const lerp = (a, b, t) => a + (b - a) * t;
export const smooth = (t) => {
  const u = clamp(t, 0, 1);
  return u * u * (3 - 2 * u);
};

/** Walking speed (m per sim second) and stride for foot-locked walk phase. */
export const WALK_SPEED = 2.1;
export const STRIDE_RATE = 2.55; // walk phase radians per metre

/** Illustrative step durations, sim seconds at 1×. */
export const DUR = {
  pick: 0.9,
  place: 0.7,
  lotCheck: 4.5,
  ricmarLoad: 0.9,
  ricmar: 7.0,
  testerLoad: 1.1,
  sort: 15.0,
  checkMap: 6.5,
  visual: 3.2,
  qa: 3.4,
};

/** Fixed floor positions: prop centres and where people stand to use them. */
export const LAYOUT = {
  dieBank: { x0: -9.6, x1: -7.3, z0: -6.6, z1: -2.6 },
  passBox: { x: -7.15, z: -4.6, stand: [-6.45, -4.6], face: -Math.PI / 2 },
  n2: { x0: -9.45, x1: -8.45, z0: -1.75, z1: 0.15, stand: [-7.75, -0.8], face: -Math.PI / 2 },
  rack: { x0: -9.45, x1: -8.65, z0: 1.0, z1: 4.6, stand: [-7.95, 2.8], face: -Math.PI / 2 },
  ricmarIn: { x0: -5.55, x1: -4.45, z0: -0.45, z1: 0.05, stand: [-3.75, -0.2], face: -Math.PI / 2 },
  ricmar: { x0: -5.7, x1: -4.3, z0: -2.35, z1: -0.85, stand: [-3.65, -1.6], face: -Math.PI / 2 },
  // MH station: one long bench, three desks; MH stand on the -z side facing +z.
  bench: { x0: -1.9, x1: 2.9, z0: 0.75, z1: 1.55 },
  desks: [
    { x: -1.05, stand: [-1.05, 0.2] },
    { x: 0.5, stand: [0.5, 0.2] },
    { x: 2.05, stand: [2.05, 0.2] },
  ],
  visual: { x0: 3.5, x1: 4.9, z0: 0.75, z1: 1.55, stand: [4.2, 0.2], face: 0 },
  qa: { x0: 6.3, x1: 8.9, z0: 2.3, z1: 3.3, stand: [7.6, 1.65], face: 0 },
  testers: [-3.3, -1.05, 1.2, 3.45, 5.7, 7.95].map((x) => ({ x, z: -5.05, stand: [x, -3.75], face: Math.PI })),
  operatorHome: [2.3, -2.9],
};

/**
 * The lot route, in the order the right panel shows it. `who` is the role
 * that does the step; queue steps have no actor.
 */
export const STEPS = [
  { id: 'withdraw', th: 'เบิกลอต', en: 'Withdraw', who: 'MH' },
  { id: 'lotcheck', th: 'รับลอต', en: 'Lot check', who: 'MH' },
  { id: 'ricmar', th: 'Ricmar', en: 'Canister → FOUP', who: 'M/C' },
  { id: 'rack', th: 'รอเครื่องว่าง', en: 'Rack queue', who: 'WAIT' },
  { id: 'toTester', th: 'ส่งเข้าเครื่อง', en: 'To tester', who: 'OP' },
  { id: 'sort', th: 'เทส', en: 'Sorting', who: 'M/C' },
  { id: 'toN2', th: 'ส่งคืน N2', en: 'To N2', who: 'OP' },
  { id: 'n2', th: 'รอเช็คเอกสาร', en: 'N2 queue', who: 'WAIT' },
  { id: 'checkmap', th: 'Check Map', en: 'IGS · Camstar · Test Summary', who: 'MH' },
  { id: 'final', th: 'Visual / QA', en: 'Inspection', who: 'MH' },
  { id: 'return', th: 'คืน Die Bank', en: 'Return', who: 'MH' },
];
export const STEP_INDEX = Object.fromEntries(STEPS.map((s, i) => [s.id, i]));

export const MAX_ACTIVE_LOTS = 24;
