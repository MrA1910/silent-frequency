// Grab-and-drag logic (no DOM, no Three.js). A drag object has move(dx,dy), auto(dt) for the hold-E option, update(dt, held),
// and finish() for the debug skip key. Tuned for touchpads: short, small, slow movements must be enough.
const clamp = v => Math.max(0, Math.min(1, v));

// A lid, drawer or door: value 0..1 follows the mouse along `axis`, with weight (max speed) and limits.
// falls: below this value a released lid drops shut again.
export function makeSlider({ axis = [0, -1], pixels = 200, speed = 1.6, falls = 0, onChange, onDone }) {
  let v = 0, target = 0, done = false;
  return {
    get value() { return v; }, get done() { return done; }, get progress() { return v; },
    reset() { v = target = 0; done = false; onChange?.(0); },
    restore() { v = target = 1; done = true; onChange?.(1); },   // checkpoint load: already open, no effects
    move(dx, dy) { if (!done) target = clamp(target + (dx * axis[0] + dy * axis[1]) / pixels); },
    auto(dt) { if (!done) target = clamp(target + dt * 0.7); },
    finish() { if (done) return; v = target = 1; done = true; onChange?.(1); onDone?.(); },
    update(dt, held) {
      if (done) return;
      if (!held && target < falls) target = Math.max(0, target - dt * 1.5);
      const step = speed * dt, d = Math.max(-step, Math.min(step, target - v));
      if (!d) return;
      v += d; onChange?.(v);
      if (v >= 0.97) { v = 1; done = true; onChange?.(1); onDone?.(); }
    },
  };
}

// Prying: pulls down. Each jerk counts once; a slow, steady pull counts too, a twitch fades away.
export function makeJerk({ count = 4, need = 40, fade = 0.6, cooldown = 0.35, onJerk, onDone }) {
  let n = 0, pull = 0, cool = 0, wait = 0;
  const jerk = () => { pull = 0; cool = cooldown; n++; onJerk?.(n); if (n >= count) onDone?.(); };
  return {
    get count() { return n; }, get done() { return n >= count; }, get progress() { return Math.min(1, (n + pull / need) / count); },   // the bar moves with every pull
    reset() { n = pull = cool = wait = 0; },
    move(dx, dy) { if (n < count && cool <= 0) { pull += Math.max(0, dy); if (pull >= need) jerk(); } },
    auto(dt) { if (n >= count) return; wait += dt; if (wait >= 0.6) { wait = 0; jerk(); } },
    finish() { if (n >= count) return; n = count; pull = 0; onDone?.(); },
    update(dt) { cool -= dt; pull *= Math.exp(-dt / fade); },
  };
}
