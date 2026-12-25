// node test/deep.mjs : the deep maze (world/deepData.js) is docs/maze_E2.txt as it stands, and every run of it can be finished.
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { makeDeep, key, DIRS, ARROWS, OLD, BLOCKS } from '../src/world/deepData.js';
import { AREA_OF_2 } from '../src/systems/checkpoint.js';

const text = fs.readFileSync(new URL('../docs/maze_E2.txt', import.meta.url), 'utf8');
const D = makeDeep(text), rows = text.split(/\r?\n/).filter(Boolean);
for (let y = 0; y < D.H; y++) for (let x = 0; x < D.W; x++) assert.equal(D.open(x, y), rows[y][x] !== '#', `wall at ${x},${y}`);
assert.equal(D.rooms.length, 3);
assert.equal(D.flood(D.start).size, D.cells.length, 'every floor cell can be reached');
assert.ok(!D.open(D.start[0], D.start[1] + 1) && !D.open(D.exit[0], D.exit[1] - 1), 'the way in and the vault door stand in real walls');
assert.equal(new Set([...D.landmarks.map(l => key(l.cell)), ...D.lookalikes.map(key)]).size, 9, 'five landmarks and four look-alikes, all apart');
for (const c of [...D.lookalikes, ...D.landmarks.map(l => l.cell)]) assert.equal(D.walls(c).length, 1);

const deals = new Set(), N = 3000;
let fewest = 99, longest = 0;
for (let seed = 1; seed <= N; seed++) {
  const hard = seed % 2 === 0, d = D.deal(seed, hard), level = hard ? 'hard' : 'normal';
  deals.add(d.forks.join());
  assert.equal(new Set(d.forks).size, 3);
  assert.equal(d.blocked.size, BLOCKS);
  const reach = D.flood(D.start, d.blocked);
  assert.equal(reach.size, D.cells.length - d.blocked.size, `seed ${seed}: a block cut something off`);
  for (const c of [D.exit, ...D.rooms]) assert.ok(reach.has(key(c)), `seed ${seed}: ${c} cut off`);
  for (const m of d.marks) {
    assert.ok(D.walls(m.cell).includes(m.wall) && !d.blocked.has(key(m.cell)), `seed ${seed}: ${m.kind} at ${m.cell} hangs on a wall`);
    if (m.kind === 'ily') continue;
    const to = [m.cell[0] + DIRS[m.dir][0], m.cell[1] + DIRS[m.dir][1]];
    assert.ok(D.open(...to) && !d.blocked.has(key(to)), `seed ${seed}: an arrow points into a wall`);
    if (m.kind === 'old') assert.ok(D.core.has(key(to)), `seed ${seed}: an old arrow leads into a dead end`);
  }
  const real = d.marks.filter(m => m.kind === 'jarrow').length, old = d.marks.filter(m => m.kind === 'old').length;
  assert.ok(real >= ARROWS[level] - 4 && real <= ARROWS[level] && old >= OLD[level] - 2, `seed ${seed}: ${real} arrows, ${old} old`);
  fewest = Math.min(fewest, real);
  // the shortest way through all three rooms and out
  const len = (a, b) => D.route(a, b, d.blocked).length - 1, [a, b, c] = D.rooms;
  if (seed <= 200) longest = Math.max(longest, Math.min(...[[a, b, c], [a, c, b], [b, a, c], [b, c, a], [c, a, b], [c, b, a]].map(p => len(D.start, p[0]) + len(p[0], p[1]) + len(p[1], p[2]) + len(p[2], D.exit))));
}
assert.equal(deals.size, 6, 'every fork turns up in every room');
for (const id of ['deep', 'fork_r0', 'fork_r1', 'fork_r2']) assert.equal(AREA_OF_2[id], 'deep');
console.log(`deep ok: ${D.cells.length} cells, ${N} runs solvable, at least ${fewest} real arrows, longest shortest tour ${longest} cells`);
