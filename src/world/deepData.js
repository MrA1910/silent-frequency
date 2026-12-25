// The deep maze as data (no three.js, no DOM: test/deep.mjs checks it). The walls come from docs/maze_E2.txt exactly
// (# wall, . floor, S start, E exit, F fork rooms). What a run varies, from one seed: which fork is in which F room, a few blocked
// links (never cutting anything off) and with them Julian's arrows. One cell = 3 m, x east, y south (= world z).
import { FORKS } from './forkData.js';

export const CELL = 3;
export const DIRS = { N: [0, -1], E: [1, 0], S: [0, 1], W: [-1, 0] };
export const BLOCKS = 5;                               // links closed per run
export const ARROWS = { normal: 24, hard: 12 }, OLD = { normal: 4, hard: 6 };

export const key = c => c[0] + ',' + c[1];
export const centre = (x, y) => ({ x: x * CELL + CELL / 2, z: y * CELL + CELL / 2 });

export function random(seed) {   // mulberry32
  let a = seed >>> 0;
  return () => { a = (a + 0x6d2b79f5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
}
const shuffle = (list, rnd) => { const a = list.slice(); for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(rnd() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };

export function makeDeep(text) {
  const rows = text.split(/\r?\n/).filter(Boolean), H = rows.length, W = rows[0].length;
  const open = (x, y) => !!rows[y] && x >= 0 && x < W && rows[y][x] !== '#';
  const cells = [], rooms = [];
  let start, exit;
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
    if (!open(x, y)) continue;
    cells.push([x, y]);
    if (rows[y][x] === 'S') start = [x, y]; else if (rows[y][x] === 'E') exit = [x, y]; else if (rows[y][x] === 'F') rooms.push([x, y]);
  }
  const neighbours = (c, blocked) => Object.entries(DIRS).filter(([, d]) => open(c[0] + d[0], c[1] + d[1]) && !blocked?.has(key([c[0] + d[0], c[1] + d[1]])))
    .map(([dir, d]) => ({ dir, cell: [c[0] + d[0], c[1] + d[1]] }));
  const walls = c => Object.keys(DIRS).filter(k => !open(c[0] + DIRS[k][0], c[1] + DIRS[k][1]));

  // breadth first from a cell: key -> {d, from}
  function flood(from, blocked) {
    const seen = new Map([[key(from), { d: 0, cell: from, from: null }]]), q = [from];
    for (let i = 0; i < q.length; i++) for (const n of neighbours(q[i], blocked)) {
      const k = key(n.cell);
      if (!seen.has(k)) { seen.set(k, { d: seen.get(key(q[i])).d + 1, cell: n.cell, from: q[i] }); q.push(n.cell); }
    }
    return seen;
  }
  function route(from, to, blocked) {
    const f = flood(from, blocked), out = [];
    for (let c = f.has(key(to)) ? to : null; c; c = f.get(key(c)).from) out.unshift(c);
    return out.length ? out : null;
  }

  // the cells that are not part of any dead end: a branch here leads somewhere and back
  const core = new Set(cells.map(key));
  for (let again = true; again;) {
    again = false;
    for (const c of cells) if (core.has(key(c)) && neighbours(c).filter(n => core.has(key(n.cell))).length < 2) { core.delete(key(c)); again = true; }
  }

  // five landmarks and four look-alike junctions: T junctions (one wall to stand things against), spread as far apart as they go
  const tees = cells.filter(c => walls(c).length === 1 && !rooms.some(r => Math.abs(r[0] - c[0]) + Math.abs(r[1] - c[1]) < 5));
  const spots = [], fields = [start, exit, ...rooms].map(c => flood(c));
  while (spots.length < 9) {
    const away = c => Math.min(...fields.map(f => f.get(key(c)).d));
    const best = tees.reduce((a, b) => away(b) > away(a) ? b : a);
    spots.push(best); fields.push(flood(best));
  }
  const landmarks = ['rack', 'tube', 'crates', 'lantern', 'valve'].map((kind, i) => ({ kind, cell: spots[i] }));
  const lookalikes = spots.slice(5);

  function deal(seed, hard = false) {
    const rnd = random(seed);
    const forks = shuffle(FORKS.map(f => f.id), rnd);   // forks[i] is in rooms[i]

    const keep = new Set([start, exit, ...rooms, ...spots].map(key));
    const near = c => [start, exit, ...rooms].some(r => Math.abs(r[0] - c[0]) + Math.abs(r[1] - c[1]) < 4);
    const blocked = new Set();
    for (const c of shuffle(cells.filter(c => neighbours(c).length === 2 && core.has(key(c)) && !keep.has(key(c)) && !near(c)), rnd)) {
      if (blocked.size >= BLOCKS) break;
      blocked.add(key(c));
      if (flood(start, blocked).size !== cells.length - blocked.size) blocked.delete(key(c));   // it cut something off
    }
    return { seed, forks, blocked, marks: marks(blocked, hard) };
  }

  // Julian's paint. Real arrows carry his J and lie along the ways from the door to the three rooms and on to the vault.
  // A few old ones (flaking, no J) point into side ways; never into a dead end.
  function marks(blocked, hard) {
    const level = hard ? 'hard' : 'normal', near = (list, c, d) => list.some(m => Math.abs(m.cell[0] - c[0]) + Math.abs(m.cell[1] - c[1]) < d);
    const [a, b, far] = [...rooms].sort((p, q) => p[0] - q[0]);   // west, middle, east
    const ways = [[start, a], [a, b], [b, exit], [start, far]].map(([p, q]) => route(p, q, blocked));
    const onWay = new Set(ways.flat().map(key));
    // every place on a way where an arrow can hang: a wall of the cell that runs the way the arrow points
    const places = [];
    for (const way of ways) for (let i = 1; i < way.length - 1; i++) {
      const cell = way[i], out = Object.keys(DIRS).find(k => DIRS[k][0] === way[i + 1][0] - cell[0] && DIRS[k][1] === way[i + 1][1] - cell[1]);
      const wall = walls(cell).find(w => DIRS[w][0] * DIRS[out][0] + DIRS[w][1] * DIRS[out][1] === 0);
      const turn = neighbours(cell, blocked).length > 2 || cell[0] - way[i - 1][0] !== DIRS[out][0] || cell[1] - way[i - 1][1] !== DIRS[out][1];
      if (wall && turn) places.push({ cell, wall, dir: out, kind: 'jarrow' });
    }
    // as far apart as still gives the wanted number
    let real = [];
    for (let gap = 16; gap >= 2 && real.length < ARROWS[level]; gap--) {
      real = [];
      for (const p of places) if (real.length < ARROWS[level] && !near(real, p.cell, gap)) real.push(p);
    }
    const old = [];
    for (const c of shuffle(cells.filter(c => onWay.has(key(c))), random(blocked.size + [...blocked].join().length))) {
      if (old.length >= OLD[level]) break;
      if (near(real, c, 2) || near(old, c, 4)) continue;
      for (const n of neighbours(c, blocked)) {
        const wall = walls(c).find(w => DIRS[w][0] * DIRS[n.dir][0] + DIRS[w][1] * DIRS[n.dir][1] === 0);
        if (wall && !onWay.has(key(n.cell)) && core.has(key(n.cell))) { old.push({ cell: c, wall, dir: n.dir, kind: 'old' }); break; }
      }
    }
    return [...real, ...old, { cell: exit, wall: walls(exit).find(w => w !== 'N') || 'N', dir: 'N', kind: 'ily' }];
  }

  return { W, H, open, cells, start, exit, rooms, neighbours, walls, flood, route, core, landmarks, lookalikes, deal };
}
