// Julian's last video call, drawn on a canvas: tired, nosebleed, looking over his shoulder, signing.
// Something moves behind him; then the picture freezes and tears into static.
import { signingHands } from './signHands.js';
import { settings } from '../settings.js';
import { img } from '../assets.js';

const oval = (g, x, y, rx, ry, col, rot = 0) => { g.fillStyle = col; g.beginPath(); g.ellipse(x, y, rx, ry, rot, 0, 7); g.fill(); };
// places on julian_face, as fractions of the picture: change them if the picture changes
const EYES = [[0.385, 0.374], [0.605, 0.374]], NOSTRIL = [0.528, 0.505];

export function drawCall(g, time, line) {
  const W = g.canvas.width, H = g.canvas.height;
  const bg = g.createLinearGradient(0, 0, 0, H);
  bg.addColorStop(0, '#16262a'); bg.addColorStop(1, '#0a0e10');
  g.fillStyle = bg; g.fillRect(0, 0, W, H);
  oval(g, 30, 130, 120, 160, 'rgba(255,180,100,.14)');   // his work lamp
  g.strokeStyle = '#1d2b2f'; g.lineWidth = 9;   // pipes behind him
  for (const [x0, y0, x1, y1] of [[250, 0, 262, H], [318, 0, 324, H], [0, 70, W, 56]]) { g.beginPath(); g.moveTo(x0, y0); g.lineTo(x1, y1); g.stroke(); }

  // something tall slides out of the dark behind him
  if (line >= 3) {
    const k = Math.min(1, (line - 3) * 0.3 + (time % 4.5) * 0.06), x = W + 26 - k * 110;
    oval(g, x, 122, 18, 28, '#010202', 0.35);
    g.strokeStyle = '#010202'; g.lineCap = 'round';
    g.lineWidth = 24; g.beginPath(); g.moveTo(x + 4, 148); g.quadraticCurveTo(x + 28, 260, x + 16, 460); g.stroke();
    g.lineWidth = 8; g.beginPath(); g.moveTo(x, 170); g.quadraticCurveTo(x - 34, 260, x - 24 + Math.sin(time * 1.3) * 4, 360); g.stroke();
  }

  const face = img('julian_face');
  const look = [0, 0, 1, 0, 1, 1, 0][line] * Math.max(0, Math.sin(time * 1.7));   // glances over his shoulder
  const fw = 350, fh = fw * face.height / face.width;
  const fx = (W - fw) / 2 - 6 + Math.sin(time * 0.9) * 3 + look * 16 + Math.sin(time * 31) * line * 0.12;
  const fy = H - fh + 4 + Math.sin(time * 1.4) * 2 + Math.cos(time * 27) * line * 0.12;
  g.save();
  g.translate(fx + fw / 2, H); g.rotate(look * 0.04); g.translate(-fx - fw / 2, -H);
  g.drawImage(face, fx, fy, fw, fh);
  const at = ([u, v]) => [fx + u * fw, fy + v * fh];
  if (time % 3.7 < 0.13 || (time % 9.1 > 5 && time % 9.1 < 5.12)) {   // blink
    for (const eye of EYES) {
      const [x, y] = at(eye);
      oval(g, x, y, 14, 7, '#8d6455');
      g.strokeStyle = '#2c1c16'; g.lineWidth = 1.5; g.beginPath(); g.moveTo(x - 12, y + 2); g.quadraticCurveTo(x, y + 6, x + 12, y + 2); g.stroke();
    }
  }
  const [nx, ny] = at(NOSTRIL);
  if (!settings.reduceGore) {   // nosebleed, longer with every line
    const run = Math.min(34, 8 + line * 5);
    g.strokeStyle = '#7a0a0e'; g.lineWidth = 3.5; g.lineCap = 'round';
    g.beginPath(); g.moveTo(nx, ny); g.quadraticCurveTo(nx - 4, ny + run * 0.5, nx - 2, ny + run); g.stroke();
    oval(g, nx - 2, ny + run + 1, 2.8, 3.6, '#7a0a0e');
  }
  g.restore();

  signingHands(g, W / 2 - 14, H - 72, 66, 1.9, time, { shake: 2 + line * 0.5, skin: '#b0846f' });
  g.fillStyle = 'rgba(30,70,80,.16)'; g.fillRect(0, 0, W, H);   // cheap front camera
  for (let y = 0; y < H; y += 4) { g.fillStyle = 'rgba(0,0,0,.14)'; g.fillRect(0, y, W, 1); }

  // the signal breaks up more as the call goes on
  const calm = settings.reduceFlashing;
  if (line >= 2 && time % (calm ? 3.1 : 1.9) < 0.14 + line * 0.02) {
    const seed = Math.floor(time * (calm ? 6 : 16));
    for (let i = 0; i < line; i++) {
      const y = (seed * 97 + i * 211) % H, h = 5 + (seed * 13 + i * 37) % 18;
      g.drawImage(g.canvas, 0, y, W, h, ((seed * 31 + i * 71) % 41) - 20, y, W, h);
    }
    for (let i = 0; i < line * 40; i++) {
      g.fillStyle = `rgba(200,215,220,${calm ? 0.25 : 0.5})`;
      g.fillRect((seed * 53 + i * 131) % W, (seed * 29 + i * 89) % H, 3, 1.5);
    }
  }
}

// k 0..1: the frozen frame shears apart and drowns in static. Gentle when "reduce flashing" is on.
export function drawTear(g, frozen, k, time) {
  const W = g.canvas.width, H = g.canvas.height;
  const step = Math.floor(time * (settings.reduceFlashing ? 4 : 18));
  const rnd = n => { const x = Math.sin((n + step) * 78.233) * 43758.5; return x - Math.floor(x); };
  g.clearRect(0, 0, W, H);
  g.drawImage(frozen, 0, 0);
  for (let i = 0; i < 4 + k * 14; i++) {
    const y = rnd(i) * H, h = 4 + rnd(i + 40) * 30;
    g.drawImage(frozen, 0, y, W, h, (rnd(i + 80) - 0.5) * 90 * k, y, W, h);
  }
  const grey = settings.reduceFlashing ? 90 : 200;
  for (let i = 0; i < 900 * k; i++) {
    const v = rnd(i + 200) * grey | 0;
    g.fillStyle = `rgb(${v},${v},${v})`; g.fillRect(rnd(i + 1300) * W, rnd(i + 2400) * H, 6, 3);
  }
  if (k > 0.75) { g.fillStyle = `rgba(0,0,0,${(k - 0.75) * 4})`; g.fillRect(0, 0, W, H); }
}
