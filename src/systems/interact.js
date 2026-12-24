// Interactables: {pos, radius, promptKey, icon, hold?, enabled(), use(), onHold?(0..1), drag?, holdKey?, marker?}.
// radius = reach in metres (default 2.2). pos = null means "always in reach" (seated in the car).
// drag = object from systems/drag.js (or same shape): grab with the left button (click to toggle, or hold: see settings)
// and move; holdKey = prompt for the hold-E option, promptKey + '_click' = prompt for click-to-toggle.
// cone = how far off the crosshair (degrees) it can still be picked. ownTip = the area shows its own first-time tip.
// quiet() = true: no prompt tag for now (it would cover what she is reading); the icon and E still work.
// marker = icon only (a path or hint), never picked. icon: 'hand' | 'eye' | 'drag' | 'foot'.
import * as THREE from 'three';
import { t } from '../i18n.js';
import { settings } from '../settings.js';

const minDot = it => Math.cos((it.cone ?? (it.drag ? 40 : 25)) * Math.PI / 180);
const fwd = new THREE.Vector3(), dir = new THREE.Vector3();

export class Interact {
  constructor(camera, promptEl) {
    this.camera = camera; this.el = promptEl;
    this.text = promptEl.querySelector('span'); this.bar = promptEl.querySelector('.bar');
    this.current = null; this.progress = 0; this.lmb = false; this.grab = false;
    this.tipped = new Set(); this.onDragTip = null;
  }

  get toggling() { return settings.dragMode === 'toggle'; }
  get dragging() { return (this.toggling ? this.grab : this.lmb) && !!this.current?.drag; }
  click() { if (this.toggling && this.current?.drag) this.grab = !this.grab; }
  release() { this.grab = this.lmb = false; }
  // the string that explains this drag in the current mode
  key(it) { return settings.holdE ? it.holdKey : this.toggling ? it.promptKey + '_click' : it.promptKey; }
  mouse(dx, dy) { this.current.drag.move(dx, dy); }

  reset() {
    if (this.current?.onHold) this.current.onHold(0);
    this.current = null; this.progress = 0; this.grab = false;
    this.el.classList.add('hidden'); this.bar.style.width = '0';
  }

  pick(list) {
    let best = null, bestDot = -2;
    this.camera.getWorldDirection(fwd);
    for (const it of list) {
      if (it.marker || (it.enabled && !it.enabled())) continue;
      let dot = 1;
      if (it.pos) {
        dir.subVectors(it.pos, this.camera.position);
        const d = dir.length();
        if (d > (it.radius ?? 2.2)) continue;
        dot = dir.dot(fwd) / (d || 1);
        if (dot < minDot(it)) continue;
      }
      if (dot > bestDot) { best = it; bestDot = dot; }
    }
    return best;
  }

  update(dt, list, held, pressed, lmb) {
    this.lmb = lmb;
    const locked = this.dragging && (!this.current.enabled || this.current.enabled());   // keep hold of it while dragging
    const it = locked ? this.current : this.pick(list);
    if (it !== this.current) { this.reset(); this.current = it; }
    const holding = (this.toggling ? this.grab : lmb) || (settings.holdE && held);   // either way of dragging counts as holding on
    for (const o of list) o.drag?.update(dt, holding && o === it);
    if (!it) return;
    this.el.classList.toggle('hidden', !!it.quiet?.());
    this.text.textContent = t(it.drag ? this.key(it) : it.promptKey);
    if (it.drag) {
      if (!it.ownTip && !this.tipped.has(it.promptKey)) { this.tipped.add(it.promptKey); this.onDragTip?.(it); }
      if (settings.holdE && held) it.drag.auto(dt);
      this.bar.style.width = Math.min(100, it.drag.progress * 100) + '%';
    } else if (it.hold) {
      this.progress = held ? this.progress + dt / it.hold : 0;
      it.onHold?.(Math.min(1, this.progress));
      this.bar.style.width = Math.min(100, this.progress * 100) + '%';
      if (this.progress >= 1) { this.reset(); it.use(); }
    } else if (pressed) { this.reset(); it.use(); }
  }
}
