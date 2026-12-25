// node test/roam.mjs : the roaming Listeners (entities/roamBrain.js) over many runs of the owner's map.
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { makeDeep, key, centre, random, CELL } from '../src/world/deepData.js';
import { makeRoamer, safeCells, R } from '../src/entities/roamBrain.js';

const D = makeDeep(fs.readFileSync(new URL('../docs/maze_E2.txt', import.meta.url), 'utf8')), safe = safeCells(D);
const cellOf = p => [Math.floor(p.x / CELL), Math.floor(p.z / CELL)], DT = 0.05;
assert.ok(safe.size >= 8, 'there are safe mats');

// she moves about the maze at `speed`, making a step noise of `strength` every half second; returns what happened
function play(seed, { speed, strength, carrying = false, seconds = 600, sit = null }) {
  const rnd = random(seed), { blocked } = D.deal(seed);
  const player = { ...centre(...(sit || D.start)) };
  const brain = makeRoamer({ D, blocked, safe, rnd });
  brain.spawn(player, 0);
  const far = D.flood(cellOf(player), blocked).get(key(brain.cell)).d;
  assert.ok(far >= R.spawn, `seed ${seed}: appeared ${far} cells away`);
  let path = [], alerted = 0, alerts = 0, step = 0, seen = new Set(), near = 0;
  for (let t = 0; t < seconds; t += DT) {
    let moved = false;
    if (!sit) {
      if (!path.length) path = D.route(cellOf(player), D.cells.filter(c => !blocked.has(key(c)))[Math.floor(rnd() * 500)], blocked) || [];
      if (path.length) {
        const to = centre(...path[0]), d = Math.hypot(to.x - player.x, to.z - player.z);
        if (d < 0.2) path.shift(); else { player.x += (to.x - player.x) / d * speed * DT; player.z += (to.z - player.z) / d * speed * DT; moved = true; }
      }
    }
    if (strength && (step += DT) > (speed > 4 ? 1.1 : 0.8) / (speed || 3)) { step = 0; brain.hear({ pos: { ...player }, strength, source: 'player' }, carrying); }
    const before = brain.state, result = brain.update(DT, player);
    if (brain.state === 'alert') { alerted += DT; alerts = brain.alerts; }
    if (result === 'caught') { return { caught: t, alerts, alerted, lunges: brain.lunges }; }
    if (brain.state === 'lunge' && before === 'alert') assert.fail('a lunge starts from a noise, never from the clock');
    const c = brain.cell;
    assert.ok(D.open(...c) && !blocked.has(key(c)) && !safe.has(key(c)), `seed ${seed}: it is on a wall, foam or mat at ${c}`);
    if (brain.spot && brain.state !== 'lunge') assert.ok(strength, 'it has a place to go to only if it heard one');
    seen.add(key(c));
    if (Math.hypot(brain.x - player.x, brain.z - player.z) < 9) near += DT;
  }
  return { caught: 0, lunges: brain.lunges, alerts: brain.alerts, seen: seen.size, near };
}

let roamed = 0, close = 0, runners = 0, walkers = 0, N = 60;
for (let seed = 1; seed <= N; seed++) {
  // crouching (no noise it can hear) is always safe, standing on a mat too
  const quiet = play(seed, { speed: 1.4, strength: 1 });
  assert.equal(quiet.caught, 0, `seed ${seed}: caught while crouching`);
  assert.equal(quiet.alerts, 0);
  roamed += quiet.seen; close += quiet.near > 0 ? 1 : 0;
  assert.equal(play(seed, { speed: 0, strength: 8, carrying: true, sit: [...safe][seed % safe.size].split(',').map(Number) }).caught, 0, `seed ${seed}: caught on a mat`);
  // running is heard, and an alert always comes before the catch
  const loud = play(seed, { speed: 5.4, strength: 8, carrying: true });
  if (loud.caught) { runners++; assert.ok(loud.alerts > 0 && loud.lunges > 0 && loud.alerted > 1, `seed ${seed}: no warning`); }
  const walk = play(seed, { speed: 3, strength: 3, carrying: true });
  if (walk.caught) walkers++;
}
assert.ok(roamed / N > 60, 'they really move about');
assert.ok(close >= N * 0.6, `a Listener comes near in only ${close} of ${N} ten-minute runs`);
assert.ok(runners >= N * 0.5 && walkers >= N * 0.5, `moving fast with a fork is dangerous (${runners}, ${walkers} of ${N})`);
console.log(`roam ok: ${N} runs; a Listener came within 9 m in ${close}; caught ${runners} runners and ${walkers} walkers carrying a fork in 10 minutes; ${(roamed / N).toFixed(0)} cells covered`);
