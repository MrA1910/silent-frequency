// The Listeners' halls as data (no three.js, no DOM: test/listeners.mjs checks it). x east, z grows south, so the way on is towards -z.
// Three stages in one 12 m wide hall: A (z 2..-22) a caged Listener seen over a fence, B (-22..-46) one Listener, C (-46..-72) two Listeners.
// Every gap is at least 4 m, so a crouching player can always get past, whatever a Listener does.
export const HALL = { x0: -6, x1: 6, z0: 2, z1: -72 };   // inside faces
const wall = (x0, z0, x1, z1, extra = {}) => ({ x0, z0, x1, z1, ...extra });
// solid walls (boxes, inside faces on the hall). Doorways: P1 x 1..5 at z -22, P2 x -5..-1 at z -46; baffles at z -58 leave a 5 m gap.
export const WALLS = [
  wall(-6.3, -72.3, -6, 2.3), wall(6, -72.3, 6.3, 2.3), wall(-6.3, 2, 6.3, 2.3), wall(-6.3, -72.3, 6.3, -72),
  wall(-6, -22.15, 1, -21.85), wall(5, -22.15, 6, -21.85),
  wall(-6, -46.15, -5, -45.85), wall(-1, -46.15, 6, -45.85),
  wall(-6, -58.15, -2.5, -57.85), wall(2.5, -58.15, 6, -57.85),
  wall(-6, -2.15, -1.6, -1.85),   // the south end of the cage
];
// the fence of stage A: bars you see through. A wall for her, never for a thrown can (area.throwColliders leaves it out).
export const FENCE = wall(-1.6, -22, -1.4, -2);
// the rack in the middle of stage B (a solid obstacle: boxes of 2.4 x 6)
export const BLOCKS = [wall(-1.2, -37, 1.2, -33)];

// Patrols: [x, z, seconds to stop and listen]. The caged one cannot leave its bounds [x0, z0, x1, z1].
export const LISTENERS = [
  { id: 'a', stage: 1, path: [[-3.2, -8, 3], [-4.6, -14], [-3.2, -19, 2.5], [-4.6, -12]], bounds: [-5.7, -21.4, -2.1, -2.7], caged: true },
  { id: 'b', stage: 2, path: [[-2.8, -29, 3], [2.8, -29], [2.8, -41, 3], [-2.8, -41]] },
  { id: 'c1', stage: 3, path: [[4, -53, 2.5], [-4, -53, 2.5]] },
  { id: 'c2', stage: 3, path: [[-4, -63, 2.5], [4, -63, 2.5]] },
];
// ceiling leaks: where a drop lands (y 3 above). t0 shifts the rhythm. The leak in stage C is a bonus, never the only way.
export const DRIPS = [{ x: 3, z: -12, t0: 0 }, { x: 0, z: -58, t0: 0.9 }];
// cans to throw (stage, x, z)
export const CANS = [[1, 2.6, -4], [1, 2.6, -6.5], [2, 4.6, -24.5], [2, -4.6, -24.5], [3, -4.2, -48.5], [3, 4.2, -48.5]];
// where she starts each stage (checkpoint id -> [x, z]); the area faces -z
export const SPAWN = { listeners: [0, 0.6], listeners_b: [3, -23.6], listeners_c: [-3, -47.6] };
export const STAGE_OF = { listeners: 1, listeners_b: 2, listeners_c: 3 };
// she reaches a stage's checkpoint when she passes this z (and nothing is alerted)
export const CHECK_Z = { listeners_b: -24.2, listeners_c: -48 };
export const DOOR = { x: 0, z: -71.6 };   // the placeholder vault door (step 20)

// blocked for a player of radius r at (x, z)?
export function solidAt(x, z, r = 0.45) {
  if (x < HALL.x0 + r || x > HALL.x1 - r || z > HALL.z0 - r || z < HALL.z1 + r) return true;
  for (const w of [...WALLS, FENCE, ...BLOCKS]) if (x > w.x0 - r && x < w.x1 + r && z > w.z0 - r && z < w.z1 + r) return true;
  return false;
}
