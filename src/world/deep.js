// The deep maze: the map in docs/maze_E2.txt (data and what varies per run: deepData.js). Julian's three tuning forks stand in the
// three fork rooms; the vault door at the far end wants all of them. Checkpoints `deep` (the way in) and `fork_r<i>`.
// Built in sectors so that only the ones near her are drawn.
import * as THREE from 'three';
import MAP from '../../docs/maze_E2.txt';
import { ACT2, surface, Batch, rbox, glow, card, FONT } from '../look.js';
import { lamp } from '../systems/guide.js';
import { wedgeMesh, panel, baffle } from './wedges.js';
import { makeDoor } from './door.js';
import { addProp } from './ch2Props.js';
import { paint } from './maze.js';
import { cloudTexture } from './listeners.js';
import { Particles } from '../fx.js';
import { settings } from '../settings.js';
import { createListener } from '../entities/listener.js';
import { makeRoamer, safeCells } from '../entities/roamBrain.js';
import { FORKS } from './forkData.js';
import { makeDeep, CELL, DIRS, key, centre } from './deepData.js';

const D = makeDeep(MAP);
const V3 = (x, y, z) => new THREE.Vector3(x, y, z);
const nrm = d => V3(-DIRS[d][0], 0, -DIRS[d][1]);
const tan = d => V3(-DIRS[d][1] || 0, 0, DIRS[d][0] || 0).normalize();
const yawTo = d => Math.atan2(-DIRS[d][0], -DIRS[d][1]);
const SEC = 5, FAR = 32;                  // sector size in cells; sectors further than FAR metres are not drawn
const COLL_IN = 0.45, COLL_OUT = 0.3;
const SIZE = { big: 1.5, mid: 1.22, small: 0.95 };

export function buildDeep(ctx) {
  const { player, shake } = ctx;
  const group = new THREE.Group();
  const floorMat = surface('metal', { color: 0x4a4e55 }), wallMat = surface('concrete', { color: 0x2c2f35 });
  const steel = surface('metal', { color: 0x5b626a }), crate = surface('rust', { color: 0x6a5a48 }), ply = surface('rust', { color: 0x7a6a56 });
  const red = new THREE.MeshStandardMaterial({ color: 0xa81f2a, roughness: 0.7 }), dark = new THREE.MeshStandardMaterial({ color: 0x14161a, roughness: 0.9 });

  /* ---------- floor, ceiling, walls and foam, by sector ---------- */
  const sectors = new Map();
  const sector = c => {
    const sx = Math.floor(c[0] / SEC), sy = Math.floor(c[1] / SEC), k = sx + ',' + sy;
    if (!sectors.has(k)) sectors.set(k, { group: new THREE.Group(), batch: new Batch(), list: [], x0: sx * SEC * CELL, z0: sy * SEC * CELL });
    return sectors.get(k);
  };
  const colliders = [], box = (x0, z0, x1, z1) => new THREE.Box3(V3(x0, 0, z0), V3(x1, 3, z1));
  // the two doors stand in real walls, which stay bare of foam
  const doorFace = (c, dir) => (key(c) === key(D.exit) && dir === 'N') || (key(c) === key(D.start) && dir === 'S');
  for (const cell of D.cells) {
    const s = sector(cell), c = centre(...cell);
    s.batch.add(new THREE.BoxGeometry(CELL, 0.2, CELL), floorMat, c.x, -0.1, c.z, { ao: 0 });
    s.batch.add(new THREE.BoxGeometry(CELL, 0.2, CELL), wallMat, c.x, 3.1, c.z, { ao: 0 });
    panel(s.list, V3(c.x, 3, c.z), V3(0, -1, 0), V3(1, 0, 0), CELL, CELL, null);
    for (const dir of D.walls(cell)) {
      const d = DIRS[dir], e = CELL / 2, mx = c.x + d[0] * e, mz = c.z + d[1] * e;
      s.batch.add(new THREE.BoxGeometry(d[0] ? 0.2 : CELL, 3.2, d[1] ? 0.2 : CELL), wallMat, mx + d[0] * 0.1, 1.5, mz + d[1] * 0.1, { ao: 0 });
      if (!doorFace(cell, dir)) panel(s.list, V3(mx, 1.5, mz), nrm(dir), tan(dir), CELL, 3, null);
      colliders.push(box(d[0] ? Math.min(mx - d[0] * COLL_IN, mx + d[0] * COLL_OUT) : c.x - e, d[1] ? Math.min(mz - d[1] * COLL_IN, mz + d[1] * COLL_OUT) : c.z - e,
        d[0] ? Math.max(mx - d[0] * COLL_IN, mx + d[0] * COLL_OUT) : c.x + e, d[1] ? Math.max(mz - d[1] * COLL_IN, mz + d[1] * COLL_OUT) : c.z + e));
    }
  }
  for (const s of sectors.values()) { s.batch.build(s.group); s.group.add(wedgeMesh(s.list)); delete s.list; delete s.batch; group.add(s.group); }

  /* ---------- things that stand against a wall: at(cell) gives the spot and the turn ---------- */
  const at = cell => {
    const c = centre(...cell), dir = D.walls(cell)[0], d = DIRS[dir];
    return { x: c.x + d[0] * 0.72, z: c.z + d[1] * 0.72, ry: Math.atan2(-d[0], -d[1]), dir };
  };
  // a box along the wall, in the wall's own frame (u along it, v out from it)
  const put = (b, mat, w, h, dp, p, u, y, v, extra = {}) => b.add(rbox(w, h, dp, 0.015), mat, p.x + Math.cos(p.ry) * u + Math.sin(p.ry) * v, y, p.z - Math.sin(p.ry) * u + Math.cos(p.ry) * v, { ry: p.ry, ao: 0, ...extra });
  const solidProp = (p, w, dp) => { const along = p.dir === 'N' || p.dir === 'S', hx = (along ? w : dp) / 2, hz = (along ? dp : w) / 2; colliders.push(box(p.x - hx, p.z - hz, p.x + hx, p.z + hz)); };

  /* ---------- five landmarks, each one of a kind ---------- */
  const lb = new Batch();
  for (const L of D.landmarks) {
    const p = at(L.cell), c = centre(...L.cell);
    if (L.kind === 'rack') {          // a tall steel rack with one box on it
      for (const u of [-0.75, 0.75]) for (const v of [-0.22, 0.22]) put(lb, steel, 0.06, 2.3, 0.06, p, u, 1.15, v);
      for (const y of [0.3, 0.95, 1.6, 2.25]) put(lb, steel, 1.56, 0.05, 0.5, p, 0, y, 0);
      put(lb, crate, 0.5, 0.34, 0.4, p, 0.2, 1.15, 0); solidProp(p, 1.6, 0.55);
    } else if (L.kind === 'crates') { // a stack of three crates
      put(lb, crate, 0.8, 0.7, 0.6, p, -0.3, 0.35, 0); put(lb, crate, 0.7, 0.6, 0.55, p, 0.5, 0.3, 0); put(lb, crate, 0.65, 0.55, 0.5, p, -0.15, 0.98, 0); solidProp(p, 1.7, 0.6);
    } else if (L.kind === 'valve') {  // a big red valve wheel on a pipe
      put(lb, steel, 2.4, 0.22, 0.22, p, 0, 1.3, -0.1);
      const w = new THREE.Mesh(new THREE.TorusGeometry(0.42, 0.055, 10, 28), red); w.position.set(p.x + Math.sin(p.ry) * 0.14, 1.3, p.z + Math.cos(p.ry) * 0.14); w.rotation.y = p.ry; group.add(w);
      for (const rz of [0, Math.PI / 3, -Math.PI / 3]) { const spoke = new THREE.Mesh(new THREE.BoxGeometry(0.82, 0.05, 0.04), red); spoke.position.copy(w.position); spoke.rotation.set(0, p.ry, rz, 'YXZ'); group.add(spoke); }
    } else if (L.kind === 'tube') {   // a broken strip light hanging by one end
      const t = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.07, 1.7), new THREE.MeshBasicMaterial({ color: 0xcfe8ff })); t.position.set(c.x, 2.7, c.z); t.rotation.x = 0.4; group.add(t);
      const pool = glow(2.4, 2.4, 0xa8d4ff, 0.3); pool.rotation.x = -Math.PI / 2; pool.position.set(c.x, 0.02, c.z); group.add(pool);
    } else lamp(group, p.x, 0, p.z, 0x6dff9a);   // the green lantern
  }
  /* ---------- four look-alike junctions: the same table, chair and tape reel, with one small thing different ---------- */
  D.lookalikes.forEach((cell, i) => {
    const p = at(cell);
    put(lb, steel, 0.9, 0.05, 0.5, p, -0.25, 0.74, 0);
    for (const u of [-0.66, 0.16]) for (const v of [-0.2, 0.2]) put(lb, steel, 0.05, 0.72, 0.05, p, u, 0.36, v);
    if (i === 1) { put(lb, red, 0.42, 0.06, 0.42, p, 0.6, 0.22, 0, { rz: Math.PI / 2 }); put(lb, red, 0.42, 0.42, 0.06, p, 0.8, 0.05, 0, { rx: Math.PI / 2 }); }   // the chair on its side
    else { put(lb, red, 0.42, 0.06, 0.42, p, 0.6, 0.46, 0); put(lb, red, 0.42, 0.45, 0.05, p, 0.6, 0.72, -0.19); for (const u of [0.43, 0.77]) for (const v of [-0.17, 0.17]) put(lb, dark, 0.04, 0.44, 0.04, p, u, 0.22, v); }
    const reels = i === 2 ? [-0.45, -0.05] : i === 3 ? [] : [-0.25];
    for (const u of reels) put(lb, dark, 0.24, 0.05, 0.24, p, u, 0.79, 0);
    if (i === 3) put(lb, dark, 0.08, 0.28, 0.08, p, -0.25, 0.9, 0);   // a bottle instead of the reel
    solidProp(p, 1.8, 0.55);
    lamp(group, p.x + Math.cos(p.ry) * -0.55, 0.76, p.z - Math.sin(p.ry) * -0.55, 0x6a7a90);
  });
  lb.build(group);

  /* ---------- the fork rooms: a stand with a fork on it ---------- */
  const fb = new Batch();
  const stands = D.rooms.map((cell, i) => {
    const c = centre(...cell);
    fb.add(rbox(0.55, 0.8, 0.55, 0.02), crate, c.x, 0.4, c.z, { ao: 0 });
    colliders.push(box(c.x - 0.3, c.z - 0.3, c.x + 0.3, c.z + 0.3));
    const pool = glow(3.4, 3.4, 0xffa24a, 0.18); pool.rotation.x = -Math.PI / 2; pool.position.set(c.x, 0.02, c.z); group.add(pool);
    lamp(group, c.x + 0.6, 0, c.z + 0.6, 0xffa24a);
    const holder = new THREE.Group(); holder.position.set(c.x, 0.8, c.z); group.add(holder);
    const forks = Object.fromEntries(FORKS.map(f => {
      const one = new THREE.Group(); holder.add(one);
      const prop = addProp(one, 'TuningFork', new THREE.Mesh(rbox(0.06, 0.45, 0.02, 0.005), steel).translateY(0.24));
      prop.position.set(0, 0, 0); prop.scale.setScalar(SIZE[f.id]);
      const tag = card(64, 64, g => { g.fillStyle = '#cfc2a0'; g.fillRect(0, 0, 64, 64); g.fillStyle = '#1d1a14'; g.font = '800 44px ' + FONT; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(f.tag, 32, 34); });
      tag.paint();
      const label = new THREE.Mesh(new THREE.PlaneGeometry(0.16, 0.16), new THREE.MeshBasicMaterial({ map: tag.tex, color: 0x9a9a9a, side: THREE.DoubleSide }));
      label.position.set(0, -0.2, 0.29); one.add(label);
      return [f.id, one];
    }));
    return { cell, c, i, forks, holder };
  });
  fb.build(group);

  /* ---------- doors: the way in behind her, the vault at E ---------- */
  const sc = centre(...D.start), ec = centre(...D.exit);
  const back = makeDoor(group, sc.x, sc.z + CELL / 2 - 0.01, Math.PI), door = makeDoor(group, ec.x, ec.z - CELL / 2 + 0.01);

  const taken = id => ctx.flags.has('fork_' + id), count = () => FORKS.filter(f => taken(f.id)).length;
  const objective = () => ctx.objective('obj_deep_' + count());
  let deal = null;
  const forkIn = s => deal.forks[s.i];
  const items = [{ pos: V3(ec.x, 1.3, ec.z - 0.3), radius: 3.2, cone: 60, icon: 'hand', promptKey: 'p_maze_door', enabled: () => true,
    use() { if (count() < 3) return ctx.say('deep_need_forks', 4); leaving = true; door.open(); ctx.goto('forks'); } }];
  for (const s of stands) items.push({ pos: V3(s.c.x, 1.1, s.c.z), radius: 2.4, cone: 35, icon: 'hand', promptKey: 'p_take_fork', enabled: () => !!deal && !taken(forkIn(s)),
    use() {
      ctx.flags.add('fork_' + forkIn(s)); s.holder.visible = false; ctx.hands.play('reach', 0.4);
      ctx.say('deep_fork_' + count(), 5); objective();
      ctx.checkpoint('fork_r' + s.i);
      if (count() === 1) ctx.after(5.2, () => ctx.tutorial('tut_fork_ring', 5, true));
    } });

  /* ---------- safe mats: they never step on one (every dead end) ---------- */
  const safe = safeCells(D);
  { const t = card(128, 128, g => {
      g.fillStyle = '#16403c'; g.fillRect(0, 0, 128, 128); g.strokeStyle = '#b9d8d0'; g.lineWidth = 7; g.strokeRect(8, 8, 112, 112);
      g.lineWidth = 3; g.setLineDash([10, 8]); g.strokeRect(22, 22, 84, 84); });
    t.paint();
    const mat = new THREE.MeshBasicMaterial({ map: t.tex, color: 0x6e6e6e }), geo = new THREE.BoxGeometry(2, 0.05, 2);
    for (const cell of D.cells) if (safe.has(key(cell))) { const c = centre(...cell), m = new THREE.Mesh(geo, mat); m.position.set(c.x, 0.025, c.z); sector(cell).group.add(m); } }

  /* ---------- hanging foam at some corners: it sways when one is near ---------- */
  const swayers = [];
  { const wire = new THREE.MeshBasicMaterial({ color: 0x20232a }), geo = new THREE.CylinderGeometry(0.008, 0.008, 0.6, 5);
    D.cells.filter(c => D.neighbours(c).length > 2).filter((_, i) => i % 3 === 0).forEach(cell => {
      const c = centre(...cell), g = new THREE.Group(), bob = new THREE.Group(), wr = new THREE.Mesh(geo, wire);
      wr.position.y = -0.3; bob.position.y = -0.55; bob.add(baffle()); g.add(wr, bob); g.position.set(c.x + 0.7, 3, c.z - 0.6); sector(cell).group.add(g);
      swayers.push({ bob, x: c.x, z: c.z, ph: c.x * 3 + c.z, amp: 0 });
    }); }

  /* ---------- her own chalk (X): a ring on a wall, an arrow on the floor the way she faces. Only the UV beam shows it.
     Each mark is a flag `chalk:x:y:z:turn` (turn = 'f<yaw>' on the floor, or the wall's letter), so checkpoints keep it. ---------- */
  const CHALKS = 60;
  const chalkTex = floor => {
    const t = card(128, 128, g => {
      g.strokeStyle = '#fff'; g.lineCap = 'round'; let n = 1;
      const rnd = () => (n = (n * 16807) % 2147483647) / 2147483647;
      const stroke = pts => { for (let k = 0; k < 5; k++) { g.lineWidth = 2 + rnd() * 3; g.globalAlpha = 0.4 + rnd() * 0.5; g.setLineDash([3 + rnd() * 14, 2 + rnd() * 5]); g.beginPath(); pts.forEach(([x, y], i) => g[i ? 'lineTo' : 'moveTo'](x + rnd() * 6 - 3, y + rnd() * 6 - 3)); g.stroke(); } };
      if (floor) { stroke([[64, 112], [64, 20]]); stroke([[36, 50], [64, 18], [92, 50]]); }
      else stroke(Array.from({ length: 17 }, (_, i) => [64 + Math.cos(i / 16 * Math.PI * 2) * 44, 64 + Math.sin(i / 16 * Math.PI * 2) * 44]));
    });
    t.paint();
    return t.tex;
  };
  const chalkGeo = new THREE.PlaneGeometry(0.6, 0.6), floorTex = chalkTex(true), wallTex = chalkTex(false);
  const pool = Array.from({ length: CHALKS }, () => {
    const mesh = new THREE.Mesh(chalkGeo, new THREE.MeshBasicMaterial({ map: wallTex, color: 0xd8ff9a, transparent: true, opacity: 0, depthWrite: false }));
    mesh.visible = false; mesh.userData.noAO = true; group.add(mesh);
    return { flag: null, mesh, mat: mesh.material, n: V3(0, 1, 0), p: mesh.position, glow: 0, max: 0.9 };
  });
  let mine = { seed: 0, list: [] };   // kept through a death too: what she drew since the checkpoint is still there
  function showChalk() {
    pool.forEach((k, i) => {
      k.flag = mine.list[i] || null; k.glow = 0; k.mesh.visible = false;
      if (!k.flag) return;
      const [, x, y, z, turn] = k.flag.split(':'), floor = turn[0] === 'f';
      k.p.set(+x, +y, +z); k.mat.map = floor ? floorTex : wallTex; k.mat.needsUpdate = true;
      if (floor) { k.n.set(0, 1, 0); k.mesh.rotation.set(-Math.PI / 2, +turn.slice(1), 0, 'YXZ'); }
      else { k.n.copy(nrm(turn)); k.mesh.rotation.set(0, Math.atan2(k.n.x, k.n.z), 0); }
    });
  }
  // where X puts it: looking down, the floor; else the wall ahead. Within 2.5 m.
  const aim = V3(0, 0, 0);
  function chalk() {
    player.forward(aim);
    const e = player.camera.position, flat = Math.hypot(aim.x, aim.z) || 1e-3, dx = aim.x / flat, dz = aim.z / flat;
    const cellOpen = (x, z) => { const c = [Math.floor(x / CELL), Math.floor(z / CELL)]; return D.open(...c) && !deal.blocked.has(key(c)); };
    let at = null;
    if (aim.y < -0.45) {
      const t = e.y / -aim.y, x = e.x + aim.x * t, z = e.z + aim.z * t;
      if (t * flat <= 2.5 && cellOpen(x, z)) at = [x, 0.07, z, 'f' + player.yaw.toFixed(2)];
    } else for (let t = 0.05; t <= 2.5; t += 0.05) {
      const x = e.x + dx * t, z = e.z + dz * t;
      if (cellOpen(x, z)) continue;
      // the face it crossed: back off to the last open point and see which side changes cell
      const bx = x - dx * 0.05, bz = z - dz * 0.05, side = Math.floor(x / CELL) !== Math.floor(bx / CELL) ? (dx > 0 ? 'E' : 'W') : (dz > 0 ? 'S' : 'N');
      const c = centre(Math.floor(bx / CELL), Math.floor(bz / CELL)), d = DIRS[side], off = CELL / 2 - 0.47;
      const h = THREE.MathUtils.clamp(e.y + aim.y / flat * t, 0.6, 2.2);
      at = [d[0] ? c.x + d[0] * off : THREE.MathUtils.clamp(bx, c.x - 0.9, c.x + 0.9), h, d[1] ? c.z + d[1] * off : THREE.MathUtils.clamp(bz, c.z - 0.9, c.z + 0.9), side];
      break;
    }
    if (!at) return;
    ctx.hands.play('tap', 0.35);
    const old = mine.list.findIndex(f => { const [, x, y, z] = f.split(':'); return Math.hypot(x - at[0], y - at[1], z - at[2]) < 0.6; });
    if (old >= 0) ctx.flags.delete(mine.list.splice(old, 1)[0]);   // X on a mark rubs it out
    else {
      const flag = 'chalk:' + at.map(v => typeof v === 'number' ? v.toFixed(2) : v).join(':');
      mine.list.push(flag); ctx.flags.add(flag);
      if (mine.list.length > CHALKS) ctx.flags.delete(mine.list.shift());
    }
    showChalk();
    const k = pool[old >= 0 ? -1 : mine.list.length - 1]; if (k) k.glow = 1;   // seen for a moment even with the white torch
  }

  /* ---------- the Listeners: one from the start, a second after the second fork ---------- */
  const dust = new Particles(group, 500, { color: 0x776a5c, size: 0.5, map: cloudTexture(), opacity: 0.38, gravity: -0.05, drag: 1.8, puff: true });
  dust.mat.fog = false;
  const face = new THREE.PointLight(0xdfe6ff, 0, 3, 1.5); group.add(face);
  const looks = [0, 1].map(() => createListener({ dust })); looks.forEach(l => { l.object.visible = false; group.add(l.object); });
  const earEl = document.getElementById('earedge');
  let brains = [], heard = [], dying = null, leaving = false, deaths = 0, clock = 0, matTip = false;
  const near = b => Math.hypot(b.x - player.pos.x, b.z - player.pos.z);
  const here = b => b.state !== 'off' && b.state !== 'wait';

  /* ---------- the fork in her hand: it rings when she moves ---------- */
  const held = new THREE.Group(), prong = new THREE.Group(); held.add(prong); held.userData.offset = V3(0, 0.03, -0.02);
  const ghosts = [];
  { const prop = addProp(prong, 'TuningFork', new THREE.Mesh(rbox(0.06, 0.45, 0.02, 0.005), steel).translateY(0.24)); prop.position.set(0, -0.05, 0); prop.scale.setScalar(0.42); }
  // two pale after-images of the prongs: the blur that says it is ringing
  { const mat = new THREE.MeshBasicMaterial({ color: 0xcfe0ff, transparent: true, opacity: 0.2, depthWrite: false });
    for (const s of [-1, 1]) { const g = new THREE.Mesh(new THREE.BoxGeometry(0.005, 0.07, 0.005), mat); g.userData.s = s; g.visible = false; held.add(g); ghosts.push(g); } }
  let ring = 0, last = { x: 0, z: 0 };
  function updateFork(dt) {
    const v = Math.hypot(player.pos.x - last.x, player.pos.z - last.z) / Math.max(dt, 1e-3); last = { x: player.pos.x, z: player.pos.z };
    const want = !count() ? 0 : v > 4 ? 1 : v > 2 ? 0.55 : v > 0.3 ? 0.12 : 0;
    ring += (want - ring) * Math.min(1, dt * 5);
    ctx.hands.holdTool(count() ? held : null);
    const slow = settings.reduceFlashing;
    prong.rotation.z = Math.sin(clock * (slow ? 14 : 55)) * ring * (slow ? 0.06 : 0.16);
    for (const g of ghosts) { g.visible = ring > 0.3; g.position.set(g.userData.s * (0.018 + ring * 0.012), 0.11, 0); }
  }

  const spawn = (i, wait) => {
    const br = makeRoamer({ D, blocked: deal.blocked, safe, ears: ctx.flags.has('hard') ? 1.35 : 1 });
    br.long = deaths >= 3 && !ctx.flags.has('hard');
    br.spawn(player.pos, wait); brains[i] = br; heard[i] = 0;
  };
  const hear = ev => { for (const br of brains) br.hear(ev, count() > 0); };
  function die(br) {
    const dx = br.x - player.pos.x, dz = br.z - player.pos.z, d = Math.hypot(dx, dz) || 1;
    dying = { t: 0, br, x: dx / d, z: dz / d }; deaths++;
    ctx.scare(true, 0.03); ctx.objective(null); ctx.hands.holdTool(null); earEl.classList.add('hidden');
  }
  // its head 0.7 m in front of her eyes, lit from just above her
  const eye = new THREE.Vector3();
  function pinFace() {
    const { x, z, br } = dying;
    eye.set(player.pos.x + x * 0.7, player.eye - 0.04, player.pos.z + z * 0.7);
    looks[brains.indexOf(br)].pin(eye, Math.atan2(-x, -z));
    face.position.set(player.pos.x + x * 0.15 - z * 0.3, player.eye + 0.25, player.pos.z + z * 0.15 + x * 0.3); face.intensity = 2;
  }
  const hidden = b => {   // a wall between the two
    const n = Math.ceil(near(b));
    for (let i = 1; i < n; i++) if (!D.open(Math.floor((player.pos.x + (b.x - player.pos.x) * i / n) / CELL), Math.floor((player.pos.z + (b.z - player.pos.z) * i / n) / CELL))) return true;
    return false;
  };
  // one she cannot see (behind her, or behind a wall) has heard: the ear sign goes to the screen, towards its side
  function earEdge() {
    const br = brains.find(b => b.state === 'alert' || b.state === 'lunge');
    let off = 0;
    if (br) { const a = Math.atan2(-(br.x - player.pos.x), -(br.z - player.pos.z)) - player.yaw; off = Math.atan2(Math.sin(a), Math.cos(a)); }   // + = to her left
    const show = br && (Math.abs(off) > 0.6 || hidden(br)) && !dying;
    earEl.classList.toggle('hidden', !show);
    if (show) {
      const behind = Math.abs(off) > 2.4;
      const ahead = Math.abs(off) <= 0.6;
      earEl.style.left = behind || ahead ? 50 - Math.sin(off) * 40 + '%' : off > 0 ? '6%' : '94%';
      earEl.style.top = behind ? '82%' : ahead ? '16%' : '50%';
    }
  }
  function listenersUpdate(dt) {
    if (dying) {
      dying.t += dt; player.yaw = Math.atan2(-dying.x, -dying.z); player.pitch = 0;
      shake.add(dt * (settings.reduceFlashing ? 0.5 : 1.2));
      if (dying.t >= 0.8) { dying = null; face.intensity = 0; ctx.death(); return; }
    } else if (!leaving) {
      if (count() >= 2 && !brains[1]) spawn(1, 6);
      brains.forEach((br, i) => {
        if (br.update(dt, player.pos) === 'caught') return die(br);
        if (br.alerts !== heard[i]) {
          heard[i] = br.alerts;
          shake.add(settings.reduceFlashing ? 0.06 : 0.12); ctx.tutorial('tut_listen_freeze', 3, true);
        }
      });
    }
    looks.forEach((l, i) => {
      const br = brains[i], on = !!br && here(br) && near(br) < 26;
      l.object.visible = on; if (br && here(br)) l.update(dt, br, clock);
    });
    if (dying) { pinFace(); ctx.scareView = true; }
    let close = 99; for (const br of brains) if (here(br)) close = Math.min(close, near(br));
    if (close < 4 && !dying) shake.add(dt * 0.05 * (1 - close / 4));
    for (const s of swayers) {
      let n = 99; for (const br of brains) if (here(br)) n = Math.min(n, Math.hypot(br.x - s.x, br.z - s.z));
      s.amp += ((n < 9 ? (settings.reduceFlashing ? 0.1 : 0.22) * (1 - n / 9) : 0) - s.amp) * Math.min(1, dt * 2);
      s.bob.rotation.z = Math.sin(clock * 3.1 + s.ph) * s.amp; s.bob.rotation.x = Math.sin(clock * 2.3 + s.ph * 1.7) * s.amp * 0.6;
    }
    dust.update(dt); earEdge();
    if (!matTip && safe.has(key([Math.floor(player.pos.x / CELL), Math.floor(player.pos.z / CELL)]))) { matTip = true; ctx.tutorial('tut_mat', 5); }
  }

  /* ---------- what a run varies: the blocked links and Julian's paint ---------- */
  const run = new THREE.Group(); group.add(run);
  const base = colliders.length, textures = {};
  const tex = (kind, flip) => textures[kind + flip] ||= paint(kind, flip);
  let marks = [], built = '';
  function apply(seed, hard) {
    if (built === seed + ':' + hard) return;
    built = seed + ':' + hard;
    deal = D.deal(seed, hard);
    run.traverse(o => { if (o.isMesh && o.userData.own) { o.geometry.dispose(); o.material.dispose(); } });
    run.clear(); colliders.length = base;
    // a blocked link: fallen foam from floor to chest height, on a heap of boards
    for (const k of deal.blocked) {
      const [x, y] = k.split(',').map(Number), c = centre(x, y);
      const heap = new Batch();
      for (let n = 0; n < 5; n++) heap.add(rbox(1.5, 0.12, 0.5, 0.02), ply, c.x + Math.sin(n * 2.4) * 0.6, 0.15 + n * 0.22, c.z + Math.cos(n * 1.7) * 0.6, { ry: n * 1.1, rz: Math.sin(n) * 0.35, ao: 0 });
      heap.build(run);
      for (let n = 0; n < 14; n++) {
        const b = baffle(); b.scale.setScalar(1.3); b.position.set(c.x + (n % 3 - 1) * 0.75 + Math.sin(n * 5) * 0.2, 0.35 + Math.floor(n / 5) * 0.55, c.z + (Math.floor(n / 3) % 3 - 1) * 0.75);
        b.rotation.set(Math.sin(n * 3) * 0.8, n * 2.1, Math.cos(n * 7) * 0.6); run.add(b);
      }
      colliders.push(box(c.x - CELL / 2, c.z - CELL / 2, c.x + CELL / 2, c.z + CELL / 2));
    }
    // Julian's boards
    const pb = new Batch();
    marks = deal.marks.map(m => {
      const c = centre(...m.cell), d = DIRS[m.wall], n = nrm(m.wall), off = CELL / 2 - 0.47;
      const p = V3(c.x + d[0] * off, 1.45, c.z + d[1] * off), ry = Math.atan2(n.x, n.z);
      pb.add(new THREE.BoxGeometry(1, 1, 0.04), ply, p.x, p.y, p.z, { ry, ao: 0 });
      const x = V3(Math.cos(ry), 0, -Math.sin(ry)), flip = m.kind !== 'ily' && DIRS[m.dir][0] * x.x + DIRS[m.dir][1] * x.z < 0;
      const mat = new THREE.MeshBasicMaterial({ map: tex(m.kind, flip), color: m.kind === 'old' ? 0x9a86c8 : 0xc7a3ff, transparent: true, opacity: 0, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -4 });
      const mesh = new THREE.Mesh(new THREE.PlaneGeometry(0.86, 0.86), mat);
      mesh.userData = { own: true, noAO: true };
      mesh.position.copy(p).addScaledVector(n, 0.03); mesh.rotation.y = ry; mesh.visible = false; run.add(mesh);
      return { m, mesh, mat, n, p, glow: 0 };
    });
    pb.build(run, false);
  }

  group.add(new THREE.HemisphereLight(0x3b3560, 0x07060b, 0.22));

  const camP = V3(0, 0, 0), fwd = V3(0, 0, 0), tmp = V3(0, 0, 0);
  function marksUpdate(dt) {
    const uvOn = player.uv && player.hasUV && player.flashOn && player.flashMul > 0.2;
    camP.copy(player.camera.position); player.forward(fwd);
    for (const k of [...marks, ...pool]) {
      if (k.flag === null) continue;
      let want = 0;
      if (uvOn) {
        tmp.copy(k.p).sub(camP); const d = tmp.length();
        if (d < 15 && tmp.dot(k.n) < 0) want = THREE.MathUtils.smoothstep(tmp.normalize().dot(fwd), 0.82, 0.93) * (1 - THREE.MathUtils.smoothstep(d, 7, 15));
      }
      k.glow = Math.max(want, k.glow - dt * 0.4);
      k.mat.opacity = Math.min(1, k.glow * 1.05) * (k.max ?? (k.m.kind === 'old' ? 0.75 : 1)); k.mesh.visible = k.glow > 0.01;
    }
  }
  const cull = () => {
    const { x, z } = player.pos, size = SEC * CELL;
    for (const s of sectors.values()) s.group.visible = Math.hypot(Math.max(s.x0 - x, 0, x - s.x0 - size), Math.max(s.z0 - z, 0, z - s.z0 - size)) < FAR;
  };

  return {
    group, colliders, interactables: items, envIntensity: 0.08, grade: ACT2,
    fog: new THREE.FogExp2(ACT2.fog, 0.055),
    danger: () => brains.some(b => here(b) && (b.state === 'alert' || b.state === 'lunge' || near(b) < 8)),
    get brains() { return brains; },   // for tests and the playtest bot
    hint: () => count() < 3 ? ['deep' + count(), 'hint_deep', 150] : ['deepdoor', 'hint_deep_door', 150],
    get run() { return deal; },
    onEnter(from) {
      let seed = +[...ctx.flags].find(f => f.startsWith('seed_'))?.slice(5) || 0;
      if (!seed) { seed = 1 + Math.floor(Math.random() * 1e9); ctx.flags.add('seed_' + seed); }
      apply(seed, ctx.flags.has('hard'));
      door.reset(); back.reset();
      for (const s of stands) {
        s.holder.visible = !taken(forkIn(s));
        for (const [id, o] of Object.entries(s.forks)) o.visible = id === forkIn(s);
      }
      // at the way in, or beside the stand whose fork she has just taken
      const room = from?.startsWith('fork_r') ? stands[+from.slice(6)] : null;
      if (room) {
        const dir = D.neighbours(room.cell)[0].dir;
        player.set(room.c.x + DIRS[dir][0] * 1.4, room.c.z + DIRS[dir][1] * 1.4, yawTo(dir), 0);
      } else player.set(sc.x, sc.z + 0.3, 0, 0);
      for (const k of marks) k.glow = 0;
      // what the checkpoint kept, plus what she has drawn since (same run only)
      const saved = [...ctx.flags].filter(f => f.startsWith('chalk:'));
      mine = { seed, list: [...new Set([...saved, ...(mine.seed === seed && from ? mine.list : [])])].slice(-CHALKS) };
      for (const f of mine.list) ctx.flags.add(f);
      showChalk();
      cull();
      // the Listeners start again, far from her
      brains = []; heard = []; dying = null; leaving = false; matTip = false; face.intensity = 0; dust.clear(); earEl.classList.add('hidden');
      for (const l of looks) l.object.visible = false;
      spawn(0, 8); if (count() >= 2) spawn(1, 14);
      last = { x: player.pos.x, z: player.pos.z }; ring = 0;
      ctx.vibes.subscribe(hear);
      ctx.compass.set(null);
      objective();
      if (!from) ctx.after(1.6, () => ctx.checkpoint('deep'));
      if (!mine.list.length) ctx.after(6, () => ctx.tutorial('tut_chalk', 0, false, () => mine.list.length > 0));
    },
    debugSkip() {
      const s = stands.find(x => !taken(forkIn(x)));
      if (s) { player.set(s.c.x, s.c.z + 1.4, 0, 0); items[1 + s.i].use(); } else player.set(ec.x, ec.z + 0.5, 0, 0);
    },
    update(dt) {
      door.update(dt); back.update(dt);
      if (!dying) ctx.hands.set('idle');
      cull();
      marksUpdate(dt);
      clock += dt;
      updateFork(dt);
      if (ctx.pressed.has('KeyX') && !dying && !leaving) chalk();
      listenersUpdate(dt);
    },
  };
}
