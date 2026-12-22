// node test/listeners.mjs : plays the Listener brain (hearing, the warning before a lunge, stopping short, the drip) and checks the halls (data) are passable.
import assert from 'node:assert/strict';
import { makeListener, L, DRIP, dripMasks } from '../src/entities/listenerBrain.js';
import { HALL, LISTENERS, CANS, SPAWN, DOOR, DRIPS, FENCE, solidAt } from '../src/world/listenersData.js';

const PATH = [[0, 0, 2], [8, 0, 2]];
const P = (x, z) => ({ x, z }), ev = (x, z, strength, source = 'player') => ({ pos: { x, z }, strength, source });
const make = (o = {}) => { const b = makeListener({ path: PATH, ...o }); b.state = 'patrol'; return b; };
const run = (b, player, sec, dt = 0.05) => { let out = []; for (let t = 0; t < sec; t += dt) { const r = b.update(dt, player); if (r) out.push(r); } return out; };

/* ---------- hearing ---------- */
{
  let b = make(); b.hear(ev(0, 8, 8), P(0, 8)); assert.equal(b.state, 'alert', 'running at 8 m is heard');
  b = make(); b.hear(ev(0, 15, 8), P(0, 15)); assert.equal(b.state, 'patrol', 'running at 15 m is not');
  b = make(); b.hear(ev(0, 1.5, 1), P(0, 1.5)); assert.equal(b.state, 'patrol', 'crouching beside it is silent');
  b = make(); b.hear(ev(0, 5, 3), P(0, 5)); assert.equal(b.state, 'patrol', 'walking at 5 m is safe');
  b = make(); b.hear(ev(0, 2, 3), P(0, 2)); assert.equal(b.state, 'alert', 'walking at 2 m is heard');
  b = make(); b.hear(ev(0, 2, 3), P(0, 2), true); assert.equal(b.state, 'patrol', 'the drip hides a walking step');
  b = make(); b.hear(ev(0, 2, 1), P(0, 2), true); assert.equal(b.state, 'patrol');
  b = make(); b.hear(ev(0, 8, 8), P(0, 8), true); assert.equal(b.state, 'alert', 'the drip does not hide running');
  b = make(); b.hear(ev(6, 0, 6, 'throw'), P(0, 8)); assert.equal(b.state, 'investigate', 'a throw lures');
  b = make(); b.hear(ev(0, 1, 6, 'throw'), P(0, 8)); b.hear(ev(0, 12, 6, 'throw'), P(0, 8)); assert.ok(b.spot[1] === 12, 'the last throw wins');
}
// standing still (no events at all) is never heard, even with it walking into her: that is an alert, not a kill
{
  const b = make({ path: [[0, 0, 0], [0, 10, 0]] }); const out = run(b, P(0, 5), 120);
  assert.ok(!out.includes('caught') && b.lunges === 0, 'standing in its way never kills');
  assert.ok(b.alerts >= 1, 'it notices her in its way');
}

/* ---------- the warning ---------- */
function alertThen(noiseAt, strength = 8, hard = false) {   // noise `noiseAt` s after the alert began; returns [state after, time]
  const b = make(); b.hard = hard; const pl = P(0, 6);
  b.hear(ev(0, 6, 8), pl); let t = 0; const dt = 0.05, out = [];
  while (t < noiseAt) { const r = b.update(dt, pl); if (r) out.push(r); t += dt; }
  b.hear(ev(0, 6, strength), pl);
  return b;
}
assert.equal(alertThen(0.5).state, 'alert', 'noise in the first part of the alert is forgiven');
assert.equal(alertThen(1.0).state, 'alert');
assert.equal(alertThen(1.25).state, 'lunge', 'noise after 1.2 s is a lunge');
assert.equal(alertThen(1.25, 3).state, 'alert', 'a quiet step 6 m away never lunges');
assert.equal(alertThen(1.8, 8, true).state, 'alert', 'after three failures the whole 2 s is forgiven');
assert.equal(alertThen(2.05, 8, true).state, 'lunge');
{ const b = make(); assert.ok(Math.abs(b.warning - 1.2) < 1e-9); b.hard = true; assert.ok(Math.abs(b.warning - 2.0) < 1e-9); assert.equal(L.alertHard, 2.4); }
// a lunge can only ever follow an alert of at least `warning` seconds
for (const hard of [false, true]) for (let k = 0; k < 40; k++) {
  const b = make(); b.hard = hard; const pl = P(0.3 * k % 3, 3 + k % 5); b.hear(ev(pl.x, pl.z, 8), pl);
  let t = 0; for (; t < 5 && b.state !== 'lunge'; t += 0.05) { b.update(0.05, pl); b.hear(ev(pl.x, pl.z, 8), pl); }
  assert.ok(b.state === 'lunge' && t >= b.warning - 0.06, `lunge after ${t} s (hard ${hard})`);
}

/* ---------- after it loses her ---------- */
{
  const b = make(), pl = P(0, 6); b.hear(ev(0, 6, 8), pl);
  let minD = 99, alertsAfter = 0, seq = [], last = b.state;
  for (let t = 0; t < 40; t += 0.05) {
    b.update(0.05, pl); minD = Math.min(minD, Math.hypot(b.x - pl.x, b.z - pl.z));
    if (b.state !== last) { seq.push(b.state); last = b.state; }
  }
  assert.equal(b.alerts, 1, 'one noise: one alert');
  assert.ok(minD >= L.stop - 0.1, `it stops ${minD.toFixed(2)} m short of her`);
  assert.ok(seq.includes('hear2') && seq.at(-1) === 'patrol', 'it listens, then turns away: ' + seq);
  assert.ok(Math.hypot(b.x - pl.x, b.z - pl.z) > 2.4 || b.state === 'patrol');
  // she crouch-walks away during the alert: never a lunge
  const c = make(), q = P(0, 4); c.hear(ev(0, 4, 8), q);
  for (let t = 0; t < 8; t += 0.05) { q.z += 0.07 * 0.05 * 20; c.update(0.05, q); c.hear(ev(q.x, q.z, 1), q); }
  assert.equal(c.lunges, 0);
}
// it must not stop on her when she stands exactly on the spot it was sent to
{
  const b = make(), pl = P(3, 3); b.hear(ev(3, 3, 8), pl); run(b, pl, 20);
  assert.ok(Math.hypot(b.x - pl.x, b.z - pl.z) >= L.stop - 0.1 && b.lunges === 0);
}
// thrown cans: it goes to the can, listens, and goes back to its round; it never alerts on a player standing still
{
  const b = make(), pl = P(0, 9); b.hear(ev(7, 1, 6, 'throw'), pl);
  let atCan = false; for (let t = 0; t < 40; t += 0.05) { b.update(0.05, pl); if (b.state === 'hear2' && Math.hypot(b.x - 7, b.z - 1) < 0.2) atCan = true; }
  assert.ok(atCan, 'it went to the can and listened'); assert.equal(b.state, 'patrol'); assert.equal(b.alerts, 0);
}
// speeds
{ const b = make({ path: [[0, 0, 0], [20, 0, 0]] }); const x0 = b.x; run(b, P(50, 50), 10); assert.ok(Math.abs((b.x - x0) / 10 - L.patrol) < 0.01, 'patrols at 0.38 m/s'); }
// a caged one hits its fence and never catches
{
  const b = makeListener({ path: [[-3, -8, 0], [-4, -9, 0]], bounds: [-5.7, -21, -2.1, -2.7] }); b.state = 'patrol';
  const pl = P(0, -8); b.hear(ev(0, -8, 8), pl); run(b, pl, 1.4); b.hear(ev(0, -8, 8), pl);
  const out = run(b, pl, 2); assert.ok(out.includes('caged') && !out.includes('caught'), 'caged: ' + out);
  assert.ok(b.x <= -2.1 + 1e-6, 'it stays behind the fence');
}
// the drip: hides quiet steps near the puddle only, in a +-0.35 s window
{
  const d = { x: 0, z: 0, t0: 0 };
  assert.equal(DRIP.window, 0.35);
  assert.ok(dripMasks(0.2, { x: 1, z: 0 }, d) && dripMasks(DRIP.period - 0.3, { x: 1, z: 0 }, d) && dripMasks(DRIP.period + 0.3, { x: 1, z: 0 }, d));
  assert.ok(!dripMasks(1.2, { x: 1, z: 0 }, d), 'half way between drops it hides nothing');
  assert.ok(!dripMasks(0.1, { x: 6, z: 0 }, d), 'far from the puddle it hides nothing');
}

/* ---------- the halls ---------- */
const STEP = 0.25, nx = Math.round((HALL.x1 - HALL.x0) / STEP), nz = Math.round((HALL.z0 - HALL.z1) / STEP);
const cx = i => HALL.x0 + (i + 0.5) * STEP, cz = j => HALL.z1 + (j + 0.5) * STEP;
const ix = x => Math.floor((x - HALL.x0) / STEP), jz = z => Math.floor((z - HALL.z1) / STEP);
function flood(r, from, includeFence = true) {
  const seen = new Set(), key = (i, j) => i * 1000 + j, q = [[ix(from[0]), jz(from[1])]];
  seen.add(key(...q[0]));
  while (q.length) {
    const [i, j] = q.pop();
    for (const [di, dj] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
      const a = i + di, b = j + dj, k = key(a, b);
      if (a < 0 || b < 0 || a >= nx || b >= nz || seen.has(k) || solidAt(cx(a), cz(b), r)) continue;
      seen.add(k); q.push([a, b]);
    }
  }
  return seen;
}
for (const r of [0.45, 0.9]) {   // 0.9: room for her AND a Listener to pass each other
  const s = flood(r, SPAWN.listeners);
  assert.ok(s.has((ix(DOOR.x) * 1000) + jz(DOOR.z + 1.2)), `the vault door is reachable with radius ${r}`);
  let free = 0; for (let i = 0; i < nx; i++) for (let j = 0; j < nz; j++) if (!solidAt(cx(i), cz(j), r) && cx(i) > -1.3 + (r - 0.45) * 0 || false) free++;
  // no pockets: every free cell east of the fence (her side) and in stages B and C is reached from the start
  for (let i = 0; i < nx; i++) for (let j = 0; j < nz; j++) {
    const x = cx(i), z = cz(j); if (solidAt(x, z, r)) continue;
    const cage = x < FENCE.x0 && z < -2 && z > -22;
    if (!cage) assert.ok(s.has(i * 1000 + j), `a pocket at ${x.toFixed(2)}, ${z.toFixed(2)} (radius ${r})`);
  }
}
// listeners: every waypoint is free floor, no leg crosses a wall, and the caged one stays inside its bounds
for (const l of LISTENERS) {
  l.path.forEach(([x, z], k) => {
    assert.ok(!solidAt(x, z, 0.3), `${l.id} waypoint ${k} is on free floor`);
    const [x2, z2] = l.path[(k + 1) % l.path.length];
    for (let t = 0; t <= 1; t += 0.02) assert.ok(!solidAt(x + (x2 - x) * t, z + (z2 - z) * t, 0.3), `${l.id} leg ${k} is clear`);
    if (l.bounds) assert.ok(x >= l.bounds[0] && x <= l.bounds[2] && z >= l.bounds[1] && z <= l.bounds[3], `${l.id} inside its cage`);
  });
}
// cans: two per stage, on free floor, never in the cage
for (const stage of [1, 2, 3]) assert.ok(CANS.filter(c => c[0] === stage).length >= 2, `stage ${stage} has cans`);
for (const [, x, z] of CANS) assert.ok(!solidAt(x, z, 0.3) && !(x < FENCE.x0 && z < -2 && z > -22), `can at ${x}, ${z}`);
for (const d of DRIPS) assert.ok(!solidAt(d.x, d.z, 0.1));
// stage C is passable without the drip: a crouching route exists whatever the leak does (the leak never gates anything: it is not read by the way on)
assert.ok(flood(0.9, SPAWN.listeners_c).has(ix(DOOR.x) * 1000 + jz(DOOR.z + 1.2)), 'stage C: the door is reachable from its checkpoint with room to spare');
assert.ok(flood(0.9, SPAWN.listeners_b).has(ix(SPAWN.listeners_c[0]) * 1000 + jz(SPAWN.listeners_c[1])), 'stage B: the way on is reachable');
console.log('listeners ok');
// a Listener sent across the rack slides round it and never ends up inside it
{
  const b = makeListener({ path: [[-2.8, -29, 0], [2.8, -41, 0]], solid: (x, z) => solidAt(x, z, 0.35) }); b.state = 'patrol'; b.i = 1;
  const far = P(40, 40); let inside = 0; for (let t = 0; t < 90; t += 0.05) { b.update(0.05, far); if (solidAt(b.x, b.z, 0.3)) inside++; }
  assert.equal(inside, 0, 'never inside the rack'); console.log('listeners rack ok');
}
