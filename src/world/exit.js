// The other side of the blast door, in two visits (ctx.exitMode). 'door': it slams, something hits it, the corridor collapses behind her
// and only a low vent grate is left (pry it: step 14 goes on in vent.js). 'stairs': she kicks out of the duct beside the stairs and Julian's
// trail goes down; the end card. The corridor runs from z = 0 toward -z.
import * as THREE from 'three';
import { COLORS, Particles, softDotTexture } from '../fx.js';
import { settings } from '../settings.js';
import { t } from '../i18n.js';
import { ACT1, surface, rbox, Batch, glow, card, FONT, jitter } from '../look.js';
import { makeJerk } from '../systems/drag.js';
import { chalkArrow, lamp } from '../systems/guide.js';

// The steel door, hung from its top edge so scaling y raises it. dent(d) pushes the middle d metres toward -z.
export function makeBlastDoor() {
  const group = new THREE.Group(), leaf = new THREE.Group();
  leaf.position.y = -1.35; group.add(leaf);
  group.position.y = 2.7;
  const metal = surface('metal', { metalness: 0.6, color: 0x6f7880, vertexColors: false });
  const rust = surface('rust', { metalness: 0.45, color: 0x9c8272, vertexColors: false });
  const parts = [];
  const part = (w, h, d, x, y, z, mat) => {
    const geo = new THREE.BoxGeometry(w, h, d, Math.ceil(w * 9), Math.ceil(h * 9), 1);
    geo.translate(x, y, z);
    leaf.add(new THREE.Mesh(geo, mat));
    parts.push({ geo, base: geo.attributes.position.array.slice() });
  };
  part(2.7, 2.7, 0.14, 0, 0, 0, metal);
  for (const y of [-0.9, 0, 0.9]) for (const x of [-0.7, 0.7]) part(1.1, 0.14, 0.05, x, y, -0.09, rust);
  for (const y of [-0.9, 0, 0.9]) for (const x of [-0.7, 0.7]) part(1.1, 0.14, 0.05, x, y, 0.09, rust);
  return {
    group,
    dent(depth) {
      for (const { geo, base } of parts) {
        const p = geo.attributes.position;
        for (let i = 0; i < p.count; i++) {
          const x = base[i * 3], y = base[i * 3 + 1];
          // the edges stay in the frame; the middle and two fist-like lumps bulge
          const hold = Math.max(0, 1 - (x / 1.35) ** 2) * Math.max(0, 1 - (y / 1.35) ** 2);
          const lump = Math.exp(-((x * x + y * y) * 2.2)) + 0.55 * Math.exp(-(((x - 0.55) ** 2 + (y - 0.45) ** 2) * 9))
            + 0.4 * Math.exp(-(((x + 0.5) ** 2 + (y + 0.3) ** 2) * 11));
          p.array[i * 3 + 2] = base[i * 3 + 2] - depth * hold * lump;
        }
        p.needsUpdate = true;
        geo.computeVertexNormals();
      }
    },
  };
}

const SLAM = 0.8, BOOM = SLAM + 1.2, COLL = BOOM + 1.7, FREE = COLL + 2.6;   // 'door' timeline
const OUT = 1.1, UP = OUT + 1.5, TURN = UP + 0.8, LOOK = TURN + 2.2, FADE = LOOK + 4, END = FADE + 1.3;   // 'stairs' timeline

export function buildExit(ctx) {
  const { player, ripples, shake, fx } = ctx;
  const group = new THREE.Group();
  const concrete = surface('concrete', { color: 0x80868c });
  const floor = surface('floor', { color: 0x454a4c });
  const trim = surface('concrete', { color: 0x565d63 });

  const b = new Batch();
  const slab = (x, y, z, w, h, d, mat = concrete, o) => b.add(rbox(w, h, d, 0.03), mat, x, y, z, o);
  slab(0, -0.15, -2.2, 3.4, 0.3, 4.9, floor, { ao: 0 });
  for (let i = 0; i < 9; i++) slab(0, -0.26 - i * 0.22, -4.9 - i * 0.45, 3.4, 0.22, 0.47, floor, { ao: 0 });
  for (const s of [-1, 1]) slab(s * 1.75, 0.25, -4.1, 0.3, 5.6, 9.6);
  slab(0, -0.6, -9, 3.6, 7.4, 0.3);                       // the wall at the bottom of the stairs
  slab(0, 3.15, -4.1, 3.6, 0.3, 9.6, trim, { ao: 0, tint: 0.5 });
  for (const s of [-1, 1]) slab(s * 1.5, 1.35, 0.1, 0.3, 2.7, 0.3, trim);
  slab(0, 2.88, 0.1, 3.3, 0.36, 0.3, trim);
  for (const z of [-2.5, -6]) slab(0, 2.9, z, 3.4, 0.2, 0.3, trim, { ao: 0 });
  b.build(group);
  const void_ = new THREE.Mesh(new THREE.PlaneGeometry(2.9, 2.9), new THREE.MeshBasicMaterial({ color: 0x010102, fog: false }));
  void_.position.set(0, 1.35, 0.35); void_.rotation.y = Math.PI; group.add(void_);
  const door = makeBlastDoor(); group.add(door.group);

  // the wall sign, Julian's chalk, and paint that only UV would show properly
  const signArt = card(1024, 320, g => {
    g.clearRect(0, 0, 1024, 320);
    g.fillStyle = '#d9d5c6'; g.textAlign = 'center'; g.font = '700 130px ' + FONT;
    g.fillText(t('sub4_sign'), 512, 150, 960);
    g.fillRect(492, 190, 40, 60); g.beginPath(); g.moveTo(452, 246); g.lineTo(572, 246); g.lineTo(512, 312); g.fill();
  });
  const paint = (map, w, h, color, opacity = 1) => {
    const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ map, color, opacity, transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -4 }));
    m.userData.noAO = true; group.add(m); return m;
  };
  paint(signArt.tex, 2.6, 0.82, 0xa8a8a8).position.set(0, 0.45, -8.84);
  chalkArrow(group, -1.595, 0.6, -5.9, Math.PI / 2).rotation.z = -0.45;
  chalkArrow(group, -1.595, -0.1, -7.5, Math.PI / 2).rotation.z = -0.45;
  const uvArt = card(256, 256, g => {
    g.clearRect(0, 0, 256, 256); g.strokeStyle = g.fillStyle = '#fff'; g.lineWidth = 9; g.lineCap = 'round';
    for (const [x, y] of [[70, 60], [100, 34], [132, 40], [160, 66]]) { g.beginPath(); g.moveTo(112, 140); g.lineTo(x, y); g.stroke(); }
    g.beginPath(); g.moveTo(112, 140); g.lineTo(56, 112); g.stroke();
    g.beginPath(); g.ellipse(116, 156, 34, 30, 0, 0, 7); g.stroke();
    g.beginPath(); g.moveTo(150, 190); g.quadraticCurveTo(220, 200, 214, 244); g.stroke();
    g.beginPath(); g.moveTo(190, 224); g.lineTo(214, 246); g.lineTo(234, 220); g.stroke();
    g.font = '700 34px ' + FONT; g.fillText('J', 34, 232);
  });
  uvArt.paint();
  const uv = paint(uvArt.tex, 0.9, 0.9, 0x8a4dff, 0.5);
  uv.position.set(1.595, 0.45, -6.4); uv.rotation.y = -Math.PI / 2;
  const uvGlow = glow(1.6, 1.6, 0x8a4dff, 0.1); uvGlow.position.copy(uv.position); uvGlow.position.x -= 0.02; uvGlow.rotation.y = -Math.PI / 2; group.add(uvGlow);
  lamp(group, 1.2, 0, -4.35);

  const hemi = new THREE.HemisphereLight(0x6d84a8, 0x17130f, 0.35);
  const near = new THREE.PointLight(0x9fb6d8, 3, 7, 1.6); near.position.set(0, 2.6, -1.2);
  const deep = new THREE.PointLight(0xffb26b, 3.5, 7, 1.6); deep.position.set(0.6, 0.6, -6.8);
  group.add(hemi, near, deep);
  const dust = new Particles(group, 260, { color: 0xc9c4b6, size: 0.035, map: softDotTexture(), opacity: 0.8, gravity: -1.6, drag: 0.8 });
  const rnd = (a, z) => a + (z - a) * Math.random();
  const fall = (n, speed) => { for (let i = 0; i < n; i++) dust.spawn(rnd(-1.5, 1.5), rnd(2.5, 2.95), rnd(-4, -0.2), rnd(-0.1, 0.1), -rnd(0.1, speed), rnd(-0.1, 0.1), rnd(1.5, 3)); };

  /* ---------- the collapse behind her: a heap across the corridor ---------- */
  const rock = surface('concrete', { color: 0x70777d, vertexColors: false });
  const heap = [];
  [[6, 0.22, 0.6], [5, 0.62, 0.55], [3, 1.0, 0.5]].forEach(([n, y, size], layer) => {
    for (let k = 0; k < n; k++) {
      const w = size * rnd(0.8, 1.5), h = size * rnd(0.5, 0.9), d = size * rnd(0.7, 1.3);
      const m = new THREE.Mesh(jitter(rbox(w, h, d, 0.03), 0.06), rock);
      const x = (k - (n - 1) / 2) * (2.9 / n) + rnd(-0.1, 0.1);
      m.userData.rest = new THREE.Vector3(x, y + h * 0.3 + layer * 0.03, -3.6 + rnd(-0.25, 0.25));
      m.userData.drop = rnd(0, 0.35); m.rotation.set(rnd(-0.5, 0.5), rnd(0, 3), rnd(-0.5, 0.5));
      group.add(m); heap.push(m);
    }
  });
  const showHeap = k => {   // k = seconds since the collapse began (large = all down)
    for (const m of heap) {
      const u = m.userData, f = Math.max(0, Math.min(1, (k - u.drop) / 0.45));
      m.visible = k > u.drop; m.position.set(u.rest.x, u.rest.y + (1 - f * f) * (2.9 - u.rest.y), u.rest.z);
    }
  };

  /* ---------- the vent grate in the west wall, at floor level ---------- */
  const barMat = new THREE.MeshStandardMaterial({ color: 0x9aa3aa, metalness: 0.5, roughness: 0.45 });
  const vent = new THREE.Group(), leaf = new THREE.Group();   // leaf hinges at its bottom edge
  {
    const dark = new THREE.Mesh(new THREE.PlaneGeometry(0.95, 0.55), new THREE.MeshBasicMaterial({ color: 0x0b1118 }));
    dark.rotation.y = Math.PI / 2; dark.position.set(0.004, 0.31, 0); vent.add(dark);
    leaf.position.set(0.03, 0.04, 0); vent.add(leaf);
    const frame = new THREE.Mesh(rbox(0.04, 0.55, 0.97, 0.01), barMat); frame.position.y = 0.275; leaf.add(frame);
    for (let k = -3; k <= 3; k++) { const bar = new THREE.Mesh(new THREE.BoxGeometry(0.03, 0.5, 0.04), barMat); bar.position.set(0.03, 0.275, k * 0.14); leaf.add(bar); }
    vent.position.set(-1.6, 0, -1.6);
    group.add(vent);
  }
  let opened = false, grateT = -1, freed = false;
  const pry = makeJerk({
    count: 3,
    onJerk(n) { shake.add(0.35); ctx.hands.kick(); leaf.rotation.z = -0.2 * n; ripples.emit({ pos: new THREE.Vector3(-1.6, 0.4, -1.6), color: COLORS.silver, strength: 0.6, life: 0.8 }); },
    onDone() { opened = true; grateT = 0; player.frozen = true; ctx.tutorial(null); ctx.hands.set('idle'); },
  });
  const ventItem = { pos: new THREE.Vector3(-1.3, 0.4, -1.6), radius: 2.3, cone: 60, icon: 'drag', drag: pry, ownTip: true, promptKey: 'p_vent', holdKey: 'p_vent_hold',
    enabled: () => freed && !opened };

  // walls and the heap are solid while she walks here
  const walls = [new THREE.Box3(new THREE.Vector3(-2.2, 0, -9), new THREE.Vector3(-1.62, 3, 0.4)), new THREE.Box3(new THREE.Vector3(1.62, 0, -9), new THREE.Vector3(2.2, 3, 0.4)),
    new THREE.Box3(new THREE.Vector3(-2, 0, -0.45), new THREE.Vector3(2, 3, 0.4))];
  const colliders = [...walls], rubbleBox = new THREE.Box3(new THREE.Vector3(-1.7, 0, -4.2), new THREE.Vector3(1.7, 3, -3.1));

  let mode = 'door', clock = 0, stage = 0, ended = false;
  const ease = k => { k = Math.max(0, Math.min(1, k)); return k * k * (3 - 2 * k); };
  const at = new THREE.Vector3(0, 1.4, 0);

  function doorUpdate(dt) {
    ctx.hands.set(ctx.interact.current === ventItem ? 'pull' : 'idle');
    // it drops
    door.group.scale.y = 0.04 + 0.96 * Math.max(0, Math.min(1, (clock - SLAM + 0.3) / 0.3)) ** 2;
    if (stage === 0 && clock >= SLAM) {
      stage = 1; shake.add(0.8); fall(60, 0.6);
      ripples.emit({ pos: at, color: COLORS.silver, strength: 1.2, life: 1, jag: 0.4 });
    }
    // then, from the other side
    if (stage === 1 && clock >= BOOM) {
      stage = 2; shake.add(1.6); fall(180, 1.4);
      fx.fish = settings.reduceFlashing ? 0.55 : 1; fx.chroma = settings.reduceFlashing ? 0.4 : 1.2;
      ripples.emit({ all: true, color: COLORS.crimson, strength: 1, life: 1.2, jag: 1 });
      ctx.status('overload');
    }
    if (stage >= 2) door.dent(0.36 * Math.min(1, (clock - BOOM) / 0.1));
    if (stage === 2 && clock >= BOOM + 1) { stage = 3; ctx.status('bct_listening'); }
    // the shock runs down the corridor: the ceiling comes down behind her
    if (stage === 3 && clock >= COLL) {
      stage = 4; shake.add(1.2); fall(220, 1.6);
      ripples.emit({ angle: Math.PI, color: COLORS.crimson, strength: 1.1, life: 1, jag: 1 });
      colliders.push(rubbleBox);
    }
    if (stage >= 4) showHeap(clock - COLL);
    if (stage === 4) {   // she turns to look
      const k = ease((clock - COLL - 0.5) / 1.8);
      player.yaw = Math.PI * (1 - k); player.pitch = -0.12 * k;
    }
    if (stage === 4 && clock >= FREE) {
      stage = 5; freed = true; player.frozen = false;
      ctx.objective('obj_vent');
      ctx.tutorial('tut_exit_collapsed', 0, false, () => opened);
    }
    // the grate comes away
    if (grateT >= 0) {
      grateT += dt;
      const k = ease(grateT / 0.5);
      leaf.rotation.z = -0.6 - (Math.PI / 2 - 0.6) * k; leaf.position.y = 0.04 + 0.05 * Math.sin(k * Math.PI);
      if (grateT >= 0.5 && stage !== 6) { stage = 6; shake.add(0.5); ctx.hands.kick(); dust.burst(new THREE.Vector3(-1.2, 0.3, -1.6), 40, 0.8, 1.6, 0.3); }
      if (grateT >= 1.1 && stage === 6) { stage = 7; ctx.goto('vent'); }
    }
  }

  function stairsUpdate(dt) {
    ctx.hands.set('idle');
    // the grate is kicked out from inside the duct (it was hinged at the bottom; here it flies free)
    if (stage === 0) { stage = 1; shake.add(1.1); fall(120, 1.2); dust.burst(new THREE.Vector3(-1.2, 0.4, -4.6), 60, 1.2, 1.6, 0.4); ripples.emit({ pos: new THREE.Vector3(-1.6, 0.4, -4.6), color: COLORS.silver, strength: 1, life: 1, jag: 0.5 }); }
    const f = ease(clock / 0.5);
    leaf.rotation.z = -Math.PI / 2 * f; leaf.position.y = 0.04 + 0.12 * Math.sin(f * Math.PI);
    const crawlOut = ease((clock - OUT) / 1.5);                       // out of the wall on her hands, then up
    player.pos.set(-1.7 + 0.95 * crawlOut, 0, -4.6);
    player.height = 0.5 + 1.15 * ease((clock - UP) / 1.6);
    const k = ease((clock - TURN) / (LOOK - TURN));                    // turn to the way down
    player.yaw = -Math.PI / 2 * (1 - k); player.pitch = -0.2 * ease((clock - LOOK) / 1.5);
    if (clock > LOOK) player.pos.z = -4.6 - 0.5 * ease((clock - LOOK) / (FADE - LOOK));
    if (clock > UP) player.height = null;
    if (stage === 1 && clock >= FADE) { stage = 2; document.getElementById('fade').style.opacity = 1; }
    if (clock >= END) { ended = true; ctx.end(); }
  }

  return {
    group, colliders, interactables: [ventItem], envIntensity: 0.15, grade: ACT1,
    fog: new THREE.FogExp2(ACT1.fog, 0.05),
    hint: () => mode === 'door' && freed && !opened ? ['vent', 'hint_vent_grate'] : null,
    onEnter() {
      mode = ctx.exitMode === 'stairs' ? 'stairs' : 'door'; ctx.exitMode = 'door';
      clock = 0; stage = 0; ended = false; opened = false; freed = false; grateT = -1;
      signArt.paint(); dust.clear(); pry.reset(); leaf.rotation.set(0, 0, 0); leaf.position.y = 0.04;
      colliders.length = 0; colliders.push(...walls);
      ctx.objective(null); ctx.status('bct_listening'); ctx.compass.set(null);
      if (mode === 'door') {
        door.dent(0); door.group.scale.y = 0.04; door.group.visible = true; showHeap(-1); vent.position.set(-1.6, 0, -1.6);
        player.set(0, -1.2, Math.PI); player.frozen = true;
      } else {   // she comes out of the vent beside the stairs; the heap is between her and the door
        door.dent(0.36); door.group.scale.y = 1; showHeap(9);
        vent.position.set(-1.6, 0, -4.6); leaf.rotation.z = 0;
        player.set(-1.7, -4.6, -Math.PI / 2); player.height = 0.5; player.frozen = true;
      }
    },
    debugSkip() {   // F8
      if (mode === 'door') { if (freed && !opened) pry.finish(); }
      else if (!ended) { ended = true; ctx.end(); }
    },
    update(dt) {
      if (ended) return;
      clock += dt;
      if (mode === 'door') doorUpdate(dt); else stairsUpdate(dt);
      dust.update(dt);
    },
  };
}
