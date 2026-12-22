// Chapter 2 opens here: the freight lift down to Sub-Level 4. She takes Julian's UV torch from a crate, presses the button, and the ride is scripted:
// concrete shaft, then foam wedges. As the doors open the BCT dies (systems/gear.js). Walking out of the cage moves on to the maze.
import * as THREE from 'three';
import { COLORS, Particles, softDotTexture } from '../fx.js';
import { settings } from '../settings.js';
import { t } from '../i18n.js';
import { ACT2, surface, rbox, Batch, glow, card, FONT } from '../look.js';
import { wedgeMesh, panel } from './wedges.js';

const RIDE = 26, SEG = 3, N = 7, SPAN = SEG * N;   // seconds; shaft segment height; segments; the loop
const V = 2.6;                                      // m/s at full speed

// The cage: floor, ceiling, corner posts, bars on three sides and a gate in front (z = -1.5). Used here and (open, still) in the maze.
export function makeCage() {
  const group = new THREE.Group(), metal = surface('metal', { color: 0x6c737b }), dark = surface('rust', { color: 0x5b4a40 });
  const b = new Batch();
  b.add(rbox(3, 0.2, 3, 0.02), metal, 0, -0.1, 0, { ao: 0 });
  b.add(rbox(3.1, 0.14, 3.1, 0.02), dark, 0, 2.75, 0, { ao: 0 });
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) b.add(rbox(0.12, 2.8, 0.12, 0.015), metal, sx * 1.48, 1.4, sz * 1.48);
  for (let i = -4; i <= 4; i++) {
    const p = i * 0.33;
    b.add(rbox(0.035, 2.65, 0.035, 0.008), metal, -1.48, 1.35, p, { ao: 0 }); b.add(rbox(0.035, 2.65, 0.035, 0.008), metal, 1.48, 1.35, p, { ao: 0 });
    b.add(rbox(0.035, 2.65, 0.035, 0.008), metal, p, 1.35, 1.48, { ao: 0 });
  }
  for (const y of [0.5, 1.2, 2.0]) {
    b.add(rbox(0.04, 0.05, 3, 0.01), metal, -1.48, y, 0, { ao: 0 }); b.add(rbox(0.04, 0.05, 3, 0.01), metal, 1.48, y, 0, { ao: 0 });
    b.add(rbox(3, 0.05, 0.04, 0.01), metal, 0, y, 1.48, { ao: 0 });
  }
  b.build(group);
  const leaves = [-1, 1].map(side => {   // the gate: two folding leaves that slide into the side posts
    const g = new THREE.Group(), lb = new Batch();
    for (let i = 0; i < 5; i++) lb.add(rbox(0.035, 2.55, 0.035, 0.008), metal, (i - 2) * 0.33 * 0.5 + 0, 1.3, 0, { ao: 0 });
    for (const y of [0.05, 1.3, 2.55]) lb.add(rbox(1.45, 0.06, 0.05, 0.01), metal, 0, y, 0, { ao: 0 });
    for (const x of [-0.72, 0.72]) lb.add(rbox(0.05, 2.6, 0.05, 0.01), metal, x, 1.3, 0, { ao: 0 });
    lb.build(g); g.position.set(side * 0.75, 0, -1.48); group.add(g); return g;
  });
  const lampMat = new THREE.MeshBasicMaterial({ color: 0xffe2b0 });
  const bulb = new THREE.Mesh(new THREE.CylinderGeometry(0.1, 0.12, 0.08, 14), lampMat); bulb.position.set(0, 2.66, 0); group.add(bulb);
  const halo = glow(1.6, 1.6, 0xffc47a, 0.5); halo.rotation.x = Math.PI / 2; halo.position.set(0, 2.6, 0); group.add(halo);
  return { group, leaves, bulb, halo, setGate(k) { leaves[0].position.x = -0.75 - 1.35 * k; leaves[1].position.x = 0.75 + 1.35 * k; } };
}

export function buildLift(ctx) {
  const { player, shake, fx, ripples } = ctx;
  const group = new THREE.Group();
  const cage = makeCage(); group.add(cage.group);

  /* ---------- the shaft: segments that slide past, concrete first, then foam ---------- */
  const concrete = surface('concrete', { color: 0x70767d }), rust = surface('rust', { color: 0x7d6a5c });
  const shaft = new THREE.Group(); group.add(shaft);
  const plain = new THREE.Group();   // one segment, concrete only
  {
    const b = new Batch();
    b.add(new THREE.BoxGeometry(0.3, SEG, 4.3), concrete, -2.15, SEG / 2, 0, { ao: 0 }); b.add(new THREE.BoxGeometry(0.3, SEG, 4.3), concrete, 2.15, SEG / 2, 0, { ao: 0 });
    b.add(new THREE.BoxGeometry(4, SEG, 0.3), concrete, 0, SEG / 2, 2.15, { ao: 0 }); b.add(new THREE.BoxGeometry(4, SEG, 0.3), concrete, 0, SEG / 2, -2.15, { ao: 0 });
    b.add(rbox(4, 0.22, 0.3, 0.02), rust, 0, SEG - 0.15, -1.95, { ao: 0 }); b.add(rbox(4, 0.22, 0.3, 0.02), rust, 0, SEG - 0.15, 1.95, { ao: 0 });
    b.add(rbox(0.3, 0.22, 4, 0.02), rust, -1.95, SEG - 0.15, 0, { ao: 0 }); b.add(rbox(0.3, 0.22, 4, 0.02), rust, 1.95, SEG - 0.15, 0, { ao: 0 });
    b.build(plain, false);
    const lamp = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.12, 0.22), new THREE.MeshBasicMaterial({ color: 0xffd9a8 })); lamp.position.set(-1.92, 2.0, 0.6); plain.add(lamp);
    const h = glow(1.7, 1.7, 0xffb26b, 0.32); h.rotation.y = Math.PI / 2; h.position.set(-1.9, 2.0, 0.6); plain.add(h);
  }
  const foam = [];   // the same segment with wedges on its four walls
  {
    const list = [];
    const faces = [[new THREE.Vector3(1.99, 1.5, 0), new THREE.Vector3(-1, 0, 0), new THREE.Vector3(0, 0, 1)], [new THREE.Vector3(-1.99, 1.5, 0), new THREE.Vector3(1, 0, 0), new THREE.Vector3(0, 0, -1)],
      [new THREE.Vector3(0, 1.5, 1.99), new THREE.Vector3(0, 0, -1), new THREE.Vector3(-1, 0, 0)], [new THREE.Vector3(0, 1.5, -1.99), new THREE.Vector3(0, 0, 1), new THREE.Vector3(1, 0, 0)]];
    for (const [c, n, tg] of faces) panel(list, c, n, tg, 3.5, SEG, null);
    foam.push(list);
  }
  const segs = [];
  for (let i = 0; i < N; i++) {
    const g = new THREE.Group(), a = plain.clone(), w = wedgeMesh(foam[0]); w.visible = false;
    g.add(a, w); g.userData = { base: i * SEG, w, y: 0 }; shaft.add(g); segs.push(g);
  }
  let off = 0;
  const place = (wedgeNow) => {
    segs.forEach(g => {
      const y = ((g.userData.base + off + 9) % SPAN + SPAN) % SPAN - 9;
      if (y < g.userData.y - 1) g.userData.w.visible = wedgeNow;   // it just came round to the bottom: it is foam from now on, once the ride is far enough
      g.userData.y = y; g.position.y = y - 0.2;
    });
  };

  /* ---------- crate with Julian's UV torch, the button panel ---------- */
  const wood = surface('rust', { color: 0x6a5a48 });
  const cb = new Batch();
  cb.add(rbox(0.6, 0.5, 0.6, 0.02), wood, 0.9, 0.25, 0.95, { ry: 0.25 });
  cb.build(group);
  const torch = new THREE.Group();
  {
    const body = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.035, 0.24, 14), new THREE.MeshStandardMaterial({ color: 0x24262b, metalness: 0.7, roughness: 0.4 }));
    const head = new THREE.Mesh(new THREE.CylinderGeometry(0.052, 0.034, 0.08, 14), new THREE.MeshStandardMaterial({ color: 0x1b1d21, metalness: 0.7, roughness: 0.35 }));
    const lens = new THREE.Mesh(new THREE.CircleGeometry(0.048, 16), new THREE.MeshBasicMaterial({ color: 0xa97dff }));
    body.rotation.z = head.rotation.z = Math.PI / 2; head.position.x = -0.15; lens.rotation.y = -Math.PI / 2; lens.position.x = -0.192;
    const tape = new THREE.Mesh(new THREE.CylinderGeometry(0.037, 0.037, 0.03, 14), new THREE.MeshBasicMaterial({ color: 0xcfc8b0 })); tape.rotation.z = Math.PI / 2; tape.position.x = 0.05;
    const gl = glow(0.5, 0.5, 0x8a4dff, 0.7); gl.position.x = -0.22; gl.rotation.y = -Math.PI / 2;
    torch.add(body, head, lens, tape, gl);
    torch.position.set(0.9, 0.56, 0.95); torch.rotation.y = 0.5;
  }
  group.add(torch);
  const panelArt = card(256, 160, g => {
    g.fillStyle = '#16181b'; g.fillRect(0, 0, 256, 160); g.fillStyle = '#d9d5c6'; g.textAlign = 'center'; g.font = '700 34px ' + FONT;
    g.fillText(t('sub4_sign'), 128, 56, 230);
    g.beginPath(); g.moveTo(98, 92); g.lineTo(158, 92); g.lineTo(128, 132); g.closePath(); g.fill();
  });
  const pan = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.6, 0.42), new THREE.MeshStandardMaterial({ color: 0x3b4044, metalness: 0.5, roughness: 0.5 }));
  pan.position.set(1.43, 1.25, -0.5); group.add(pan);
  const face = new THREE.Mesh(new THREE.PlaneGeometry(0.34, 0.21), new THREE.MeshBasicMaterial({ map: panelArt.tex })); face.rotation.y = -Math.PI / 2; face.position.set(1.395, 1.4, -0.5); group.add(face);
  const btnMat = new THREE.MeshBasicMaterial({ color: 0xff3a3a });
  const btn = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.05, 0.04, 20), btnMat); btn.rotation.z = Math.PI / 2; btn.position.set(1.4, 1.12, -0.5); group.add(btn);

  /* ---------- the landing in front of the gate: foam walls, dark ---------- */
  const landing = new THREE.Group(); group.add(landing);
  {
    const b = new Batch();
    b.add(new THREE.BoxGeometry(3, 0.2, 3.4), surface('metal', { color: 0x40454b }), 0, -0.1, -3.2, { ao: 0 });
    b.add(new THREE.BoxGeometry(0.2, 3.2, 3.4), concrete, -1.6, 1.5, -3.2, { ao: 0 }); b.add(new THREE.BoxGeometry(0.2, 3.2, 3.4), concrete, 1.6, 1.5, -3.2, { ao: 0 });
    b.add(new THREE.BoxGeometry(3.4, 0.2, 3.4), concrete, 0, 3.1, -3.2, { ao: 0 });
    b.build(landing);
    const list = [];
    panel(list, new THREE.Vector3(-1.5, 1.5, -3.2), new THREE.Vector3(1, 0, 0), new THREE.Vector3(0, 0, 1), 3.4, 3, null);
    panel(list, new THREE.Vector3(1.5, 1.5, -3.2), new THREE.Vector3(-1, 0, 0), new THREE.Vector3(0, 0, -1), 3.4, 3, null);
    panel(list, new THREE.Vector3(0, 3, -3.2), new THREE.Vector3(0, -1, 0), new THREE.Vector3(1, 0, 0), 3, 3.4, null);
    landing.add(wedgeMesh(list));
  }
  landing.visible = false;

  const hemi = new THREE.HemisphereLight(0x4a4a6a, 0x0a080c, 0.18);
  const lamp = new THREE.PointLight(0xffd6a0, 7, 9, 1.5); lamp.position.set(0, 2.45, 0);
  group.add(hemi, lamp);
  const dust = new Particles(group, 200, { color: 0xc9c4b6, size: 0.03, map: softDotTexture(), opacity: 0.8, gravity: -1.2, drag: 0.8 });

  const fixed = [new THREE.Box3(new THREE.Vector3(-1.62, 0, -1.6), new THREE.Vector3(-1.4, 3, 1.62)), new THREE.Box3(new THREE.Vector3(1.4, 0, -1.6), new THREE.Vector3(1.62, 3, 1.62)),
    new THREE.Box3(new THREE.Vector3(-1.62, 0, 1.4), new THREE.Vector3(1.62, 3, 1.62)), new THREE.Box3(new THREE.Vector3(0.62, 0, 0.62), new THREE.Vector3(1.2, 1, 1.3))];
  const gateBox = new THREE.Box3(new THREE.Vector3(-1.62, 0, -1.62), new THREE.Vector3(1.62, 3, -1.4));
  const landingWalls = [new THREE.Box3(new THREE.Vector3(-1.9, 0, -5), new THREE.Vector3(-1.5, 3, -1.4)), new THREE.Box3(new THREE.Vector3(1.5, 0, -5), new THREE.Vector3(1.9, 3, -1.4))];
  const colliders = [];

  let hasTorch = false, riding = false, clock = 0, gate = 0, phase = 'wait', stopT = 0, killed = false, left = false;
  const ease = k => { k = Math.max(0, Math.min(1, k)); return k * k * (3 - 2 * k); };
  const bulbPos = new THREE.Vector3(0.9, 0.62, 0.95);

  const torchItem = { pos: bulbPos, radius: 2.8, cone: 40, icon: 'hand', promptKey: 'p_torch', enabled: () => !hasTorch && phase === 'wait',
    use() {
      hasTorch = true; torch.visible = false; ctx.hands.play('reach', 0.7);
      ctx.gear.set({ uv: true });
      ctx.tutorial('tut_uv_torch', 5); ctx.objective('obj_lift_go'); ctx.checkpoint('lift');
    } };
  const buttonItem = { pos: new THREE.Vector3(1.3, 1.12, -0.5), radius: 2.4, cone: 40, icon: 'hand', promptKey: 'p_lift', enabled: () => hasTorch && phase === 'wait',
    use() { phase = 'ride'; clock = 0; ctx.hands.play('press', 0.6); shake.add(0.3); ctx.objective(null); ctx.tutorial(null); btnMat.color.setHex(0x55ff7a); } };

  return {
    group, colliders, interactables: [torchItem, buttonItem], envIntensity: 0.1, grade: ACT2,
    fog: new THREE.FogExp2(ACT2.fog, 0.075),
    introLength: 1.4,
    intro() {},
    hint: () => !hasTorch ? ['torch', 'hint_lift_torch'] : phase === 'wait' ? ['button', 'hint_lift_button'] : phase === 'open' && !left ? ['out', 'hint_lift_out'] : null,
    onEnter() {
      panelArt.paint(); dust.clear();
      hasTorch = false; riding = false; clock = 0; gate = 0; phase = 'wait'; stopT = 0; killed = false; left = false; off = 0;
      torch.visible = true; btnMat.color.setHex(0xff3a3a); cage.setGate(0); cage.group.visible = true;
      shaft.visible = true; landing.visible = false; lamp.intensity = 7; segs.forEach(g => { g.userData.w.visible = false; g.userData.y = 99; }); place(false);
      colliders.length = 0; colliders.push(...fixed, gateBox);
      player.set(0, 0.4, 0); ctx.compass.set(null); ctx.status('bct_listening');
      ctx.objective('obj_lift_torch');
    },
    debugSkip() { if (!hasTorch) torchItem.use(); else if (phase === 'wait') buttonItem.use(); else if (phase === 'ride') clock = RIDE - 0.1; },
    update(dt) {
      ctx.hands.set('idle');
      dust.update(dt);
      if (phase === 'ride') {
        clock += dt;
        const speed = V * Math.min(1, clock / 2.5) * Math.min(1, (RIDE - clock) / 3.2);
        off += Math.max(0, speed) * dt;
        place(clock / RIDE > 0.38);
        const rumble = Math.min(1, speed / V) * (settings.reduceFlashing ? 0.05 : 0.09);   // the cage shudders: steady, never a flash
        shake.add(rumble * dt * 4);
        lamp.intensity = 7 + (settings.reduceFlashing ? 0 : Math.sin(clock * 23) * 0.8 * Math.min(1, speed / V));
        if (!killed && clock / RIDE > 0.8) { killed = true; shake.add(0.5); fx.chroma = settings.reduceFlashing ? 0.3 : 0.9; ctx.gear.set({ bctOff: true }); }
        if (clock >= RIDE) { phase = 'stop'; stopT = 0; shake.add(0.8); dust.burst(new THREE.Vector3(0, 2.6, 0), 90, 0.8, 1.8, 0.2); ctx.hands.kick(); }
      } else if (phase === 'stop') {
        stopT += dt;
        lamp.intensity = settings.reduceFlashing ? 4 : (stopT < 0.5 ? 1 + 3 * (Math.sin(stopT * 40) > 0 ? 1 : 0) : 7);
        if (stopT > 0.7 && shaft.visible) { shaft.visible = false; landing.visible = true; }
        if (stopT > 1.4) { phase = 'open'; gate = 0; ctx.objective('obj_lift_out'); }
      } else if (phase === 'open') {
        gate = Math.min(1, gate + dt / 1.8); cage.setGate(ease(gate));
        if (gate >= 1 && !colliders.includes(landingWalls[0])) { const i = colliders.indexOf(gateBox); if (i >= 0) colliders.splice(i, 1); colliders.push(...landingWalls); }
        if (!left && player.pos.z < -3.6) { left = true; ctx.goto('maze'); }
      }
    },
  };
}
