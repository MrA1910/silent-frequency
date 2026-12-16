// node test/wailer.mjs — the Wailer's line of sight, and many simulated chases (fairness).
import assert from 'node:assert';
import { W, FURNITURE, RESPAWN, KEYPAD, START, blocked, makeWailer } from '../src/entities/wailerBrain.js';

const at = (x, y, z) => ({ x, y, z });
assert.ok(blocked(at(4.2, 1.35, 1), at(4.2, 1.65, -6)), 'a pillar hides her standing');
assert.ok(!blocked(at(0, 1.35, 5), at(0, 1.65, -6)), 'standing, she is seen over the console');
assert.ok(blocked(at(0, 1.35, 5), at(0, 0.9, -2)), 'crouched behind the console she is not');
assert.ok(!blocked(at(4.2, 1.35, -3.6), at(4.2, 1.65, -6)), 'inside a pillar it can still see');
const lure = makeWailer(); lure.start(); lure.x = 0; lure.z = 0; lure.heading = 0;
assert.ok(lure.sees(at(0, 1.65, -6)));
assert.ok(lure.distract({ x: 0, z: 6 })); assert.ok(!lure.sees(at(0, 1.65, -6)), 'looking at a thrown object');
assert.ok(!lure.distract({ x: 0, z: W.hear + 1 }), 'too far to notice');
lure.update(0.5, { x: 0, y: 1.65, z: -6 }); assert.ok(lure.z === 0 && !lure.moving, 'it stands and screams at the spot');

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

/* ---------- simulated players ---------- */
const DT = 1 / 60, R = 0.32, EYE = { stand: 1.65, crouch: 0.9 };
let seed = 7; const rnd = (a, b) => a + (b - a) * ((seed = seed * 16807 % 2147483647) / 2147483647);
const walls = [...FURNITURE, [-10, -9, 10, -8], [-10, 8, 10, 9], [-10, -9, -9, 9], [9, -9, 10, 9]];
const free = (x, z) => walls.every(([x0, z0, x1, z1]) => Math.hypot(x - Math.max(x0, Math.min(x1, x)), z - Math.max(z0, Math.min(z1, z))) >= R);

// walkable grid for path finding
const STEP = 0.4, cells = [];
for (let z = -7.6; z <= 7.6; z += STEP) for (let x = -8.6; x <= 8.6; x += STEP) if (free(x, z)) cells.push({ x, z });
const key = (x, z) => Math.round((x + 8.6) / STEP) + ',' + Math.round((z + 7.6) / STEP);
const grid = new Map(cells.map(c => [key(c.x, c.z), c]));
const cache = new Map();
function paths(from) {   // distances and first steps from the player
  let start = null, best = 9e9;
  for (const c of cells) { const d = Math.hypot(c.x - from.x, c.z - from.z); if (d < best) { best = d; start = c; } }
  if (cache.has(start)) return cache.get(start);
  const seen = new Map([[start, { d: 0, prev: null }]]), q = [start];
  cache.set(start, seen);
  for (const c of q) for (const [i, j] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
    const n = grid.get(key(c.x + i * STEP, c.z + j * STEP));
    if (n && !seen.has(n)) { seen.set(n, { d: seen.get(c).d + STEP, prev: c }); q.push(n); }
  }
  return seen;
}
function walkTo(p, goal, speed) {
  const seen = paths(p);
  const route = []; for (let c = goal; c && seen.has(c); c = seen.get(c).prev) route.unshift(c);
  const next = route[1] || route[0] || goal;
  const dx = next.x - p.x, dz = next.z - p.z, d = Math.hypot(dx, dz);
  if (d < 1e-6) return;
  const k = Math.min(1, speed * DT / d);
  if (free(p.x + dx * k, p.z)) p.x += dx * k;
  if (free(p.x, p.z + dz * k)) p.z += dz * k;
}
const goalCell = cells.reduce((a, c) => Math.hypot(c.x - KEYPAD.x, c.z - KEYPAD.z) < Math.hypot(a.x - KEYPAD.x, a.z - KEYPAD.z) ? c : a);
const hiddenAt = (w, c) => !w.sees({ x: c.x, y: EYE.crouch, z: c.z });

// reaction: seconds before she answers a telegraph. 'slow' is a first-timer who is still reading the tip.
function chase(mode, reaction, start, typing = 3) {
  const w = makeWailer(); w.start(start.grace, !start.grace);
  const p = { x: start.x, z: start.z, y: EYE.stand };
  let warn = 0, hide = null, scale = 1, slow = 0, taught = false, left = typing;   // typed digits stay
  for (let t = 0; t < 90; t += DT) {
    // typing: she stands there, upright, until the code is in; a warning makes her step away
    if (Math.hypot(p.x - KEYPAD.x, p.z - KEYPAD.z) < KEYPAD.reach && w.blasts >= W.jamBlasts && (w.state !== 'telegraph' || mode === 'careless' || (warn < reaction))) {
      p.y = EYE.stand;
      if ((left -= DT) <= 0) return { won: true, t, blasts: w.blasts };
      const e = w.update(DT * W.atKeypad, p);
      if (e === 'caught') return { won: false, why: 'touch', t, blasts: w.blasts };
      if (e === 'telegraph') warn = 0;
      if (e === 'blast' && w.hit) return { won: false, why: 'blast', t, blasts: w.blasts };
      if (w.state === 'telegraph') warn += DT * W.atKeypad;
      continue;
    }
    slow -= DT; scale = slow > 0 ? 0.5 : 1;
    const e = w.update(DT * scale, p);
    if (e === 'caught') return { won: false, why: 'touch', t, blasts: w.blasts };
    if (e === 'blast') { hide = null; if (w.hit) return { won: false, why: 'blast', t, blasts: w.blasts + 0 }; }
    if (e === 'telegraph') { warn = 0; if (!taught) { taught = true; slow = 1; } }
    if (mode === 'frozen') continue;
    const running = mode === 'sprinter';
    let speed = running ? 5.4 : 3, goal = goalCell;
    p.y = EYE.stand;
    if (w.state === 'telegraph' && mode !== 'careless' && (warn += DT) >= reaction) {
      if (!hide && mode === 'human') {   // no X-ray knowledge: behind the nearest desk or pillar, away from it
        hide = FURNITURE.filter(f => f[4] >= 1.2).map(([x0, z0, x1, z1]) => {
          const cx = (x0 + x1) / 2, cz = (z0 + z1) / 2, dx = cx - w.x, dz = cz - w.z, l = Math.hypot(dx, dz) || 1;
          const x = cx + dx / l * ((x1 - x0) / 2 + 0.5), z = cz + dz / l * ((z1 - z0) / 2 + 0.5);
          return cells.reduce((a, c) => Math.hypot(c.x - x, c.z - z) < Math.hypot(a.x - x, a.z - z) ? c : a);
        }).reduce((a, c) => Math.hypot(c.x - p.x, c.z - p.z) < Math.hypot(a.x - p.x, a.z - p.z) ? c : a);
      }
      if (!hide) {   // the nearest place out of its sight
        const seen = paths(p);
        hide = cells.filter(c => seen.has(c) && hiddenAt(w, c) && Math.hypot(c.x - w.x, c.z - w.z) > W.touch + 0.6)
          .reduce((a, c) => !a || seen.get(c).d < seen.get(a).d ? c : a, null);
      }
      if (hide) { goal = hide; if (Math.hypot(hide.x - p.x, hide.z - p.z) < 0.25) { p.y = EYE.crouch; continue; } }
    } else if (w.blasts < W.jamBlasts && mode !== 'careless' && Math.hypot(p.x - KEYPAD.x, p.z - KEYPAD.z) < 4) continue;   // jammed: wait
    else if (Math.hypot(w.x - goalCell.x, w.z - goalCell.z) < 1) goal = hide || goalCell;
    walkTo(p, goal, speed);
  }
  return { won: false, why: 'timeout', t: 90, blasts: w.blasts };
}

const starts = [
  ['first time (at the screen)', () => ({ x: rnd(-1.2, 1.2), z: rnd(0.2, 2.8), grace: 0 })],
  ['after a death (checkpoint)', () => ({ ...RESPAWN, grace: W.grace })],
];
const rate = {};
const typingFor = [['keyboard', 3], ['touchpad', 7]];
const reactions = { good: [0.2, 0.8], slow: [0.8, 1.3], human: [0.4, 1.2], sprinter: [0.2, 0.8], careless: [0, 0], frozen: [0, 0] };
for (const [name, start] of starts) for (const [how, typing] of typingFor) for (const mode of Object.keys(reactions)) {
  let won = 0, time = 0; const why = {};
  for (let i = 0; i < 100; i++) {
    const r = chase(mode, rnd(...reactions[mode]), start(), typing);
    if (r.won) { won++; time += r.t; } else why[r.why] = (why[r.why] || 0) + 1;
  }
  rate[mode] = Math.min(rate[mode] ?? 100, won);
  console.log(`${name.padEnd(28)} ${how.padEnd(9)} ${mode.padEnd(9)} survive ${String(won).padStart(3)}%  ${won ? (time / won).toFixed(0) + ' s' : ''}  ${JSON.stringify(why)}`);
}
console.log('tuning', JSON.stringify(W), 'door at', JSON.stringify(START));
assert.ok(rate.good >= 90, 'a player who hides and moves must get through');
assert.ok(rate.slow >= 50, 'a slow first-timer still gets through within a few tries');
assert.ok(rate.frozen === 0, 'standing still must lose');
assert.ok(rate.careless <= 40, 'ignoring the warnings should usually lose');
console.log('wailer ok');
