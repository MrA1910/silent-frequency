// node test/maze.mjs : the Anechoic Chamber as data (world/mazeData.js): the way exists, is not long, no dead end is long,
// every UV mark on the way is close to the last one, and everything stands on a real wall or an open cell.
import assert from 'node:assert/strict';
import { PATH, MARKS, LANDMARKS, SCARES, START, MID, EXIT, LIFT, RACK, CELL, DIRS, open, deadEnds, neighbours, pathIndex, faces } from '../src/world/mazeData.js';
import { AREA_OF_2 } from '../src/systems/checkpoint.js';

assert.ok(PATH && PATH.length > 40 && PATH.length < 80, 'the way: ' + PATH?.length + ' cells');
const walk = (PATH.length - 1) * CELL / 3;   // seconds at walking speed, no stops
assert.ok(walk > 45 && walk < 90, `walking the way takes ${walk.toFixed(0)} s: about 3-4 minutes with looking around`);
for (const c of [START, MID, EXIT, LIFT, RACK]) assert.ok(open(...c), c + ' is open');
assert.ok(pathIndex(...START) === 0 && pathIndex(...MID) > 20 && pathIndex(...MID) < PATH.length - 20, 'the middle checkpoint is about halfway');
assert.equal(PATH.at(-1).join(), EXIT.join());

const ends = deadEnds();
assert.ok(ends.length >= 5, 'there are side branches to wander into');
for (const e of ends) assert.ok(e.len <= 2, `dead end at ${e.at} is ${e.len} cells long (a few steps only)`);
// no other loose ends: every open cell is the way, a stub, the room or the lift
assert.ok(PATH.every((c, i) => i === 0 || neighbours(...c).some(n => n.cell.join() === PATH[i - 1].join())));

// UV marks: on a closed wall, in an open cell, and the way never goes more than 5 cells (15 m) without one; the first is in the first 2 cells
const need = MARKS.filter(m => m.need).sort((a, b) => a.i - b.i);
for (const m of MARKS) {
  assert.ok(open(...m.cell), 'mark in an open cell ' + m.cell);
  assert.ok(!open(m.cell[0] + DIRS[m.wall][0], m.cell[1] + DIRS[m.wall][1]), `mark ${m.kind} at ${m.cell} hangs on a wall`);
}
assert.ok(need[0].i <= 1 && need.at(-1).i >= PATH.length - 5, 'marks from the first cell to the last');
for (let k = 1; k < need.length; k++) assert.ok(need[k].i - need[k - 1].i <= 5, `gap of ${need[k].i - need[k - 1].i} cells before mark at ${need[k].cell}`);
// at every turn the arrow is on the wall straight ahead (the first thing she sees), pointing the new way
for (let i = 1; i < PATH.length - 1; i++) {
  const din = PATH[i].map((v, k) => v - PATH[i - 1][k]), dout = PATH[i + 1].map((v, k) => v - PATH[i][k]);
  if (din.join() === dout.join()) continue;
  const m = need.find(x => x.i === i && x.kind === 'arrow'), ahead = Object.keys(DIRS).find(d => DIRS[d].join() === din.join());
  assert.ok(m && m.wall === ahead && DIRS[m.dir].join() === dout.join(), 'turn at ' + PATH[i] + ' has its arrow ahead');
}
// every stub ends in a warning
for (const e of ends) assert.ok(MARKS.some(m => m.kind === 'x' && m.cell.join() === e.at.join()), 'X at the end of the stub ' + e.at);

for (const l of LANDMARKS) assert.ok(open(...l.cell), l.id + ' stands in an open cell');
assert.ok(new Set(LANDMARKS.map(l => l.kind)).size >= 5, 'landmarks differ');
for (const c of [SCARES.dust, SCARES.sway, SCARES.wedge.cell]) assert.ok(open(...c), 'scare in an open cell ' + c);
assert.ok(!open(SCARES.wedge.cell[0] + DIRS[SCARES.wedge.wall][0], SCARES.wedge.cell[1] + DIRS[SCARES.wedge.wall][1]), 'the sliding panel is in a wall');
assert.ok(faces().length > 100);
assert.ok(AREA_OF_2.chamber === 'maze' && AREA_OF_2.maze_mid === 'maze' && AREA_OF_2.lift === 'lift');
console.log(`maze ok: way ${PATH.length} cells (${walk.toFixed(0)} s), ${MARKS.length} marks, ${ends.length} dead ends (longest ${Math.max(...ends.map(e => e.len))})`);
