// BCT compass: arrow toward a target plus signal bars. set(null) switches it off (Act II).
export class Compass {
  constructor(el, ripples) {
    this.el = el; this.ripples = ripples;
    this.arrow = el.querySelector('.arrow'); this.bars = el.querySelectorAll('.bars i');
    this.set(null);
  }
  // strength 0..4; leave undefined to get stronger as the player gets closer
  set(target, strength) { if (this.locked) target = null; this.target = target; this.strength = strength; this.el.classList.toggle('off', !target); }
  update(player) {
    if (!this.target) return;
    this.arrow.style.transform = `rotate(${this.ripples.angleTo(this.target, player)}rad)`;
    const d = Math.hypot(this.target.x - player.pos.x, this.target.z - player.pos.z);
    const s = this.strength ?? Math.max(1, Math.min(4, Math.ceil(4 - d / 10)));
    this.bars.forEach((b, i) => b.classList.toggle('on', i < s));
  }
}
