// Procedural textures drawn on canvas — no image files needed, works offline.
import * as THREE from 'three';

let seed = 1234567;
export function rand() { seed = (seed * 16807) % 2147483647; return (seed - 1) / 2147483646; }
const R = (a, b) => a + (b - a) * rand();

function make(size, draw, srgb = true) {
  const c = document.createElement('canvas');
  c.width = c.height = size;
  const g = c.getContext('2d');
  draw(g, size);
  const tex = new THREE.CanvasTexture(c);
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
  if (srgb) tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;
  return tex;
}

export function withRepeat(tex, x, y) {
  const t = tex.clone();
  t.repeat.set(x, y);
  t.needsUpdate = true;
  return t;
}

function speckle(g, s, n, colors, rMin, rMax, aMin, aMax) {
  for (let i = 0; i < n; i++) {
    g.globalAlpha = R(aMin, aMax);
    g.fillStyle = colors[(rand() * colors.length) | 0];
    const r = R(rMin, rMax);
    g.fillRect(rand() * s, rand() * s, r, r);
  }
  g.globalAlpha = 1;
}

function blotches(g, s, n, color, rMin, rMax, alpha) {
  for (let i = 0; i < n; i++) {
    const x = rand() * s, y = rand() * s, r = R(rMin, rMax);
    for (const [ox, oy] of [[0, 0], [s, 0], [-s, 0], [0, s], [0, -s]]) {
      const gr = g.createRadialGradient(x + ox, y + oy, 0, x + ox, y + oy, r);
      gr.addColorStop(0, color.replace('A', alpha));
      gr.addColorStop(1, color.replace('A', 0));
      g.fillStyle = gr;
      g.fillRect(x + ox - r, y + oy - r, r * 2, r * 2);
    }
  }
}

export const TEX = {};

export function buildTextures() {
  TEX.concrete = make(512, (g, s) => {
    g.fillStyle = '#6b6b66'; g.fillRect(0, 0, s, s);
    blotches(g, s, 40, 'rgba(30,32,30,A)', 30, 120, 0.18);
    blotches(g, s, 25, 'rgba(140,140,130,A)', 30, 90, 0.10);
    speckle(g, s, 9000, ['#555', '#7a7a74', '#4a4a46', '#8a8a82'], 1, 3, 0.2, 0.6);
    // drip streaks
    for (let i = 0; i < 40; i++) {
      const x = rand() * s, y = rand() * s * 0.4, h = R(60, 300);
      const gr = g.createLinearGradient(0, y, 0, y + h);
      gr.addColorStop(0, 'rgba(25,25,22,0.35)'); gr.addColorStop(1, 'rgba(25,25,22,0)');
      g.fillStyle = gr; g.fillRect(x, y, R(2, 6), h);
    }
    // rust drips and pale lime runs
    for (let i = 0; i < 16; i++) {
      const x = rand() * s, y = rand() * s * 0.6, h = R(40, 170);
      const gr = g.createLinearGradient(0, y, 0, y + h);
      const c = i % 3 ? '120,58,22' : '170,172,160';
      gr.addColorStop(0, `rgba(${c},0.4)`); gr.addColorStop(1, `rgba(${c},0)`);
      g.fillStyle = gr; g.fillRect(x, y, R(1, 5), h);
    }
    // formwork lines and tie holes
    g.strokeStyle = 'rgba(30,30,28,0.35)'; g.lineWidth = 2;
    for (let y = 0; y <= s; y += s / 4) { g.beginPath(); g.moveTo(0, y); g.lineTo(s, y); g.stroke(); }
    g.fillStyle = 'rgba(20,20,18,0.6)';
    for (let y = s / 8; y < s; y += s / 4) for (let x = s / 8; x < s; x += s / 4) { g.beginPath(); g.arc(x, y, 4, 0, 7); g.fill(); }
  });

  TEX.floor = make(512, (g, s) => {
    g.fillStyle = '#3c3d3a'; g.fillRect(0, 0, s, s);
    blotches(g, s, 50, 'rgba(10,12,10,A)', 20, 110, 0.3);
    speckle(g, s, 8000, ['#2b2c2a', '#4a4b47', '#555'], 1, 3, 0.2, 0.6);
    g.strokeStyle = 'rgba(15,15,15,0.5)'; g.lineWidth = 3;
    for (let p = 0; p <= s; p += s / 4) {
      g.beginPath(); g.moveTo(0, p); g.lineTo(s, p); g.stroke();
      g.beginPath(); g.moveTo(p, 0); g.lineTo(p, s); g.stroke();
    }
  });

  TEX.rust = make(256, (g, s) => {
    g.fillStyle = '#4e3322'; g.fillRect(0, 0, s, s);
    blotches(g, s, 30, 'rgba(150,72,25,A)', 10, 50, 0.45);
    blotches(g, s, 30, 'rgba(25,15,10,A)', 10, 40, 0.5);
    speckle(g, s, 4000, ['#7a4020', '#2a1a10', '#9a5a28', '#3a2a20'], 1, 3, 0.3, 0.8);
  });

  TEX.metal = make(256, (g, s) => {
    g.fillStyle = '#3c4044'; g.fillRect(0, 0, s, s);
    speckle(g, s, 3000, ['#2c3034', '#4c5054', '#55595d'], 1, 2, 0.3, 0.7);
    g.strokeStyle = 'rgba(160,170,175,0.12)';
    for (let i = 0; i < 80; i++) { g.beginPath(); const x = rand() * s, y = rand() * s; g.moveTo(x, y); g.lineTo(x + R(-40, 40), y + R(-6, 6)); g.stroke(); }
    blotches(g, s, 12, 'rgba(110,55,20,A)', 8, 30, 0.35);
  });

  TEX.mud = make(512, (g, s) => {
    g.fillStyle = '#29231b'; g.fillRect(0, 0, s, s);
    blotches(g, s, 60, 'rgba(12,10,8,A)', 20, 80, 0.4);
    blotches(g, s, 40, 'rgba(70,58,40,A)', 15, 60, 0.25);
    speckle(g, s, 9000, ['#1a1510', '#3a3022', '#4a3e2c'], 1, 3, 0.3, 0.7);
    for (let i = 0; i < 500; i++) {   // pebbles
      g.fillStyle = `rgba(${90 + rand() * 40 | 0},${82 + rand() * 30 | 0},68,0.6)`;
      g.beginPath(); g.ellipse(rand() * s, rand() * s, R(1.5, 5), R(1, 3.5), rand() * 3, 0, 7); g.fill();
    }
  });

  TEX.coat = make(256, (g, s) => {
    g.fillStyle = '#bdb8a6'; g.fillRect(0, 0, s, s);
    blotches(g, s, 30, 'rgba(35,38,25,A)', 8, 40, 0.6);
    speckle(g, s, 2500, ['#8a8676', '#2a2a20', '#cfcab8'], 1, 3, 0.3, 0.7);
  });
  TEX.coatBlood = make(256, (g, s) => {
    g.drawImage(TEX.coat.image, 0, 0);
    blotches(g, s, 14, 'rgba(70,6,6,A)', 10, 45, 0.75);
  });

  TEX.cracked = make(256, (g, s) => {
    g.fillStyle = '#050606'; g.fillRect(0, 0, s, s);
    g.strokeStyle = 'rgba(200,220,225,0.55)'; g.lineWidth = 1.2;
    const cx = R(80, 170), cy = R(70, 150);
    for (let i = 0; i < 14; i++) {
      let x = cx, y = cy; const a0 = rand() * Math.PI * 2;
      g.beginPath(); g.moveTo(x, y);
      for (let k = 0; k < 6; k++) { const a = a0 + R(-0.4, 0.4); x += Math.cos(a) * R(15, 40); y += Math.sin(a) * R(15, 40); g.lineTo(x, y); }
      g.stroke();
    }
    for (let r = 10; r < 60; r += 18) { g.beginPath(); g.arc(cx, cy, r, 0, 7); g.stroke(); }
  });

  TEX.tiles = make(512, (g, s) => {
    g.fillStyle = '#57594f'; g.fillRect(0, 0, s, s);
    const n = 8, w = s / n;
    for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) {
      const v = 80 + rand() * 25 | 0;
      g.fillStyle = `rgb(${v},${v + 2},${v - 6})`; g.fillRect(x * w + 2, y * w + 2, w - 4, w - 4);
    }
    blotches(g, s, 40, 'rgba(15,15,12,A)', 20, 90, 0.35);
    speckle(g, s, 5000, ['#333', '#666'], 1, 2, 0.2, 0.5);
  });

  return TEX;
}

/* ---------- blood ---------- */
// A white mask (alpha = how much blood) is drawn first, then bloodify() colours it: noise inside, dark dried edges, wet spots.
const smooth = (a, b, x) => { x = Math.max(0, Math.min(1, (x - a) / (b - a))); return x * x * (3 - 2 * x); };
function valueNoise(cell, seed) {
  const h = (x, y) => { let n = (x * 374761393 + y * 668265263 + seed * 1442695041) | 0; n = Math.imul(n ^ (n >>> 13), 1274126177); return ((n ^ (n >>> 16)) >>> 0) / 4294967296; };
  return (x, y) => {
    x /= cell; y /= cell;
    const i = Math.floor(x), j = Math.floor(y), u = smooth(0, 1, x - i), v = smooth(0, 1, y - j);
    const a = h(i, j), b = h(i + 1, j), c = h(i, j + 1), d = h(i + 1, j + 1);
    return a + (b - a) * u + (c - a) * v + (a - b - c + d) * u * v;
  };
}
const canvas2d = (w, h) => { const c = document.createElement('canvas'); c.width = w; c.height = h; return [c, c.getContext('2d', { willReadFrequently: true })]; };

function bloodify(mask, seed, wetOut) {
  const w = mask.width, h = mask.height;
  const [, bg] = canvas2d(w, h); bg.filter = 'blur(5px)'; bg.drawImage(mask, 0, 0);
  const thick = bg.getImageData(0, 0, w, h).data;
  const [out, og] = canvas2d(w, h);
  const img = mask.getContext('2d').getImageData(0, 0, w, h), px = img.data;
  const [rc, rg] = canvas2d(w, h), rough = rg.createImageData(w, h);
  const big = valueNoise(70, seed), mid = valueNoise(17, seed + 1), fine = valueNoise(3.5, seed + 2);
  for (let y = 0, k = 0; y < h; y++) for (let x = 0; x < w; x++, k += 4) {
    let a = px[k + 3] / 255, r = 0.97;
    if (a > 0.004) {
      const t = thick[k + 3] / 255, n = big(x, y) * 0.55 + mid(x, y) * 0.45, f = fine(x, y);
      a *= smooth(0.2, 0.5, n * 0.8 + t * 0.55 + f * 0.2);   // thin blood breaks up, thick blood stays whole
      const dry = 1 - smooth(0.25, 0.7, t);
      const rim = smooth(0.12, 0.3, t) * (1 - smooth(0.34, 0.6, t));
      const light = (0.35 + 0.65 * n) * (1 - 0.65 * dry) * (1 - 0.7 * rim) * (0.75 + 0.5 * f);
      px[k] = 0x14 + (0x5c - 0x14) * Math.min(1, light);
      px[k + 1] = 2 + 8 * Math.min(1, light);
      px[k + 2] = 2 + 8 * Math.min(1, light);
      a = Math.min(1, a * (0.8 + 0.25 * f + 0.5 * rim));
      r -= 0.24 * smooth(0.55, 0.85, t) * smooth(0.35, 0.6, big(x + 999, y));
    }
    px[k + 3] = a * 255;
    rough.data[k] = rough.data[k + 1] = rough.data[k + 2] = r * 255; rough.data[k + 3] = 255;
  }
  og.putImageData(img, 0, 0);
  if (wetOut) { rg.putImageData(rough, 0, 0); wetOut.canvas = rc; }
  return out;
}

function dab(g, x, y, rx, ry, rot, a) {
  g.save(); g.translate(x, y); g.rotate(rot); g.scale(rx, ry);
  const gr = g.createRadialGradient(0, 0, 0, 0, 0, 1);
  gr.addColorStop(0, `rgba(255,255,255,${a})`); gr.addColorStop(0.65, `rgba(255,255,255,${a * 0.8})`); gr.addColorStop(1, 'rgba(255,255,255,0)');
  g.fillStyle = gr; g.beginPath(); g.arc(0, 0, 1, 0, 7); g.fill(); g.restore();
}
// a run of blood: wanders a little, thins, ends in a heavier drop
function drip(g, x, y, len, width, R) {
  let px = x;
  for (let d = 0; d < len; d += 2) {
    px += R(-0.7, 0.7);
    dab(g, px, y + d, width * (1 - 0.55 * d / len), width, 0, 0.75);
  }
  dab(g, px, y + len, width * R(1.05, 1.5), width * R(1.5, 2.2), 0, 0.95);
}
function seeded(seed) {
  let s = (seed * 2654435761 >>> 0) % 2147483646 + 1;
  return (a, b) => a + (b - a) * ((s = s * 16807 % 2147483647) / 2147483647);
}

// variant: which fingers touched, how far the hand slid down, how much ran
const HANDS = [
  { fingers: [0, 1, 2, 3], slide: 70, drips: 3 },
  { fingers: [1, 2, 3], slide: 190, drips: 2 },
  { fingers: [1, 2], slide: 250, drips: 4 },
  { fingers: [0, 2, 3, 4], slide: 25, drips: 6 },
];
// kind 'hand' (variant 0-3) or 'smear'. Returns {map, roughnessMap}; drips always run down, whatever `rot` is.
export function bloodDecal(kind = 'hand', seed = 0, rot = 0) {
  const S = 512, R = seeded(seed + 7);
  const [mask, g] = canvas2d(S, S);
  const feet = [];   // where drips may start
  if (kind === 'hand') {
    const H = HANDS[seed % 4], cx = 256, cy = 190, c = Math.cos(rot), s = Math.sin(rot);
    const at = (x, y) => [cx + x * c - y * s, cy + x * s + y * c];
    for (let i = 0; i < 26; i++) {   // palm: heel and pads, the hollow hardly touched
      const a = R(0, 6.3), r = R(30, 62), [x, y] = at(Math.cos(a) * r * 0.95, Math.sin(a) * r);
      dab(g, x, y, R(14, 30), R(12, 26), R(0, 3), R(0.25, 0.8));
    }
    //                 thumb               index             middle           ring             little
    const slots = [[-68, 5, -1.05, 72], [-42, -58, -0.28, 88], [-8, -70, -0.05, 100], [28, -64, 0.14, 90], [58, -42, 0.38, 66]];
    for (const f of H.fingers) {
      const [fx, fy, fa, len] = slots[f], L = len * R(0.75, 1.05), bend = R(-0.004, 0.004), press = R(0.55, 0.95);
      for (let d = R(0, 18); d < L; d += 4) {
        if (Math.abs(d / L - 0.42) < 0.07 && R(0, 1) < 0.85) continue;   // the joint crease leaves a gap
        const a = fa + bend * d, [x, y] = at(fx + Math.sin(a) * d + R(-3, 3), fy - Math.cos(a) * d);
        dab(g, x, y, R(9, 15), R(8, 13), R(0, 3), press * R(0.5, 1));
      }
      const [tx, ty] = at(fx + Math.sin(fa) * L * 0.75, fy - Math.cos(fa) * L * 0.75);
      for (let k = 0; k < 4; k++) {   // the finger dragged down the wall, in ridges
        let x = tx + R(-10, 10);
        const run = H.slide * R(0.55, 1.15) + (cy - ty), wd = R(2.5, 6.5), a0 = R(0.3, 0.75);
        for (let d = 0; d < run && ty + d < 470; d += 3) { x += R(-0.9, 0.9) + s * 0.25; dab(g, x, ty + d, wd, 6, 0, a0 * Math.pow(1 - d / run, 0.8)); }
      }
    }
    for (let i = 0; i < H.drips; i++) feet.push([cx + R(-65, 65), cy + R(30, 75)]);
  } else {   // a long wipe with parallel ridges
    const slope = R(-0.25, 0.25);
    for (let k = 0; k < 34; k++) {
      const off = R(-62, 62), x0 = R(45, 120), x1 = R(330, 465), wd = R(2.5, 8), a0 = R(0.2, 0.75);
      const bow = R(-35, 35);
      for (let x = x0; x < x1; x += 3) {
        const u = (x - x0) / (x1 - x0);
        dab(g, x, 200 + off * (1 - 0.35 * u) + slope * (x - 256) + Math.sin(u * 3.14) * bow * 0.4, 7, wd, slope, a0 * Math.pow(1 - u, 0.6));
      }
    }
    for (let i = 0; i < 7; i++) { const x = R(70, 330); feet.push([x, 220 + slope * (x - 256) + R(0, 40)]); }
  }
  for (const [x, y] of feet) { dab(g, x, y, R(10, 20), R(8, 14), 0, 0.85); drip(g, x, y, Math.min(495 - y, R(35, 240)), R(2.2, 4.6), R); }
  for (let i = 0; i < 70; i++) {   // splatter
    const a = R(0, 6.3), r = 70 + R(0, 1) ** 2 * 165, rr = R(1, 4.6);
    dab(g, 256 + Math.cos(a) * r, 230 + Math.sin(a) * r, rr * R(1, 2.6), rr, a, R(0.5, 1));
  }
  const wet = {}, map = new THREE.CanvasTexture(bloodify(mask, seed, wet)), roughnessMap = new THREE.CanvasTexture(wet.canvas);
  map.colorSpace = THREE.SRGBColorSpace; map.anisotropy = 4;
  return { map, roughnessMap };
}

// Words painted on a wall with a bloody finger. Draws into g (cleared first); the font only gives the skeleton.
export function fingerWriting(g, text, font, lang) {
  const w = g.canvas.width, h = g.canvas.height, R = seeded(5);
  const [raw, q] = canvas2d(w, h);
  q.font = font; q.fillStyle = q.strokeStyle = '#fff'; q.lineJoin = q.lineCap = 'round'; q.textBaseline = 'alphabetic';
  const letters = [...new Intl.Segmenter(lang, { granularity: 'grapheme' }).segment(text)].map(x => x.segment);
  const fit = Math.min(1, (w - 90) / q.measureText(text).width);
  let x = (w - q.measureText(text).width * fit) / 2;
  for (const ch of letters) {
    const adv = q.measureText(ch).width * fit, k = fit * R(0.9, 1.1);
    q.save(); q.translate(x + adv / 2, h * 0.58 + R(-12, 12)); q.rotate(R(-0.11, 0.11)); q.transform(k, 0, R(-0.2, 0.08), k * R(0.95, 1.12), 0, 0);
    for (let p = 0; p < 3; p++) {   // the finger goes over each letter more than once, never in the same place
      q.globalAlpha = p ? 0.5 : 0.9; q.lineWidth = R(3, 7);
      q.strokeText(ch, -adv / fit / 2 + R(-3.5, 3.5), R(-3.5, 3.5));
    }
    // Thai and Lao glyphs are thin loops: as outlines alone they come out pale, so they are filled in too
    if (lang !== 'en') { q.globalAlpha = 1; q.fillText(ch, -adv / fit / 2, 0); }
    q.restore();
    x += adv;
  }
  const src = q.getImageData(0, 0, w, h).data;
  const [mask, m] = canvas2d(w, h), img = m.createImageData(w, h), d = img.data;
  const wx = valueNoise(28, 3), wy = valueNoise(28, 4), ridge = valueNoise(5, 6), load = valueNoise(95, 7);
  for (let y = 0, k = 0; y < h; y++) for (let px = 0; px < w; px++, k += 4) {
    const sx = Math.round(px + (wx(px, y) - 0.5) * 16), sy = Math.round(y + (wy(px, y) - 0.5) * 13);
    if (sx < 0 || sx >= w || sy < 0 || sy >= h) continue;
    let a = src[(sy * w + sx) * 4 + 3];
    if (!a) continue;
    a *= (0.5 + 0.5 * smooth(0.25, 0.6, ridge(px * 0.22 + y * 0.05, y))) * (0.55 + 0.45 * smooth(0.2, 0.6, load(px, y)));   // finger ridges; the finger runs dry
    d[k] = d[k + 1] = d[k + 2] = 255; d[k + 3] = a;
  }
  m.putImageData(img, 0, 0);
  for (let px = 40; px < w - 40; px += Math.round(R(22, 75))) {
    for (let y = h - 1; y > 0; y--) if (d[(y * w + px) * 4 + 3] > 150) { drip(m, px, y - 3, Math.min(h - y - 8, R(18, 105)), R(1.8, 3.6), R); break; }
  }
  for (let i = 0; i < 90; i++) { const rr = R(1, 3.5); dab(m, R(20, w - 20), R(20, h - 20), rr * R(1, 2.5), rr, R(0, 3), R(0.4, 0.9)); }
  g.clearRect(0, 0, w, h);
  g.drawImage(bloodify(mask, 9), 0, 0);
}

export function paintDecal(text) {
  return make(256, (g, s) => {
    g.clearRect(0, 0, s, s);
    g.fillStyle = 'rgba(10,10,10,0.8)';
    g.font = 'bold 30px sans-serif'; g.textAlign = 'center';
    g.fillText(text, s / 2, s / 2);
  });
}
