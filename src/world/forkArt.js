// The fork patterns as ink on a canvas: Julian's drawing (camp and vault room) and the lock plates, all from forkData.js.
import { FONT } from '../look.js';
import { FORKS, patternRings } from './forkData.js';

// the pattern of fork f, centred at (cx, cy) with radius r
export function drawPattern(g, f, cx, cy, r) {
  patternRings(f, 96).forEach(ring => { g.beginPath(); ring.forEach(([x, y], k) => k ? g.lineTo(cx + x * r, cy + y * r) : g.moveTo(cx + x * r, cy + y * r)); g.stroke(); });
}

// Julian's page, 768 x 288: each fork (tag, size) beside its pattern
export function drawSketch(g) {
  g.fillStyle = '#cfc2a0'; g.fillRect(0, 0, 768, 288);
  g.strokeStyle = g.fillStyle = '#1d1a14'; g.lineCap = g.lineJoin = 'round';
  FORKS.forEach((f, i) => {
    const cx = 128 + i * 256, s = [1, 0.78, 0.58][i];
    g.font = '800 40px ' + FONT; g.textAlign = 'center'; g.fillText(f.tag, cx - 78, 52);
    g.lineWidth = 6;   // the fork: two prongs on a stem
    const top = 78, bot = 252, mid = top + (bot - top) * (1 - s) * 0.4;
    g.beginPath(); g.moveTo(cx - 92, mid); g.lineTo(cx - 92, top + 60 * s + mid - top); g.quadraticCurveTo(cx - 78, top + 90 * s + mid - top, cx - 64, top + 60 * s + mid - top); g.lineTo(cx - 64, mid); g.stroke();
    g.beginPath(); g.moveTo(cx - 78, top + 80 * s + mid - top); g.lineTo(cx - 78, bot - 20); g.stroke();
    g.lineWidth = 4;   // its pattern on the mercury
    g.beginPath(); g.arc(cx + 38, 150, 80, 0, Math.PI * 2); g.stroke();
    drawPattern(g, f, cx + 38, 150, 76);
  });
}
