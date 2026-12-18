// Duct geometry and beats, pure data (no Three.js) so test/vent.mjs can check them.
export const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
export const C = 0.55, H = 0.85, T = 0.1, D = 3.2, UNDER = 3.2, END_S = 50.05;
export const UP = [[0, 0], [0, -20], [-16, -20], [-16, -29]], LO = [[-16, -35], [-16, -43], [4, -43], [4, -57]];   // cell lines, centre of the duct
export const UPW = UP.map(([i, j]) => [i * C, j * C]), LOW = LO.map(([i, j]) => [i * C, j * C]);
export const polyLen = p => p.slice(1).reduce((a, q, k) => a + Math.hypot(q[0] - p[k][0], q[1] - p[k][1]), 0);
export const UPLEN = polyLen(UPW), CHUTE = 4 * C;   // 24.75 and 2.2 m
export const SLOPE = Math.atan2(D, CHUTE);
// where things happen (metres along the path)
export const G = { look: 14.85, b1: 20.6, b2: 36.0, collapse: 34.4 };
export const GRATES = { up: [[-1, -7], [0, -7], [-1, -6], [0, -6], [-8, -21], [-7, -21], [-8, -20], [-7, -20], [-17, -26], [-16, -26], [-17, -25], [-16, -25]],
  lo: [[-17, -40], [-16, -40], [-17, -39], [-16, -39], [-14, -44], [-13, -44], [-14, -43], [-13, -43], [3, -51], [4, -51], [3, -50], [4, -50]] };
// closest point of a polyline: arc length and distance
export function along(poly, x, z) {
  let best = { s: 0, d: 1e9 }, acc = 0;
  for (let k = 0; k < poly.length - 1; k++) {
    const [ax, az] = poly[k], [bx, bz] = poly[k + 1], dx = bx - ax, dz = bz - az, l = Math.hypot(dx, dz);
    const t = clamp(((x - ax) * dx + (z - az) * dz) / (l * l), 0, 1), d = Math.hypot(x - (ax + dx * t), z - (az + dz * t));
    if (d < best.d) best = { s: acc + t * l, d };
    acc += l;
  }
  return best;
}
// the point at arc length s (before the start or past the end it carries straight on), and the direction there
export function at(poly, s) {
  let acc = 0;
  for (let k = 0; k < poly.length - 1; k++) {
    const [ax, az] = poly[k], [bx, bz] = poly[k + 1], l = Math.hypot(bx - ax, bz - az), ux = (bx - ax) / l, uz = (bz - az) / l;
    if (s <= acc + l || k === poly.length - 2) { const u = s - acc; return { x: ax + ux * u, z: az + uz * u, dx: ux, dz: uz }; }
    acc += l;
  }
}
export const cellsOf = poly => {
  const set = new Set();
  for (let k = 0; k < poly.length - 1; k++) {
    const [a, b] = [poly[k], poly[k + 1]];
    for (let i = Math.min(a[0], b[0]) - 1; i <= Math.max(a[0], b[0]); i++) for (let j = Math.min(a[1], b[1]) - 1; j <= Math.max(a[1], b[1]); j++) set.add(i + ',' + j);
  }
  return set;
};

