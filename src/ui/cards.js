// "How to play" cards: a page of Julian's notebook that pauses the game the first time a mechanic shows up.
// Strings: card_<id>_title and card_<id>_1 .. _<lines> (en, th, lo). Pictures are drawn here in ink, no image files.
// Pure data and canvas code at the top (test/cards.mjs imports it); the DOM part is makeCards().
export const CARDS = [
  { id: 'move', lines: 3, draw: drawMove },
  { id: 'use', lines: 2, draw: drawUse },
  { id: 'inspect', lines: 3, draw: drawInspect },
  { id: 'noise', lines: 3, draw: drawNoise },
  { id: 'flashlight', lines: 3, draw: drawFlashlight },
  { id: 'drag', lines: 3, draw: drawDrag },
  { id: 'throw', lines: 2, draw: drawThrow },
  { id: 'hide', lines: 3, draw: drawHide },
  { id: 'vibes', lines: 3, draw: drawVibes },
  { id: 'checkpoint', lines: 2, draw: drawCheckpoint },
  { id: 'journal', lines: 3, draw: drawJournal },
  { id: 'keypad', lines: 2, draw: drawKeypad },
  { id: 'cameras', lines: 3, draw: drawCameras },
  { id: 'lure', lines: 3, draw: drawLure },
  { id: 'crawl', lines: 3, draw: drawCrawl },
  { id: 'dark', lines: 3, draw: drawDark },
  { id: 'listeners', lines: 3, draw: drawListeners },
  { id: 'forks', lines: 3, draw: drawForks },
  { id: 'deep', lines: 3, draw: drawDeep },
];
export const cardKeys = c => [`card_${c.id}_title`, ...Array.from({ length: c.lines }, (_, i) => `card_${c.id}_${i + 1}`)];

/* ---------- ink helpers ---------- */
const INK = '#17130f', RED = '#7a0a0e';
const FONT = "700 20px 'Ink Free','Segoe Print','Bradley Hand',NotoSans,sans-serif";
const j = () => (Math.random() - 0.5) * 1.4;   // a shaky hand
function line(g, pts, w = 2.6, col = INK, dash = null) {
  g.strokeStyle = col; g.lineWidth = w; g.lineCap = g.lineJoin = 'round'; g.setLineDash(dash || []);
  g.beginPath(); pts.forEach(([x, y], i) => (i ? g.lineTo(x + j(), y + j()) : g.moveTo(x + j(), y + j()))); g.stroke(); g.setLineDash([]);
}
function box(g, x, y, w, h, r = 7, fill = null, col = INK, lw = 2.6) {
  g.strokeStyle = col; g.lineWidth = lw; g.beginPath(); g.roundRect(x, y, w, h, r);
  if (fill) { g.fillStyle = fill; g.fill(); }
  g.stroke();
}
function cap(g, x, y, label, s = 40, hot = false) {
  box(g, x, y, s, s, 7, hot ? 'rgba(122,10,14,.2)' : 'rgba(255,255,255,.3)');
  box(g, x + 4, y + 3, s - 8, s - 10, 5, null, INK, 1.3);
  g.fillStyle = hot ? RED : INK; g.font = FONT; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(label, x + s / 2, y + s / 2 - 1);
}
function arrow(g, x1, y1, x2, y2, col = RED, dash = null) {
  const a = Math.atan2(y2 - y1, x2 - x1);
  line(g, [[x1, y1], [x2, y2]], 2.6, col, dash);
  line(g, [[x2 - 10 * Math.cos(a - 0.5), y2 - 10 * Math.sin(a - 0.5)], [x2, y2], [x2 - 10 * Math.cos(a + 0.5), y2 - 10 * Math.sin(a + 0.5)]], 2.6, col);
}
function mouse(g, x, y, btn) {   // 36 x 54
  g.strokeStyle = INK; g.lineWidth = 2.6; g.beginPath(); g.roundRect(x, y, 36, 54, [18, 18, 14, 14]); g.stroke();
  line(g, [[x, y + 24], [x + 36, y + 24]], 1.8); line(g, [[x + 18, y], [x + 18, y + 24]], 1.8);
  if (btn) { g.fillStyle = 'rgba(122,10,14,.55)'; g.beginPath(); g.roundRect(btn === 'L' ? x + 1 : x + 18, y + 1, 17, 23, btn === 'L' ? [17, 0, 0, 0] : [0, 17, 0, 0]); g.fill(); }
}
function eye(g, x, y) {
  g.strokeStyle = INK; g.lineWidth = 2.6; g.beginPath(); g.ellipse(x, y, 30, 17, 0, 0, Math.PI * 2); g.stroke();
  g.beginPath(); g.arc(x, y, 9, 0, Math.PI * 2); g.stroke(); g.fillStyle = INK; g.beginPath(); g.arc(x, y, 4, 0, Math.PI * 2); g.fill();
}
function hand(g, x, y) {   // palm centre
  box(g, x - 16, y - 6, 32, 30, 10);
  for (let i = 0; i < 4; i++) line(g, [[x - 12 + i * 8, y - 6], [x - 13 + i * 8.5, y - 30 + (i === 1 || i === 2 ? -6 : 0)]], 5);
  line(g, [[x - 16, y + 8], [x - 30, y - 6]], 5);
}
function wave(g, x, y, w, amp, col = INK) {
  g.strokeStyle = col; g.lineWidth = 2.6; g.beginPath();
  for (let i = 0; i <= w; i += 2) { const yy = y + Math.sin(i * 0.35) * amp * Math.sin(i * 0.05 + 1) + j(); i ? g.lineTo(x + i, yy) : g.moveTo(x + i, yy); }
  g.stroke();
}
function arcs(g, x, y, col, n = 3, from = 0, to = Math.PI * 2) {   // ripple rings: a dark under-stroke so pale colours show on paper
  for (let i = 1; i <= n; i++) {
    g.beginPath(); g.arc(x, y, 9 + i * 11, from, to);
    g.strokeStyle = 'rgba(23,19,15,.55)'; g.lineWidth = 6.5; g.stroke();
    g.strokeStyle = col; g.lineWidth = 3.5; g.stroke();
  }
}

/* ---------- the thirteen drawings (canvas 400 x 160) ---------- */
function drawMove(g) {
  cap(g, 88, 14, 'W'); cap(g, 42, 58, 'A'); cap(g, 88, 58, 'S'); cap(g, 134, 58, 'D');
  cap(g, 36, 108, 'C', 40, true); line(g, [[84, 128], [120, 128]], 2, INK, [4, 5]);
  mouse(g, 290, 52); arrow(g, 275, 80, 245, 80); arrow(g, 345, 80, 375, 80); arrow(g, 308, 40, 308, 14);
}
function drawUse(g) {
  hand(g, 76, 82); cap(g, 180, 58, 'E', 44, true); eye(g, 320, 84);
  arrow(g, 130, 82, 170, 80, INK); arrow(g, 232, 80, 272, 82, INK);
}
function drawInspect(g) {
  g.save(); g.translate(100, 82); g.rotate(-0.22); box(g, -40, -52, 80, 104, 4, 'rgba(255,255,255,.35)');
  line(g, [[-26, -30], [26, -30]], 2, INK); line(g, [[-26, -16], [26, -16]], 2, INK); line(g, [[-26, -2], [8, -2]], 2, INK); g.restore();
  g.strokeStyle = RED; g.lineWidth = 2.6; g.beginPath(); g.arc(100, 82, 68, 3.7, 5.5); g.stroke(); arrow(g, 150, 38, 164, 52);
  cap(g, 200, 14, 'R'); cap(g, 246, 14, 'A'); cap(g, 292, 14, 'D');
  cap(g, 200, 86, 'Z', 40, true); g.strokeStyle = INK; g.lineWidth = 3; g.beginPath(); g.arc(320, 98, 18, 0, Math.PI * 2); g.stroke(); line(g, [[333, 111], [352, 132]], 5);
}
function drawNoise(g) {
  wave(g, 20, 34, 170, 3); wave(g, 20, 80, 170, 12); wave(g, 20, 128, 170, 26, RED);
  g.fillStyle = INK; g.beginPath(); g.arc(300, 82, 7, 0, Math.PI * 2); g.fill();
  arcs(g, 300, 82, '#dfe7ef', 2); arcs(g, 300, 82, '#ff2a3a', 1, -0.6, 0.6);
}
function drawFlashlight(g) {
  cap(g, 24, 60, 'F', 44, true);
  g.save(); g.translate(120, 80); g.rotate(-0.05); box(g, 0, -14, 70, 28, 6, 'rgba(255,255,255,.3)'); box(g, 70, -20, 18, 40, 4); g.restore();
  const k = g.createLinearGradient(210, 0, 390, 0); k.addColorStop(0, 'rgba(255,200,90,.7)'); k.addColorStop(1, 'rgba(255,200,90,0)');
  g.fillStyle = k; g.beginPath(); g.moveTo(208, 70); g.lineTo(390, 14); g.lineTo(390, 146); g.lineTo(208, 90); g.closePath(); g.fill();
  line(g, [[208, 70], [390, 14]], 2.2); line(g, [[208, 90], [390, 146]], 2.2);
  line(g, [[300, 70], [318, 62]], 3, RED); line(g, [[310, 86], [332, 88]], 3, RED); line(g, [[296, 98], [312, 110]], 3, RED);   // flicker
}
function drawDrag(g) {
  for (let i = 0; i < 3; i++) {
    const x0 = 8 + i * 132;
    if (i) line(g, [[x0 - 4, 14], [x0 - 4, 146]], 1.6, INK, [3, 6]);
    if (i < 2) {
      mouse(g, x0 + 40, 14, 'L');
      g.fillStyle = INK; g.beginPath(); g.arc(x0 + 22, 118, 6, 0, Math.PI * 2); g.fill(); g.beginPath(); g.arc(x0 + 100, 118, 6, 0, Math.PI * 2); g.fill();
      if (i === 0) arrow(g, x0 + 30, 118, x0 + 90, 118, RED, [3, 7]);
      else { line(g, [[x0 + 22, 118], [x0 + 92, 118]], 5, RED); arrow(g, x0 + 80, 118, x0 + 94, 118); }
    } else {
      cap(g, x0 + 18, 22, 'H', 40, true); cap(g, x0 + 68, 22, 'E', 40);
      g.strokeStyle = RED; g.lineWidth = 4; g.beginPath(); g.arc(x0 + 88, 112, 20, -Math.PI / 2, Math.PI * 1.2); g.stroke();
    }
  }
}
function drawThrow(g) {
  cap(g, 24, 28, 'G', 44, true); mouse(g, 92, 20, 'R');
  g.strokeStyle = INK; g.lineWidth = 2.6; g.setLineDash([2, 8]); g.beginPath(); g.moveTo(170, 120); g.quadraticCurveTo(260, -30, 350, 118); g.stroke(); g.setLineDash([]);
  g.fillStyle = INK; g.beginPath(); g.arc(170, 120, 9, 0, Math.PI * 2); g.fill(); g.beginPath(); g.arc(350, 122, 7, 0, Math.PI * 2); g.fill();
  arcs(g, 350, 122, '#dfe7ef', 2, Math.PI, 0);
}
function drawHide(g) {
  cap(g, 22, 18, 'C', 40, true);
  line(g, [[20, 144], [380, 144]], 1.8, INK, [2, 7]);   // the floor
  // Maya, crouched: head and hunched shoulders just over the crate
  g.strokeStyle = INK; g.lineWidth = 3; g.beginPath(); g.arc(150, 60, 11, 0, Math.PI * 2); g.stroke();
  line(g, [[132, 84], [138, 72], [162, 72], [168, 84]], 3);
  // the crate: planks, a cross brace, corner nails
  box(g, 106, 82, 100, 62, 3, 'rgba(255,255,255,.35)');
  line(g, [[106, 98], [206, 98]], 2); line(g, [[106, 82], [206, 144]], 2); line(g, [[206, 82], [106, 144]], 2);
  [[112, 88], [200, 88], [112, 138], [200, 138]].forEach(([x, y]) => { g.fillStyle = INK; g.beginPath(); g.arc(x, y, 1.8, 0, Math.PI * 2); g.fill(); });
  // the tall creature, far off, dragging a leg; crimson ripples = danger
  g.strokeStyle = INK; g.lineWidth = 3; g.beginPath(); g.arc(320, 34, 6, 0, Math.PI * 2); g.stroke();
  line(g, [[320, 40], [320, 104]], 3); line(g, [[320, 56], [306, 86]], 2.6); line(g, [[320, 56], [334, 84]], 2.6);
  line(g, [[320, 104], [312, 126], [300, 142]], 3); line(g, [[320, 104], [328, 144]], 3);
  arcs(g, 320, 144, '#ff2a3a', 3, Math.PI, 0);
}
function drawVibes(g) {
  [['#38e8ff', 62], ['#ffb02e', 152], ['#dfe7ef', 242], ['#ff2a3a', 332]].forEach(([c, x], i) => {
    g.fillStyle = INK; g.beginPath(); g.arc(x, 80, 6, 0, Math.PI * 2); g.fill();
    arcs(g, x, 80, c, i === 3 ? 4 : 3, -0.8 + i * 0.1, 0.8 - i * 0.1); arcs(g, x, 80, c, i === 3 ? 4 : 3, Math.PI - 0.8, Math.PI + 0.8);
  });
}
function drawCheckpoint(g) {
  line(g, [[110, 140], [110, 22]], 4); g.fillStyle = 'rgba(122,10,14,.55)'; g.beginPath(); g.moveTo(112, 24); g.lineTo(190, 42); g.lineTo(112, 66); g.closePath(); g.fill(); g.strokeStyle = INK; g.lineWidth = 2.6; g.stroke();
  line(g, [[212, 84], [232, 106], [270, 54]], 6, RED);
  g.strokeStyle = INK; g.lineWidth = 2.6; g.beginPath(); g.arc(320, 84, 40, -2.4, 1.5); g.stroke(); arrow(g, 326, 124, 306, 124, INK);
}
function drawJournal(g) {
  cap(g, 30, 60, 'Q', 44, true);
  g.save(); g.translate(230, 92); g.rotate(-0.04);
  box(g, -92, -50, 90, 100, 4, 'rgba(255,255,255,.35)'); box(g, 2, -50, 90, 100, 4, 'rgba(255,255,255,.35)');
  for (let i = 0; i < 5; i++) { line(g, [[-80, -30 + i * 16], [-14, -30 + i * 16]], 1.8); line(g, [[14, -30 + i * 16], [80, -30 + i * 16]], 1.8); }
  [-70, -30, 10].forEach((x, i) => box(g, x, -66, 34, 16, 3, i === 2 ? 'rgba(122,10,14,.3)' : null, INK, 2));
  g.restore();
}
function drawKeypad(g) {
  const keys = ['1', '2', '3', '4', '5', '6', '7', '8', '9', '', '0', ''];
  keys.forEach((k, i) => { if (k) cap(g, 120 + (i % 3) * 38, 8 + Math.floor(i / 3) * 37, k, 34, k === '5'); });
  mouse(g, 290, 52, 'L'); arrow(g, 280, 74, 244, 52);
}

function drawCameras(g) {
  line(g, [[16, 10], [16, 150]], 4);   // the wall
  for (let y = 26; y < 150; y += 22) line(g, [[16, y], [6, y + 10]], 1.6);
  line(g, [[16, 56], [48, 56]], 3.4);
  g.save(); g.translate(84, 64); g.rotate(0.2);
  box(g, -34, -18, 68, 36, 6, 'rgba(255,255,255,.35)'); box(g, 34, -12, 14, 24, 3);
  g.restore();
  g.fillStyle = '#ff2a3a'; g.beginPath(); g.arc(70, 54, 4.5, 0, Math.PI * 2); g.fill(); g.strokeStyle = INK; g.lineWidth = 1.6; g.stroke();   // its red LED
  line(g, [[134, 70], [200, 42]], 1.8, INK, [4, 6]); line(g, [[134, 82], [200, 120]], 1.8, INK, [4, 6]);
  box(g, 212, 14, 176, 118, 8, 'rgba(255,255,255,.3)'); box(g, 222, 24, 156, 90, 4, 'rgba(23,19,15,.16)', INK, 2);   // the monitor
  line(g, [[300, 132], [304, 148]], 3); line(g, [[272, 148], [332, 148]], 3);
  g.strokeStyle = INK; g.lineWidth = 3; g.beginPath(); g.arc(274, 60, 6, 0, Math.PI * 2); g.stroke();   // the hunched creature, hands at its ears
  line(g, [[274, 66], [284, 84], [296, 104]], 3); line(g, [[284, 84], [276, 104], [270, 112]], 3); line(g, [[278, 70], [268, 58]], 2.6);
  box(g, 322, 30, 48, 16, 3, 'rgba(122,10,14,.6)', RED, 2); line(g, [[330, 38], [362, 38]], 2.4);   // the MOTION tag
  arrow(g, 352, 62, 312, 90);
}

function drawLure(g) {   // monitor, the button, the speaker's ripples, a run to the door
  box(g, 10, 14, 76, 56, 5, 'rgba(255,255,255,.3)'); box(g, 16, 20, 64, 40, 3, 'rgba(23,19,15,.16)', INK, 1.6); line(g, [[48, 70], [48, 82]], 3); line(g, [[32, 82], [64, 82]], 3);
  g.strokeStyle = INK; g.lineWidth = 2.2; g.beginPath(); g.arc(34, 34, 4, 0, Math.PI * 2); g.stroke(); line(g, [[34, 38], [38, 52]], 2.2);   // him, on the monitor
  box(g, 22, 104, 70, 38, 6, 'rgba(255,255,255,.3)'); g.fillStyle = 'rgba(122,10,14,.7)'; g.beginPath(); g.arc(57, 112, 15, 0, Math.PI * 2); g.fill(); g.strokeStyle = INK; g.lineWidth = 2.6; g.stroke();
  cap(g, 112, 108, 'E', 36, true);
  line(g, [[196, 56], [226, 40], [226, 92], [196, 76], [196, 56]], 2.6);   // the horn
  arcs(g, 232, 66, '#dfe7ef', 3, -0.9, 0.9);
  arrow(g, 160, 66, 192, 66, INK);
  box(g, 336, 40, 50, 92, 3, 'rgba(255,255,255,.35)'); line(g, [[348, 132], [348, 50]], 1.8); g.fillStyle = INK; g.beginPath(); g.arc(376, 88, 2.4, 0, Math.PI * 2); g.fill();   // the blast door
  g.strokeStyle = INK; g.lineWidth = 2.6; g.beginPath(); g.arc(262, 98, 6, 0, Math.PI * 2); g.stroke();   // Maya, running
  line(g, [[262, 104], [270, 122]], 3); line(g, [[270, 122], [258, 140]], 3); line(g, [[270, 122], [284, 134]], 3); line(g, [[264, 110], [280, 106]], 2.6);
  arrow(g, 290, 112, 318, 104, RED, [5, 6]);
  g.strokeStyle = INK; g.lineWidth = 2.2; g.beginPath(); g.arc(314, 76, 9, 0, Math.PI * 2); g.stroke(); line(g, [[305, 76], [323, 76]], 2); line(g, [[314, 67], [314, 85]], 2);   // the wheel, left of the door
}

function drawCrawl(g) {   // a duct seen from inside: the floor grate, something under it
  box(g, 70, 14, 260, 124, 6, 'rgba(255,255,255,.22)'); box(g, 118, 40, 164, 72, 4, 'rgba(23,19,15,.14)', INK, 2.2);
  for (const [a, b] of [[[70, 14], [118, 40]], [[330, 14], [282, 40]], [[70, 138], [118, 112]], [[330, 138], [282, 112]]]) line(g, [a, b], 2);
  for (let i = 0; i < 6; i++) { const y = 118 + i * 3.4, k = i * 0.1; line(g, [[100 - k * 30, y + i * 2.6], [300 + k * 30, y + i * 2.6]], 3.4); }   // the floor grate bars
  g.strokeStyle = INK; g.lineWidth = 2.6; g.beginPath(); g.arc(200, 150, 9, 0, Math.PI * 2); g.stroke();
  line(g, [[191, 150], [200, 160], [209, 150]], 2.4);   // its wide jaw, looking up
  arrow(g, 200, 96, 200, 36, RED);
  line(g, [[150, 92], [186, 92]], 2.4); line(g, [[214, 92], [250, 92]], 2.4); line(g, [[240, 86], [252, 92], [240, 98]], 2.4);   // arms reaching, palms down
}

/* ---------- the card on screen ---------- */
// o = {t, seen: Set, enabled(), safe()}. A card is queued, then shown at the next safe moment (the game is paused while it is open).
export function makeCards(el, o) {
  const title = el.querySelector('h2'), cv = el.querySelector('canvas'), box_ = el.querySelector('.lines');
  const q = [], order = id => CARDS.findIndex(c => c.id === id);
  let cur = null;
  function show(id, again) {
    const c = CARDS[order(id)];
    if (!c) return;
    if (!again) o.seen.add(id);
    cur = id;
    title.dataset.t = `card_${id}_title`; title.textContent = o.t(title.dataset.t);
    box_.replaceChildren(...Array.from({ length: c.lines }, (_, i) => {
      const d = document.createElement('div'); d.dataset.t = `card_${id}_${i + 1}`; d.textContent = o.t(d.dataset.t); return d;
    }));
    const g = cv.getContext('2d'); g.clearRect(0, 0, cv.width, cv.height); c.draw(g);
    el.classList.remove('hidden');
  }
  return {
    get isOpen() { return !el.classList.contains('hidden'); },
    get current() { return cur; },
    queue(id) { if (o.enabled() && !o.seen.has(id) && !q.includes(id) && id !== cur) q.push(id); },
    update() { if (q.length && !this.isOpen && o.safe()) { q.sort((a, b) => order(a) - order(b)); show(q.shift()); } },
    show,                       // the journal reads one again
    close() { el.classList.add('hidden'); cur = null; },
    reset() { q.length = 0; o.seen.clear(); this.close(); },
  };
}

// Chapter 2: the BCT is dead (crossed out, flat line), the torch has three settings (F), and UV paint glows.
function drawDark(g) {
  box(g, 28, 40, 120, 90, 10, 'rgba(255,255,255,.3)');
  line(g, [[44, 85], [138, 85]], 3);   // a flat line on the BCT
  line(g, [[34, 46], [142, 124]], 4, RED); line(g, [[142, 46], [34, 124]], 4, RED);
  cap(g, 186, 52, 'F', 44, true);
  for (let i = 0; i < 3; i++) { const x = 248 + i * 40; g.fillStyle = i === 2 ? RED : INK; g.beginPath(); g.arc(x, 74, i === 1 ? 7 : 9, 0, Math.PI * 2); i === 0 ? (g.lineWidth = 2.6, g.strokeStyle = INK, g.stroke()) : g.fill(); }
  arrow(g, 290, 112, 360, 112, RED);
  line(g, [[330, 40], [392, 40]], 3, RED); line(g, [[372, 24], [394, 40], [372, 56]], 3, RED);   // a glowing arrow on a wall
  line(g, [[326, 70], [398, 70]], 2.2, RED, [6, 6]);
}

// the vault (step 20): a struck fork, its pattern on the mercury, the same shape on the marked lock.
function drawForks(g) {
  line(g, [[46, 34], [46, 86], [62, 100], [78, 86], [78, 34]], 3.4); line(g, [[62, 100], [62, 140]], 3.4);   // the fork
  cap(g, 96, 52, 'E', 36);
  const bumps = (cx, cy, r, w) => { g.strokeStyle = INK; g.lineWidth = w; g.beginPath(); for (let i = 0; i <= 80; i++) { const a = i / 80 * Math.PI * 2, k = r * (1 + 0.2 * Math.cos(6 * a)); g[i ? 'lineTo' : 'moveTo'](cx + Math.cos(a) * k, cy + Math.sin(a) * k); } g.stroke(); };
  bumps(190, 104, 34, 2.8); g.strokeStyle = INK; g.lineWidth = 2; g.beginPath(); g.ellipse(190, 104, 52, 46, 0, 0, Math.PI * 2); g.stroke();   // the tray
  g.strokeStyle = INK; g.lineWidth = 4; g.strokeRect(286, 58, 90, 90); bumps(331, 103, 28, 2.8);   // the lock plate
  line(g, [[331, 14], [331, 44]], 3.4, RED); line(g, [[320, 33], [331, 46], [342, 33]], 3.4, RED);   // the arrow: this lock now
  line(g, [[250, 98], [276, 98]], 3); line(g, [[250, 110], [276, 110]], 3);   // "the same"
}

// the Listeners (step 19): blind, they hear the floor. A crawling one with an ear, dust under its hands, crouch, a thrown can.
function drawListeners(g) {
  line(g, [[16, 140], [384, 140]], 1.8, INK, [2, 7]);   // the floor
  g.strokeStyle = INK; g.lineWidth = 3; g.beginPath(); g.ellipse(86, 110, 46, 15, -0.1, 0, Math.PI * 2); g.stroke();   // its low body
  g.beginPath(); g.arc(142, 96, 13, 0, Math.PI * 2); g.stroke();   // the head
  line(g, [[134, 90], [128, 80], [134, 72], [141, 78]], 2.6);   // a big ear
  line(g, [[60, 122], [54, 140]], 3); line(g, [[112, 120], [118, 140]], 3);
  for (const [x, y, r] of [[50, 136, 4], [40, 128, 3], [122, 136, 4], [132, 128, 3]]) { g.fillStyle = INK; g.beginPath(); g.arc(x, y, r, 0, Math.PI * 2); g.fill(); }   // dust puffs where it steps
  cap(g, 214, 28, 'C', 40, true); line(g, [[262, 48], [300, 48]], 3, RED); line(g, [[290, 38], [302, 48], [290, 58]], 3, RED);   // crouch: slow and quiet
  cap(g, 214, 84, 'G', 36); g.setLineDash([2, 8]); g.strokeStyle = INK; g.lineWidth = 2.6; g.beginPath(); g.moveTo(262, 120); g.quadraticCurveTo(310, 40, 366, 118); g.stroke(); g.setLineDash([]);   // a thrown can
  g.fillStyle = INK; g.beginPath(); g.arc(366, 122, 6, 0, Math.PI * 2); g.fill();
}
// the deep maze: a fork, an arrow with Julian's J, and an old arrow in pieces
function drawDeep(g) {
  line(g, [[46, 34], [46, 86], [62, 100], [78, 86], [78, 34]], 3.4); line(g, [[62, 100], [62, 140]], 3.4);
  line(g, [[130, 96], [228, 96]], 4); line(g, [[206, 76], [230, 96], [206, 116]], 4); cap(g, 150, 70, 'J', 34);
  line(g, [[282, 96], [368, 96]], 2.4, RED, [7, 9]); line(g, [[304, 76], [282, 96], [304, 116]], 2.4, RED, [7, 9]);
}
