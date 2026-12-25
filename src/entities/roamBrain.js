// A Listener loose in the deep maze (no three.js, no DOM: test/roam.mjs plays it). Blind, like the hall ones (listenerBrain.js):
// only noise matters. What it may know: where a noise it heard came from, the rough part of the maze she is in (to drift towards),
// and that something is in the way when it bumps into it. Never her position otherwise.
//   standing / crouching: never heard.  walking: close by.  running, throws: far.  With a fork in her hand every step carries further.
// Noise travels along the corridors, not through walls. Every threat is an ALERT first; a lunge needs more noise in the alert's last
// moment from straight ahead of it. They never step on a safe mat (dead ends) or through fallen foam.
import { L } from './listenerBrain.js';
import { CELL, centre, key, DIRS } from '../world/deepData.js';

export const R = {
  wander: 0.7, investigate: 1.2,               // m/s: slower than a crouching player (1.4)
  walk: L.near, run: L.range,                  // how far a step carries (m)
  carryWalk: 9, carryRun: 20,                  // ...with a fork ringing in her hand
  lunge: 8, stop: L.stop, bump: 1.1, catch: 1.2,
  spawn: 10,                                   // cells of corridor between it and her when it appears
  drift: 0.7,                                  // how often a new wander target is in her part of the maze
};
const cellOf = (x, z) => [Math.floor(x / CELL), Math.floor(z / CELL)];
const dist = (ax, az, bx, bz) => Math.hypot(ax - bx, az - bz);
export const zoneOf = (D, c) => Math.min(2, Math.floor(c[0] / (D.W / 3))) + 3 * Math.min(1, Math.floor(c[1] / (D.H / 2)));
export const safeCells = D => new Set(D.cells.filter(c => D.neighbours(c).length === 1 && ![D.start, D.exit, ...D.rooms].some(r => key(r) === key(c))).map(key));

export function makeRoamer({ D, blocked, safe = safeCells(D), rnd = Math.random, ears = 1, delay = 0 }) {
  const walls = new Set([...blocked, ...safe]);   // where it never goes
  const nav = D.cells.filter(c => !walls.has(key(c)));
  const b = {
    x: 0, z: 0, heading: 0, state: 'off', timer: delay, moving: false, fast: false, speed: R.wander, alertT: 0, alertLen: L.alert,
    spot: null, path: [], searches: 0, long: false, alerts: 0, lunges: 0,
    get cell() { return cellOf(b.x, b.z); },
    get alerting() { return b.state === 'alert'; },
    get alertFrac() { return b.state === 'alert' ? Math.min(1, b.alertT / b.alertLen) : 0; },
    // appear well away from her: a long walk and no straight corridor between the two
    spawn(player, wait = delay) {
      const at = cellOf(player.x, player.z), far = D.flood(at, blocked);
      let good = nav.filter(c => (far.get(key(c))?.d ?? 0) >= R.spawn && !straight(c, at));
      const near = good.filter(c => far.get(key(c)).d < R.spawn + 14);
      if (near.length) good = near;
      const c = good[Math.floor(rnd() * good.length)], p = centre(...c);
      Object.assign(b, { x: p.x, z: p.z, state: 'wait', timer: wait, path: [], spot: null });
    },
    hear({ pos, strength, source }, carrying = false) {
      if (b.state === 'off' || b.state === 'dead' || b.state === 'wait') return;
      const loud = strength >= L.loud, step = strength >= 3;
      if (!step) return;
      const range = ears * (source === 'throw' ? R.run + 2 : loud ? (carrying ? R.carryRun : R.run) : (carrying ? R.carryWalk : R.walk));
      if (soundDistance(pos) > range) return;
      const spot = [pos.x, pos.z];
      if (b.state === 'lunge') { if (straight(b.cell, cellOf(pos.x, pos.z))) b.spot = spot; return; }   // still loud while it comes: it turns after the noise
      if (b.state === 'alert') {
        b.spot = spot;   // it follows the newest noise; early noise is forgiven (she is still reacting)
        if (source !== 'throw' && b.alertT >= b.alertLen - L.react && dist(b.x, b.z, pos.x, pos.z) <= R.lunge && straight(b.cell, cellOf(pos.x, pos.z))) { b.state = 'lunge'; b.timer = 0; b.lunges++; }
        return;
      }
      b.state = 'alert'; b.alertT = 0; b.alertLen = b.long ? L.alertHard : L.alert; b.spot = spot; b.alerts++; face(spot[0], spot[1]);
    },
    // 'caught' when a lunge reaches her
    update(dt, player) {
      b.moving = false; b.fast = false;
      if (b.state === 'off' || b.state === 'dead') return;
      if (b.state === 'wait') { if ((b.timer -= dt) <= 0) wander(player); return; }
      if (b.state === 'alert') {
        face(b.spot[0], b.spot[1]);
        if ((b.alertT += dt) >= b.alertLen) { b.state = 'investigate'; b.path = pathTo(cellOf(...b.spot)); b.searches = 2; }
        return;
      }
      if (b.state === 'lunge') {
        b.timer += dt; b.moving = b.fast = true; b.speed = L.lunge;
        const left = move(b.spot[0], b.spot[1], L.lunge * dt);
        if (dist(b.x, b.z, player.x, player.z) < R.catch && !safe.has(key(cellOf(player.x, player.z)))) { b.state = 'dead'; return 'caught'; }
        if (left < 0.1 || b.timer > L.lungeMax) { b.state = 'hear2'; b.timer = L.listen; b.searches = 2; }
        return;
      }
      if (b.state === 'listen' || b.state === 'hear2') {
        if ((b.timer -= dt) > 0) return;
        if (b.state === 'hear2' && b.searches > 0 && b.spot) { b.searches--; search(); } else wander(player);
        return;
      }
      const hunting = b.state === 'investigate' || b.state === 'search';
      b.speed = b.state === 'investigate' ? R.investigate : R.wander;
      // it stops short of the place it heard, and listens
      if (b.state === 'investigate' && dist(b.x, b.z, ...b.spot) <= R.stop) { b.state = 'hear2'; b.timer = L.listen; return; }
      if (!b.path.length) { if (hunting) { b.state = 'hear2'; b.timer = L.listen; } else { b.state = 'listen'; b.timer = 1 + rnd() * 2; } return; }
      const to = centre(...b.path[0]);
      // something is in the way: it does not know what, it turns round
      const d = dist(to.x, to.z, b.x, b.z) || 1, k = Math.min(1, b.speed * dt / d), nx = b.x + (to.x - b.x) * k, nz = b.z + (to.z - b.z) * k;
      if (dist(nx, nz, player.x, player.z) < R.bump && dist(nx, nz, player.x, player.z) < dist(b.x, b.z, player.x, player.z)) { turnBack(player); return; }
      b.moving = true; b.fast = b.state === 'investigate';
      if (move(to.x, to.z, b.speed * dt) < 0.05) b.path.shift();
    },
  };

  function face(tx, tz) { if (dist(tx, tz, b.x, b.z) > 1e-3) b.heading = Math.atan2(tx - b.x, tz - b.z); }
  function move(tx, tz, max) {
    const dx = tx - b.x, dz = tz - b.z, d = Math.hypot(dx, dz);
    if (d > 1e-4) { const k = Math.min(1, max / d), nx = b.x + dx * k, nz = b.z + dz * k; b.heading = Math.atan2(dx, dz); if (!walls.has(key(cellOf(nx, nz))) && D.open(...cellOf(nx, nz))) { b.x = nx; b.z = nz; } else return 0; }
    return Math.max(0, d - max);
  }
  // a straight run of open cells between the two (the only way a lunge or a clear view can be)
  function straight(a, c) {
    if (a[0] !== c[0] && a[1] !== c[1]) return false;
    const n = Math.abs(a[0] - c[0]) + Math.abs(a[1] - c[1]);
    for (let i = 0; i <= n; i++) { const x = a[0] + Math.sign(c[0] - a[0]) * i, y = a[1] + Math.sign(c[1] - a[1]) * i; if (!D.open(x, y) || blocked.has(key([x, y]))) return false; }
    return true;
  }
  let heard = null, field = null;
  function soundDistance(pos) {
    const c = cellOf(pos.x, pos.z), k = key(c);
    if (k !== heard) { heard = k; field = D.flood(c, blocked); }
    const e = field.get(key(b.cell)), straightLine = dist(pos.x, pos.z, b.x, b.z);
    if (!e) return Infinity;
    return e.d <= 1 ? straightLine : Math.max(straightLine, e.d * CELL);
  }
  // breadth first over the cells it may use; a goal it may not enter (a mat) becomes the nearest cell it can reach
  function pathTo(goal) {
    const from = b.cell, flood = D.flood(from, walls), want = D.flood(goal, blocked);
    let best = null, bd = Infinity;
    for (const [k, v] of flood) { const d = want.get(k)?.d ?? Infinity; if (d < bd) { bd = d; best = v.cell; } }
    const out = [];
    for (let c = best; c && key(c) !== key(from); c = flood.get(key(c)).from) out.unshift(c);
    return [from, ...out];
  }
  function wander(player) {
    const zone = zoneOf(D, cellOf(player.x, player.z));
    const pool = rnd() < R.drift ? nav.filter(c => zoneOf(D, c) === zone) : nav;
    b.path = pathTo(pool[Math.floor(rnd() * pool.length)] || nav[0]); b.state = 'patrol'; b.spot = null;
  }
  function search() {
    const near = [...D.flood(cellOf(...b.spot), walls).values()].filter(v => v.d > 0 && v.d <= 3);
    b.path = near.length ? pathTo(near[Math.floor(rnd() * near.length)].cell) : [];
    b.state = 'search';
  }
  function turnBack(player) {
    const toHer = Math.atan2(player.x - b.x, player.z - b.z);
    const away = D.neighbours(b.cell, walls).filter(n => Math.cos(Math.atan2(DIRS[n.dir][0], DIRS[n.dir][1]) - toHer) < 0.5);
    let c = away[Math.floor(rnd() * away.length)]?.cell;
    const run = [b.cell];
    // a few cells further away from whatever it was
    for (let i = 0, prev = b.cell; c && i < 4; i++) { run.push(c); const next = D.neighbours(c, walls).filter(n => key(n.cell) !== key(prev)); prev = c; c = next[Math.floor(rnd() * next.length)]?.cell; }
    b.path = run.length > 1 ? run : [];
    b.state = 'patrol'; b.spot = null;
  }
  return b;
}
