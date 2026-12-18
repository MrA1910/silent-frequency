// node test/vent.mjs : the vent duct path is clear for a crawling player and every scripted beat can fire.
import assert from 'node:assert/strict';
import { C, UP, LO, UPW, LOW, UPLEN, CHUTE, END_S, G, GRATES, at, cellsOf, polyLen } from '../src/world/ventPath.js';

const R = 0.2, cell = v => Math.floor(v / C);
for (const [name, poly, w] of [['up', UPW, UP], ['lo', LOW, LO]]) {
  const set = cellsOf(w), len = polyLen(poly);
  for (let s = 0; s <= len; s += 0.05) {   // the player's circle (radius 0.2, as a square) stays inside the open cells: no wall in the way
    const p = at(poly, s);
    for (const [dx, dz] of [[-R, -R], [R, -R], [-R, R], [R, R]]) assert.ok(set.has(cell(p.x + dx) + ',' + cell(p.z + dz)), `${name}: wall in the way at s=${s.toFixed(2)}`);
  }
  for (const g of GRATES[name]) assert.ok(set.has(g.join(',')), `${name}: grate ${g} is outside the duct`);
}
// the chute drops from the end of the high deck to the start of the low one
const eu = UPW.at(-1), sl = LOW[0];
assert.ok(Math.abs(eu[0] - sl[0]) < 1e-9 && Math.abs(sl[1] - (eu[1] - CHUTE - 2 * C)) < 1e-9, 'the chute joins both decks');
// beats happen in order, on the right deck, and the path is long enough to reach them
assert.ok(0 < G.look && G.look < G.b1 && G.b1 < UPLEN, 'look and blast 1 are on the high deck');
const lo0 = UPLEN + CHUTE, loEnd = lo0 + polyLen(LOW);
assert.ok(lo0 < G.collapse && G.collapse < G.b2 && G.b2 < END_S && END_S <= loEnd, 'collapse, blast 2 and the exit are on the low deck, in order');
const gp = at(UPW, G.look), grates = new Set(GRATES.up.map(g => g.join(',')));
assert.ok(grates.has(cell(gp.x) + ',' + cell(gp.z)) || grates.has(cell(gp.x) + ',' + (cell(gp.z) - 1)) || grates.has((cell(gp.x) - 1) + ',' + cell(gp.z)) || grates.has((cell(gp.x) - 1) + ',' + (cell(gp.z) - 1)), 'the face grate is where she crawls at G.look');
const cl = at(LOW, G.collapse - lo0);
assert.ok(cellsOf(LO).has(cell(cl.x) + ',' + cell(cl.z)), 'the collapse is inside the duct');
console.log('vent ok');
