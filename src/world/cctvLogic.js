// CCTV in the Security Wing: where the cameras hang, what they can see and which feed a blast kills.
// No DOM, no Three.js: test/cctv.mjs plays it. Monitor i of the bank always shows camera i.
import { W, blocked } from '../entities/wailerBrain.js';

export const FEEDS = 4;
// pos = where it hangs, aim = where it looks, fov = vertical degrees.
export const CAMS = [
  { pos: [-2.1, 3.1, -7.75], aim: [0.6, 0.9, 7.5], fov: 64 },   // 1: north wall, down the room to the south door
  { pos: [8.5, 2.95, -7.5], aim: [-2, 0.8, 3], fov: 66 },       // 2: north-east corner
  { pos: [-8.5, 2.95, 7.5], aim: [2, 0.8, 1.5], fov: 66 },      // 3: south-west corner, the door side-on
  { pos: [8.5, 2.95, 7.5], aim: [-4, 0.8, 2], fov: 66 },        // 4: south-east corner
];
// The 2 x 2 bank on the west wall, facing east. x = the screen plane, y/z = its centre. 0 top-left, 1 top-right, 2 bottom-left, 3 bottom-right
// (looking west, the left of the bank is south).
export const BANK = { x: -8.62, y: 2.15, z: -1.5, dy: 0.9, dz: 1.2 };
export const monitorPos = i => [BANK.x, BANK.y + (i < 2 ? 1 : -1) * BANK.dy / 2, BANK.z + (i % 2 ? -1 : 1) * BANK.dz / 2];

const sub = (a, b) => a.map((v, i) => v - b[i]);
const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
const unit = a => { const l = Math.hypot(...a); return a.map(v => v / l); };

// Does camera `cam` have p ({x, y, z}) in frame, with nothing in the way?
export function sees(cam, p, boxes) {
  const d = unit(sub(cam.aim, cam.pos)), right = unit(cross(d, [0, 1, 0])), up = cross(right, d);
  const v = sub([p.x, p.y, p.z], cam.pos), f = dot(v, d);
  if (f < 0.1) return false;
  const th = Math.tan(cam.fov * Math.PI / 360);
  if (Math.abs(dot(v, up) / f) > th || Math.abs(dot(v, right) / f) > th * 4 / 3) return false;
  return !blocked({ x: cam.pos[0], y: cam.pos[1], z: cam.pos[2] }, p, boxes);
}

// Blast number n (1, 2, ...) at w = {x, z}: which feed dies? One per blast, the camera nearest the blast first.
// The last feed lives until blast jamBlasts + 2: the keypad has been open to her for a whole cycle by then. -1 = none.
export function pickKill(alive, n, w) {
  const left = alive.filter(Boolean).length;
  if (!left || (left === 1 && n < W.jamBlasts + 2)) return -1;
  let best = -1, bd = Infinity;
  alive.forEach((a, i) => {
    const d = Math.hypot(CAMS[i].pos[0] - w.x, CAMS[i].pos[2] - w.z);
    if (a && d < bd) { bd = d; best = i; }
  });
  return best;
}
