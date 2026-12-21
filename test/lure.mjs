// node test/lure.mjs — the Security Wing loop (entities/lureLoop.js): safe room, watch, lure, run, code, wheel, door.
// Simulated players: a keyboard player, a touchpad player (slow typing, a 16 s wheel), and one who is too slow and must go back.
import assert from 'node:assert';
import { W, KEYPAD, DOOR_FRONT, inRoom, makeWailer } from '../src/entities/wailerBrain.js';
import { L, SPEAKERS, ALARM, ALL, makeLoop } from '../src/entities/lureLoop.js';

const DT = 1 / 60, HOME = { x: -6.2, z: 0.3 }, KEY = { x: 2.0, z: -6.6 };
const dist = (a, b) => Math.hypot(a.x - b.x, a.z - b.z);

/* ---------- the rules ---------- */
{
  const brain = makeWailer(); brain.start(); const loop = makeLoop(brain);
  assert.ok(ALL.every(s => s.at.x > -8.5 && s.at.x < 8.5 && s.at.z > 0 && dist(s.at, KEYPAD) > 9 && dist(s.at, DOOR_FRONT) > 5), 'speakers are far from the keypad and the room door');
  // his walk back from each speaker to her door is longer than her run from the keypad (walking, not even running)
  for (const s of ALL) assert.ok(dist(s.at, DOOR_FRONT) / W.speed > dist(KEY, HOME) / 3, `${s.id}: he walks back slower than she walks`);
  brain.x = 0; brain.z = 3.6; brain.state = 'stand'; loop.phase = 'watch';
  assert.ok(loop.press('west') && loop.total === L.first, 'the first countdown is longer');
  assert.ok(!loop.press('east'), 'no second button while one is running');
  loop.phase = 'watch'; assert.ok(!loop.press('west'), 'a speaker works once');
  assert.ok(loop.press('east') && loop.total === L.retry); loop.phase = 'watch';
  assert.ok(!loop.press('alarm'), 'the alarm waits for the three speakers');
  assert.ok(loop.press('store')); loop.phase = 'watch';
  assert.ok(loop.available('alarm') && loop.press('alarm')); loop.phase = 'watch'; assert.ok(loop.press('alarm'), 'the alarm can be used again');
}

/* ---------- a player ---------- */
function play({ speed, typing, wheelT, react = 0.4, stay = false }) {
  const brain = makeWailer(); brain.start(0, true);   // he comes in through the south door
  const loop = makeLoop(brain);
  const p = { x: 0, y: 1.65, z: 1.8 };
  let shut = false, task = 'home', timer = 0, t = 0, backs = 0, deaths = '';
  const go = to => { const d = dist(p, to), k = Math.min(1, speed * DT / (d || 1)); p.x += (to.x - p.x) * k; p.z += (to.z - p.z) * k; return d - speed * DT <= 0.05; };
  for (; t < 400; t += DT) {
    const env = { inRoom: inRoom(p.x, p.z), shut, working: task === 'code' || task === 'wheel', player: p };
    for (const ev of loop.update(DT, env)) {
      if (ev.type === 'brain' && ev.e === 'caught') return { won: false, why: 'touch', t, lures: loop.tries };
      if (ev.type === 'brain' && ev.e === 'blast' && brain.hit) return { won: false, why: 'blast', t, lures: loop.tries };
      if (ev.type === 'back' && !ev.safe) { backs++; if (!stay) { task = 'home'; timer = 0; } }
      if (ev.type === 'spotted') { task = 'home'; timer = 0; }
      if (ev.type === 'done') return { won: true, t, lures: loop.tries, backs };
    }
    if (task === 'home') {
      if (go(HOME) && (timer += DT) > react) { shut = true; task = 'wait'; }
    } else if (task === 'wait') {
      if (loop.phase === 'watch') { const id = ALL.find(s => loop.available(s.id)).id; loop.press(id); shut = false; task = 'run'; timer = 0.4; }
    } else if (task === 'run') {
      if ((timer -= DT) <= 0 && go(KEY)) { task = loop.code ? 'wheel' : 'code'; timer = typing; }
    } else if (task === 'code') {
      if ((timer -= DT) <= 0) { loop.code = true; task = 'wheel'; }
    } else if (task === 'wheel') loop.wheel = Math.min(1, loop.wheel + DT / wheelT);
  }
  return { won: false, why: 'timeout', t, lures: loop.tries, backs };
}

const results = [];
for (const [name, speed] of [['walking', 3], ['running', 5.4]]) for (const [how, typing, wheelT] of [['keyboard + easy mode', 3, 3], ['touchpad', 7, 16]]) {
  const r = play({ speed, typing, wheelT });
  console.log(`${name.padEnd(8)} ${how.padEnd(20)} ${r.won ? 'escapes' : 'FAILS ' + r.why} in ${r.t.toFixed(0)} s, ${r.lures} lure(s), ${r.backs} time(s) sent back`);
  assert.ok(r.won, `${name} ${how}: ${r.why}`);
  assert.ok(r.lures <= 3, `${name} ${how}: ${r.lures} lures (the three speakers must be enough)`);
  results.push(r);
}
assert.ok(results.some(r => r.backs > 0), 'a touchpad player is sent back at least once and still gets through (progress is kept)');

// too slow, and does not come back: he catches her
const stuck = play({ speed: 3, typing: 7, wheelT: 400, stay: true });
console.log('stays at the door:', stuck.won ? 'escapes?!' : 'caught (' + stuck.why + ')');
assert.ok(!stuck.won && ['touch', 'blast'].includes(stuck.why), 'a player who ignores the warning loses');

// standing still in the shut room is safe (he bangs, then leaves)
{
  const brain = makeWailer(); brain.start(0, true); const loop = makeLoop(brain);
  const p = { x: -6.2, y: 1.65, z: 0.3 }, seen = new Set();
  for (let t = 0; t < 60; t += DT) {
    for (const ev of loop.update(DT, { inRoom: true, shut: true, working: false, player: p })) {
      seen.add(ev.type); assert.ok(!(ev.type === 'brain' && (ev.e === 'caught' || (ev.e === 'blast' && brain.hit))), 'safe behind the door');
    }
  }
  for (const k of ['knock', 'bang', 'leave', 'safe']) assert.ok(seen.has(k), 'event ' + k);
  assert.strictEqual(loop.phase, 'watch');
  // outside the room with nothing to do, he comes for her again
  loop.update(L.away + 1, { inRoom: false, shut: false, working: false, player: { x: 0, y: 1.65, z: 5 } });
  assert.strictEqual(loop.phase, 'hunt');
}
console.log('lure ok');
