// node test/cctv.mjs : the CCTV bank (cameras, monitor mapping, which feed a blast kills).
import assert from 'node:assert/strict';
import { FURNITURE } from '../src/entities/wailerBrain.js';
import { CAMS, FEEDS, PATH, monitorPos, sees, pickKill } from '../src/world/cctvLogic.js';

assert.equal(CAMS.length, FEEDS);
// monitor i belongs to camera i: four different places in a 2 x 2 grid, left = south, top = high
const P = [0, 1, 2, 3].map(monitorPos);
assert.equal(new Set(P.map(p => p.join())).size, 4);
assert.ok(P[0][2] > P[1][2] && P[2][2] > P[3][2] && P[0][1] > P[2][1] && P[0][1] === P[1][1]);
// every camera hangs inside the room and has the floor in view
for (const c of CAMS) { assert.ok(Math.abs(c.pos[0]) < 9 && Math.abs(c.pos[2]) < 8 && c.pos[1] < 3.6); assert.ok(c.aim[1] < c.pos[1]); }

// coverage: the Wailer (chest height) is in frame of at least one camera nearly everywhere it can walk,
// and the south door (where it comes in) is covered by two
let all = 0, seen = 0;
for (let x = -8; x <= 8; x += 1) for (let z = -7; z <= 7.5; z += 0.5) { all++; if (CAMS.some(c => sees(c, { x, y: 1.35, z }, FURNITURE))) seen++; }
console.log('floor covered:', Math.round(100 * seen / all) + '%');
assert.ok(seen / all > 0.85);
assert.ok(CAMS.filter(c => sees(c, { x: 0, y: 1.35, z: 7.2 }, FURNITURE)).length >= 2, 'the door is covered twice');
assert.ok(!sees(CAMS[0], { x: 0, y: 1.35, z: -7.5 }, FURNITURE), 'behind a camera is not in frame');

// the path from the camera-room door to the blast door is always in frame of one camera, and that feed never dies
const route = [[-3.6, 0.3], [-3, -2], [-1.5, -5], [0, -6.8], [1.6, -7.2]];
for (let i = 0; i < route.length - 1; i++) for (let k = 0; k < 1; k += 0.1) {
  const p = { x: route[i][0] + (route[i + 1][0] - route[i][0]) * k, y: 1.35, z: route[i][1] + (route[i + 1][1] - route[i][1]) * k };
  assert.ok(sees(CAMS[PATH], p, FURNITURE), `the path camera sees ${p.x.toFixed(1)}, ${p.z.toFixed(1)}`);
}

// blasts: one feed per blast, nearest camera first, never the same one twice, never the path camera
for (const at of [{ x: 0, z: 4 }, { x: 5, z: -5 }, { x: -6, z: 6 }, { x: 0, z: -7 }, { x: 8.5, z: -7.5 }]) {
  const alive = Array(FEEDS).fill(true), order = [];
  for (let n = 1; n <= 8; n++) {
    const i = pickKill(alive, at);
    if (i >= 0) { assert.ok(alive[i], 'a dead feed is not killed again'); alive[i] = false; order.push(i); }
    assert.ok(alive[PATH], 'the path feed lives');
    assert.equal(FEEDS - alive.filter(Boolean).length, Math.min(n, FEEDS - 1), `${n} blasts`);
  }
  const d = i => Math.hypot(CAMS[i].pos[0] - at.x, CAMS[i].pos[2] - at.z);
  assert.ok(d(order[0]) <= Math.min(...[0, 2, 3].map(d)) + 1e-9, 'the nearest camera goes first');
}
console.log('cctv ok');
