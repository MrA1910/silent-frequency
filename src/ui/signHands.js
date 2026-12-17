// Stylised 2D hands for signed captions (CLAUDE.md §9). Shapes move and tremble.
const hash = n => { const x = Math.sin(n * 91.7) * 43758.5; return x - Math.floor(x); };
export const ILY = [0, 0, 1, 1, 0];   // thumb, index, middle, ring, little

// curls: 0 = straight .. 1 = folded. side 1 puts the thumb on the left, -1 on the right.
export function drawHand(g, x, y, s, angle, curls, side = 1, skin = '#c99c80') {
  g.save(); g.translate(x, y); g.rotate(angle); g.scale(s, s);
  g.lineCap = 'round';
  const bone = (x0, y0, x1, y1, w) => {
    for (const [col, lw] of [['#3a2a22', w + 2.5], [skin, w]]) {
      g.strokeStyle = col; g.lineWidth = lw; g.beginPath(); g.moveTo(x0, y0); g.lineTo(x1, y1); g.stroke();
    }
  };
  bone(-side * 11, 4, -side * (12 + 16 * (1 - curls[0])), -2 - 12 * (1 - curls[0]), 8);
  for (let i = 0; i < 4; i++) {
    const fx = side * (-9 + i * 6), len = [22, 25, 23, 18][i] * (1 - curls[i + 1] * 0.75);
    bone(fx, -8, fx * 1.25, -8 - len, 6.5);
  }
  bone(0, 26, 0, 12, 15);   // wrist
  g.fillStyle = skin; g.beginPath(); g.ellipse(0, 1, 13, 14, 0, 0, 7); g.fill();
  g.restore();
}

// Two hands changing shape a few times a second. shake = trembling strength; ily = the "I love you" shape.
export function signingHands(g, cx, cy, spread, s, time, { shake = 0, ily = false, skin } = {}) {
  const beat = Math.floor(time * 2.4);
  for (const side of [1, -1]) {
    if (ily && side === -1) continue;
    const curls = ily ? ILY : [0, 1, 2, 3, 4].map(i => (hash(beat * 5 + i + side * 13) > 0.55 ? 0.9 : 0.05));
    if (curls[2] < 0.5 && curls[1] > 0.5 && curls[3] > 0.5) curls[1] = 0.05;   // random shapes must never spell a middle finger
    const j = () => Math.sin(time * 37 + side * 3) * shake + Math.sin(time * 23 + side) * shake * 0.6;
    const x = ily ? cx : cx - side * spread + Math.sin(time * 3.1 + side) * 7 * s + j();
    const y = ily ? cy : cy + Math.cos(time * 4.3 + side * 2) * 6 * s + j();
    drawHand(g, x, y, s, ily ? 0 : side * 0.25 + Math.sin(time * 2.2 + side) * 0.35, curls, side, skin);
  }
}

export function drawCaptionHands(g, time, opts) {
  g.clearRect(0, 0, g.canvas.width, g.canvas.height);
  signingHands(g, 60, 54, 28, 0.95, time, opts);
}
