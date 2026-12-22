// Julian's last video call: four photos (art/concepts/julian_call_*), shown through a bad webcam and a bad connection.
// Then the picture freezes and tears into static.
import { settings } from '../settings.js';
import { img } from '../assets.js';

const FRAME_OF_LINE = [1, 1, 2, 3, 3, 4];   // which photo is held during each caption
const hash = n => { const x = Math.sin(n * 78.233) * 43758.5; return x - Math.floor(x); };

let lo = null, noise = null;
function helpers(W, H) {
  if (lo) return;
  lo = document.createElement('canvas'); lo.width = W / 8; lo.height = Math.ceil(H / 8);
  noise = document.createElement('canvas'); noise.width = W / 2 + 64; noise.height = H / 2 + 64;
  const g = noise.getContext('2d'), px = g.createImageData(noise.width, noise.height);
  for (let i = 0; i < px.data.length; i++) px.data[i] = i % 4 === 3 ? 26 : Math.random() * 256;
  g.putImageData(px, 0, 0);
}

export function drawCall(g, time, line, picture = null) {   // picture: a picture name; without it the call photo of that line
  const W = g.canvas.width, H = g.canvas.height, calm = settings.reduceFlashing;
  helpers(W, H);
  // the connection: about 12 pictures a second, some dropped, and every so often it freezes for a moment
  const stall = time % 5.3 > 4.75 || (line > 2 && time % 3.1 > 2.75);
  if (stall && g.shown) return;
  const n = Math.floor(time * 12);
  if (g.shown && (n === g.shown || hash(n) < 0.12 + line * 0.03)) return;
  g.shown = n;

  let frame = FRAME_OF_LINE[Math.min(line, 5)];
  if (frame === 3 && settings.reduceGore) frame = 2;
  const photo = img(picture || 'julian_call_' + frame), t = n / 12;
  // handheld: a slow drift and breathing zoom, never far enough to show an edge
  const z = 1.07 + 0.025 * Math.sin(t * 0.43);
  const dx = (Math.sin(t * 0.71) + 0.4 * Math.sin(t * 1.9)) * W * 0.014, dy = (Math.cos(t * 0.53) + 0.4 * Math.sin(t * 2.3)) * H * 0.009;
  g.drawImage(photo, (W - W * z) / 2 + dx, (H - H * z) / 2 + dy, W * z, H * z);

  // auto-exposure hunting up and down
  const pump = (Math.sin(t * 1.3) + Math.sin(t * 3.7) * 0.6) * (calm ? 0.035 : 0.09);
  g.fillStyle = pump > 0 ? `rgba(190,205,215,${pump})` : `rgba(0,0,0,${-pump * 1.4})`;
  g.fillRect(0, 0, W, H);

  // compression: patches of the picture fall back to 8 px blocks, some of them left behind by the motion
  const lg = lo.getContext('2d');
  lg.drawImage(g.canvas, 0, 0, lo.width, lo.height);
  g.imageSmoothingEnabled = false;
  const burst = hash(n + 7) < 0.18 ? 3 : 1;
  for (let i = 0; i < (7 + line * 3) * burst; i++) {
    const r = k => hash(n * 3.1 + i * 17.7 + k);
    const w = 2 + Math.floor(r(1) * 8), h = 1 + Math.floor(r(2) * 6);
    const x = Math.floor(r(3) * (lo.width - w)), y = Math.floor(r(4) * (lo.height - h));
    const slip = r(5) < 0.25 ? Math.round((r(6) - 0.5) * 4) * 8 : 0;
    g.drawImage(lo, x, y, w, h, x * 8 + slip, y * 8, w * 8, h * 8);
  }
  g.imageSmoothingEnabled = true;
  // colour noise from a cheap sensor in the dark
  g.drawImage(noise, Math.floor(hash(n) * 60), Math.floor(hash(n + 3) * 60), W / 2, H / 2, 0, 0, W, H);
}

// k 0..1: the frozen frame shears apart and drowns in static. Gentle when "reduce flashing" is on.
export function drawTear(g, frozen, k, time) {
  const W = g.canvas.width, H = g.canvas.height;
  const step = Math.floor(time * (settings.reduceFlashing ? 4 : 18));
  const rnd = n => hash(n + step);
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
