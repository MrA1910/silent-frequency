// The Anechoic Chamber as data (no three.js, no DOM: test/maze.mjs checks it). One cell = 3 m. x grows east, y grows south (= world z).
// A snake of five long corridors (columns x = 1, 5, 9, 13, 17) with a 3x3 room in the middle and a few stubs of 1-2 cells.
export const CELL = 3, W = 19, H = 15;
const grid = Array.from({ length: H }, () => Array(W).fill(false));
const carve = (x1, y1, x2, y2) => { for (let y = y1; y <= y2; y++) for (let x = x1; x <= x2; x++) grid[y][x] = true; };

carve(1, 13, 1, 13);                         // the lift cage
carve(1, 2, 1, 12); carve(1, 2, 5, 2); carve(5, 2, 5, 12); carve(5, 12, 9, 12); carve(9, 2, 9, 12);
carve(9, 2, 13, 2); carve(13, 2, 13, 12); carve(13, 12, 17, 12); carve(17, 1, 17, 12);   // the way (17, 1) is the cell in front of the vault door
carve(8, 6, 10, 8);                          // the room in the middle (a rack stands in its centre)
const STUBS = [[[2, 9], [2, 9]], [[2, 5], [3, 5]], [[4, 7], [4, 7]], [[6, 4], [7, 4]], [[12, 9], [12, 9]], [[14, 5], [15, 5]], [[16, 8], [16, 8]]];
for (const [a, b] of STUBS) carve(a[0], a[1], b[0], b[1]);

export const DIRS = { N: [0, -1], E: [1, 0], S: [0, 1], W: [-1, 0] };
export const OPP = { N: 'S', S: 'N', E: 'W', W: 'E' };
export const LEFT = { N: 'W', W: 'S', S: 'E', E: 'N' }, RIGHT = { N: 'E', E: 'S', S: 'W', W: 'N' };
export const open = (x, y) => !!grid[y]?.[x];
export const cells = () => { const out = []; for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) if (grid[y][x]) out.push([x, y]); return out; };
export const centre = (x, y) => ({ x: x * CELL + CELL / 2, z: y * CELL + CELL / 2 });
export const dirOf = (a, b) => Object.keys(DIRS).find(k => DIRS[k][0] === b[0] - a[0] && DIRS[k][1] === b[1] - a[1]);
export const neighbours = (x, y) => Object.entries(DIRS).filter(([, d]) => open(x + d[0], y + d[1])).map(([k, d]) => ({ dir: k, cell: [x + d[0], y + d[1]] }));
// the wall faces: each open cell side that has a closed cell (or the edge) behind it
export const faces = () => cells().flatMap(([x, y]) => Object.keys(DIRS).filter(k => !open(x + DIRS[k][0], y + DIRS[k][1])).map(dir => ({ cell: [x, y], dir })));

export const START = [1, 12], LIFT = [1, 13], EXIT = [17, 1], MID = [9, 11];
export const ROOM = { x0: 8, y0: 6, x1: 10, y1: 8 }, RACK = [9, 7];

export function solve(from = START, to = EXIT) {   // breadth first
  const key = c => c[0] + ',' + c[1], prev = new Map([[key(from), null]]), q = [from];
  while (q.length) {
    const c = q.shift();
    if (key(c) === key(to)) { const out = []; for (let k = c; k; k = prev.get(key(k))) out.unshift(k); return out; }
    for (const n of neighbours(...c)) if (!prev.has(key(n.cell))) { prev.set(key(n.cell), c); q.push(n.cell); }
  }
  return null;
}
export const PATH = solve();
export const pathIndex = (x, y) => PATH.findIndex(c => c[0] === x && c[1] === y);

// Dead ends: each side branch, as the number of cells from the last cell of the branch back to the way (the room counts as no branch).
export function deadEnds() {
  const onPath = new Set(PATH.map(c => c.join(',')));
  const out = [];
  for (const [x, y] of cells()) {
    if (onPath.has(x + ',' + y) || (x === LIFT[0] && y === LIFT[1])) continue;
    if (neighbours(x, y).length !== 1) continue;
    let len = 1, prev = [x, y], cur = neighbours(x, y)[0].cell;
    while (!onPath.has(cur.join(','))) { len++; const nx = neighbours(...cur).find(n => n.cell.join() !== prev.join()); prev = cur; cur = nx.cell; }
    out.push({ at: [x, y], len });
  }
  return out;
}

// Julian's paint. Each mark hangs on a wall of `cell` (the side `wall` must be closed), kind: arrow (points `dir`), x, palm, ily, jarrow.
// need = it is part of the way (the player cannot get on without finding it). i = index of the nearest path cell.
export function makeMarks() {
  const marks = [], P = PATH, closed = (c, d) => !open(c[0] + DIRS[d][0], c[1] + DIRS[d][1]);
  const add = (cell, wall, kind, dir, need) => { if (closed(cell, wall)) marks.push({ cell, wall, kind, dir, need, i: pathIndex(...cell) }); };
  const turns = new Set();
  for (let i = 1; i < P.length - 1; i++) {
    const din = dirOf(P[i - 1], P[i]), dout = dirOf(P[i], P[i + 1]);
    if (din !== dout) { add(P[i], din, 'arrow', dout, true); turns.add(i); }   // on the wall straight ahead, pointing the new way
  }
  // along a straight run: an arrow on the right (or left) wall every 3-4 cells, and always one in the first cell
  let last = -9;
  for (let i = 0; i < P.length - 1; i++) {
    if (turns.has(i)) { last = i; continue; }
    if (i !== 0 && (i - last < 3 || turns.has(i + 1))) continue;
    const d = dirOf(P[i], P[i + 1]), w = [RIGHT[d], LEFT[d]].find(k => closed(P[i], k));
    if (w) { add(P[i], w, i === 0 ? 'jarrow' : 'arrow', d, true); last = i; }
  }
  // the last cell before the vault: Julian's "I love you" sign, on the wall beside the door
  add(EXIT, 'W', 'ily', 'N', false);
  // warnings on the end wall of each stub
  for (const e of deadEnds()) {
    const n = neighbours(...e.at)[0], back = n.dir, wall = OPP[back];
    add(e.at, wall, 'x', wall, false);
  }
  // an open palm (ASL: wait / stop) where something happens
  add([5, 8], 'W', 'palm', 'S', false); add([9, 10], 'E', 'palm', 'N', false);
  return marks;
}
export const MARKS = makeMarks();

// Things the player can see in white light, by zone, so she knows where she is (cell, kind).
export const LANDMARKS = [
  { id: 'lantern_orange', cell: [1, 9], kind: 'lantern', color: 0xffa24a },
  { id: 'cable_red', cell: [1, 3], kind: 'cable', to: [1, 11] },
  { id: 'tube_broken', cell: [5, 6], kind: 'tube' },
  { id: 'rack_fallen', cell: [5, 11], kind: 'rack' },
  { id: 'lantern_cyan', cell: [7, 12], kind: 'lantern', color: 0x6fd8ff },
  { id: 'room_rack', cell: RACK, kind: 'rack' },
  { id: 'lantern_green', cell: [9, 4], kind: 'lantern', color: 0x6dff9a },
  { id: 'tape_yellow', cell: [14, 5], kind: 'tape' },
  { id: 'crates', cell: [13, 8], kind: 'crates' },
  { id: 'lantern_violet', cell: [17, 6], kind: 'lantern', color: 0xb98bff },
];
// the three small scares (visual only): dust from the ceiling, a wedge panel that slides out, a wedge that sways until it is looked at
export const SCARES = { dust: [1, 6], wedge: { cell: [5, 8], wall: 'E' }, sway: [9, 5] };
