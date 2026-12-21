// Small icons drawn over usable things. Paper white with an ink ring: ripple colours keep their own meaning.
import * as THREE from 'three';

const v = new THREE.Vector3();
const SHAPES = {
  hand(g) {
    g.lineWidth = 3;
    for (const [x, y] of [[-6, -7], [-2, -10], [2, -10], [6, -7]]) { g.beginPath(); g.moveTo(x, 2); g.lineTo(x, y); g.stroke(); }
    g.beginPath(); g.moveTo(-7, 4); g.lineTo(-11, -1); g.stroke();
    g.beginPath(); g.ellipse(0, 4, 8, 6, 0, 0, 7); g.fill();
  },
  eye(g) {
    g.lineWidth = 2;
    g.beginPath(); g.moveTo(-11, 0); g.quadraticCurveTo(0, -11, 11, 0); g.quadraticCurveTo(0, 11, -11, 0); g.stroke();
    g.beginPath(); g.arc(0, 0, 3.5, 0, 7); g.fill();
  },
  drag(g) {
    g.lineWidth = 2.5; g.beginPath(); g.moveTo(0, -9); g.lineTo(0, 9); g.stroke();
    for (const s of [-1, 1]) { g.beginPath(); g.moveTo(-6, s * 5); g.lineTo(0, s * 12); g.lineTo(6, s * 5); g.fill(); }
  },
  mouth(g) {
    g.beginPath(); g.moveTo(-12, 0); g.quadraticCurveTo(-6, -9, 0, -4); g.quadraticCurveTo(6, -9, 12, 0); g.quadraticCurveTo(0, -3, -12, 0); g.fill();
    g.beginPath(); g.moveTo(-12, 1); g.quadraticCurveTo(0, 4, 12, 1); g.quadraticCurveTo(0, 14, -12, 1); g.fill();
  },
  foot(g) {
    for (const [x, y] of [[-5, 3], [5, -4]]) {
      g.beginPath(); g.ellipse(x, y, 3.5, 5.5, 0, 0, 7); g.fill();
      g.beginPath(); g.arc(x, y + 9, 2.4, 0, 7); g.fill();
    }
  },
};

export class Icons {
  constructor(canvas, camera) { this.c = canvas; this.g = canvas.getContext('2d'); this.camera = camera; this.resize(); }
  resize() { this.c.width = innerWidth; this.c.height = innerHeight; }
  update(list, current) {
    const g = this.g, W = this.c.width, H = this.c.height;
    g.clearRect(0, 0, W, H);
    for (const it of list) {
      if (!it.icon || !it.pos || (it.enabled && !it.enabled())) continue;
      const reach = it.radius ?? 2.2, d = v.copy(it.pos).distanceTo(this.camera.position);
      const fade = it.far ?? 3, alpha = Math.min(1, (reach + fade - d) / fade);   // full inside reach, gone `far` (3 m) further out
      v.project(this.camera);
      if (alpha <= 0 || v.z > 1 || Math.abs(v.x) > 1 || Math.abs(v.y) > 1) continue;
      g.save(); g.translate((v.x + 1) / 2 * W, (1 - v.y) / 2 * H);
      const big = it === current ? 1.25 : 1;
      g.scale(big, big); g.globalAlpha = alpha * (it === current ? 1 : 0.85);
      g.fillStyle = 'rgba(12,10,9,.75)'; g.beginPath(); g.arc(0, 0, 18, 0, 7); g.fill();
      g.strokeStyle = '#cfc4a6'; g.lineWidth = 2; g.stroke();
      g.fillStyle = g.strokeStyle = '#f2ead6'; g.lineCap = 'round';
      SHAPES[it.icon](g);
      g.restore();
    }
  }
}
