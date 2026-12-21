// Step 14: the vent crawl. A dark ventilation duct, crawled slowly, with the Wailer moving under the floor grates.
// Plan view: the duct is a set of 0.55 m cells (2 wide). The high deck (y = D) runs three legs, a short chute drops her to the
// low deck (y = 0), which runs three more. No death here: it is tension, not a chase. Beats are keyed on `s`, her distance along the path.
import * as THREE from 'three';
import { COLORS, Particles, softDotTexture } from '../fx.js';
import { settings } from '../settings.js';
import { ACT1, surface, rbox, Batch, glow, jitter } from '../look.js';
import { makeJerk } from '../systems/drag.js';
import { C, H, T, D, UNDER, END_S, UP, LO, UPW, LOW, UPLEN, CHUTE, SLOPE, G, GRATES, along, at, cellsOf, clamp } from './ventPath.js';
import { createWailer } from '../entities/wailer.js';
import { makeGripHand, gazeAt, refresh } from '../systems/dread.js';

const boxes = new Map();
const panel = (w, h, d, r = 0.012) => { const k = [w, h, d, r].join(); if (!boxes.has(k)) boxes.set(k, rbox(w, h, d, r)); return boxes.get(k); };
const rnd = (a, b) => a + (b - a) * Math.random();

// Julian's scratched "J ->" (dir +1 = arrow to the right of the plane, -1 = to the left)
function markTexture(dir) {
  const c = document.createElement('canvas'); c.width = 256; c.height = 128;
  const g = c.getContext('2d'); g.strokeStyle = '#fff'; g.lineWidth = 7; g.lineCap = 'round'; g.lineJoin = 'round';
  const j = () => (Math.random() - 0.5) * 3;
  const stroke = pts => { g.beginPath(); pts.forEach(([x, y], i) => i ? g.lineTo(x + j(), y + j()) : g.moveTo(x + j(), y + j())); g.stroke(); };
  const x0 = dir > 0 ? 36 : 188;   // the J, on the side the arrow points away from
  stroke([[x0 - 22, 28], [x0 + 18, 28]]); stroke([[x0 + 0, 28], [x0 + 0, 84], [x0 - 8, 104], [x0 - 26, 100]]);
  const a = dir > 0 ? [96, 212] : [160, 44];
  stroke([[a[0], 64], [a[1], 64]]); stroke([[a[1] - dir * 28, 38], [a[1], 64], [a[1] - dir * 28, 90]]);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t;
}

export function buildVent(ctx) {
  const { player, ripples, shake, fx, hands } = ctx;
  const group = new THREE.Group(), colliders = [];
  const metal = surface('metal', { color: 0x9ba4ab, metalness: 0.45 });
  const rivetMat = new THREE.MeshStandardMaterial({ color: 0x6b7176, metalness: 0.6, roughness: 0.45 });
  const levels = { up: new THREE.Group(), lo: new THREE.Group() };
  levels.up.position.y = D;
  group.add(levels.up, levels.lo);

  // the ceiling cells that will come down in the second blast are built separately
  const cLow = at(LOW, G.collapse - UPLEN - CHUTE);   // E runs toward +x there: the duct is cut off behind her
  const fallers = [];

  /* ---------- the two decks, made from cells ---------- */
  function deck(name, poly, holes) {
    const set = cellsOf(poly), grates = new Set(GRATES[name].map(g => g.join(','))), lvl = levels[name];
    const b = new Batch(), rivets = [];
    const sc = name === 'lo' ? G.collapse - UPLEN - CHUTE : -1;
    for (const key of set) {
      const [i, j] = key.split(',').map(Number), cx = (i + 0.5) * C, cz = (j + 0.5) * C;
      const part = (w, h, d, x, y, z, o) => b.add(panel(w, h, d), metal, x, y, z, { ao: 0, ...o });
      if (!grates.has(key)) part(C - 0.012, T, C - 0.012, cx, -T / 2, cz);
      else for (let k = 0; k < 5; k++) part(0.03, 0.04, C - 0.01, cx - C / 2 + (k + 0.5) * C / 5, -0.02, cz);
      const falls = sc >= 0 && Math.abs(along(poly, cx, cz).s - sc) < 0.56;
      if (falls) {
        const slab = new THREE.Mesh(rbox(C - 0.012, T, C - 0.012, 0.012), metal);
        slab.position.set(cx, H + T / 2, cz); slab.userData.rest = slab.position.clone(); lvl.add(slab); fallers.push(slab);
      } else part(C - 0.012, T, C - 0.012, cx, H + T / 2, cz);
      for (const [dx, dz] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
        if (set.has((i + dx) + ',' + (j + dz)) || holes.includes(`${i},${j},${dx},${dz}`)) continue;
        const ex = cx + dx * C / 2, ez = cz + dz * C / 2, wide = dx ? [T, H, C + T] : [C + T, H, T];
        const dent = Math.random() < 0.28;   // a few panels are pushed in
        part(...wide, ex, H / 2, ez, { rx: dent ? rnd(-0.05, 0.05) : 0, rz: dent ? rnd(-0.05, 0.05) : 0 });
        colliders.push(new THREE.Box3(
          new THREE.Vector3(dx > 0 ? ex - T / 2 : dx < 0 ? ex - 0.3 : cx - C / 2 - 0.01, 0, dz > 0 ? ez - T / 2 : dz < 0 ? ez - 0.3 : cz - C / 2 - 0.01),
          new THREE.Vector3(dx > 0 ? ex + 0.3 : dx < 0 ? ex + T / 2 : cx + C / 2 + 0.01, 2, dz > 0 ? ez + 0.3 : dz < 0 ? ez + T / 2 : cz + C / 2 + 0.01)));
        for (const u of [-0.2, 0.2]) for (const y of [0.1, H - 0.1]) rivets.push([ex - dx * (T / 2 + 0.002) + (dz ? u : 0), y, ez - dz * (T / 2 + 0.002) + (dx ? u : 0)]);
      }
    }
    b.build(lvl);
    const ball = new THREE.SphereGeometry(0.018, 6, 4);
    const inst = new THREE.InstancedMesh(ball, rivetMat, rivets.length), m4 = new THREE.Matrix4();
    rivets.forEach((p, k) => inst.setMatrixAt(k, m4.makeTranslation(...p)));
    lvl.add(inst);
    return set;
  }
  deck('up', UP, ['-17,-30,0,-1', '-16,-30,0,-1', '-1,0,0,1', '0,0,0,1']);                            // the chute opens at the end of the high deck
  deck('lo', LO, ['-17,-35,0,1', '-16,-35,0,1', '3,-58,0,-1', '4,-58,0,-1']);                // ... and arrives at the start of the low one

  // the chute: a short sloped tube, built flat then tilted
  {
    const tube = new THREE.Group(), L = Math.hypot(D, CHUTE), b = new Batch();
    const part = (w, h, d, x, y, z) => b.add(panel(w, h, d), metal, x, y, z, { ao: 0 });
    part(2 * C + 2 * T, T, L, 0, -T / 2, 0); part(2 * C + 2 * T, T, L, 0, H + T / 2, 0);
    part(T, H, L, -C - T / 2, H / 2, 0); part(T, H, L, C + T / 2, H / 2, 0);
    b.build(tube);
    tube.rotation.x = -SLOPE; tube.position.set(-16 * C, D / 2, -(30 * C + CHUTE / 2));
    group.add(tube);
  }

  /* ---------- under the floor: a dark hall, a few pipes, a red glow under each grate ---------- */
  const darkFloor = surface('concrete', { color: 0x30363a });
  const under = (name, y, minZ, maxZ) => {
    const f = new THREE.Mesh(new THREE.PlaneGeometry(60, maxZ - minZ), darkFloor);
    f.rotation.x = -Math.PI / 2; f.position.set(-4, y, (minZ + maxZ) / 2); group.add(f);
    for (let k = 0; k < 3; k++) {   // pipes across, seen through the grates
      const pipe = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.16, 18, 10), metal);
      pipe.rotation.z = Math.PI / 2; pipe.position.set(-4, y + 1.2 + k * 0.3, minZ + (maxZ - minZ) * (0.2 + k * 0.28)); group.add(pipe);
    }
  };
  under('up', D - UNDER, -17.4, 4);
  under('lo', -UNDER, -34, -12);
  const pools = [];
  for (const name of ['up', 'lo']) for (const [i, j] of GRATES[name].filter((_, k) => k % 4 === 0)) {
    const p = glow(1.6, 1.6, 0xff2a3a, 0.0); p.rotation.x = -Math.PI / 2;
    p.position.set((i + 1) * C, (name === 'up' ? D : 0) - 0.3, (j + 1) * C); group.add(p); pools.push(p);
  }

  /* ---------- Julian's marks: at each turn, on the wall she is facing ---------- */
  const marks = { r: markTexture(1), l: markTexture(-1) };
  const mark = (tex, x, y, z, ry) => {
    const m = new THREE.Mesh(new THREE.PlaneGeometry(0.34, 0.17), new THREE.MeshStandardMaterial({ map: tex, transparent: true, opacity: 0.95, roughness: 0.8, emissive: 0xffffff, emissiveMap: tex, emissiveIntensity: 0.7, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -3 }));
    m.position.set(x, y, z); m.rotation.y = ry; m.userData.noAO = true; group.add(m);
  };
  mark(marks.l, -0.05, D + 0.42, -21 * C + T / 2 + 0.002, 0);                // turn 1: left
  mark(marks.r, -17 * C + T / 2 + 0.002, D + 0.42, -20 * C + 0.1, Math.PI / 2);   // turn 2: right
  mark(marks.r, -16 * C - 0.05, 0.42, -44 * C + T / 2 + 0.002, 0);            // turn 3: right
  mark(marks.l, 5 * C - T / 2 - 0.002, 0.42, -43 * C - 0.05, -Math.PI / 2);   // turn 4: left
  mark(marks.r, -17 * C + T / 2 + 0.002, 0.3, -41.5 * C, Math.PI / 2);      // after the chute: still the way (past the grates, not at her face as she lands)

  /* ---------- the way in and the way out ---------- */
  const barMat = new THREE.MeshStandardMaterial({ color: 0x5b6268, metalness: 0.6, roughness: 0.5 });
  {   // behind her at the start: the grate she came through, and the pale corridor beyond it
    const back = new THREE.Mesh(new THREE.PlaneGeometry(1.0, 0.7), new THREE.MeshBasicMaterial({ color: 0x2c3947 }));
    back.position.set(0, D + 0.4, C + 0.25); back.rotation.y = Math.PI; group.add(back);
    for (let k = -3; k <= 3; k++) { const bar = new THREE.Mesh(new THREE.BoxGeometry(0.03, 0.7, 0.03), barMat); bar.position.set(k * 0.14, D + 0.4, C - 0.05); group.add(bar); }
    colliders.push(new THREE.Box3(new THREE.Vector3(-C, 0, C - 0.1), new THREE.Vector3(C, 2, C + 0.5)));
  }
  const outGrate = new THREE.Group(), outLeaf = new THREE.Group();   // the way out: kicked loose at the end
  {
    outGrate.position.set(4 * C, 0, -58 * C + 0.02); outLeaf.position.y = 0.42; outGrate.add(outLeaf);
    outLeaf.add(new THREE.Mesh(rbox(2 * C - 0.06, 0.74, 0.04, 0.01), barMat));
    for (let k = -3; k <= 3; k++) { const bar = new THREE.Mesh(new THREE.BoxGeometry(0.03, 0.74, 0.03), barMat); bar.position.set(k * 0.14, 0, 0.03); outLeaf.add(bar); }
    const warm = new THREE.Mesh(new THREE.PlaneGeometry(2 * C, 0.8), new THREE.MeshBasicMaterial({ color: 0x7a5530 }));
    warm.position.set(0, 0.42, -0.3); warm.rotation.y = Math.PI; outGrate.add(warm);
    group.add(outGrate);
    colliders.push(new THREE.Box3(new THREE.Vector3(3 * C, 0, -58 * C - 0.3), new THREE.Vector3(5 * C, 2, -58 * C + 0.1)));
  }

  /* ---------- lights and air ---------- */
  const hemi = new THREE.HemisphereLight(0x7d92a8, 0x1a1612, 0.8);
  const red = new THREE.PointLight(0xff2a3a, 0, 7, 1.5);
  const near = new THREE.PointLight(0xdfe6f0, 3.5, 6, 1.3);   // keeps the next few metres readable on cheap screens
  group.add(hemi, red, near);
  const soft = softDotTexture();
  const floatDust = new Particles(group, 140, { color: 0xc9c4b6, size: 0.022, map: soft, opacity: 0.65, drag: 0.5 });
  const falling = new Particles(group, 420, { color: 0xc9c4b6, size: 0.03, map: soft, opacity: 0.8, gravity: -0.7, drag: 0.7 });
  const lifting = new Particles(group, 160, { color: 0xbfd0dc, size: 0.032, map: soft, opacity: 0.8, gravity: 0.4 });

  /* ---------- the Wailer below ---------- */
  const wailer = createWailer(), holder = new THREE.Group();
  holder.add(wailer.object); group.add(holder);
  const hv = new THREE.Vector3(), faceDir = new THREE.Vector3(), UPV = new THREE.Vector3(0, 1, 0), tip = new THREE.Quaternion();
  const fake = { x: 0, z: 0, heading: 0, state: 'walk', moving: false, clock: 0, lureT: 0 };
  const w = { st: 'hidden', sw: 0, t: 0, rise: 0, tilt: 0, b: 0, began: false, stared: false, vis: false, ripIn: 0, reappear: 0, awayIn: 0 };
  const placeWailer = dt => {
    const up = lvl === 'up', poly = up ? UPW : LOW, local = up ? w.sw : w.sw - UPLEN - CHUTE;
    const p = at(poly, local);
    fake.clock += dt;
    holder.visible = w.vis && (lvl === 'up' || lvl === 'lo');
    holder.position.set(p.x, (up ? D : 0) - UNDER + w.rise * 1.3, p.z);
    fake.heading = Math.atan2(p.dx, p.dz);
    // he lies on his back: whichever way the face points, tip it to point straight up at the bars
    { const h = wailer.object.rotation.y; faceDir.set(Math.sin(h), 0, Math.cos(h)); holder.quaternion.identity().slerp(tip.setFromUnitVectors(faceDir, UPV), w.tilt); }
    holder.scale.setScalar(1);
    wailer.animate(dt, ctx.time, fake);
    if (w.tilt > 0.01) {   // looking up: bring the face under the bars, just below the floor
      holder.updateMatrixWorld(true); wailer.head(hv);
      holder.position.x += (p.x - hv.x) * w.tilt; holder.position.z += (p.z - hv.z) * w.tilt;
      holder.position.y += ((up ? D : 0) - 0.55 - hv.y) * w.tilt;
    }
  };

  /* ---------- floor bulges, and the collapse ---------- */
  const domes = [0, 1].map(() => {
    const d = new THREE.Mesh(jitter(new THREE.SphereGeometry(1, 18, 8, 0, Math.PI * 2, 0, Math.PI / 2), 0.1), metal);
    d.visible = false; d.userData.t = -1; group.add(d); return d;
  });
  const heap = new THREE.Group(); heap.visible = false; group.add(heap);
  for (let k = 0; k < 14; k++) {
    const piece = new THREE.Mesh(jitter(rbox(rnd(0.22, 0.5), rnd(0.12, 0.32), rnd(0.2, 0.45), 0.02), 0.04), metal);
    piece.position.set(cLow.x + rnd(-0.5, 0.5), rnd(0.08, 0.5), cLow.z + rnd(-0.45, 0.45));
    piece.rotation.set(rnd(-0.6, 0.6), rnd(0, 3), rnd(-0.6, 0.6)); heap.add(piece);
  }
  const blocker = new THREE.Box3(new THREE.Vector3(cLow.x + 0.45, 0, cLow.z - 0.9), new THREE.Vector3(cLow.x + 0.8, 2, cLow.z + 0.9));
  const stage = { fall: -1 };

  // the scripted scare (once per run): after the drop, a second hand comes up through the first low grate and grips a bar as she crawls over it
  const grip = makeGripHand(); grip.position.set(-8.745, -0.07, -21.45); group.add(grip, grip.userData.light);
  const gripSpot = new THREE.Vector3(-8.745, 0.05, -21.45); grip.scale.setScalar(2.4);
  const S_GRIP = UPLEN + CHUTE + along(LOW, -8.745, -21.45).s;
  let gripT = -1, gripOut = 0, gripLook = 0;   // -1 waiting, 0.. showing, -2 done

  /* ---------- the kick-out grate at the end ---------- */
  let leaving = false;
  const kick = makeJerk({
    count: 3,
    onJerk(n) { shake.add(0.5); ctx.hands.kick(); outLeaf.rotation.x = -0.05 * n; falling.burst(new THREE.Vector3(4 * C, 0.9, -57.4 * C), 20, 0.6, 1.2, 0); },
    onDone() { leaving = true; ctx.exitMode = 'stairs'; shake.add(0.8); ctx.after(0.9, () => ctx.goto('exit')); },
  });
  const kickItem = { pos: new THREE.Vector3(4 * C, 0.4, -57 * C), radius: 2.2, cone: 70, icon: 'drag', drag: kick, ownTip: true, promptKey: 'p_kick', holdKey: 'p_kick_hold',
    enabled: () => lvl === 'lo' && !leaving };

  /* ---------- state ---------- */
  let lvl = 'up', s = 0, dropT = -1, clockT = 0, still = 0, told = {}, dustIn = 0;
  const level = () => (lvl === 'up' ? D : 0);

  function reset() {
    lvl = 'up'; s = 0; dropT = -1; clockT = 0; still = 0; told = {}; leaving = false; stage.fall = -1; gripT = -1; gripOut = 0; gripLook = 0; grip.visible = false; grip.userData.light.intensity = 0;
    Object.assign(w, { st: 'hidden', sw: -7, t: 0, rise: 0, tilt: 0, b: 0, began: false, stared: false, vis: false, ripIn: 0, reappear: 0, awayIn: 0 });
    for (const d of domes) { d.visible = false; d.userData.t = -1; }
    for (const f of fallers) { f.position.copy(f.userData.rest); f.rotation.set(0, 0, 0); f.userData.v = 0; }
    heap.visible = false; heap.scale.setScalar(1);
    const k = colliders.indexOf(blocker); if (k >= 0) colliders.splice(k, 1);
    outLeaf.rotation.set(0, 0, 0);
    kick.reset();
    for (const p of [floatDust, falling, lifting]) p.clear();
    red.intensity = 0; for (const p of pools) p.material.opacity = 0;
    fx.fish = fx.chroma = 0;
  }

  function progress() {
    if (lvl === 'up') return along(UPW, player.pos.x, player.pos.z).s;
    if (lvl === 'lo') return UPLEN + CHUTE + along(LOW, player.pos.x, player.pos.z).s;
    return UPLEN + CHUTE * clamp(dropT / 1.35, 0, 1);
  }

  // a ripple from the bottom edge: it is under the floor
  const below = k => ripples.emit({ angle: Math.PI, color: COLORS.crimson, strength: k, life: 0.7, jag: 0.5 });

  function blast(n) {
    const calm = settings.reduceFlashing;
    shake.add(0.85); hands.kick();
    fx.fish = calm ? 0.5 : 1; fx.chroma = calm ? 0.4 : 1.2;
    ripples.emit({ all: true, color: COLORS.crimson, strength: 1, life: 1, jag: 1 });
    ctx.status('overload'); ctx.after(2.2, () => ctx.status('bct_listening'));
    const d = domes[n - 1], dir = at(lvl === 'up' ? UPW : LOW, (lvl === 'up' ? s : s - UPLEN - CHUTE) + 0.9);
    d.position.set(dir.x, level(), dir.z); d.scale.set(0.5, 0.001, 0.4); d.rotation.y = Math.atan2(dir.dx, dir.dz); d.visible = true; d.userData.t = 0;
    for (let i = 0; i < 90; i++) falling.spawn(player.pos.x + rnd(-0.45, 0.45), level() + H - 0.05, player.pos.z + rnd(-1.6, 1.6), rnd(-0.1, 0.1), -rnd(0, 0.5), rnd(-0.1, 0.1), rnd(2, 4));
    if (n === 2) {
      stage.fall = 0; shake.add(0.4);
      for (const f of fallers) { f.userData.v = rnd(0, 0.6); f.userData.spin = [rnd(-1, 1), rnd(-0.6, 0.6)]; }
      for (let i = 0; i < 160; i++) falling.spawn(cLow.x + rnd(-0.6, 0.6), rnd(0.2, H), cLow.z + rnd(-0.55, 0.55), rnd(-0.6, 0.6), rnd(0, 0.9), rnd(-0.4, 0.4), rnd(2, 5));
      ctx.after(0.8, () => ctx.say('say_vent_back', 3));
    }
  }

  function wailerUpdate(dt) {
    const gap = Math.abs(w.sw - s), calm = settings.reduceFlashing;
    const goTo = (target, v) => { const d = clamp(target - w.sw, -v * dt, v * dt); w.sw += d; fake.moving = Math.abs(d) > 1e-4; };
    fake.state = fake.moving ? 'walk' : 'idle';
    w.t += dt;
    switch (w.st) {
      case 'hidden':
        if (lvl === 'up' && !w.began && s > 1.4) { w.began = true; w.st = 'follow'; w.sw = s - 7; w.vis = true; ctx.after(1.5, () => ctx.say('say_vent_below', 4)); }
        else if (lvl === 'lo' && w.reappear && (w.reappear -= dt) <= 0) { w.reappear = 0; w.st = 'follow'; w.sw = s - 6; w.vis = true; }
        break;
      case 'follow': {
        const lag = lvl === 'lo' ? 3.8 : clamp(6 - s * 0.2, 2.5, 6);
        goTo(s - lag, 1.5);
        if (lvl === 'up' && !w.stared && s > G.look - 3.4) { w.st = 'toStare'; w.t = 0; }
        else if (lvl === 'up' && w.b === 0 && s > G.b1) { w.st = 'under'; w.t = 0; w.sw = Math.min(w.sw, s - 3); }
        else if (lvl === 'lo' && w.b < 2 && s > G.b2) { w.st = 'under'; w.t = 0; w.sw = Math.min(w.sw, s - 3); }
        break;
      }
      case 'toStare':   // he gets there first and waits under the grate
        goTo(G.look, 2.6);
        if (Math.abs(w.sw - G.look) < 0.1) { w.st = 'stare'; w.t = 0; w.stared = true; fake.moving = false; }
        break;
      case 'stare': {   // his face rises toward the bars as she crawls over, then he goes on
        fake.moving = false;
        // he waits just under the bars; the face comes up only once she is over the grate and looking down
        const over = Math.abs(s - G.look) < 1.2 && player.pitch < -0.45, want = over ? 1 : s < G.look + 1.1 ? 0.25 : 0;
        w.rise += clamp(want - w.rise, -dt * 0.9, dt * 0.9);
        w.tilt += clamp(want - w.tilt, -dt * 0.9, dt * 0.9);
        if ((s > G.look + 1.4 && w.rise > 0.9) || s > G.look + 2.6 || w.t > 40) { w.st = 'leave'; w.t = 0; }
        break;
      }
      case 'leave':
        w.rise = Math.max(0, w.rise - dt * 0.9); w.tilt = Math.max(0, w.tilt - dt * 0.9);
        if (w.rise < 0.2) { goTo(s + 9, 3); if (w.sw > s + 6) { w.st = 'away'; w.vis = false; } }
        break;
      case 'away':   // out of sight: only a faint pulse from below now and then
        if ((w.awayIn -= dt) <= 0) { w.awayIn = 2.6; below(0.22); }
        if (lvl === 'up' && w.b === 0 && s > G.b1) { w.st = 'under'; w.t = 0; w.sw = s - 5; w.vis = true; }
        break;
      case 'under':
        goTo(s - 0.2, 3.6);
        if (gap < 0.8 || w.t > 2.4) {
          w.st = 'telegraph'; w.t = 0; fake.state = 'telegraph'; fake.moving = false; w.b++;
          ctx.status('bct_warning'); ctx.tutorial('tut_vent_charge', 3.5, true);
          if (w.b === 2 && colliders.indexOf(blocker) < 0) colliders.push(blocker);   // nothing to crawl back into
        }
        break;
      case 'telegraph': {
        fake.state = 'telegraph'; fake.moving = false;
        if ((w.ripIn -= dt) <= 0) { w.ripIn = 0.22; below(1); shake.add(0.07); }
        for (let i = 0; i < 3; i++) lifting.spawn(player.pos.x + rnd(-0.4, 0.4), level() + 0.03, player.pos.z + rnd(-1, 1), 0, rnd(0.2, 0.8), 0, rnd(0.6, 1.2));
        if (w.t >= 1.5) { w.st = 'recharge'; w.t = 0; fake.state = 'recharge'; blast(w.b); }
        break;
      }
      case 'recharge':
        fake.state = 'recharge';
        if (w.t > 1.3) { w.st = 'follow'; w.t = 0; }
        break;
    }
    // the red light, the ripples, the shiver when it is near
    const near = w.vis ? Math.max(0, 1 - gap / 8) : 0;
    if (w.vis && (w.ripIn -= dt) <= 0 && w.st !== 'telegraph') { w.ripIn = 0.5 + (1 - near) * 0.8; below(0.2 + 0.7 * near); if (gap < 3) shake.add(0.04); }
    red.intensity += ((w.vis ? 1.0 + 1.6 * near * (1 - 0.6 * w.tilt) + (w.st === 'telegraph' ? 2 : 0) : 0) - red.intensity) * Math.min(1, dt * 6);
    red.position.copy(holder.position); red.position.y += 1.5;
    pools.forEach(p => { p.material.opacity = w.vis ? 0.05 + 0.2 * Math.max(0, 1 - Math.hypot(p.position.x - holder.position.x, p.position.z - holder.position.z) / 3.5) : 0; });
    if (calm && w.st === 'telegraph') fx.chroma = Math.max(fx.chroma, 0.1);
  }

  function updateDrop(dt) {
    dropT += dt;
    const k = clamp(dropT / 1.35, 0, 1), u = k * k;   // faster as it goes
    const top = -30 * C, z = top - 0.15 - u * (CHUTE - 0.3);
    player.pos.set(-16 * C, 0, z);
    player.height = D + 0.5 - u * D; player.pitch = -SLOPE * 0.8 * Math.sin(k * Math.PI * 0.9);
    if (dropT < dt * 1.5) shake.add(0.5);
    if (Math.random() < dt * 14) shake.add(0.05);
    if (dropT >= 1.35) {   // lands on the low deck
      lvl = 'lo'; dropT = -1; player.frozen = false; player.height = 0.5; player.pitch = 0; player.pos.set(-16 * C, 0, -35 * C + 0.05);
      shake.add(1); hands.kick();
      for (let i = 0; i < 70; i++) falling.spawn(player.pos.x + rnd(-0.5, 0.5), rnd(0.1, 0.8), player.pos.z + rnd(-0.6, 0.6), rnd(-0.5, 0.5), rnd(0, 0.6), rnd(-0.5, 0.5), rnd(1, 2.5));
      w.reappear = 2.5; w.st = 'hidden'; w.vis = false; w.began = true;
      ctx.location('loc_vent', 3); ctx.status('bct_listening');
    }
  }

  function updateDomes(dt) {
    for (const d of domes) {
      if (d.userData.t < 0) continue;
      d.userData.t += dt; const t = d.userData.t;
      const h = 0.17 * (t < 0.12 ? t / 0.12 : 0.6 + 0.4 * Math.exp(-(t - 0.12) * 6));
      d.scale.y = h; d.scale.x = 0.5 + 0.1 * Math.min(1, t * 4); d.scale.z = 0.4 + 0.1 * Math.min(1, t * 4);
    }
    if (stage.fall >= 0) {
      stage.fall += dt;
      for (const f of fallers) {
        const u = f.userData;
        u.v += 9 * dt; f.position.y = Math.max(0.1, f.position.y - u.v * dt);
        if (f.position.y > 0.1) { f.rotation.x += u.spin[0] * dt * 2; f.rotation.z += u.spin[1] * dt * 2; }
      }
      if (stage.fall > 0.35 && !heap.visible) { heap.visible = true; heap.scale.setScalar(0.01); }
      if (heap.visible) heap.scale.setScalar(Math.min(1, heap.scale.x + dt * 6));
      heap.children.forEach(c => { c.position.y = Math.max(c.position.y, 0.08); });
    }
  }

  reset();
  return {
    group, colliders, interactables: [kickItem], envIntensity: 0.1, grade: ACT1,
    fog: new THREE.FogExp2(0x07090c, 0.1),
    onEnter(at0) {
      reset();
      player.set(0, -0.2, 0, 0);
      Object.assign(player, { crawl: true, height: D + 0.5, radius: 0.2, flashOn: true });
      ctx.compass.set(null); ctx.status('bct_listening'); ctx.objective('obj_vent_follow'); ctx.location('loc_vent', 3);
      ctx.tutorial('tut_crawl', 0, false, () => s > 1.5);
      if (at0 !== 'vent') ctx.after(1.2, () => ctx.checkpoint('vent'));
    },
    onLeave() { player.crawl = false; player.radius = 0.32; ripples.clear(); },
    hint: () => leaving || dropT >= 0 ? null : lvl === 'lo' && s > END_S - 2.5 ? ['kick', 'hint_vent_kick'] : ['crawl' + Math.floor(s), 'hint_vent'],
    ...(ctx.debug ? { fear() { lvl = 'lo'; dropT = -1; player.frozen = false; player.height = 0.5; player.pos.set(-16 * C, 0, -19.55); player.yaw = 0; player.pitch = -0.3; } } : {}),   // testing: just before the second hand
    debugSkip() { if (lvl === 'up') { player.pos.set(-16 * C, 0, -30 * C + 0.1); } else if (!leaving) { player.pos.set(4 * C, 0, -56 * C); kick.finish(); } },
    setQuality() {},
    update(dt) {
      clockT += dt; s = progress();
      near.position.set(player.pos.x, level() + 0.6, player.pos.z);
      // arms: reach and pull, one then the other, with each stride
      const moving = player.moveAmount > 0.2;
      hands.set(ctx.interact.current === kickItem ? 'pull' : (Math.floor(player.bob / 3.6 * 2) % 2 ? 'crawlB' : 'crawlA'));
      // she crawls up to the chute and goes over
      if (lvl === 'up' && dropT < 0 && player.pos.z < -30 * C + 0.35) { lvl = 'drop'; dropT = 0; player.frozen = true; ctx.tutorial(null); }
      if (lvl === 'drop') updateDrop(dt);
      else wailerUpdate(dt);
      // only while she is looking at the grate ahead (within 25° of the middle of the view, 1.4-2.9 m away), held for a third of a second
      if (gripT === -1) {
        gripLook = lvl === 'lo' && s < S_GRIP + 0.2 && gazeAt(player, gripSpot, 25, 1.4, 2.9) ? gripLook + dt : 0;
        if (gripLook > 0.35 && ctx.once('venthand')) { gripT = 0; refresh(grip); shake.add(0.35); below(0.9); }
      }
      if (gripT >= 0) {
        ctx.scareView = true;
        gripT += dt;
        if (!gripOut && gripT > 1.6) gripOut = gripT;   // it grips for about 1.5 s, then slides down
        const e = Math.min(1, gripT / 0.22) * (gripOut ? 1 - Math.min(1, (gripT - gripOut) / 0.9) : 1);
        grip.position.set(-8.745 + (gripOut ? 0 : 0.004 * Math.sin(gripT * 70)), -0.07 - (1 - e) * 1.2, -21.45);   // it shakes the bar
        grip.visible = e > 0.01; grip.userData.light.intensity = 2 * e; grip.userData.light.position.set(-8.7, -0.5, -21.4);
        if (gripOut && e <= 0) gripT = -2;
      }
      placeWailer(dt);
      updateDomes(dt);
      // after the collapse: standing still too long makes the duct creak and rain dust, with a nudge
      if (w.b >= 2 && stage.fall > 1 && !leaving) {
        still = moving ? 0 : still + dt;
        if (still > 7) { still = 0; shake.add(0.3); below(0.6); for (let i = 0; i < 50; i++) falling.spawn(player.pos.x + rnd(-0.4, 0.4), level() + H, player.pos.z + rnd(-1, 1), 0, -rnd(0, 0.4), 0, rnd(2, 4)); ctx.tutorial('tut_vent_nudge', 4, true); }
      }
      if (lvl === 'lo' && s > END_S - 3 && !told.exit) { told.exit = 1; ctx.objective('obj_vent_exit'); }
      if ((dustIn -= dt) <= 0) { dustIn = 0.12; floatDust.spawn(player.pos.x + rnd(-0.5, 0.5), level() + rnd(0.1, 0.8), player.pos.z + rnd(-2, 0.5), rnd(-0.03, 0.03), rnd(-0.02, 0.03), rnd(-0.03, 0.03), rnd(3, 6)); }
      floatDust.update(dt); falling.update(dt); lifting.update(dt);
    },
  };
}
