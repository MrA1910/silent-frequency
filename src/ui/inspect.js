// Pick up and inspect: the item floats in front of the camera (in the hands overlay scene), the world is
// darkened and blurred by dimPass. Mouse (or A D W S, R = flip) turns it. Hidden details fire once when turned
// to face the player. An item with something on its back says so, and peeks round by itself if not turned.
import * as THREE from 'three';
import { t } from '../i18n.js';

const q = new THREE.Quaternion(), v = new THREE.Vector3(), BACK = new THREE.Quaternion(0, 1, 0, 0);
const NUDGE = 10, PEEK = 3;   // seconds
const X = new THREE.Vector3(1, 0, 0), Y = new THREE.Vector3(0, 1, 0);

export class Inspect {
  constructor(hands, dimPass, el) {
    this.hands = hands; this.dim = dimPass; this.el = el;
    this.pivot = new THREE.Group(); this.pivot.position.set(0, 0.01, -0.6); hands.scene.add(this.pivot);
    this.data = null;
  }
  get isOpen() { return !!this.data; }

  // model: a fresh Object3D. details: [{normal: Vector3 (item space), captionKey, onSeen?}]. onKeep / onBack callbacks.
  open(model, { titleKey, details = [], keepable = true, onKeep, onBack } = {}) {
    const box = new THREE.Box3().setFromObject(model), size = box.getSize(new THREE.Vector3());
    model.position.sub(box.getCenter(new THREE.Vector3()));
    const holder = new THREE.Group(); holder.add(model);
    this.pivot.add(holder); this.pivot.scale.setScalar(Math.min(0.55 / Math.max(size.x, size.z), 0.44 / size.y));
    this.pivot.quaternion.identity();
    this.data = { details: details.map(d => ({ ...d, held: 0, seen: false, hidden: d.normal.z < 0.3 })), keepable, onKeep, onBack,
      wait: 0, target: null, peek: null };
    this.tip = this.el.querySelector('.turn');
    this.tip.classList.toggle('hidden', !this.data.details.some(d => d.hidden));
    const help = this.el.querySelector('.help');
    help.dataset.t = keepable ? 'inspect_help' : 'inspect_help_back'; help.textContent = t(help.dataset.t);
    this.dim.enabled = true; this.hands.root.visible = false;
    const [title, caption] = [this.el.querySelector('.name'), this.el.querySelector('.caption')];
    title.dataset.t = titleKey; title.textContent = t(titleKey);
    caption.textContent = ''; delete caption.dataset.t; caption.classList.add('hidden');
    this.el.classList.remove('hidden');
  }

  mouse(dx, dy) {
    if (!this.data || !(dx || dy)) return;
    this.data.target = this.data.peek = null;   // the player takes over
    this.pivot.quaternion.premultiply(q.setFromAxisAngle(Y, dx * 0.012)).premultiply(q.setFromAxisAngle(X, dy * 0.012));
  }

  // R: turn it over (and back again)
  flip() {
    if (!this.data) return;
    this.data.peek = null;
    const facingFront = v.set(0, 0, 1).applyQuaternion(this.pivot.quaternion).z > 0;
    this.data.target = facingFront ? BACK.clone() : new THREE.Quaternion();
  }

  // still not turned over: swing it far enough to show the back edge, then return, and point at the tip again
  nudge(dt) {
    const d = this.data;
    if (d.target) { this.pivot.quaternion.rotateTowards(d.target, dt * 6); if (this.pivot.quaternion.angleTo(d.target) < 0.01) d.target = null; }
    if (!d.details.some(x => x.hidden && !x.seen)) { this.tip.classList.add('hidden'); return; }
    if (d.peek) {
      d.peek.time += dt;
      const k = Math.min(1, d.peek.time / PEEK);
      this.pivot.quaternion.copy(d.peek.base).premultiply(q.setFromAxisAngle(Y, Math.sin(k * Math.PI) * 1.9));
      if (k === 1) d.peek = null;
    } else if ((d.wait += dt) >= NUDGE) {
      d.wait = 0; d.peek = { time: 0, base: this.pivot.quaternion.clone() };
      this.tip.classList.remove('again'); void this.tip.offsetWidth; this.tip.classList.add('again');
    }
  }

  update(dt, keys) {
    if (!this.data) return;
    // keys as a fallback for the mouse
    this.mouse(((keys.KeyD ? 1 : 0) - (keys.KeyA ? 1 : 0)) * dt * 250, ((keys.KeyS ? 1 : 0) - (keys.KeyW ? 1 : 0)) * dt * 250);
    this.nudge(dt);
    for (const d of this.data.details) {
      if (d.seen || this.data.peek) continue;   // only the player's own turning counts
      d.held = v.copy(d.normal).applyQuaternion(this.pivot.quaternion).z > 0.7 ? d.held + dt : 0;
      if (d.held < 0.35) continue;
      d.seen = true;
      const c = this.el.querySelector('.caption');
      c.dataset.t = d.captionKey; c.textContent = t(d.captionKey); c.classList.remove('hidden');
      d.onSeen?.();
    }
  }

  keep() { const d = this.data; if (!d?.keepable) return this.back(); this.close(); d.onKeep?.(); }
  back() { const d = this.data; this.close(); d?.onBack?.(); }
  close() {
    this.data = null; this.pivot.clear(); this.dim.enabled = false; this.hands.root.visible = true;
    this.el.classList.add('hidden');
  }
}
