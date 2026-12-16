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
