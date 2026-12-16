// The Shadow Figure's movement and hearing (no DOM, no Three.js, so test/systems.mjs can check it).
export const HEAR = 2, RANGE = 13, NEAR = 2.2, TOUCH = 1.3, BEAT = 1.6;

// [x, z, seconds to stop and listen]. Out of the left passage, up to the alcove, back into the right one.
export const PATH = [[-6.5, -30], [-0.8, -30], [-0.3, -22], [1.3, -14.1, 5], [0.2, -22], [0.6, -30], [6.5, -30]];

const dist = (ax, az, bx, bz) => Math.hypot(ax - bx, az - bz);

export function makeBrain() {
  const b = {
    x: 0, z: 0, heading: 0, state: 'off', timer: 0, clock: 0, i: 1, spots: [], moving: false, resting: false, run: 1.2, pauses: 0, rest: 0,
    get active() { return !['off', 'wait', 'gone', 'done'].includes(b.state); },
    reset() { Object.assign(b, { x: PATH[0][0], z: PATH[0][1], heading: Math.PI / 2, state: 'off', timer: 0, clock: 0, i: 1, spots: [], moving: false, resting: false, run: 1.2, pauses: 0, rest: 0 }); },
    start(delay = 4) { b.reset(); b.state = 'wait'; b.timer = delay; },
    // a vibration from the bus. player = {x, z}
    hear({ pos, strength, source }, player) {
      if (!b.active || b.state === 'lunge' || strength <= HEAR || dist(pos.x, pos.z, b.x, b.z) > RANGE) return;
      if (source === 'player' || dist(pos.x, pos.z, player.x, player.z) <= NEAR) return lunge();
      const spot = [Math.max(-1.9, Math.min(1.9, pos.x)), Math.max(-44, Math.min(-1, pos.z))];
      b.spots = Math.abs(b.x) > 2 ? [[Math.sign(b.x) * 1.5, -30], spot] : [spot];   // leave a passage through its mouth
      b.state = 'check';
    },
    // returns 'gone' or 'caught' once, when that happens
    update(dt, player, hidden) {
      b.moving = false; b.resting = false;
      if (b.state === 'off' || b.state === 'gone' || b.state === 'done') return;
      if (b.state === 'wait') { if ((b.timer -= dt) <= 0) b.state = 'walk'; return; }
      b.clock += dt;
      if (b.state === 'lunge') {
        b.timer += dt; b.moving = true;
        const d = step(player.x, player.z, 10 * dt);
        if (d < 0.8 || b.timer > 0.6) { b.state = 'done'; return 'caught'; }
        return;
      }
      if (!hidden && dist(b.x, b.z, player.x, player.z) < TOUCH) return lunge();
      if (b.state === 'listen' || b.state === 'sniff') {
        if ((b.timer -= dt) > 0) return;
        if (b.state === 'listen') b.i++;
        else if (Math.abs(PATH[b.i][0]) > 2 && b.i > 1) b.i--;   // back to the corridor before turning into a passage
        b.state = 'walk';
        return;
      }
      // a limp: stalls on the THUD, hurries while the other leg drags
      const f = (b.clock % BEAT) / BEAT, speed = 1.5 * (f < 0.12 ? 0.15 : f > 0.5 && f < 0.85 ? 1.7 : 1.15);
      // it mostly stands still and listens: short, slow, jerky runs of a metre or two between stops
      if (b.rest > 0) { b.rest -= dt; b.resting = true; return; }
      const [tx, tz] = b.state === 'check' ? b.spots[0] : PATH[b.i];
      b.moving = true;
      const ox = b.x, oz = b.z, left = step(tx, tz, speed * 1.2 * dt);
      if ((b.run -= Math.hypot(b.x - ox, b.z - oz)) <= 0) { b.rest = b.pauses % 4 === 2 ? 2.6 : 0.6 + 0.4 * (b.pauses % 3) / 2;   // every fourth stop it stands perfectly still for seconds
      b.run = 1.4 + 0.7 * (b.pauses++ % 2); }
      if (left > 0.05) return;
      if (b.state === 'check') {
        b.spots.shift();
        if (!b.spots.length) { b.state = 'sniff'; b.timer = 2.5; }
      } else if (PATH[b.i][2]) { b.state = 'listen'; b.timer = PATH[b.i][2]; b.heading = Math.PI / 2; }
      else if (++b.i >= PATH.length) { b.state = 'gone'; return 'gone'; }
    },
  };
  function lunge() { b.state = 'lunge'; b.timer = 0; }
  function step(tx, tz, max) {
    const dx = tx - b.x, dz = tz - b.z, d = Math.hypot(dx, dz);
    if (d > 1e-4) { const k = Math.min(1, max / d); b.x += dx * k; b.z += dz * k; b.heading = Math.atan2(dx, dz); }
    return Math.max(0, d - max);
  }
  b.reset();
  return b;
}

/* ---------- second encounter: the pump hall (§19 step 10) ---------- */
// It stays in the open aisle between the pumps (a rectangle, so straight lines never cross a housing), and it never leaves
// until the water is gone. While the pumps surge (b.masked) it cannot hear her feet.
export const HALL = {
  bounds: [-2.9, -23, 2.9, -2.5],   // x0, z0, x1, z1
  drain: [0, -23],
  path: [[0, -22.5, 6], [1.8, -15], [-1.6, -8], [0, -3.5, 6], [1.6, -10], [-1.8, -17]],   // [x, z, seconds to stop and listen]
  feet: 8, close: 3.5, valve: 9, find: 4.5, findAfter: 1.5,
};
export function makeHallBrain() {
  const b = {
    x: 0, z: 0, heading: 0, state: 'off', timer: 0, clock: 0, i: 1, spot: null, moving: false, resting: false, masked: false, sink: 0,
    get active() { return !['off', 'wait', 'gone', 'done', 'sink'].includes(b.state); },
    reset() { Object.assign(b, { x: HALL.drain[0], z: HALL.drain[1], heading: 0, state: 'off', timer: 0, clock: 0, i: 1, spot: null, moving: false, resting: false, masked: false, sink: 0 }); },
    start(delay = 5) { b.reset(); b.state = 'wait'; b.timer = delay; },
    drain() { if (b.state === 'off' || b.state === 'wait') b.state = 'gone'; else if (b.state !== 'gone' && b.state !== 'done' && b.state !== 'lunge') b.state = 'sink'; },
    // returns true when the sound drew it over. Sources: player, throw, valve, pump (a pump only ever lures).
    hear({ pos, strength, source }, player) {
      if (!b.active || b.state === 'lunge' || strength <= HEAR) return false;
      const d = dist(pos.x, pos.z, b.x, b.z);
      if (source === 'player') {
        if (b.masked || d > HALL.feet) return false;
        if (d <= HALL.close) { lunge(); return true; }
      } else if (source === 'throw') {
        if (d > RANGE + 4) return false;
        if (dist(pos.x, pos.z, player.x, player.z) <= NEAR) { lunge(); return true; }
      } else if (source === 'valve') {
        if (d > HALL.valve) return false;
      } else if (source !== 'pump' || b.state === 'check' || b.state === 'sniff') return false;
      const [x0, z0, x1, z1] = HALL.bounds;
      b.spot = [Math.max(x0, Math.min(x1, pos.x)), Math.max(z0, Math.min(z1, pos.z))];
      b.state = 'check';
      return true;
    },
    // returns 'caught' or 'gone' once, when that happens
    update(dt, player, hidden) {
      b.moving = false; b.resting = false;
      if (b.state === 'off' || b.state === 'gone' || b.state === 'done') return;
      if (b.state === 'wait') { if ((b.timer -= dt) <= 0) b.state = 'walk'; return; }
      b.clock += dt;
      if (b.state === 'sink') {
        if (step(HALL.drain[0], HALL.drain[1], 2.5 * dt) > 0.05) { b.moving = true; return; }
        if ((b.sink = Math.min(1, b.sink + dt / 3)) >= 1) { b.state = 'gone'; return 'gone'; }
        return;
      }
      if (b.state === 'lunge') {
        b.timer += dt; b.moving = true;
        if (step(player.x, player.z, 10 * dt) < 0.8 || b.timer > 0.6) { b.state = 'done'; return 'caught'; }
        return;
      }
      if (!hidden && dist(b.x, b.z, player.x, player.z) < TOUCH) return lunge();
      if (b.state === 'listen') {
        if ((b.timer -= dt) <= 0) { b.i = (b.i + 1) % HALL.path.length; b.state = 'walk'; }
        return;
      }
      if (b.state === 'sniff') {   // it came to see what that was: anyone nearby who is not hiding is found
        b.timer -= dt;
        if (!hidden && b.timer < 3.5 - HALL.findAfter && dist(b.x, b.z, player.x, player.z) < HALL.find) return lunge();
        if (b.timer <= 0) b.state = 'walk';
        return;
      }
      const f = (b.clock % BEAT) / BEAT, speed = 1.5 * (f < 0.12 ? 0.15 : f > 0.5 && f < 0.85 ? 1.7 : 1.15);
      b.moving = true;
      const check = b.state === 'check', [tx, tz, wait] = check ? b.spot : HALL.path[b.i];
      if (step(tx, tz, speed * (check ? 1 : 0.8) * dt) > 0.05) return;
      if (check) { b.state = 'sniff'; b.timer = 3.5; }
      else if (wait) { b.state = 'listen'; b.timer = wait; }
      else b.i = (b.i + 1) % HALL.path.length;
    },
  };
  function lunge() { b.state = 'lunge'; b.timer = 0; }
  function step(tx, tz, max) {
    const dx = tx - b.x, dz = tz - b.z, d = Math.hypot(dx, dz);
    if (d > 1e-4) { const k = Math.min(1, max / d); b.x += dx * k; b.z += dz * k; b.heading = Math.atan2(dx, dz); }
    return Math.max(0, d - max);
  }
  b.reset();
  return b;
}
