// node test/wailer.mjs — the Wailer's line of sight, lure and go modes, and the camera room (the loop itself is test/lure.mjs).
import assert from 'node:assert';
import { W, FURNITURE, DOOR_BOX, DOOR_FRONT, ROAM, blocked, makeWailer } from '../src/entities/wailerBrain.js';

const at = (x, y, z) => ({ x, y, z });
assert.ok(blocked(at(4.2, 1.35, 1), at(4.2, 1.65, -6)), 'a pillar hides her standing');
assert.ok(!blocked(at(0, 1.35, 5), at(0, 1.65, -6)), 'standing, she is seen over the console');
assert.ok(blocked(at(0, 1.35, 5), at(0, 0.9, -2)), 'crouched behind the console she is not');
assert.ok(!blocked(at(4.2, 1.35, -3.6), at(4.2, 1.65, -6)), 'inside a pillar it can still see');

// the camera room: walls stop the blast, the doorway lets it through only while the door is open
const w = makeWailer(); w.start(); w.x = -3.6; w.z = 0.3; w.heading = Math.PI;
const inside = { x: -7, y: 1.65, z: 0.3 };
w.doorShut = false; assert.ok(w.sees(inside), 'open door: seen through the doorway');
w.doorShut = true; assert.ok(!w.sees(inside), 'shut door: not seen');
w.x = -3.6; w.z = -3; assert.ok(!w.sees({ x: -7, y: 1.65, z: -2 }), 'the wall hides her');
w.x = -3.6; w.z = 0.3; w.safe = true; assert.notStrictEqual(w.update(0.01, { x: -5.5, y: 1.65, z: 0.3 }), 'caught', 'behind the door, standing next to it, she cannot be touched');
assert.ok(DOOR_FRONT.x - (DOOR_BOX[0] - 0.32) > W.touch, 'at the door he cannot touch her even without the safe flag');

// a thrown object still distracts it while it hunts, but not while it goes somewhere
const lure = makeWailer(); lure.start(); lure.x = 0; lure.z = 0; lure.heading = 0;
assert.ok(lure.sees(at(0, 1.65, -6)));
assert.ok(lure.distract({ x: 0, z: 6 })); assert.ok(!lure.sees(at(0, 1.65, -6)), 'looking at a thrown object');
assert.ok(!lure.distract({ x: 0, z: W.hear + 1 }), 'too far to notice');
lure.update(0.5, { x: 0, y: 1.65, z: -6 }); assert.ok(lure.z === 0 && !lure.moving, 'it stands and screams at the spot');
const go = makeWailer(); go.start(); go.goto(5, 5, 'go'); assert.ok(!go.distract({ x: 5, z: 5 }), 'going somewhere: no distraction');

// the arrival: one scream just inside the door, then it hunts
const a = makeWailer(); a.start(0, true); const events = []; let screamed = 0;
for (let i = 0; i < 60 * 8; i++) { const e = a.update(1 / 60, { x: 0, y: 1.65, z: -6 }); if (e) events.push(e); if (a.state === 'scream') screamed += 1 / 60; }
assert.deepStrictEqual(events.slice(0, 3), ['scream', 'telegraph', 'blast']);
assert.ok(Math.abs(screamed - W.scream) < 0.05);

// no pause after a blast: it walks again as soon as the recharge ends
const g = makeWailer(); g.start(W.grace); const far = { x: 0, y: 1.65, z: -7 };
g.update(0.5, far); assert.ok(!g.moving, 'waits at the door after a checkpoint');
while (g.state !== 'recharge') g.update(1 / 60, far);
while (g.state === 'recharge') g.update(1 / 60, far);
g.update(1 / 60, far); assert.ok(g.moving, 'walks right after the recharge');

// lure mode: it walks to the speaker without a telegraph on the way, telegraphs, blasts the speaker (never her, even in view), then stands
const l = makeWailer(); l.start(); l.x = 0; l.z = 3.6; l.state = 'stand';
l.goto(7.6, 3, 'lure');
const seen = [], her = { x: 7.6, y: 1.65, z: -2 };   // standing in plain view, far from it
for (let i = 0; i < 60 * 12; i++) { const e = l.update(1 / 60, her); if (e) seen.push(e); if (l.hit) assert.fail('a lure blast must not hit'); }
assert.deepStrictEqual(seen.slice(0, 3), ['telegraph', 'blast', 'arrived'], 'telegraph at the speaker, blast, then it stands there');
assert.strictEqual(l.state, 'stand'); assert.strictEqual(l.blasts, 1);

// go mode: it walks there and stands, nothing else
const p = makeWailer(); p.start(); p.goto(ROAM.x, ROAM.z, 'go'); let arrived = 0;
for (let i = 0; i < 60 * 20; i++) if (p.update(1 / 60, { x: -7, y: 1.65, z: -1 }) === 'arrived') arrived++;
assert.strictEqual(arrived, 1); assert.strictEqual(p.blasts, 0);
console.log('wailer ok', JSON.stringify(W));
