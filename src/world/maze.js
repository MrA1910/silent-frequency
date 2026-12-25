// The Anechoic Chamber (step 17): a snake of foam-lined corridors with the BCT dead. Map and marks are data in mazeData.js.
// The way is lit by Julian's UV paint (plywood boards with glowing arrows) and by landmarks you can see in white light.
// Three small visual scares (dust, a panel of wedges that slides out, a wedge that sways until it is looked at).
import * as THREE from 'three';
import { Particles, softDotTexture } from '../fx.js';
import { settings } from '../settings.js';
import { ACT2, surface, Batch, glow, rbox } from '../look.js';
import { lamp } from '../systems/guide.js';
import { gazeAt } from '../systems/dread.js';
import { makeCage } from './lift.js';
import { wedgeMesh, panel, baffle } from './wedges.js';
import { makeDoor } from './door.js';
import { CELL, DIRS, PATH, MARKS, LANDMARKS, SCARES, START, MID, EXIT, LIFT, centre, cells, faces, pathIndex } from './mazeData.js';

const V3 = (x, y, z) => new THREE.Vector3(x, y, z);
const nrm = d => V3(-DIRS[d][0], 0, -DIRS[d][1]);   // the wall's normal: out of the wall, into the cell
const tan = d => V3(-DIRS[d][1] || 0, 0, DIRS[d][0] || 0).normalize();
const SPAWN = { chamber: START, maze_mid: MID };
const COLL_IN = 0.45, COLL_OUT = 0.3;

/* ---------- Julian's paint: white shapes on a canvas, tinted purple (a flipped copy for arrows pointing left) ---------- */
export function paint(kind, flip) {
  const c = document.createElement('canvas'); c.width = c.height = 256;
  const g = c.getContext('2d');
  g.lineCap = g.lineJoin = 'round'; g.strokeStyle = g.fillStyle = '#fff'; g.shadowColor = '#fff'; g.shadowBlur = 10; g.lineWidth = 22;
  const arrow = () => { g.beginPath(); g.moveTo(34, 138); g.lineTo(214, 138); g.stroke(); g.beginPath(); g.moveTo(150, 80); g.lineTo(216, 138); g.lineTo(150, 196); g.stroke(); };
  if (kind === 'arrow') { if (flip) { g.translate(256, 0); g.scale(-1, 1); } arrow(); }
  else if (kind === 'old') {   // an old arrow: thin, flaked away in patches, no J
    g.lineWidth = 16; if (flip) { g.translate(256, 0); g.scale(-1, 1); } arrow(); g.setTransform(1, 0, 0, 1, 0, 0); g.globalCompositeOperation = 'destination-out'; g.shadowBlur = 0;
    for (let i = 0; i < 90; i++) { g.beginPath(); g.arc(30 + (i * 73) % 196, 90 + (i * 41) % 96, 3 + (i % 5) * 2.2, 0, Math.PI * 2); g.fill(); }
  }
  else if (kind === 'jarrow') {
    if (flip) { g.translate(256, 0); g.scale(-1, 1); } g.save(); g.translate(0, 28); arrow(); g.restore();
    if (flip) { g.setTransform(1, 0, 0, 1, 0, 0); }
    g.font = '800 92px sans-serif'; g.textAlign = 'center'; g.lineWidth = 8; g.fillText('J', flip ? 200 : 56, 100);
  } else if (kind === 'x') { g.lineWidth = 26; g.beginPath(); g.moveTo(52, 52); g.lineTo(204, 204); g.moveTo(204, 52); g.lineTo(52, 204); g.stroke(); }
  else {   // the "I love you" hand: thumb, first and little finger up
    const cap = (x, y, a, len, w) => { g.save(); g.translate(x, y); g.rotate(a); g.lineWidth = w; g.beginPath(); g.moveTo(0, 0); g.lineTo(0, -len); g.stroke(); g.restore(); };
    g.lineWidth = 8; g.beginPath(); g.roundRect(82, 120, 94, 88, 26); g.fill();
    cap(100, 124, 0, 80, 22); cap(166, 128, 0.2, 66, 22); cap(80, 170, -1.1, 54, 24); cap(124, 122, 0, 18, 22); cap(144, 122, 0, 18, 22);
  }
  const tex = new THREE.CanvasTexture(c); tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

export function buildMaze(ctx) {
  const { player, shake, fx } = ctx;
  const group = new THREE.Group();
  const open = cells(), all = faces();
  const solid = all.filter(f => !(f.cell[0] === LIFT[0] && f.cell[1] === LIFT[1]));   // the cage has its own walls

  /* ---------- floor, ceiling, wall boards, wedges ---------- */
  const floorMat = surface('metal', { color: 0x4a4e55 }), wallMat = surface('concrete', { color: 0x2c2f35 });
  const b = new Batch();
  for (const [x, y] of open) {
    const c = centre(x, y);
    if (x === LIFT[0] && y === LIFT[1]) continue;   // the cage has its own floor and roof
    b.add(new THREE.BoxGeometry(CELL, 0.2, CELL), floorMat, c.x, -0.1, c.z, { ao: 0 });
    b.add(new THREE.BoxGeometry(CELL, 0.2, CELL), wallMat, c.x, 3.1, c.z, { ao: 0 });
  }
  for (const f of all) {
    const c = centre(...f.cell), d = DIRS[f.dir];
    b.add(new THREE.BoxGeometry(d[0] ? 0.2 : CELL, 3.2, d[1] ? 0.2 : CELL), wallMat, c.x + d[0] * (CELL / 2 + 0.1), 1.5, c.z + d[1] * (CELL / 2 + 0.1), { ao: 0 });
  }
  b.build(group);

  // the sliding panel (scare 2): its place in the wall is left empty, it brings its own pyramids
  const SW = SCARES.wedge, swKey = SW.cell.join(',') + SW.wall;
  const inSlab = (k, r) => k >= 1 && k <= 4 && r >= 1 && r <= 4;
  const chunks = new Map();
  const put = (key, e) => { if (!chunks.has(key)) chunks.set(key, []); chunks.get(key).push(e); };
  for (const f of solid) {
    const c = centre(...f.cell), n = nrm(f.dir), at = V3(c.x + DIRS[f.dir][0] * CELL / 2, 1.5, c.z + DIRS[f.dir][1] * CELL / 2);
    const list = []; panel(list, at, n, tan(f.dir), CELL, 3, f.cell.join(',') + f.dir === swKey ? inSlab : f.cell.join() === EXIT.join() && f.dir === 'N' ? () => true : null);   // bare wall round the door
    for (const e of list) put(Math.floor(f.cell[0] / 6) + ',' + Math.floor(f.cell[1] / 5), e);
  }
  for (const [x, y] of open) if (!(x === LIFT[0] && y === LIFT[1])) {
    const c = centre(x, y), list = []; panel(list, V3(c.x, 3, c.z), V3(0, -1, 0), V3(1, 0, 0), CELL, CELL, null);
    for (const e of list) put(Math.floor(x / 6) + ',' + Math.floor(y / 5), e);
  }
  for (const list of chunks.values()) group.add(wedgeMesh(list));

  /* ---------- colliders ---------- */
  const colliders = [];
  for (const f of all) {
    const c = centre(...f.cell), d = DIRS[f.dir], e = CELL / 2, mid = V3(c.x + d[0] * e, 0, c.z + d[1] * e);
    const lo = V3(d[0] ? Math.min(mid.x - d[0] * COLL_IN, mid.x + d[0] * COLL_OUT) : c.x - e, 0, d[1] ? Math.min(mid.z - d[1] * COLL_IN, mid.z + d[1] * COLL_OUT) : c.z - e);
    const hi = V3(d[0] ? Math.max(mid.x - d[0] * COLL_IN, mid.x + d[0] * COLL_OUT) : c.x + e, 3, d[1] ? Math.max(mid.z - d[1] * COLL_IN, mid.z + d[1] * COLL_OUT) : c.z + e);
    colliders.push(new THREE.Box3(lo, hi));
  }

  /* ---------- the lift cage behind the start ---------- */
  const cage = makeCage(); { const c = centre(...LIFT); cage.group.position.set(c.x, 0, c.z); cage.group.rotation.y = 0; cage.setGate(1); group.add(cage.group); }

  /* ---------- Julian's boards: plywood on four posts in front of the wedges, a painted symbol that only UV shows ---------- */
  const textures = {};
  const tex = (kind, flip) => textures[kind + flip] ||= paint(kind, flip);
  const ply = surface('rust', { color: 0x7a6a56 }), pb = new Batch();
  const marks = MARKS.map(m => {
    const c = centre(...m.cell), d = DIRS[m.wall], n = nrm(m.wall), off = CELL / 2 - 0.47;
    const p = V3(c.x + d[0] * off, 1.45, c.z + d[1] * off), ry = Math.atan2(n.x, n.z);
    pb.add(new THREE.BoxGeometry(1, 1, 0.04), ply, p.x, p.y, p.z, { ry, ao: 0 });
    for (const sx of [-0.4, 0.4]) for (const sy of [-0.4, 0.4]) {
      const post = V3(p.x - n.x * 0.06 + Math.cos(ry) * sx, p.y + sy, p.z - n.z * 0.06 - Math.sin(ry) * sx);
      pb.add(new THREE.BoxGeometry(0.03, 0.03, 0.12), ply, post.x, post.y, post.z, { ry, ao: 0 });
    }
    // an arrow points along the wall: left or right as seen from inside the cell
    const x = V3(Math.cos(ry), 0, -Math.sin(ry)), flip = (m.kind === 'arrow' || m.kind === 'jarrow') && DIRS[m.dir][0] * x.x + DIRS[m.dir][1] * x.z < 0;
    const mat = new THREE.MeshBasicMaterial({ map: tex(m.kind, !!flip), color: m.kind === 'x' ? 0xff6aa8 : 0xc7a3ff, transparent: true, opacity: 0, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -4 });
    const mesh = new THREE.Mesh(new THREE.PlaneGeometry(0.86, 0.86), mat);
    mesh.position.copy(p).addScaledVector(n, 0.03); mesh.rotation.y = ry; mesh.visible = false; mesh.userData.noAO = true; group.add(mesh);
    return { m, mesh, mat, n, p, glow: 0 };
  });
  pb.build(group, false);

  /* ---------- landmarks seen in white light ---------- */
  const lb = new Batch(), red = new THREE.MeshStandardMaterial({ color: 0xa81f2a, roughness: 0.7 }), steel = surface('metal', { color: 0x5b626a }), crate = surface('rust', { color: 0x6a5a48 });
  let tube = null, tubeGlow = null;
  for (const L of LANDMARKS) {
    const c = centre(...L.cell);
    if (L.kind === 'lantern') lamp(group, c.x + 0.95, 0, c.z + 0.6, L.color);
    else if (L.kind === 'cable') {
      const a = centre(...L.cell), z = centre(...L.to), len = Math.abs(z.z - a.z);
      const m = new THREE.Mesh(new THREE.BoxGeometry(0.07, 0.07, len), red); m.position.set(a.x + 1.0, 0.04, (a.z + z.z) / 2); group.add(m);
    } else if (L.kind === 'tube') {
      tube = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.07, 1.6), new THREE.MeshBasicMaterial({ color: 0xcfe8ff })); tube.position.set(c.x, 2.9, c.z); tube.rotation.x = 0.28; group.add(tube);
      tubeGlow = glow(2.4, 2.4, 0xa8d4ff, 0.3); tubeGlow.rotation.x = -Math.PI / 2; tubeGlow.position.set(c.x, 0.02, c.z); group.add(tubeGlow);
    } else if (L.kind === 'rack') {
      const big = L.id === 'room_rack', w = big ? 1.5 : 1.1, ry = big ? 0.5 : 0.1;
      const rx = c.x + (big ? 0 : -0.9), rz = c.z + (big ? 0 : 0.3);
      for (const sx of [-1, 1]) for (const sz of [-1, 1]) lb.add(rbox(0.06, 2.0, 0.06, 0.01), steel, rx + Math.cos(ry) * sx * w / 2 + Math.sin(ry) * sz * 0.3, 1.0, rz - Math.sin(ry) * sx * w / 2 + Math.cos(ry) * sz * 0.3, { ao: 0 });
      for (const y of [0.3, 0.9, 1.5, 2.0]) lb.add(rbox(w, 0.05, 0.62, 0.01), steel, rx, y, rz, { ry, ao: 0 });
      lb.add(rbox(0.5, 0.3, 0.4, 0.02), crate, rx + 0.1, 1.07, rz, { ry: ry + 0.3, ao: 0 });
      colliders.push(new THREE.Box3(V3(rx - w / 2 - 0.1, 0, rz - 0.5), V3(rx + w / 2 + 0.1, 3, rz + 0.5)));
    } else if (L.kind === 'tape') {   // hazard tape across the mouth of a stub
      for (const y of [0.95, 1.3]) { const t = new THREE.Mesh(new THREE.BoxGeometry(0.02, 0.07, CELL - 0.4), new THREE.MeshBasicMaterial({ color: 0xf2c230 })); t.position.set(c.x - CELL / 2, y, c.z); group.add(t); }
    } else if (L.kind === 'crates') {
      lb.add(rbox(0.7, 0.6, 0.7, 0.02), crate, c.x - 0.7, 0.3, c.z + 0.3, { ry: 0.2, ao: 0 }); lb.add(rbox(0.6, 0.5, 0.6, 0.02), crate, c.x - 0.6, 0.85, c.z + 0.28, { ry: 0.5, ao: 0 });
      colliders.push(new THREE.Box3(V3(c.x - 1.15, 0, c.z - 0.2), V3(c.x - 0.15, 3, c.z + 0.8)));
    }
  }
  lb.build(group);

  /* ---------- the end: the door and Julian's "I love you" over it ---------- */
  const doorC = centre(...EXIT), door = makeDoor(group, doorC.x, doorC.z - CELL / 2 + 0.01);
  const doorItem = { pos: V3(doorC.x, 1.3, doorC.z - 1.2), radius: 3.2, cone: 60, icon: 'hand', promptKey: 'p_maze_door', enabled: () => progress >= PATH.length - 3, use() { door.open(); ctx.goto('camp'); } };

  /* ---------- scares ---------- */
  const dust = new Particles(group, 260, { color: 0xc9c4b6, size: 0.03, map: softDotTexture(), opacity: 0.75, gravity: -1.1, drag: 0.9 });
  const dustC = centre(...SCARES.dust);
  let dustDone = false;
  // (2) a 2 x 2 m panel of wedges in the wall slides out 0.55 m, hangs there, and slides back
  const slab = new THREE.Group(), swC = centre(...SW.cell), swN = nrm(SW.wall), swD = DIRS[SW.wall];
  const swBase = V3(swC.x + swD[0] * CELL / 2, 1.5, swC.z + swD[1] * CELL / 2);
  {
    const list = [], plate = new THREE.Mesh(new THREE.BoxGeometry(2, 2, 0.05), new THREE.MeshStandardMaterial({ color: 0x15171a, roughness: 1 }));
    const hole = new THREE.Mesh(new THREE.PlaneGeometry(2.02, 2.02), new THREE.MeshBasicMaterial({ color: 0x010102 }));
    panel(list, V3(0, 0, 0), V3(0, 0, 1), V3(1, 0, 0), 2, 2, null);
    slab.add(plate, wedgeMesh(list)); plate.position.z = -0.03;
    slab.position.copy(swBase); slab.rotation.y = Math.atan2(swN.x, swN.z); group.add(slab);
    hole.position.copy(swBase).addScaledVector(swN, 0.012); hole.rotation.y = slab.rotation.y; group.add(hole);
  }
  let slabState = 0, slabT = 0, slabSeen = 0;   // 0 rest, 1 out, 2 held, 3 back
  // (3) a wedge hanging on a wire that sways until she looks at it
  const swayC = centre(...SCARES.sway), sway = new THREE.Group(), swayWedge = baffle();
  swayWedge.scale.setScalar(1.3); swayWedge.position.y = -0.1;
  const wire = new THREE.Mesh(new THREE.CylinderGeometry(0.008, 0.008, 1.4, 5), new THREE.MeshBasicMaterial({ color: 0x20232a })); wire.position.y = -0.7;
  const bob = new THREE.Group(); bob.position.y = -1.0; bob.add(swayWedge); sway.add(wire, bob); sway.position.set(swayC.x + 0.7, 3.0, swayC.z); group.add(sway);
  let swayAmp = 0;

  const hemi = new THREE.HemisphereLight(0x3b3560, 0x07060b, 0.22);
  group.add(hemi);

  /* ---------- state ---------- */
  let progress = 0, midSaved = false, uvSeen = false, clock = 0;
  const camP = V3(0, 0, 0), fwd = V3(0, 0, 0), tmp = V3(0, 0, 0);
  const cellOf = () => [Math.floor(player.pos.x / CELL), Math.floor(player.pos.z / CELL)];
  const ease = k => { k = Math.max(0, Math.min(1, k)); return k * k * (3 - 2 * k); };

  function marksUpdate(dt) {
    const uvOn = player.uv && player.hasUV && player.flashOn && player.flashMul > 0.2;
    camP.copy(player.camera.position); player.forward(fwd);
    for (const k of marks) {
      let want = 0;
      if (uvOn) {
        tmp.copy(k.p).sub(camP); const d = tmp.length();
        const cos = tmp.normalize().dot(fwd), facing = tmp.dot(k.n) < 0;
        if (facing && d < 15) { want = THREE.MathUtils.smoothstep(cos, 0.82, 0.93) * (1 - THREE.MathUtils.smoothstep(d, 7, 15)); if (want > 0.3 && d < 12) uvSeen = true; }
      }
      k.glow = Math.max(want, k.glow - dt * 0.4);   // paint keeps glowing a few seconds after the beam leaves it
      k.mat.opacity = Math.min(1, k.glow * 1.05); k.mesh.visible = k.glow > 0.01;
    }
  }

  return {
    group, colliders, interactables: [doorItem], envIntensity: 0.08, grade: ACT2,
    fog: new THREE.FogExp2(ACT2.fog, 0.055),
    danger: () => false,
    hint() {
      if (progress >= PATH.length - 3) return ['door', 'hint_maze_door'];
      if (!player.uv) return ['uv' + Math.floor(progress / 5), 'hint_uv'];
      return ['m' + Math.floor(progress / 6), 'hint_marks'];
    },
    onEnter(at) {
      door.reset();
      dust.clear(); clock = 0; dustDone = ctx.flags.has('fear_dust'); slabState = 0; slabT = 0; slabSeen = 0; swayAmp = 0; uvSeen = false;
      slab.position.copy(swBase); progress = 0; midSaved = at === 'maze_mid';
      const s = SPAWN[at] || START, c = centre(...s);
      player.set(c.x, c.z, 0, 0);
      progress = pathIndex(...s);
      ctx.objective('obj_maze_uv');
      ctx.compass.set(null);
      if (!at) ctx.after(1.6, () => ctx.checkpoint('chamber'));   // fresh from the lift: the first checkpoint inside the chamber
      ctx.tutorial('tut_uv_cycle', 0, false, () => player.uv || uvSeen);
    },
    debugSkip() { const c = centre(...EXIT); player.pos.set(c.x, 0, c.z + 0.4); progress = PATH.length - 1; },
    update(dt) {
      door.update(dt);
      clock += dt;
      ctx.hands.set('idle');
      dust.update(dt);
      marksUpdate(dt);
      // how far along the way she is
      const [cx, cy] = cellOf(), pi = pathIndex(cx, cy);
      if (pi > progress && pi - progress < 6) progress = pi;
      if (progress >= 28 && !midSaved) { midSaved = true; ctx.checkpoint('maze_mid'); }
      if (uvSeen && ctx.objectiveKey === 'obj_maze_uv') ctx.objective('obj_maze');
      if (progress >= PATH.length - 3 && ctx.objectiveKey !== 'obj_maze_door') ctx.objective('obj_maze_door');
      // lamps and the broken tube: a slow unsteady flicker (steady with Reduce flashing)
      if (tubeGlow) { const f = settings.reduceFlashing ? 0.85 : (Math.sin(clock * 17) * Math.sin(clock * 5.3) > 0.55 ? 0.35 : 1); tubeGlow.material.opacity = 0.3 * f; tube.material.color.setScalar(0.5 + 0.5 * f); }
      // scare 1: dust comes down from the ceiling as she passes under it
      if (!dustDone && Math.hypot(player.pos.x - dustC.x, player.pos.z - dustC.z) < 3.2) {
        dustDone = true; ctx.flags.add('fear_dust'); shake.add(settings.reduceFlashing ? 0.1 : 0.2);
        for (let i = 0; i < 90; i++) dust.spawn(dustC.x + (Math.random() - 0.5) * 2.4, 3.0, dustC.z + (Math.random() - 0.5) * 2.4, (Math.random() - 0.5) * 0.1, -Math.random() * 0.5, (Math.random() - 0.5) * 0.1, 2 + Math.random() * 2);
      }
      // scare 2: the panel (only once per run, only when she is looking at it)
      const slabPos = tmp.copy(swBase).addScaledVector(swN, 0.3);
      if (slabState === 0 && !ctx.flags.has('fear_wedge')) {
        slabSeen = gazeAt(player, slabPos, 40, 1.2, 7) ? slabSeen + dt : 0;
        if (slabSeen > 0.35) { slabState = 1; slabT = 0; ctx.flags.add('fear_wedge'); shake.add(0.25); dust.burst(swBase.clone().addScaledVector(swN, 0.2), 40, 0.5, 1.4, 0.1); }
      }
      if (slabState) {
        slabT += dt;
        const out = settings.reduceFlashing ? 1.4 : 0.45;   // seconds to slide out
        let e = 0;
        if (slabState === 1) { e = ease(slabT / out); if (slabT >= out) { slabState = 2; slabT = 0; } }
        else if (slabState === 2) { e = 1; if (slabT > 3.5) { slabState = 3; slabT = 0; } }
        else { e = 1 - ease(slabT / 3.5); if (slabT >= 3.5) { slabState = 0; e = 0; slabT = 99; } }
        slab.position.copy(swBase).addScaledVector(swN, 0.55 * e);
        ctx.scareView = slabState === 1;
      }
      // scare 3: a wedge on a wire sways while nobody looks at it
      const dsw = Math.hypot(player.pos.x - sway.position.x, player.pos.z - sway.position.z);
      const looked = gazeAt(player, tmp.set(sway.position.x, 2.0, sway.position.z), 20, 0.5, 9);
      const wantAmp = dsw < 10 && !looked ? (settings.reduceFlashing ? 0.16 : 0.3) : 0;
      swayAmp += (wantAmp - swayAmp) * Math.min(1, dt * (wantAmp ? 0.8 : 6));
      bob.rotation.z = Math.sin(clock * 1.8) * swayAmp; bob.rotation.x = Math.sin(clock * 1.3 + 1) * swayAmp * 0.6;
    },
  };
}
