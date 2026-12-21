// The Wailer's movement, blast cycle and line of sight (no DOM, no Three.js: test/wailer.mjs plays it).

// Tuning. Change these if the chase is too hard or too easy.
export const W = {
  speed: 1.1,       // m/s, straight through furniture
  first: 2.5,       // seconds of walking through the door before the first telegraph
  walk: 3.5,        // seconds of walking between a recharge and the next telegraph
  telegraph: 1.5,   // warning before each blast
  recharge: 1,
  range: 15,        // the blast kills this far, if it can see her
  touch: 1.4,       // closer than this kills
  lureSpeed: 3.2,   // m/s toward a speaker that is blaring noise
  goSpeed: 2,       // m/s when it walks to the camera-room door or back to its post
  distract: 2,      // seconds it turns toward a thrown object
  atKeypad: 0.5,    // its speed, timers and the countdown while she types or turns the wheel (1 = no help, lower = easier)
  grace: 1.5,       // after a checkpoint: stands still this long at the door
  lunge: 0.6,
  scream: 1.2,      // the arrival scream, just inside the south door
  screamAt: 7.2,    // z where it stops to scream
  hear: 8,          // a thrown object this close (m) distracts it
};
export const START = { x: 0, z: 8.6 };            // behind the south door
export const KEYPAD = { x: 2.05, z: -7.6, reach: 1.5 };
export const CHEST = 1.35;

// The camera room: a closed room off the west wall (interior x < -5.2, -4.45 < z < 1.0). Its east wall has a doorway
// with a heavy door. DOOR_BOX is the door while it is shut. He walks to DOOR_FRONT and bangs on it; ROAM is where he stands afterwards.
export const ROOM = { x1: -5.2, z0: -4.45, z1: 1.0 };
export const DOOR_BOX = [-5.2, -0.35, -4.9, 0.95, 3.6];
export const DOOR_FRONT = { x: -3.6, z: 0.3 }, DOOR_IN = { x: -5.0, z: 0.3 }, ROAM = { x: 0, z: 3.6 };
export const inRoom = (x, z) => x < ROOM.x1 + 0.3 && z > ROOM.z0 && z < ROOM.z1;

// Furniture in the Security Wing: [x0, z0, x1, z1, height]. security.js builds its colliders from this,
// and the blast cannot go through it. Crouched (0.9 m) she is hidden behind desks and the console.
export const FURNITURE = [
  ...[-4.2, 4.2].flatMap(x => [-3.6, 2.6].map(z => [x - 0.45, z - 0.45, x + 0.45, z + 0.45, 3.6])),   // pillars
  [-1.6, -1.55, 1.6, -0.45, 1.25],                                                                   // console
  ...[[-6.4, 2.6], ...[-3.4, -0.4, 2.6].map(z => [6.4, z])].map(([x, z]) => [x - 0.45, z - 0.95, x + 0.45, z + 0.95, 1.25]),   // desks
  [-9, -4.75, -4.9, -4.45, 3.6], [-9, 1, -4.9, 1.3, 3.6], [-5.2, -4.75, -4.9, -0.35, 3.6], [-5.2, 0.95, -4.9, 1.3, 3.6],   // camera room walls
  [-9, 3.1, -8.3, 6.8, 1.7],                                                                         // filing cabinets
  [-7.6, -7.45, -5.6, -6.4, 0.85],                                                                   // Vance's desk
];

// Is the straight line a -> b ({x, y, z}) cut by a box? A box holding one of the ends is ignored (it walks through them).
export function blocked(a, b, boxes = FURNITURE) {
  return boxes.some(([x0, z0, x1, z1, h]) => {
    const inside = p => p.x > x0 && p.x < x1 && p.z > z0 && p.z < z1 && p.y < h;
    if (inside(a) || inside(b)) return false;
    let t0 = 0, t1 = 1;
    for (const [p, d, lo, hi] of [[a.x, b.x - a.x, x0, x1], [a.y, b.y - a.y, 0, h], [a.z, b.z - a.z, z0, z1]]) {
      if (Math.abs(d) < 1e-9) { if (p < lo || p > hi) return false; continue; }
      const u = (lo - p) / d, v = (hi - p) / d;
      t0 = Math.max(t0, Math.min(u, v)); t1 = Math.min(t1, Math.max(u, v));
      if (t0 > t1) return false;
    }
    return true;
  });
}

export function makeWailer() {
  const b = {
    x: 0, z: 0, heading: Math.PI, state: 'off', timer: 0, clock: 0, blasts: 0, hit: false, moving: false, lure: null, lureT: 0, arriving: false, screamT: 0, grace: 0,
    aim: null, mode: 'hunt', arrived: false, safe: false, doorShut: false,   // aim: walk here first. mode 'hunt' | 'lure' (blast there, then stand) | 'go' (stand there). safe: she is behind the shut door
    get active() { return b.state !== 'off' && b.state !== 'stopped'; },
    reset() { Object.assign(b, { x: START.x, z: START.z, heading: Math.PI, state: 'off', timer: 0, clock: 0, blasts: 0, hit: false, moving: false, lure: null, lureT: 0, arriving: false, screamT: 0, grace: 0, aim: null, mode: 'hunt', arrived: false, safe: false, doorShut: false }); },
    // walk to (x, z); mode 'lure': telegraph and blast there (never at her), then stand. 'go': stand there. Both end in state 'stand'.
    goto(x, z, mode) { Object.assign(b, { aim: { x, z }, mode, arrived: false, state: 'walk', timer: 1 }); },
    hunt() { Object.assign(b, { aim: null, mode: 'hunt', arrived: false, state: 'walk', timer: W.walk }); },
    // placed at (x, z) standing still
    park(x, z) { b.reset(); Object.assign(b, { x, z, state: 'stand', mode: 'go', arrived: true }); },
    // arriving: the first time through the door it stops to scream before it hunts
    start(grace = 0, arriving = false) { b.reset(); b.state = 'walk'; b.timer = grace + W.first; b.grace = grace; b.arriving = arriving; },
    stop() { b.state = 'stopped'; b.moving = false; },
    // it stands and screams at the spot; the blast cycle keeps running. True if it noticed.
    distract(pos) {
      if (!b.active || b.mode !== 'hunt' || Math.hypot(pos.x - b.x, pos.z - b.z) > W.hear) return false;
      b.lure = { x: pos.x, z: pos.z }; b.lureT = W.distract;
      return true;
    },
    // Can the blast reach her? y = head height. Half of her head in view is not enough: cover is generous.
    sees(p) {
      const dx = p.x - b.x, dz = p.z - b.z, d = Math.hypot(dx, dz);
      if (d > W.range) return false;
      // looking at a thrown object: nothing behind its back
      if (b.lureT > 0 && dx * Math.sin(b.heading) + dz * Math.cos(b.heading) < 0) return false;
      const from = { x: b.x, y: CHEST, z: b.z }, sx = (d ? -dz / d : 1) * 0.2, sz = (d ? dx / d : 0) * 0.2;
      const boxes = b.doorShut ? [...FURNITURE, DOOR_BOX] : FURNITURE;
      return [-1, 1].every(k => !blocked(from, { x: p.x + sx * k, y: p.y, z: p.z + sz * k }, boxes));
    },
    // player = {x, y (head), z}. Returns 'telegraph', 'blast' (b.hit says if it kills), 'scream' (arrival), 'arrived' (reached its aim) or 'caught', once.
    update(dt, player) {
      b.moving = false;
      if (!b.active) return;
      b.clock += dt; b.lureT = Math.max(0, b.lureT - dt);
      if (b.state === 'scream' && (b.screamT -= dt) <= 0) b.state = 'walk';
      if (b.state !== 'scream') b.timer -= dt;
      if (b.aim && !b.arrived && b.mode !== 'hunt') b.timer = 1;   // no telegraph on the way
      const to = b.aim || (b.lureT > 0 ? b.lure : player);
      const dx = to.x - b.x, dz = to.z - b.z, d = Math.hypot(dx, dz);
      if (d > 0.05) b.heading = Math.atan2(dx, dz);
      const waiting = b.clock < b.grace;   // only at the door, after a checkpoint
      if (b.state === 'walk' && !waiting && !(b.aim ? b.arrived : b.lureT) && d > 0.05) {
        const k = Math.min(1, (b.aim ? (b.mode === 'lure' ? W.lureSpeed : W.goSpeed) : W.speed) * dt / d);
        b.x += dx * k; b.z += dz * k; b.moving = true;
      }
      // no touch kill while it is still coming out of the door
      if (!b.safe && b.z < 7.6 && Math.hypot(player.x - b.x, player.z - b.z) < W.touch) { b.state = 'stopped'; return 'caught'; }
      if (b.aim && !b.arrived && d <= 0.3) {
        b.arrived = true;
        if (b.mode === 'hunt') b.aim = null;
        else if (b.mode === 'lure') b.timer = 0;   // straight into the telegraph
        else { b.state = 'stand'; return 'arrived'; }
      }
      if (b.state === 'stand') return;
      if (b.arriving && b.z <= W.screamAt) { b.arriving = false; b.state = 'scream'; b.screamT = W.scream; return 'scream'; }
      if (b.state === 'scream' || b.timer > 0) return;
      if (b.state === 'walk') { b.state = 'telegraph'; b.timer = W.telegraph; return 'telegraph'; }
      if (b.state === 'telegraph') {
        b.state = 'recharge'; b.timer = W.recharge; b.blasts++;
        b.hit = b.mode !== 'lure' && b.sees(player);
        return 'blast';
      }
      if (b.mode === 'lure') { b.state = 'stand'; return 'arrived'; }   // it smashed the speaker: it searches there
      b.state = 'walk'; b.timer = W.walk;
    },
  };
  b.reset();
  return b;
}
