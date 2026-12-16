// "Julian's notebook" menu look (CLAUDE.md §13). Paper, ink and blood are painted on canvases,
// then handed to CSS as variables, so there are no image files.
let seed = 77;
const rand = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
const R = (a, b) => a + (b - a) * rand();

function paint(w, h, draw) {
  const c = document.createElement('canvas'); c.width = w; c.height = h;
  draw(c.getContext('2d'), w, h);
  return `url(${c.toDataURL()})`;
}
const set = (name, value) => document.documentElement.style.setProperty(name, value);

export function initNotebook() {
  seed = 77;
  set('--paper', paint(400, 400, (g, w, h) => {
    g.fillStyle = '#cfc4a6'; g.fillRect(0, 0, w, h);
    for (let i = 0; i < 9000; i++) { g.fillStyle = `rgba(${rand() < 0.5 ? '90,70,40' : '255,248,225'},${R(0.04, 0.16)})`; g.fillRect(rand() * w, rand() * h, R(1, 3), 1); }
    for (let i = 0; i < 3; i++) {   // faint damp stains (the paper tiles, so keep them quiet)
      const x = R(90, 310), y = R(90, 310), r = R(40, 90), gr = g.createRadialGradient(x, y, r * 0.5, x, y, r);
      gr.addColorStop(0, 'rgba(120,90,45,0.02)'); gr.addColorStop(0.92, 'rgba(110,80,40,0.055)'); gr.addColorStop(1, 'rgba(110,80,40,0)');
      g.fillStyle = gr; g.beginPath(); g.arc(x, y, r, 0, 7); g.fill();
    }
    g.strokeStyle = 'rgba(60,55,50,0.16)'; g.lineWidth = 0.7;   // pencil scribbles
    for (let i = 0; i < 5; i++) {
      let x = R(20, 340), y = R(20, 380); g.beginPath(); g.moveTo(x, y);
      for (let k = 0; k < 14; k++) g.quadraticCurveTo(x + R(-14, 14), y + R(-14, 14), x += R(1, 6), y += R(-2, 2));
      g.stroke();
    }
  }));
}

let painted;
export function paintNotebook(reduceGore) {
  if (painted === reduceGore) return;
  painted = reduceGore; seed = 4321;
  // with "reduce gore" on, every blood mark becomes black ink
  const rgb = reduceGore ? '20,18,22' : '122,10,14';
  set('--blood', `rgb(${rgb})`);

  const print = (g, x, y, rot, a) => {   // a fingerprint: broken rings inside an oval smudge
    g.save(); g.translate(x, y); g.rotate(rot); g.lineWidth = 2;
    g.fillStyle = `rgba(${rgb},${a * 0.22})`; g.beginPath(); g.ellipse(0, 0, 24, 33, 0, 0, 7); g.fill();
    for (let r = 3; r < 24; r += 3.6) for (let t = 0; t < 6.28; t += R(0.9, 1.7)) {
      g.strokeStyle = `rgba(${rgb},${a * R(0.4, 1)})`; g.beginPath(); g.ellipse(0, 0, r, r * 1.35, 0, t, t + R(0.5, 1.2)); g.stroke();
    }
    g.restore();
  };
  set('--prints', paint(600, 600, (g, w, h) => {
    print(g, 22, 420, 0.7, 0.75); print(g, 40, 472, 1.0, 0.5); print(g, 578, 70, -0.6, 0.7); print(g, 556, 578, 2.5, 0.4);
    g.fillStyle = `rgba(${rgb},0.5)`;
    for (let i = 0; i < 60; i++) { g.beginPath(); g.arc(w - 40 + R(-35, 35), 75 + R(-50, 90), R(0.5, 2.6), 0, 7); g.fill(); }
  }));
  set('--underline', paint(400, 34, g => {
    for (let i = 0; i < 26; i++) {
      g.strokeStyle = `rgba(${rgb},${R(0.25, 0.8)})`; g.lineWidth = R(1, 5); g.lineCap = 'round';
      g.beginPath(); g.moveTo(R(2, 40), 12 + R(-4, 4)); g.quadraticCurveTo(200, 9 + R(-5, 8), R(350, 396), 11 + R(-5, 5)); g.stroke();
    }
    g.fillStyle = `rgba(${rgb},0.8)`;
    for (const x of [96, 231, 318]) { g.fillRect(x, 13, 2, R(8, 17)); g.beginPath(); g.arc(x + 1, 27, 2.4, 0, 7); g.fill(); }
  }));
  set('--circle', paint(300, 80, g => {   // scribbled ring around a hovered button
    g.strokeStyle = `rgba(${rgb},0.9)`; g.lineCap = 'round';
    for (let loop = 0; loop < 2; loop++) {
      g.lineWidth = 3.2 - loop; g.beginPath();
      for (let t = 0; t <= 6.9; t += 0.2) {
        const x = 150 + Math.cos(t + 2.6) * (141 + R(-4, 4)), y = 40 + Math.sin(t + 2.6) * (33 + R(-3, 3)) + loop * 2;
        t ? g.lineTo(x, y) : g.moveTo(x, y);
      }
      g.stroke();
    }
  }));
}

// Brightness check: a symbol at the darkness of the game's shadows, through the same gamma as the final pass.
export function updateBrightSymbol(gamma) {
  const v = Math.round(255 * Math.pow(0.04, 1 / gamma));
  document.getElementById('check-symbol').style.color = `rgb(${v},${v},${v})`;
}
