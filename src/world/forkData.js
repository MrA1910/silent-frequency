// The three tuning forks and the pattern each one makes on the mercury (no three.js, no DOM: test/forks.mjs checks it and the puzzle).
// ONE source of truth: Julian's drawings in the camp (world/camp.js) and the cymatics puzzle (step 20) both read this file, so they always match.
// A pattern is `rings` closed curves, each bent into `lobes` bumps (a Chladni-like figure). Bigger fork = lower note = fewer bumps.
export const FORKS = [
  { id: 'big',   tag: 'A', hz: 128, lobes: 4, rings: 1 },
  { id: 'mid',   tag: 'B', hz: 256, lobes: 6, rings: 2 },
  { id: 'small', tag: 'C', hz: 512, lobes: 8, rings: 3 },
];

// The curves of a pattern, in a unit circle: an array of rings, each an array of [x, y].
export function patternRings(p, steps = 96) {
  const out = [];
  for (let k = 0; k < p.rings; k++) {
    const r0 = (k + 1) / (p.rings + 0.4), ring = [];
    for (let i = 0; i <= steps; i++) {
      const a = (i / steps) * Math.PI * 2, r = r0 * (1 + 0.2 * Math.cos(p.lobes * a));
      ring.push([Math.cos(a) * r * 0.92, Math.sin(a) * r * 0.92]);
    }
    out.push(ring);
  }
  return out;
}
