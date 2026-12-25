// The Listeners (step 19): three halls after Julian's camp. A: one Listener behind a fence (watch it safely, throw a can), B: one to sneak past, C: two.
// Blind, they hunt by floor vibration only (entities/listenerBrain.js). With the BCT dead everything is read by eye: dust puffs, shaking lamps and wedges,
// the ear sign when one has heard her. A leaking pipe hides quiet steps on the drop: a bonus, never the only way. Ends at a placeholder vault door (step 20).
import * as THREE from 'three';
import { Particles } from '../fx.js';
import { settings } from '../settings.js';
import { ACT2, surface, rbox, Batch, glow } from '../look.js';
import { makeListener, L, DRIP, dripMasks, dripPhase } from '../entities/listenerBrain.js';
import { createListener } from '../entities/listener.js';
import { wedgeMesh, panel, baffle } from './wedges.js';
import { makeDoor } from './door.js';
import { HALL, WALLS, FENCE, BLOCKS, LISTENERS, DRIPS, CANS, SPAWN, STAGE_OF, CHECK_Z, DOOR, solidAt } from './listenersData.js';

const V3 = (x, y, z) => new THREE.Vector3(x, y, z);
const box = (w, pad) => new THREE.Box3(V3(w.x0 - pad, 0, w.z0 - pad), V3(w.x1 + pad, 3, w.z1 + pad));
const stageOf = z => (z > -22 ? 1 : z > -46 ? 2 : 3);
const inCage = (x, z) => x < FENCE.x0 && z < -2 && z > -22;

// an uneven soft blob for the dust puffs: many faint dots, thin at the rim
export function cloudTexture() {
  const c = document.createElement('canvas'); c.width = c.height = 64;
  const g = c.getContext('2d');
  for (let i = 0; i < 28; i++) {
    const a = Math.random() * Math.PI * 2, d = Math.random() * 17, x = 32 + Math.cos(a) * d, y = 32 + Math.sin(a) * d, r = 6 + Math.random() * 9;
    const s = g.createRadialGradient(x, y, 0, x, y, r); s.addColorStop(0, 'rgba(255,255,255,.3)'); s.addColorStop(1, 'rgba(255,255,255,0)');
    g.fillStyle = s; g.fillRect(x - r, y - r, r * 2, r * 2);
  }
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

export function buildListeners(ctx) {
  const { player, shake } = ctx;
  const group = new THREE.Group();
  const concrete = surface('concrete', { color: 0x2c2f35 }), metal = surface('metal', { color: 0x4a4e55 }), rust = surface('rust', { color: 0x5b4a40 });

  /* ---------- hall: floor, ceiling, walls, fence, rack ---------- */
  const b = new Batch(), midZ = (HALL.z0 + HALL.z1) / 2, lenZ = HALL.z0 - HALL.z1;
  b.add(new THREE.BoxGeometry(12.6, 0.2, lenZ + 0.6), metal, 0, -0.1, midZ, { ao: 0 });
  b.add(new THREE.BoxGeometry(12.6, 0.2, lenZ + 0.6), concrete, 0, 3.1, midZ, { ao: 0 });
  for (const w of WALLS) b.add(new THREE.BoxGeometry(w.x1 - w.x0, 3.2, w.z1 - w.z0), concrete, (w.x0 + w.x1) / 2, 1.5, (w.z0 + w.z1) / 2, { ao: 0 });
  for (let z = FENCE.z0 + 0.1; z < FENCE.z1; z += 0.22) b.add(rbox(0.03, 2.9, 0.03, 0.005), metal, (FENCE.x0 + FENCE.x1) / 2, 1.45, z, { ao: 0 });   // bars you see through
  for (const y of [0.15, 1.2, 2.85]) b.add(rbox(0.07, 0.07, FENCE.z1 - FENCE.z0, 0.01), metal, (FENCE.x0 + FENCE.x1) / 2, y, (FENCE.z0 + FENCE.z1) / 2, { ao: 0 });
  for (const k of BLOCKS) {   // a steel rack: frame, shelves, a crate
    const cx = (k.x0 + k.x1) / 2, cz = (k.z0 + k.z1) / 2;
    for (const sx of [k.x0 + 0.05, k.x1 - 0.05]) for (const sz of [k.z0 + 0.05, k.z1 - 0.05]) b.add(rbox(0.1, 2.3, 0.1, 0.01), metal, sx, 1.15, sz);
    for (const y of [0.3, 1.0, 1.7, 2.3]) b.add(rbox(k.x1 - k.x0, 0.06, k.z1 - k.z0, 0.01), metal, cx, y, cz);
    b.add(rbox(0.9, 0.5, 0.7, 0.02), rust, cx - 0.3, 1.28, cz - 0.8, { ry: 0.2 }); b.add(rbox(0.7, 0.4, 0.6, 0.02), rust, cx + 0.3, 0.52, cz + 1.0, { ry: -0.3 });
  }
  b.build(group);
  // foam on the long walls and the ceiling, one mesh per stage so the far ones are skipped
  for (const [z0, z1] of [[2, -22], [-22, -46], [-46, -72]]) {
    const list = [], zc = (z0 + z1) / 2, len = z0 - z1;
    panel(list, V3(-6, 1.5, zc), V3(1, 0, 0), V3(0, 0, -1), len, 3, null);
    panel(list, V3(6, 1.5, zc), V3(-1, 0, 0), V3(0, 0, 1), len, 3, null);
    panel(list, V3(0, 3, zc), V3(0, -1, 0), V3(1, 0, 0), 12, len, null);
    group.add(wedgeMesh(list));
  }

  const colliders = [...WALLS.map(w => box(w, 0.4)), ...BLOCKS.map(k => box(k, 0.35))];
  const throwCols = colliders.slice();                 // the fence stops her but never a thrown can
  const fenceBox = box(FENCE, 0.3); colliders.push(fenceBox);

  /* ---------- the way out: a steel door to the vault room (world/forks.js) ---------- */
  const door = makeDoor(group, DOOR.x, HALL.z1 + 0.01);

  /* ---------- light: a dim warm lamp over each patrol, small wall lamps (fake: glow only) along the routes ---------- */
  group.add(new THREE.HemisphereLight(0x8078b8, 0x2a2636, 1.3));
  const lamps = [];
  for (const [x, z] of [[-3.6, -13], [0, -35], [0, -58]]) {
    const pl = new THREE.PointLight(0xffb266, 9, 18, 1.4); pl.position.set(x, 2.6, z); group.add(pl); lamps.push(pl);
    const h = glow(1.6, 1.6, 0xffa24a, 0.45); h.rotation.x = Math.PI / 2; h.position.set(x, 2.98, z); group.add(h);
    const pool = glow(7, 7, 0xffa24a, 0.12); pool.rotation.x = -Math.PI / 2; pool.position.set(x, 0.02, z); group.add(pool);
  }
  const bulb = new THREE.MeshBasicMaterial({ color: 0xffc888 }), bulbGeo = new THREE.SphereGeometry(0.06, 10, 8);
  for (const [x, z] of [[-5.6, -6], [-5.6, -19], [-5.6, -29], [5.6, -29], [-5.6, -41], [5.6, -41], [-5.6, -53], [5.6, -53], [-5.6, -63], [5.6, -63]]) {
    const in1 = x < 0 ? 1 : -1;
    const lamp = new THREE.Mesh(bulbGeo, bulb); lamp.position.set(x + in1 * 0.05, 1.5, z); group.add(lamp);
    const halo = glow(1.6, 1.6, 0xffa24a, 0.35); halo.rotation.y = in1 * Math.PI / 2; halo.position.set(x + in1 * 0.02, 1.5, z); group.add(halo);
    const pool = glow(3.4, 3.4, 0xffa24a, 0.14); pool.rotation.x = -Math.PI / 2; pool.position.set(x + in1 * 1.3, 0.03, z); group.add(pool);
  }
  // the jump scare borrows the first lamp (far behind wherever she can be caught): one light less to shade every frame
  const faceLight = lamps[0], lampHome = faceLight.position.clone();
  const restLamp = () => { faceLight.position.copy(lampHome); faceLight.color.set(0xffb266); faceLight.intensity = 9; faceLight.distance = 18; faceLight.decay = 1.4; };

  /* ---------- the leaks: a bead, a falling drop, a ring where it lands, and the pale pool that shows where steps are hidden ---------- */
  const dropMat = new THREE.MeshBasicMaterial({ color: 0xdff0ff, fog: false });
  const drips = DRIPS.map(d => {
    const pipe = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.05, 0.3, 8), metal); pipe.position.set(d.x, 3.0, d.z); group.add(pipe);
    const drop = new THREE.Mesh(new THREE.SphereGeometry(0.045, 10, 8), dropMat); drop.scale.y = 1.5; group.add(drop);
    const ring = new THREE.Mesh(new THREE.RingGeometry(0.9, 1, 40), new THREE.MeshBasicMaterial({ color: 0xdff0ff, transparent: true, opacity: 0, depthWrite: false, fog: false })); ring.rotation.x = -Math.PI / 2; ring.position.set(d.x, 0.03, d.z); group.add(ring);
    const pool = glow(DRIP.radius * 2, DRIP.radius * 2, 0x9fc8ff, 0.1); pool.rotation.x = -Math.PI / 2; pool.position.set(d.x, 0.025, d.z); group.add(pool);
    const puddle = glow(1.4, 1.4, 0xbcd8ff, 0.3); puddle.rotation.x = -Math.PI / 2; puddle.position.set(d.x, 0.03, d.z); group.add(puddle);
    return { d, drop, ring };
  });

  /* ---------- hanging wedges and lamps that shake when one is near ---------- */
  const swayers = [];
  { const wire = new THREE.MeshBasicMaterial({ color: 0x20232a });
    for (const [x, z] of [[-3.5, -6], [3.8, -16], [-3.5, -30], [4, -40], [-3.8, -52], [3.6, -54], [-3.6, -66], [3.8, -67]]) {
      const g = new THREE.Group(), bob = new THREE.Group(), wd = baffle(), wr = new THREE.Mesh(new THREE.CylinderGeometry(0.008, 0.008, 1.2, 5), wire);
      wd.scale.setScalar(1.3); wr.position.y = -0.6; bob.position.y = -0.9; bob.add(wd); g.add(wr, bob); g.position.set(x, 3.0, z); group.add(g); swayers.push({ g, bob, x, z, ph: x * 3 + z });
    } }

  /* ---------- dust and cans ---------- */
  const dust = new Particles(group, 500, { color: 0x776a5c, size: 0.5, map: cloudTexture(), opacity: 0.38, gravity: -0.05, drag: 1.8, puff: true });
  dust.mat.fog = false;
  const looks = LISTENERS.map(() => createListener({ dust })); looks.forEach(l => group.add(l.object));
  let brains = [];
  const canGeo = new THREE.CylinderGeometry(0.042, 0.042, 0.11, 12), canMat = surface('rust', { color: 0xa0603a });
  const first = ctx.thrower.rocks.length, interactables = [];
  for (const [, x, z] of CANS) interactables.push(ctx.thrower.rock(group, x, z, { y: 0.055, geo: canGeo, mat: canMat, promptKey: 'p_pick_can' }));
  const cans = ctx.thrower.rocks.slice(first);

  const doorItem = { pos: V3(DOOR.x, 1.3, DOOR.z + 1.2), radius: 3.4, cone: 60, icon: 'hand', promptKey: 'p_maze_door', enabled: () => true, use() { leaving = true; door.open(); ctx.goto('deep'); } };   // the hall holds still during the fade
  interactables.push(doorItem);

  /* ---------- state ---------- */
  const fails = { 2: 0, 3: 0 };   // deaths per stage: three of them gives a longer warning and a hint
  let leaving = false, seenAlerts = [], stage = 1, cp = { b: false, c: false }, dying = null, clock = 0, tipStage = 0, dripTip = false, pl = { x: 0, z: 0 };
  const stageBrains = s => brains.filter((_, i) => LISTENERS[i].stage === s);
  const reset = at => {
    brains = LISTENERS.map(l => makeListener({ path: l.path, bounds: l.bounds || null, delay: 0, solid: (x, z) => solidAt(x, z, 0.35), ears: ctx.flags.has('hard') ? 1.35 : 1 }));
    const s = STAGE_OF[at] || 1;
    brains.forEach((br, i) => { br.hard = LISTENERS[i].stage === s && (fails[s] || 0) >= 3; });
    seenAlerts = brains.map(() => 0);
  };
  const hear = ev => {
    const masked = ev.source === 'player' && drips.some(k => dripMasks(ctx.time, ev.pos, k.d));
    for (const br of brains) br.hear(ev, pl, masked);
  };
  const threat = () => brains.some((br, i) => !LISTENERS[i].caged && (br.state === 'alert' || br.state === 'lunge' || Math.hypot(br.x - pl.x, br.z - pl.z) < 7));

  function die(br) {
    if (dying) return;
    const dx = br.x - pl.x, dz = br.z - pl.z, d = Math.hypot(dx, dz) || 1;
    dying = { t: 0, br, x: dx / d, z: dz / d };
    if (stage >= 2) fails[stage] = (fails[stage] || 0) + 1;
    ctx.scare(true, 0.03); ctx.objective(null);
  }
  function updateDying(dt) {
    dying.t += dt;
    player.yaw = Math.atan2(-dying.x, -dying.z); player.pitch = 0;
    shake.add(dt * (settings.reduceFlashing ? 0.5 : 1.2));
    if (dying.t >= 0.8) { dying = null; restLamp(); ctx.death(); }
  }
  // after the looks have moved: its head 0.7 m in front of her eyes, lit from just above her
  const eye = new THREE.Vector3();
  const pinFace = () => {
    const { x, z, br } = dying;
    eye.set(player.pos.x + x * 0.7, player.eye - 0.04, player.pos.z + z * 0.7);
    looks[brains.indexOf(br)].pin(eye, Math.atan2(-x, -z));
    faceLight.position.set(player.pos.x + x * 0.15 - z * 0.3, player.eye + 0.25, player.pos.z + z * 0.15 + x * 0.3);
    faceLight.color.set(0xdfe6ff); faceLight.intensity = 2; faceLight.distance = 3; faceLight.decay = 1.5;
  };

  const sway = dt => {
    for (const s of swayers) {
      let near = 99; brains.forEach(br => { near = Math.min(near, Math.hypot(br.x - s.x, br.z - s.z)); });
      const amp = near < 9 ? (settings.reduceFlashing ? 0.1 : 0.2) * (1 - near / 9) : 0;
      s.amp = (s.amp || 0) + (amp - (s.amp || 0)) * Math.min(1, dt * 2);
      s.bob.rotation.z = Math.sin(clock * 3.1 + s.ph) * s.amp; s.bob.rotation.x = Math.sin(clock * 2.3 + s.ph * 1.7) * s.amp * 0.6;
    }
  };
  const dripUpdate = () => {
    for (const k of drips) {
      const ph = dripPhase(ctx.time, k.d.t0), fall = DRIP.period - DRIP.fall;
      if (ph >= fall) { const f = (ph - fall) / DRIP.fall; k.drop.visible = true; k.drop.position.set(k.d.x, 2.85 - 2.8 * f * f, k.d.z); k.drop.scale.set(1, 1.5, 1); }
      else if (ph > 0.9) { k.drop.visible = true; const g = (ph - 0.9) / (fall - 0.9); k.drop.position.set(k.d.x, 2.86, k.d.z); k.drop.scale.set(0.4 + g * 0.6, (0.4 + g * 0.6) * 1.2, 0.4 + g * 0.6); }   // a bead swelling at the pipe
      else k.drop.visible = false;
      const r = ph < 0.6 ? ph / 0.6 : 1;   // the ring: spreads and fades after each landing
      k.ring.scale.setScalar(0.1 + r * 1.2); k.ring.material.opacity = ph < 0.6 ? 0.8 * (1 - r) : 0;
    }
  };
  // a can that cannot be reached (in the cage) comes back after 3 s; one left far away comes back after 6 s
  const canTick = dt => {
    for (const r of cans) {
      if (ctx.thrower.carried === r || ctx.thrower.flying.includes(r) || !r.mesh.visible) { r.lostT = 0; continue; }
      const home = Math.hypot(r.pos.x - r.home.x, r.pos.z - r.home.z) < 0.05;
      if (home) { r.lostT = 0; continue; }
      const away = Math.hypot(r.pos.x - pl.x, r.pos.z - pl.z) > 12;
      r.lostT = (r.lostT || 0) + dt;
      if ((inCage(r.pos.x, r.pos.z) && r.lostT > 3) || (away && r.lostT > 6)) { ctx.thrower.place(r, r.home); r.lostT = 0; }
    }
  };

  const objFor = () => (player.pos.z < -66 ? 'obj_listen_door' : ['obj_listen_a', 'obj_listen_b', 'obj_listen_c'][stage - 1]);

  return {
    group, colliders, interactables, envIntensity: 0.1, grade: ACT2,
    fog: new THREE.FogExp2(ACT2.fog, 0.045),
    throwColliders: () => throwCols,
    get brains() { return brains; },   // for tests and the debug console
    danger: threat,
    hint: () => ['ls' + stage, ['hint_listen_a', 'hint_listen_b', 'hint_listen_c'][stage - 1]],
    onEnter(at) {
      reset(at); dust.clear(); door.reset(); leaving = false; dying = null; restLamp(); clock = 0;
      const s = SPAWN[at || 'listeners'] || SPAWN.listeners; player.set(s[0], s[1], 0, 0);
      stage = STAGE_OF[at] || 1; tipStage = 0; dripTip = false;
      cp = { b: stage >= 2, c: stage >= 3 };
      ctx.compass.set(null); ctx.thrower.reset();
      ctx.vibes.subscribe(hear);
      ctx.objective(objFor());
      if (!at) ctx.after(1.2, () => ctx.checkpoint('listeners'));
      if (stage >= 2 && fails[stage] >= 3 && !ctx.flags.has('hard')) ctx.after(1.5, () => ctx.tutorial('tut_listen_hard', 6));
    },
    debugSkip() { player.pos.set(DOOR.x, 0, DOOR.z + 1.5); },
    update(dt) {
      clock += dt; pl = { x: player.pos.x, z: player.pos.z };
      ctx.hands.set('idle');
      door.update(dt);
      if (dying) { updateDying(dt); } else if (!leaving) {
        brains.forEach((br, i) => {
          const r = br.update(dt, pl);
          if (r === 'caught') die(br);
          else if (r === 'caged') { shake.add(0.25); dust.burst({ x: FENCE.x0 - 0.2, y: 1, z: br.z }, 12, 0.8, 1.6, 0.2); }
          if (br.alerts !== seenAlerts[i]) {   // it has just heard her: say so by eye
            seenAlerts[i] = br.alerts;
            if (!LISTENERS[i].caged) { shake.add(settings.reduceFlashing ? 0.06 : 0.12); ctx.tutorial('tut_listen_freeze', 3, true); }
          }
        });
      }
      brains.forEach((br, i) => { looks[i].update(dt, br, clock); looks[i].object.visible = Math.abs(br.z - pl.z) < 25; });   // skinned and never culled: skip the far halls
      if (dying) { pinFace(); ctx.scareView = true; }
      dust.update(dt); dripUpdate(); sway(dt); canTick(dt);
      // near a Listener the floor trembles a little (steady, no flash)
      let near = 99; brains.forEach((br, i) => { if (!LISTENERS[i].caged || br.moving) near = Math.min(near, Math.hypot(br.x - pl.x, br.z - pl.z)); });
      if (near < 4 && !dying) shake.add(dt * 0.05 * (1 - near / 4));
      // stages: where she is, the checkpoints, the tips
      stage = Math.max(stage, stageOf(pl.z));
      // saved even while one is after her (a reload resets them): a runner is heard before the line and must not lose the stage
      if (stage >= 2 && !cp.b && pl.z < CHECK_Z.listeners_b) { cp.b = true; ctx.checkpoint('listeners_b'); }
      if (stage >= 3 && !cp.c && pl.z < CHECK_Z.listeners_c) { cp.c = true; ctx.checkpoint('listeners_c'); }
      if (tipStage !== stage && !ctx.cards.isOpen) {
        tipStage = stage; ctx.objective(objFor());
        ctx.tutorial(['tut_listen_a', 'tut_listen_b', 'tut_listen_c'][stage - 1], 5);
      }
      if (!dying && ctx.objectiveKey !== objFor() && tipStage === stage) ctx.objective(objFor());
      if (!dripTip && drips.some(k => Math.hypot(k.d.x - pl.x, k.d.z - pl.z) < DRIP.radius)) { dripTip = true; ctx.tutorial('tut_listen_drip', 5); }
      if (ctx.thrower.carried) ctx.tutorial('tut_throw', 0, false, () => !ctx.thrower.carried);   // she holds a can: the throw key stays up until she throws
    },
  };
}
