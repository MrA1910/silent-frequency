// The vault room (step 20): three tuning forks with their mercury trays on a bench, three lock plates above them, the vault door ahead.
// Sealed and empty: no Listener exists here. Strike a fork (E) and its pattern stands on the mercury; strike the one the marked lock
// shows (forksLogic.js). All three open -> the wheel turns, the door swings, the Chapter 2 end card. Checkpoint `vault` (locks are kept).
// With the BCT dead everything is read by eye: blurred prongs, jumping dust, the pattern. No flashing anywhere.
import * as THREE from 'three';
import { Particles, softDotTexture } from '../fx.js';
import { settings } from '../settings.js';
import { ACT2, surface, rbox, Batch, glow, card, FONT } from '../look.js';
import { wedgeMesh, panel } from './wedges.js';
import { addProp } from './ch2Props.js';
import { makeDoor } from './door.js';
import { FORKS } from './forkData.js';
import { drawPattern, drawSketch } from './forkArt.js';
import { makeLocks, ORDER } from './forksLogic.js';

const V3 = (x, y, z) => new THREE.Vector3(x, y, z);
const SHOW = 7;                              // seconds a pattern stays on the mercury (strike again any time)
const STATION_Z = [1.1, -0.2, -1.5];         // forks A, B, C, left to right as she faces the bench
const SIZE = [1.5, 1.22, 0.95];              // big, mid, small fork
const PLATE_Z = [0.75, -0.2, -1.15];         // locks 1, 2, 3
const TABLE = 0.75, WALL = -4, BACK = -4.5;
const ease = k => { k = Math.max(0, Math.min(1, k)); return k * k * (3 - 2 * k); };

export function buildForks(ctx) {
  const { player, shake } = ctx;
  const group = new THREE.Group();
  const metal = surface('metal', { color: 0x4a4e55 }), wall = surface('concrete', { color: 0x2c2f35 }), wood = surface('rust', { color: 0x6a5a48 }), ply = surface('rust', { color: 0x7a6a56 });
  const locks = makeLocks();

  /* ---------- the room: 8 x 9 m ---------- */
  const b = new Batch();
  b.add(new THREE.BoxGeometry(8.4, 0.2, 9.4), metal, 0, -0.1, 0, { ao: 0 });
  b.add(new THREE.BoxGeometry(8.4, 0.2, 9.4), wall, 0, 3.3, 0, { ao: 0 });
  for (const z of [-4.6, 4.6]) b.add(new THREE.BoxGeometry(8.4, 3.4, 0.2), wall, 0, 1.6, z, { ao: 0 });
  for (const x of [-4.1, 4.1]) b.add(new THREE.BoxGeometry(0.2, 3.4, 9.4), wall, x, 1.6, 0, { ao: 0 });
  b.add(rbox(1.25, 0.08, 4.2, 0.02), wood, -3.38, TABLE - 0.04, -0.2);
  for (const x of [-3.9, -2.85]) for (const z of [-2.2, -0.2, 1.8]) b.add(rbox(0.08, TABLE - 0.08, 0.08, 0.01), metal, x, (TABLE - 0.08) / 2, z);
  b.build(group);
  const list = [];
  panel(list, V3(4, 1.5, 0), V3(-1, 0, 0), V3(0, 0, 1), 9, 3, null);
  panel(list, V3(0, 1.5, 4.5), V3(0, 0, -1), V3(-1, 0, 0), 8, 3, (k, r) => k >= 6 && k <= 9 && r <= 4);       // the door she came through
  panel(list, V3(0, 1.5, BACK), V3(0, 0, 1), V3(1, 0, 0), 8, 3, k => k >= 4 && k <= 11);                        // round the vault
  panel(list, V3(WALL, 1.5, 0), V3(1, 0, 0), V3(0, 0, -1), 9, 3, k => k >= 4 && k <= 13);                       // behind the bench: bare
  panel(list, V3(0, 3.2, 0), V3(0, -1, 0), V3(1, 0, 0), 8, 9, null);
  group.add(wedgeMesh(list));
  makeDoor(group, 0, 4.49, Math.PI);

  const colliders = [
    new THREE.Box3(V3(-4.3, 0, -4.8), V3(4.3, 3, -4.05)), new THREE.Box3(V3(-4.3, 0, 4.15), V3(4.3, 3, 4.8)),
    new THREE.Box3(V3(3.6, 0, -4.8), V3(4.3, 3, 4.8)), new THREE.Box3(V3(-4.3, 0, -4.8), V3(-3.6, 3, 4.8)),
    new THREE.Box3(V3(-4, 0, -2.35), V3(-2.75, 1.2, 1.95)),   // the bench
  ];

  /* ---------- the vault door, with darkness behind it ---------- */
  const hole = new THREE.Mesh(new THREE.CircleGeometry(1.2, 40), new THREE.MeshBasicMaterial({ color: 0x010102, fog: false })); hole.position.set(0, 1.35, BACK + 0.01); group.add(hole);
  let vaultDoor = null, wheel = null;
  addProp(group, 'Vault', new THREE.Mesh(rbox(2.4, 2.6, 0.2, 0.03), surface('metal', { color: 0x6a7279 })).translateY(1.3), o => {
    vaultDoor = o.getObjectByName('VaultDoor'); wheel = o.getObjectByName('VaultWheel');
  }).position.set(0, 0, BACK + 0.26);

  /* ---------- the three stations ---------- */
  const steel = new THREE.MeshStandardMaterial({ color: 0x8d939b, metalness: 0.6, roughness: 0.3 });
  const chevron = (color, s) => { const m = new THREE.Mesh(new THREE.ConeGeometry(0.09, 0.14, 4), new THREE.MeshBasicMaterial({ color, fog: false })); m.rotation.x = Math.PI; m.scale.setScalar(s); group.add(m); return m; };
  const stations = FORKS.map((f, i) => {
    const z = STATION_Z[i], s = SIZE[i];
    const ghosts = [], fork = addProp(group, 'TuningFork', new THREE.Mesh(rbox(0.06, 0.45, 0.02, 0.005), steel).translateY(0.24), o => {
      const prongs = o.getObjectByName('ForkProngs');
      const meshes = []; prongs?.traverse(m => m.isMesh && meshes.push(m));   // collect first: the copies are children too
      meshes.forEach(m => {
        for (const side of [-1, 1]) {   // two faint copies either side: the blur of a ringing prong
          const g = new THREE.Mesh(m.geometry, new THREE.MeshBasicMaterial({ color: 0xdfe7ef, transparent: true, opacity: 0, depthWrite: false }));
          m.add(g); ghosts.push({ g, side });
        }
      });
    });
    fork.position.set(-3.68, TABLE, z); fork.rotation.y = Math.PI / 2; fork.scale.setScalar(s);
    const tray = addProp(group, 'MercuryTray', new THREE.Mesh(new THREE.CylinderGeometry(0.21, 0.21, 0.06, 24), surface('metal', { color: 0x8a6a3a })).translateY(0.09));
    tray.position.set(-3.12, TABLE, z); tray.scale.setScalar(1.6);
    // the pattern: pale lines on a dark disc just above the mercury, painted once, faded in and out
    const art = card(256, 256, g => {
      g.clearRect(0, 0, 256, 256);
      g.fillStyle = 'rgba(14,18,24,.82)'; g.beginPath(); g.arc(128, 128, 127, 0, Math.PI * 2); g.fill();
      g.strokeStyle = '#eef4f8'; g.lineWidth = 7; g.lineJoin = g.lineCap = 'round'; drawPattern(g, f, 128, 128, 120);
    });
    const disc = new THREE.Mesh(new THREE.CircleGeometry(0.27, 40), new THREE.MeshBasicMaterial({ map: art.tex, transparent: true, opacity: 0, depthWrite: false, toneMapped: false, fog: false }));
    disc.rotation.set(-Math.PI / 2, 0, Math.PI / 2); disc.position.set(-3.12, TABLE + 0.178, z); group.add(disc);
    const tag = card(64, 64, g => { g.fillStyle = '#cfc2a0'; g.fillRect(0, 0, 64, 64); g.fillStyle = '#1d1a14'; g.font = '800 44px ' + FONT; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(f.tag, 32, 34); });
    const label = new THREE.Mesh(new THREE.PlaneGeometry(0.14, 0.14), new THREE.MeshBasicMaterial({ map: tag.tex, color: 0x9a9a9a }));
    label.rotation.y = Math.PI / 2; label.position.set(-2.745, TABLE - 0.12, z); group.add(label);
    return { f, z, art, tag, disc, ghosts, t: 99 };
  });

  /* ---------- the lock plates, the arrow on the current lock, the hint arrow ---------- */
  const fail = { i: -1, t: 0 };
  const plates = ORDER.map((id, i) => {
    const f = FORKS.find(x => x.id === id);
    const art = card(256, 256, g => {
      const open = i < locks.open, current = i === locks.open;
      g.fillStyle = current ? '#d9c795' : open ? '#8f9a8a' : '#8a7c58'; g.fillRect(0, 0, 256, 256);
      g.strokeStyle = '#1b160e'; g.lineWidth = current ? 16 : 6; g.strokeRect(8, 8, 240, 240);
      g.lineWidth = 7; g.lineJoin = g.lineCap = 'round'; drawPattern(g, f, 128, 118, 92);
      g.fillStyle = '#1b160e'; for (let k = 0; k <= i; k++) g.fillRect(128 - (i + 1) * 11 + k * 22 + 4, 222, 10, 22);   // lock 1, 2, 3
      if (open) { g.strokeStyle = '#06210c'; g.lineWidth = 26; g.beginPath(); g.moveTo(52, 132); g.lineTo(108, 190); g.lineTo(212, 58); g.stroke(); }
      if (fail.i === i) { g.strokeStyle = '#3a0508'; g.lineWidth = 24; g.beginPath(); g.moveTo(56, 56); g.lineTo(200, 190); g.moveTo(200, 56); g.lineTo(56, 190); g.stroke(); }
    });
    const m = new THREE.Mesh(new THREE.PlaneGeometry(0.62, 0.62), new THREE.MeshBasicMaterial({ map: art.tex, color: 0xb8b8b8 }));
    m.rotation.y = Math.PI / 2; m.position.set(WALL + 0.03, 2.02, PLATE_Z[i]); group.add(m);
    return art;
  });
  const lockArrow = chevron(0xffe2a0, 1.2), hintArrow = chevron(0xffffff, 1.4);

  // Julian's page again (she cannot go back to the camp)
  const sketchArt = card(768, 288, drawSketch);
  const sheet = new THREE.Mesh(new THREE.PlaneGeometry(1.4, 0.525), new THREE.MeshStandardMaterial({ map: sketchArt.tex, roughness: 0.9 }));
  sheet.rotation.y = Math.PI / 2; sheet.position.set(WALL + 0.02, 1.75, 1.8); group.add(sheet);

  /* ---------- light: warm over the bench, cold over the vault ---------- */
  group.add(new THREE.HemisphereLight(0x6a64a0, 0x18161e, 0.8));
  for (const [c, x, y, z, i] of [[0xffb266, -2.3, 2.8, -0.2, 6], [0x9ab0ff, 0.4, 2.7, -2.6, 5]]) { const l = new THREE.PointLight(c, i, 9, 1.5); l.position.set(x, y, z); group.add(l); }
  const pool = glow(3, 3, 0xffa24a, 0.12); pool.rotation.x = -Math.PI / 2; pool.position.set(-2.2, 0.02, -0.2); group.add(pool);
  const dust = new Particles(group, 300, { color: 0xb9ad98, size: 0.05, map: softDotTexture(), opacity: 0.8, gravity: -0.9, drag: 1.2 });

  // the rubber mallet she already carries
  const mallet = new THREE.Group();
  { const handle = new THREE.Mesh(new THREE.CylinderGeometry(0.014, 0.016, 0.26, 10), surface('rust', { color: 0x8a6a48 }));
    const head = new THREE.Mesh(new THREE.CylinderGeometry(0.038, 0.038, 0.1, 14), new THREE.MeshStandardMaterial({ color: 0x17181a, roughness: 0.9 }));
    head.rotation.z = Math.PI / 2; head.position.y = 0.14; mallet.add(handle, head);
    mallet.rotation.x = -0.9; mallet.scale.setScalar(0.5); mallet.userData.offset = V3(0, 0.01, -0.03); }

  /* ---------- the puzzle ---------- */
  let opening = -1, clunks = 0, fromYaw = 0, done = false;
  const repaint = () => plates.forEach(p => p.paint());
  function strike(s) {
    if (opening >= 0) return;
    ctx.hands.play('tap', 0.5); s.t = 0; shake.add(settings.reduceFlashing ? 0.04 : 0.1);
    for (let i = 0; i < 26; i++) dust.spawn(-3.12 + (Math.random() - 0.5) * 0.8, TABLE + 0.02, s.z + (Math.random() - 0.5) * 0.9, 0, 0.35 + Math.random() * 0.5, 0, 1.2);
    const lock = locks.open, result = locks.strike(s.f.id);
    if (result === 'open') {
      fail.i = -1; repaint(); shake.add(0.3); dust.burst(V3(0, 2.6, BACK + 0.5), 60, 0.8, 1.6, 0);
      ctx.flags.add('lock_' + locks.open);
      if (locks.done) { ctx.flags.add('vault_open'); ctx.checkpoint('vault'); startOpening(); } else ctx.checkpoint('vault');
    } else if (result !== 'done') {
      fail.i = lock; fail.t = 1.6; repaint();
      if (locks.hint && !ctx.flags.has('hard')) ctx.tutorial('tut_vault_hint_' + locks.want, 8);
    }
  }
  function startOpening() {
    opening = 0; clunks = 0; player.frozen = true; fromYaw = player.yaw;
    ctx.objective('obj_vault_open'); ctx.tutorial(null); ctx.hands.holdTool(null);
  }
  function updateOpening(dt) {
    opening += dt;
    const to = Math.atan2(player.pos.x, player.pos.z - BACK);   // yaw that looks at the door
    let turn = to - fromYaw; turn = Math.atan2(Math.sin(turn), Math.cos(turn));
    const k = ease((opening - 0.6) / 1.4);
    player.yaw = fromYaw + turn * k; player.pitch += (0 - player.pitch) * Math.min(1, dt * 2);
    if (clunks < 3 && opening > 2.2 + clunks * 0.6) { clunks++; shake.add(0.4); dust.burst(V3((clunks - 2) * 1.2, 2.4, BACK + 0.5), 40, 0.7, 1.4, 0); }   // the magnetic locks
    if (wheel) wheel.rotation.z = -ease((opening - 4) / 2) * Math.PI * 2.5;
    if (vaultDoor) vaultDoor.rotation.y = -ease((opening - 6) / 3) * 1.7;
    if (opening > 6 && opening < 9) shake.add(dt * (settings.reduceFlashing ? 0.3 : 0.7));
    if (opening > 10 && !done) { done = true; ctx.end(); }
  }

  const items = stations.map(s => ({ pos: V3(-3.5, 1.32, s.z), radius: 2.8, cone: 24, icon: 'hand', promptKey: 'p_strike_fork', quiet: () => s.t < SHOW, enabled: () => opening < 0, use: () => strike(s) }));
  items.push({ pos: V3(0, 1.35, -3.9), radius: 2.6, cone: 30, icon: 'eye', promptKey: 'p_vault_door', enabled: () => opening < 0, use: () => ctx.say('vault_locked', 4) });

  return {
    group, colliders, interactables: items, envIntensity: 0.1, grade: ACT2,
    fog: new THREE.FogExp2(ACT2.fog, 0.04),
    danger: () => false,
    hint: () => opening < 0 ? ['vault', 'hint_vault'] : null,
    onEnter(at) {
      opening = -1; done = false; fail.i = -1; dust.clear();
      locks.restore([1, 2, 3].filter(n => ctx.flags.has('lock_' + n)).length);
      if (vaultDoor) vaultDoor.rotation.y = 0;
      if (wheel) wheel.rotation.z = 0;
      stations.forEach(s => { s.t = 99; s.art.paint(); s.tag.paint(); });
      sketchArt.paint(); repaint();
      player.set(-0.6, 2.6, 0.35, -0.05);
      ctx.compass.set(null); ctx.hands.holdTool(mallet);
      ctx.objective('obj_vault');
      if (!at) ctx.after(1.2, () => ctx.checkpoint('vault'));
      if (locks.done) ctx.after(1.5, startOpening);   // Continue after the last lock
      else if (!at) ctx.after(2, () => ctx.tutorial('tut_vault', 5));
    },
    onLeave() { ctx.hands.holdTool(null); },
    debugSkip() { const s = stations.find(x => x.f.id === locks.want); if (s) strike(s); },
    get locks() { return locks; },
    update(dt) {
      ctx.hands.set('idle');
      for (const s of stations) {
        s.t += dt;
        s.disc.material.opacity = s.t < SHOW ? Math.min(1, s.t / 0.25, (SHOW - s.t) / 0.8) : 0;
        const ring = Math.max(0, 1 - s.t / 3);   // the fork rings for 3 s
        for (const { g, side } of s.ghosts) {
          g.material.opacity = 0.4 * ring;
          g.position.x = side * ring * 0.014 * (settings.reduceFlashing ? 1 : Math.abs(Math.sin(s.t * 34)));
        }
      }
      if (fail.i >= 0 && (fail.t -= dt) <= 0) { fail.i = -1; repaint(); }
      lockArrow.visible = !locks.done && opening < 0;
      if (lockArrow.visible) lockArrow.position.set(WALL + 0.14, 2.47, PLATE_Z[locks.open]);
      hintArrow.visible = locks.hint && opening < 0 && !ctx.flags.has('hard');
      if (hintArrow.visible) { const i = FORKS.findIndex(f => f.id === locks.want); hintArrow.position.set(-3.68, TABLE + 0.6 * SIZE[i], STATION_Z[i]); }
      dust.update(dt);
      if (opening >= 0) updateOpening(dt);
    },
  };
}
