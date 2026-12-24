// node test/forks.mjs : the vault puzzle (world/forksLogic.js) and that its three patterns differ by shape.
import assert from 'node:assert/strict';
import { FORKS, patternRings } from '../src/world/forkData.js';
import { makeLocks, ORDER, HINT_AFTER } from '../src/world/forksLogic.js';

// every lock wants a different fork, not in the order the forks stand
assert.equal(new Set(ORDER).size, 3);
assert.deepEqual([...ORDER].sort(), FORKS.map(f => f.id).sort());
assert.notDeepEqual(ORDER, FORKS.map(f => f.id));

// shapes: ring count AND bump count differ, and the bumps are deep enough to see (peak at least 30% past the trough)
assert.equal(new Set(FORKS.map(f => f.rings)).size, 3);
assert.equal(new Set(FORKS.map(f => f.lobes)).size, 3);
for (const f of FORKS) for (const ring of patternRings(f, 240)) {
  const r = ring.map(([x, y]) => Math.hypot(x, y));
  assert.ok(Math.max(...r) / Math.min(...r) > 1.3, 'bumps show: ' + f.id);
  assert.ok(Math.max(...r) <= 1, 'inside the tray: ' + f.id);
}

// a first strike is a free look; wrong forks never close an opened lock; the hint comes after HINT_AFTER mistakes and goes on success
const l = makeLocks(), other = id => FORKS.find(f => f.id !== id).id;
assert.equal(l.strike(other(l.want)), 'look');
assert.equal(l.strike(l.want), 'open');
assert.equal(l.open, 1);
const bad = other(l.want);
for (let i = 0; i < HINT_AFTER + 1; i++) l.strike(bad);
assert.ok(l.hint);
assert.equal(l.open, 1, 'no reset');
assert.equal(l.strike(l.want), 'open');
assert.ok(!l.hint);
assert.equal(l.strike(l.want), 'open');
assert.ok(l.done && l.want === null && !l.hint);
assert.equal(l.strike('big'), 'done');
l.restore(2); assert.equal(l.want, ORDER[2]);
console.log('forks ok');
