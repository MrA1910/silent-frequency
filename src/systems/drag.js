// Grab-and-drag logic (no DOM, no Three.js). A drag object has move(dx,dy), auto(dt) for the hold-E option, update(dt, held),
// and finish() for the debug skip key.
// THE TOUCHPAD RULE: every drag must finish with 50-60 px/s strokes and a finger lift between them (in Hold mode the lift
// releases the button). So nothing may drain while the finger is moving, and nothing may undo itself during a short lift.
// Build new drags from these two and they get it; test/systems.mjs checks every one it finds in src/world/.
const clamp = v => Math.max(0, Math.min(1, v));

// A lid, drawer or door: value 0..1 follows the mouse along `axis`, with weight (max speed) and limits.
// falls: below this value a released lid drops shut again.
export function makeSlider({ axis = [0, -1], pixels = 200, speed = 1.6, falls = 0, onChange, onDone }) {
  let v = 0, target = 0, done = false, away = 0;
  return {
    get value() { return v; }, get done() { return done; }, get progress() { return v; },
    reset() { v = target = 0; done = false; onChange?.(0); },
    restore() { v = target = 1; done = true; onChange?.(1); },   // checkpoint load: already open, no effects
    move(dx, dy) { if (!done) target = clamp(target + (dx * axis[0] + dy * axis[1]) / pixels); },
    auto(dt) { if (!done) target = clamp(target + dt * 0.7); },
    finish() { if (done) return; v = target = 1; done = true; onChange?.(1); onDone?.(); },
    update(dt, held) {
      if (done) return;
      away = held ? 0 : away + dt;
      if (away > 1 && target < falls) target = Math.max(0, target - dt * 1.5);   // not at once: a touchpad lift is a release
      const step = speed * dt, d = Math.max(-step, Math.min(step, target - v));
      if (!d) return;
      v += d; onChange?.(v);
      if (v >= 0.97) { v = 1; done = true; onChange?.(1); onDone?.(); }
    },
  };
}

// Prying: pulls down. Each jerk counts once; a slow, steady pull counts too, a twitch fades away.
export function makeJerk({ count = 4, need = 28, fade = 0.6, cooldown = 0.8, onJerk, onDone }) {
  let n = 0, pull = 0, cool = 0, wait = 0, still = 0;
  const jerk = () => { pull = 0; cool = cooldown; n++; onJerk?.(n); if (n >= count) onDone?.(); };
  return {
    get count() { return n; }, get done() { return n >= count; }, get progress() { return Math.min(1, (n + pull / need) / count); },   // the bar moves with every pull
    reset() { n = pull = cool = wait = 0; },
    move(dx, dy) { if (dy > 0) still = 0;
      if (n < count && cool <= 0) { pull += Math.max(0, dy); if (pull >= need) jerk(); } },
    auto(dt) { if (n >= count) return; wait += dt; if (wait >= 0.6) { wait = 0; jerk(); } },
    finish() { if (n >= count) return; n = count; pull = 0; onDone?.(); },
    update(dt) { cool -= dt; if ((still += dt) > 0.15) pull *= Math.exp(-dt / fade); },   // drains only once the finger has stopped
  };
}

// A valve wheel: any stroke turns it, by the length of the movement, so circles and plain up/down strokes both work
// (pointer lock gives no cursor position to read a circle from). It never unwinds. limit: the area lowers it for a wheel that sticks.
export function makeWheel({ pixels = 170, speed = 0.35, onChange, onDone } = {}) {
  let v = 0, target = 0, done = false;
  return {
    limit: 1,
    get value() { return v; }, get done() { return done; }, get progress() { return v; },
    reset() { v = target = 0; done = false; this.limit = 1; onChange?.(0); },
    restore() { v = target = 1; done = true; onChange?.(1); },
    set(x) { v = target = Math.min(0.99, x); onChange?.(v); },   // a saved partial turn
    move(dx, dy) { if (!done) target = Math.min(this.limit, target + Math.hypot(dx, dy) / pixels); },
    auto(dt) { if (!done) target = Math.min(this.limit, target + dt * speed); },
    finish() { if (done) return; v = target = 1; done = true; onChange?.(1); onDone?.(); },
    update(dt) {
      if (done || v >= target) return;
      v = Math.min(target, v + speed * dt); onChange?.(v);
      if (v >= 0.995) { v = 1; done = true; onChange?.(1); onDone?.(); }
    },
  };
}
