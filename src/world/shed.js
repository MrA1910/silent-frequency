// The Grounds Maintenance shed by the tree line (§19 step 9): jammed door, bolt cutters, window scare, logbook page,
// and the padlock on the service door that the cutters open. Part of the prologue area, so the window looks outside for real.
import * as THREE from 'three';
import { COLORS } from '../fx.js';
import { settings } from '../settings.js';
import { surface, rbox, Batch, glow, card, FONT } from '../look.js';
import { t } from '../i18n.js';
import { openNote, noteOpen } from '../ui/notes.js';
import { makeSlider, makeJerk } from '../systems/drag.js';
import { footprints, lamp } from '../systems/guide.js';
import { createShadowFigure } from '../entities/shadowFigure.js';
import { placeIndoor } from './indoor.js';
import { gazeAt, makeHandPrint, refresh } from '../systems/dread.js';

export const SHED = { x0: -8.6, x1: -4.6, z0: -17.5, z1: -13.5 };
const { x0, x1, z0, z1 } = SHED, H = 2.65, DZ0 = -16.1, DZ1 = -14.9, WZ0 = -16.3, WZ1 = -14.7, WY0 = 1.2, WY1 = 2.35;
const zc = (z0 + z1) / 2, xc = (x0 + x1) / 2;

export function buildShed(ctx, { group, colliders, doorPoint, noise, outside, armed, lightning }) {
  const { player, shake } = ctx;
  const box = (ax, az, bx, bz) => new THREE.Box3(new THREE.Vector3(ax, 0, az), new THREE.Vector3(bx, 2, bz));
  colliders.push(box(x0 - 0.2, z0, x0, z1), box(x0 - 0.2, z0 - 0.2, x1, z0), box(x0 - 0.2, z1, x1, z1 + 0.2),
    box(x1 - 0.2, z0, x1, DZ0), box(x1 - 0.2, DZ1, x1, z1), box(x0, z0, x0 + 0.62, z1));   // walls, then the workbench
  const doorBox = new THREE.Box3();
  colliders.push(doorBox);

  const planks = surface('rust', { color: 0x6f6a62, roughness: 0.95 });
  const wood = surface('mud', { color: 0x8a7258, roughness: 0.9 });
  const tin = surface('metal', { color: 0x59605c, metalness: 0.55 });
  const steel = surface('metal', { color: 0x9aa2a8, metalness: 0.75, roughness: 0.4 });
  const cyl = (r0, r1, h, seg = 8) => new THREE.CylinderGeometry(r0, r1, h, seg);
  const b = new Batch();
  const part = (w, h, d, x, y, z, mat = planks, o = {}) => b.add(rbox(w, h, d, 0.02), mat, x, y, z, o);
  part(4, 0.06, 4, xc, 0.01, zc, wood, { ao: 0, tint: 0.55 });                                    // floor
  for (const z of [z0 - 0.06, z1 + 0.06]) part(4.2, H, 0.12, xc, H / 2, z);                       // side walls
  part(0.12, H, DZ0 - z0, x1 - 0.06, H / 2, (z0 + DZ0) / 2); part(0.12, H, z1 - DZ1, x1 - 0.06, H / 2, (z1 + DZ1) / 2);
  part(0.12, H - 2.1, DZ1 - DZ0, x1 - 0.06, (H + 2.1) / 2, -15.5);                                // over the door
  part(0.12, H, WZ0 - z0, x0 - 0.06, H / 2, (z0 + WZ0) / 2); part(0.12, H, z1 - WZ1, x0 - 0.06, H / 2, (z1 + WZ1) / 2);
  part(0.12, WY0, WZ1 - WZ0, x0 - 0.06, WY0 / 2, (WZ0 + WZ1) / 2); part(0.12, H - WY1, WZ1 - WZ0, x0 - 0.06, (H + WY1) / 2, (WZ0 + WZ1) / 2);
  for (const y of [WY0, WY1]) part(0.2, 0.07, WZ1 - WZ0 + 0.14, x0 - 0.02, y, -15.5, wood);       // window frame
  for (const z of [WZ0, -15.5, WZ1]) part(0.16, WY1 - WY0, 0.06, x0 - 0.04, (WY0 + WY1) / 2, z, wood);
  for (const s of [-1, 1]) part(4.7, 0.07, 2.55, xc, H + 0.5, zc + s * 1.16, tin, { rx: s * 0.42, ao: 0 });   // tin roof
  for (const x of [x0 - 0.06, x1 - 0.06]) for (let i = 0; i < 5; i++) part(0.12, 0.2, 3.7 - i * 0.8, x, H + 0.1 + i * 0.2, zc);   // gables
  for (let z = z0 + 0.3; z < z1; z += 0.34) if (z < DZ0 - 0.1 || z > DZ1 + 0.1) part(0.03, H, 0.04, x1 + 0.015, H / 2, z, planks, { tint: 0.5 });   // battens
  // workbench with a vice, shelf, paint tins
  part(0.62, 0.07, 3.6, x0 + 0.31, 0.88, zc, wood);
  part(0.5, 0.04, 3.4, x0 + 0.29, 0.28, zc, wood);
  for (const z of [z0 + 0.3, zc, z1 - 0.3]) for (const x of [x0 + 0.08, x0 + 0.54]) part(0.07, 0.86, 0.07, x, 0.43, z, wood);
  part(0.16, 0.14, 0.22, x0 + 0.5, 0.98, -14.35, tin);
  for (const [z, r] of [[-17.1, 0.1], [-16.8, 0.08], [-13.95, 0.11]]) b.add(cyl(r, r, 0.22, 12), steel, x0 + 0.25, 0.41, z);
  part(2.6, 0.04, 0.28, xc, 1.8, z0 + 0.15, wood);
  for (let i = 0; i < 5; i++) b.add(cyl(0.07, 0.07, 0.16 + (i % 3) * 0.06, 10), tin, xc - 1 + i * 0.5, 1.92, z0 + 0.15);
  // pegboard and its 1970s tools
  part(0.03, 1.15, 1.05, x0 + 0.02, 1.62, -14.1, wood, { ao: 0, tint: 0.75 });
  const px = x0 + 0.06;
  part(0.02, 0.5, 0.035, px, 1.75, -13.72, wood, { ao: 0 }); part(0.05, 0.06, 0.16, px, 2.0, -13.72, steel, { ao: 0 });   // hammer
  part(0.015, 0.14, 0.62, px, 2.07, -14.2, steel, { ao: 0, rx: 0.08 }); part(0.03, 0.16, 0.14, px, 2.06, -14.56, wood, { ao: 0 });   // saw
  for (let i = 0; i < 3; i++) {   // wrenches
    part(0.015, 0.26 + i * 0.05, 0.028, px, 1.25, -13.68 - i * 0.1, steel, { ao: 0 });
    b.add(new THREE.TorusGeometry(0.035, 0.011, 5, 12, 5), steel, px, 1.4 + i * 0.025, -13.68 - i * 0.1, { ry: Math.PI / 2, ao: 0 });
  }
  b.build(group);
  // Poly Haven props: metal shelf on the south wall, cabinet under the wall shelf, long crate, boxes; the ladder leans on the wall beside the door (z -16.1..-14.9 stays clear)
  placeIndoor(group, colliders, [
    ['shelf', -6.0, z1 - 0.14, Math.PI], ['cabinet', -6.3, z0 + 0.28, 0], ['ladder', -5.0, -17.1, Math.PI / 2, { tilt: 0.1 }],
    ['crate_long', -7.5, -16.9, 0], ['cardboard_box', -5.05, -13.85, 0.3], ['cardboard_box', -5.1, -13.8, 0.9, { y: 0.34, nc: 1 }], ['cardboard_box', -7.45, -13.85, -0.2],
  ]);

  // dirty glass and cobweb-grey grime on it
  const grime = card(256, 184, g => {
    g.clearRect(0, 0, 256, 184); g.fillStyle = 'rgba(70,80,72,0.34)'; g.fillRect(0, 0, 256, 184);
    for (let i = 0; i < 260; i++) { g.fillStyle = `rgba(25,28,20,${0.06 + (i % 7) * 0.04})`; const x = i * 97 % 256, y = i * 53 % 184; g.fillRect(x, y, 1 + i % 5, 4 + i % 40); }
  });
  grime.paint();
  const pane = new THREE.Mesh(new THREE.PlaneGeometry(WZ1 - WZ0, WY1 - WY0), new THREE.MeshBasicMaterial({ map: grime.tex, transparent: true, depthWrite: false, side: THREE.DoubleSide }));
  pane.position.set(x0 - 0.04, (WY0 + WY1) / 2, -15.5); pane.rotation.y = Math.PI / 2; pane.renderOrder = 2; group.add(pane);
  // light behind whatever walks past the window (no real light)
  const back = glow(9, 5.5, 0xaebfd8, 0);
  back.material.fog = false; back.position.set(x0 - 2.4, 1.9, -15.5); back.rotation.y = Math.PI / 2; group.add(back);
  const spill = glow(2.6, 2.2, 0x8fa3bd, 0.07); spill.rotation.x = -Math.PI / 2; spill.position.set(x0 + 1.9, 0.05, -15.5); group.add(spill);
  // the scripted scare (once per run): after the figure has passed, a wet handprint is on the INSIDE of the glass (dark water and a pale rim, no blood)
  const handPrint = makeHandPrint('glass', 0.72, 0x6c6a68); handPrint.position.set(x0 + 0.05, 1.7, -15.5); handPrint.rotation.y = Math.PI / 2; group.add(handPrint);
  const drips = [[-0.07, 0.2, 0], [-0.01, 0.34, 3], [0.05, 0.26, 6], [0.1, 0.16, 2]].map(([x, len, lag]) => {   // water running down from it: they grow slowly
    const m = new THREE.Mesh(new THREE.PlaneGeometry(0.012, 1).translate(0, -0.5, 0), new THREE.MeshBasicMaterial({ color: 0x2a0b08, transparent: true, opacity: 0, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -4 }));
    m.position.set(x, -0.2, 0.002); m.scale.y = 0.001; m.userData = { len, lag }; handPrint.add(m); return m;
  });
  let printT = 9, printWait = false, printLook = 0;   // printWait: the figure has passed; the print comes when she looks at the glass
  const figure = createShadowFigure(), walker = { x: x0 - 1.1, z: 0, heading: 0, state: 'patrol', moving: true, clock: 0 };
  figure.object.visible = false; group.add(figure.object);

  // the door
  const hinge = new THREE.Group(); hinge.position.set(x1, 0, DZ0); group.add(hinge);
  const hb = new Batch(), dw = DZ1 - DZ0;
  hb.add(rbox(0.06, 2.1, dw, 0.015), wood, 0, 1.05, dw / 2, { tint: 0.8 });
  for (const y of [0.35, 1.75]) hb.add(rbox(0.03, 0.12, dw - 0.08, 0.01), wood, 0.045, y, dw / 2, { tint: 0.6 });
  hb.add(rbox(0.03, 0.12, 1.75, 0.01), wood, 0.045, 1.05, dw / 2, { rx: 0.73, tint: 0.6 });
  hb.add(rbox(0.06, 0.18, 0.05, 0.01), steel, 0.06, 1.05, dw - 0.12);
  hb.build(hinge);

  const signArt = card(512, 112, g => {
    g.fillStyle = '#9d9a82'; g.fillRect(0, 0, 512, 112);
    g.strokeStyle = '#2a241c'; g.lineWidth = 6; g.strokeRect(8, 8, 496, 96);
    g.fillStyle = '#1d1a15'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.font = '700 42px ' + FONT; g.fillText(t('shed_sign'), 256, 58, 470);
  });
  const calArt = card(256, 320, g => {
    g.textBaseline = 'alphabetic';
    g.fillStyle = '#d6cdb4'; g.fillRect(0, 0, 256, 320); g.fillStyle = '#6b2a22'; g.fillRect(0, 0, 256, 72);
    g.fillStyle = '#efe8d6'; g.textAlign = 'center'; g.font = '700 30px ' + FONT; g.fillText(t('calendar_month'), 128, 50, 240);
    g.fillStyle = '#2a241c'; g.font = '400 20px ' + FONT;
    for (let d = 1; d <= 31; d++) g.fillText(String(d), 26 + (d - 1) % 7 * 34, 122 + Math.floor((d - 1) / 7) * 44);
    g.strokeStyle = '#7a0a0e'; g.lineWidth = 4; g.beginPath(); g.arc(26 + 6 * 34, 115 + 44, 20, 0, 7); g.stroke();   // the 14th
  });
  const logArt = card(256, 330, g => {
    g.fillStyle = '#cfc5a6'; g.fillRect(0, 0, 256, 330);
    g.fillStyle = 'rgba(60,70,110,.25)'; for (let y = 60; y < 310; y += 28) g.fillRect(16, y, 224, 2);
    g.fillStyle = 'rgba(25,25,40,.55)'; for (let i = 0; i < 8; i++) g.fillRect(28, 76 + i * 28, 120 + i * 71 % 90, 5);
  });
  const flatMat = art => { art.paint(); return new THREE.MeshStandardMaterial({ map: art.tex, roughness: 0.85, emissive: 0xffffff, emissiveMap: art.tex, emissiveIntensity: 0.05, color: 0xa0a0a0 }); };
  const sign = new THREE.Mesh(new THREE.PlaneGeometry(1.5, 0.33), flatMat(signArt));
  sign.position.set(x1 + 0.04, 2.4, -15.5); sign.rotation.y = Math.PI / 2; group.add(sign);
  const calendar = new THREE.Mesh(new THREE.PlaneGeometry(0.4, 0.5), flatMat(calArt));
  calendar.position.set(x0 + 0.015, 1.7, -16.85); calendar.rotation.set(0, Math.PI / 2, 0); group.add(calendar);
  const page = new THREE.Mesh(new THREE.PlaneGeometry(0.22, 0.29), flatMat(logArt));
  page.rotation.set(-Math.PI / 2, 0, Math.PI / 2 + 0.3); page.position.set(x0 + 0.36, 0.925, -16.55); group.add(page);

  lamp(group, -4.15, 0, -14.45);
  const trail = { ...footprints(group, [0.1, -20.6], [-4.3, -15.5], 0.7), enabled: outside };

  /* ---------- bolt cutters: on the pegboard, then in her hands ---------- */
  const grip = new THREE.MeshStandardMaterial({ color: 0xa3231c, roughness: 0.55, emissive: 0x2a0705 });
  const jawMat = new THREE.MeshStandardMaterial({ color: 0x8f979d, metalness: 0.8, roughness: 0.35, emissive: 0x15181a });
  function makeCutters() {
    const g = new THREE.Group();
    g.userData.arms = [-1, 1].map(s => {
      const arm = new THREE.Group();
      const bar = new THREE.Mesh(cyl(0.011, 0.011, 0.3), jawMat); bar.position.y = -0.15;
      const handle = new THREE.Mesh(cyl(0.02, 0.02, 0.26, 10), grip); handle.position.y = -0.42;
      const jaw = new THREE.Mesh(rbox(0.028, 0.12, 0.022, 0.006), jawMat); jaw.position.set(-s * 0.012, 0.06, 0);
      arm.add(bar, handle, jaw); arm.rotation.z = s * 0.16; arm.userData.s = s; g.add(arm);
      return arm;
    });
    const bolt = new THREE.Mesh(cyl(0.022, 0.022, 0.045, 10), jawMat); bolt.rotation.x = Math.PI / 2; g.add(bolt);
    return g;
  }
  const wallCutters = makeCutters(); wallCutters.position.set(px + 0.02, 1.78, -14.33); wallCutters.rotation.y = Math.PI / 2; wallCutters.scale.setScalar(1.15); group.add(wallCutters);
  const handCutters = makeCutters();
  const aim = new THREE.Vector3(-0.2, 0.3, -0.93).normalize();
  handCutters.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), aim);
  handCutters.userData.offset = aim.clone().multiplyScalar(0.42);

  /* ---------- the padlock on the service door ---------- */
  const brass = new THREE.MeshStandardMaterial({ color: 0xc09a48, metalness: 0.75, roughness: 0.38, emissive: 0x241b06 });
  const HOME = new THREE.Vector3(0, 0.93, doorPoint.z + 0.13);
  const padlock = new THREE.Group();
  padlock.add(new THREE.Mesh(rbox(0.19, 0.21, 0.075, 0.02), brass));
  const shackle = new THREE.Mesh(new THREE.TorusGeometry(0.065, 0.017, 8, 20, Math.PI), jawMat); shackle.position.y = 0.12; padlock.add(shackle);
  const hole = new THREE.Mesh(new THREE.CircleGeometry(0.022, 12), new THREE.MeshBasicMaterial({ color: 0x050403 })); hole.position.set(0, -0.02, 0.039); padlock.add(hole);
  group.add(padlock);

  let open, cut, scared, wait, walk, look, vy, dim = 1;
  const has = () => ctx.inventory.has('cutters');
  const inside = () => player.pos.x > x0 && player.pos.x < x1 - 0.1 && player.pos.z > z0 && player.pos.z < z1;

  const jam = makeJerk({
    count: 3,
    onJerk() { ctx.hands.kick(); shake.add(0.25); noise(doorItem.pos, 4, 0.8, 0.6); },
    onDone() { open = true; doorBox.makeEmpty(); ctx.hands.holdTool(null); noise(doorItem.pos, 6, 1, 0.8); },
  });
  const squeeze = makeSlider({
    axis: [0, 1], pixels: 220,
    onChange: v => { for (const a of handCutters.userData.arms) a.rotation.z = a.userData.s * 0.16 * (1 - v); },
    onDone() {
      cut = true; vy = 0; ctx.hands.kick(); ctx.hands.holdTool(null); shake.add(0.45); noise(doorPoint, 6, 1, 0.8);
      ctx.objective('obj_reach_door');
    },
  });

  const doorItem = { pos: new THREE.Vector3(x1 + 0.08, 1.15, -15.5), radius: 2.4, icon: 'drag', drag: jam,
    promptKey: 'p_shed', holdKey: 'p_shed_hold', enabled: () => outside() && armed() && !open };
  const cutItem = { pos: doorPoint, radius: 2.4, icon: 'drag', drag: squeeze,
    promptKey: 'p_cut', holdKey: 'p_cut_hold', enabled: () => outside() && has() && !cut };
  const interactables = [
    trail, doorItem, cutItem,
    { pos: doorItem.pos, radius: 2.4, icon: 'hand', promptKey: 'p_shed_try', enabled: () => outside() && !armed() && !open,
      use() { ctx.hands.play('press', 1); noise(doorItem.pos, 3, 0.6); ctx.tutorial('shed_jammed', 0, false, armed); } },
    { pos: doorPoint, radius: 2.4, icon: 'hand', promptKey: 'p_door', enabled: () => outside() && !has() && !cut,
      use() {
        ctx.hands.play('press', 1.3); noise(doorPoint, 3, 0.6);
        if (armed()) { ctx.tutorial('tut_padlock', 0, false, has); ctx.objective('obj_cutters'); }
        else { ctx.tutorial('door_need_crowbar', 0, false, armed); ctx.objective('obj_get_tool'); }
      } },
    { pos: wallCutters.position, radius: 2.3, icon: 'eye', promptKey: 'p_cutters', enabled: () => outside() && open && !has(),
      use() {
        wallCutters.visible = false; ctx.found.add('cutters');
        ctx.inspect.open(makeCutters(), {
          titleKey: 'item_cutters', details: [{ normal: new THREE.Vector3(0, 0, 1), captionKey: 'cutters_detail' }],
          onKeep() { ctx.inventory.add('cutters'); ctx.objective('obj_reach_door'); ctx.checkpoint('shed'); },
          onBack() { wallCutters.visible = true; },
        });
      } },
    { pos: page.position, radius: 2.3, icon: 'eye', promptKey: 'p_groundslog', enabled: () => outside() && open,
      use() { ctx.found.add('groundslog'); ctx.hands.play('reach', 0.5); openNote('groundslog_text', null, 'item_groundslog'); } },
  ];

  ctx.addViewer('cutters', makeCutters, 'cutters_detail');
  const toWindow = new THREE.Vector3(), fwd = new THREE.Vector3();
  function updateScare(dt) {
    if (walk === null) {
      if (scared || !has() || !inside() || ctx.inspect.isOpen || noteOpen() || ctx.journal.isOpen) return;
      toWindow.set(x0, 1.8, -15.5).sub(player.camera.position).normalize();
      look = player.forward(fwd).dot(toWindow) > 0.8 ? look + dt : 0;
      wait += dt;
      // as soon as she looks at the window; if she does not, it comes anyway and the ripple turns her head
      if ((wait > 0.8 && look > 0.35) || wait > 6) {
        walk = 0; scared = true; lightning();
        ctx.ripples.emit({ pos: new THREE.Vector3(x0 - 1, 1.5, -15.5), color: COLORS.amber, strength: 0.9, life: 2.4 });
      }
      return;
    }
    walk += dt;
    const k = walk / 3.2;
    if (k >= 1) { walk = null; figure.object.visible = false; back.material.opacity = 0; printWait = true; printLook = 0; return; }
    walker.z = -18.6 + k * 6.2; walker.clock += dt;
    figure.animate(dt, ctx.time, walker);
    figure.object.visible = true; figure.fade.value = 1;
    // Reduce flashing: one slow swell. Off: a double flicker, then it decays.
    back.material.opacity = 0.75 * (settings.reduceFlashing ? Math.sin(k * Math.PI)
      : walk < 0.12 ? 1 : walk < 0.25 ? 0.2 : Math.min(1, (1 - k) * 1.6));
  }

  return {
    interactables, inside, handCutters,
    ...(ctx.debug ? { fear() { printWait = true; } } : {}),   // testing: the figure has passed
    get cut() { return cut; },
    get dim() { return dim; },
    repaint() { signArt.paint(); calArt.paint(); },   // the language can change in the pause menu
    pryTool: it => it === doorItem, cutTool: it => it === cutItem,
    hint(drag) {
      if (has()) return drag('cut', 'hint_cut', cutItem);
      return open ? ['cutters', 'hint_cutters'] : drag('shed', 'hint_shed', doorItem);
    },
    debugSkip() {
      if (!open || has()) return;
      wallCutters.visible = false; ctx.found.add('cutters'); ctx.inventory.add('cutters'); ctx.checkpoint('shed');
    },
    onEnter(at) {
      for (const a of [signArt, calArt]) a.paint();
      jam.reset(); squeeze.reset();
      open = at === 'shed'; cut = scared = false; wait = look = vy = 0; walk = null;
      if (open) doorBox.makeEmpty(); else doorBox.set(new THREE.Vector3(x1 - 0.2, 0, DZ0), new THREE.Vector3(x1, 2, DZ1));
      hinge.rotation.y = open ? 1.9 : 0;
      wallCutters.visible = !has();
      padlock.position.copy(HOME); padlock.rotation.set(0, 0, 0);
      figure.object.visible = false; back.material.opacity = 0; dim = 1; printT = 9; printWait = false; printLook = 0;
    },
    update(dt) {
      if (open) hinge.rotation.y = Math.min(1.9, hinge.rotation.y + dt * 2.2);
      if (cut && padlock.position.y > 0.1) {
        vy -= 9 * dt;
        padlock.position.y = Math.max(0.1, padlock.position.y + vy * dt);
        padlock.position.z += dt * 0.35; padlock.rotation.z += dt * 3;
      }
      dim += ((inside() ? 0.22 : 1) - dim) * Math.min(1, dt * 4);
      updateScare(dt);
      // the print waits until she is looking at the window glass (within 25° of the middle of the view, 0.8-6 m), then fades in over two seconds
      if (printWait && inside() && !ctx.inspect.isOpen && !noteOpen()) {
        printLook = gazeAt(player, handPrint.position, 25, 0.8, 6) ? printLook + dt : 0;
        if (printLook > 0.5 && ctx.once('shedhand')) { printT = 0; printWait = false; refresh(handPrint); }
      }
      if (printT >= 0 && printT < 5 && ctx.flags.has('fear_shedhand')) ctx.scareView = true;
      printT += dt; handPrint.visible = ctx.flags.has('fear_shedhand'); handPrint.material.opacity = 0.95 * Math.min(1, printT / 2);
      for (const d of drips) { d.material.opacity = handPrint.material.opacity * 0.6; d.scale.y = d.userData.len * Math.min(1, Math.max(0, printT - d.userData.lag * 0.4) / 18); }
    },
  };
}
