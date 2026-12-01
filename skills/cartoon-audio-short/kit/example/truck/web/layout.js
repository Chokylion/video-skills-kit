// Shared layout of the proof scene (world.js builds from it, story.js frames and lights from it). Metres.
// STREET: the road runs along z; north = -z. The truck stands at TR0 with its cab to the north and its hopper (rear) to the south.
// East sidewalk x 4.5..6.9, west sidewalk x -6.9..-4.5, shophouse fronts at x = +-6.9.
export const TR0 = [-0.4, 0, 0];                 // truck origin (its rear / tailgate reaches z ~ 4.1)
export const WK = [1.75, 0, 5.3];                // the worker stands behind the hopper, a step to the east
export const LAMP_POSTS = [                      // [x, z, side]: side +1 = east sidewalk (arm reaches west), -1 = west
  [4.75, 3.4, 1], [-4.75, -6.5, -1], [4.75, -14, 1], [-4.75, 12.5, -1],
];
export const LAMP_H = 5.3, LAMP_REACH = 1.7;
/** world position of lamp post i's bulb */
export const bulb = (i) => { const [x, z, s] = LAMP_POSTS[i]; return [x - s * LAMP_REACH, LAMP_H - 0.12, z]; };
export const XR = [600, 0, 0];                   // X-ray stage: the X-ray truck stands here, same axes as the real one
