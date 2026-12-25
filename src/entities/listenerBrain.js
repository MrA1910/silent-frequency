// A Listener's hearing and movement (no DOM, no Three.js: test/listeners.mjs plays it). They are blind: only noise matters, never light, never sight.
// Noise comes from the vibration bus: crouch 1, walk 3, run 8, x2 in water, a landing thrown object 6.
//   standing still / crouching: never heard.   walking: heard only within NEAR.   running and throws: heard within RANGE.
// Every threat goes through ALERT first (the Alert clip, a visible "it heard me" sign). Noise in the last REACT seconds of the alert is a lunge,
// so the player always gets alertLen - REACT seconds (1.2 s, or 2.0 s after three failures) to stop. Silence ends the alert: it goes to the spot
// but STOPS SHORT of her (STOP metres), listens, and turns away. It never crawls onto her and never alerts twice for one noise.
export const L = {
  patrol: 0.38, investigate: 0.9, lunge: 4, lungeMax: 0.9,
  alert: 1.6, alertHard: 2.4, react: 0.4,
  loud: 5, range: 12, near: 2.5, lungeNear: 4, touch: 1.0, stop: 2.5, listen: 3.2, catchAt: 1.5,
};
// the ceiling leak: a drop lands every `period` s; a quiet step (walk or crouch) within `window` s of the landing, near the puddle, is not heard
export const DRIP = { period: 2.4, window: 0.35, fall: 0.6, radius: 3.2 };
export const dripPhase = (t, t0 = 0) => ((t - t0) % DRIP.period + DRIP.period) % DRIP.period;   // seconds since the last landing
export function dripMasks(t, pos, d) {
  if (!d || Math.hypot(pos.x - d.x, pos.z - d.z) > DRIP.radius) return false;
  const p = dripPhase(t, d.t0 || 0);
  return p <= DRIP.window || p >= DRIP.period - DRIP.window;
}

const dist = (ax, az, bx, bz) => Math.hypot(ax - bx, az - bz);

// solid(x, z): optional, true inside a rack or wall; it slides along it, and gives up on a target it cannot reach after 1.5 s.
// path: [[x, z, secondsToListen?], ...] looped. bounds: [x0, z0, x1, z1] keeps a caged one behind its fence (it lunges at the bars, never catches).
export function makeListener({ path, x = path[0][0], z = path[0][1], heading = 0, bounds = null, delay = 0, solid = null, ears = 1 }) {   // ears: Hard difficulty hears further
  const b = {
    x, z, heading, state: 'wait', timer: delay, i: 1, moving: false, fast: false, hard: false, alertT: 0, alertLen: L.alert, spot: null, alerts: 0, lunges: 0, stuckT: 0, blocked: false,
    get active() { return !['wait', 'dead', 'off'].includes(b.state); },
    get alerting() { return b.state === 'alert'; },
    get alertFrac() { return b.state === 'alert' ? Math.min(1, b.alertT / b.alertLen) : 0; },
    get listening() { return b.state === 'listen' || b.state === 'hear2'; },
    // seconds the player has to stop after "it heard me"
    get warning() { return (b.hard ? L.alertHard : L.alert) - L.react; },
    // a vibration from the bus. player = {x, z}. masked: the drip hides this step (quiet steps only).
    hear({ pos, strength, source }, player, masked = false) {
      if (b.state === 'lunge' || b.state === 'dead' || b.state === 'off') return;
      const d = dist(pos.x, pos.z, b.x, b.z);
      if (source === 'throw') {   // a thrown object pulls it over, even out of an alert
        if (d > (L.range + 2) * ears) return;
        b.spot = [pos.x, pos.z]; b.state = 'investigate'; return;
      }
      if (masked && strength <= 4) return;
      const heard = (strength >= L.loud && d <= L.range * ears) || (strength >= 3 && d <= L.near * ears);
      if (!heard) return;
      if (b.state === 'alert') {
        if (b.alertT >= b.alertLen - L.react && (strength >= L.loud || d <= L.lungeNear)) { b.state = 'lunge'; b.timer = 0; b.lunges++; }
        return;   // noise during the first part of the alert is forgiven: she is still reacting
      }
      alert(pos.x, pos.z);
    },
    // 'caught' once when it gets her, 'caged' once when a caged one hits its fence
    update(dt, player) {
      b.moving = false; b.fast = false;
      b.stuckT = b.blocked ? b.stuckT + dt : 0; b.blocked = false;
      if (b.stuckT > 1.5) { b.stuckT = 0; if (b.state === 'patrol') b.i = (b.i + 1) % path.length; else if (b.state === 'investigate') { b.state = 'hear2'; b.timer = L.listen; } }
      if (b.state === 'dead' || b.state === 'off') return;
      if (b.state === 'wait') { if ((b.timer -= dt) <= 0) b.state = 'patrol'; return; }
      if (b.state === 'alert') {
        face(b.spot[0], b.spot[1]);
        if ((b.alertT += dt) >= b.alertLen) { b.spot = [player.x, player.z]; b.state = 'investigate'; }
        return;
      }
      if (b.state === 'lunge') {
        b.timer += dt; b.moving = b.fast = true;
        const d = step(player.x, player.z, L.lunge * dt);
        if (!bounds && (d < L.catchAt || b.timer > L.lungeMax)) { b.state = 'dead'; return 'caught'; }
        if (bounds && b.timer > L.lungeMax) { b.state = 'hear2'; b.timer = L.listen; return 'caged'; }
        return;
      }
      if (b.state === 'listen' || b.state === 'hear2') {
        if ((b.timer -= dt) > 0) return;
        if (b.state === 'hear2') b.i = farthest(player);   // turn away from her
        else b.i = (b.i + 1) % path.length;
        b.state = 'patrol'; return;
      }
      if (b.state === 'investigate') {   // goes to the spot, but stops L.stop short of the player and never alerts on her again
        const [sx, sz] = b.spot, dp = dist(b.x, b.z, player.x, player.z);
        if (dp <= L.stop || dist(b.x, b.z, sx, sz) < 0.05) { b.state = 'hear2'; b.timer = L.listen; face(player.x, player.z); return; }
        const dx = sx - b.x, dz = sz - b.z, d = Math.hypot(dx, dz), k = Math.min(1, L.investigate * dt / d);
        if (dist(b.x + dx * k, b.z + dz * k, player.x, player.z) < L.stop) { b.state = 'hear2'; b.timer = L.listen; face(player.x, player.z); return; }
        b.moving = b.fast = true; step(sx, sz, L.investigate * dt); return;
      }
      // patrol
      if (dist(b.x, b.z, player.x, player.z) < L.touch) { alert(player.x, player.z); return; }   // walked into her: that is an alert, never a kill
      const [tx, tz, wait] = path[b.i];
      b.moving = true;
      if (step(tx, tz, L.patrol * dt) > 0.02) return;
      if (wait) { b.state = 'listen'; b.timer = wait; } else b.i = (b.i + 1) % path.length;
    },
  };
  function alert(sx, sz) { b.state = 'alert'; b.alertT = 0; b.alertLen = b.hard ? L.alertHard : L.alert; b.spot = [sx, sz]; b.alerts++; face(sx, sz); }
  function face(tx, tz) { if (dist(tx, tz, b.x, b.z) > 1e-3) b.heading = Math.atan2(tx - b.x, tz - b.z); }
  function farthest(p) { let best = 0, bd = -1; path.forEach(([px, pz], k) => { const d = dist(px, pz, p.x, p.z); if (d > bd) { bd = d; best = k; } }); return best; }
  function step(tx, tz, max) {
    const dx = tx - b.x, dz = tz - b.z, d = Math.hypot(dx, dz);
    if (d > 1e-4) {
      const k = Math.min(1, max / d), ox = b.x, oz = b.z; b.x += dx * k; b.z += dz * k; b.heading = Math.atan2(dx, dz);
      if (solid && solid(b.x, b.z)) {   // slide along the obstacle
        const nx = ox + dx * k, nz = oz + dz * k;
        if (!solid(nx, oz) && Math.abs(dx) > 0.02) { b.x = nx; b.z = oz; } else if (!solid(ox, nz) && Math.abs(dz) > 0.02) { b.x = ox; b.z = nz; } else { b.x = ox; b.z = oz; }
        b.blocked = Math.hypot(b.x - ox, b.z - oz) < max * 0.3;
      }
      if (bounds) { b.x = Math.max(bounds[0], Math.min(bounds[2], b.x)); b.z = Math.max(bounds[1], Math.min(bounds[3], b.z)); }
    }
    return Math.max(0, d - max);
  }
  return b;
}
