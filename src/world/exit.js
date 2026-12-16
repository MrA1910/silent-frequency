// The other side of the blast door: it slams, something hits it, then Julian's trail goes down. Ends Chapter 1.
// Nothing to do here, so nothing can be missed: the camera moves by itself. The corridor runs from z = 0 toward -z.
import * as THREE from 'three';
import { COLORS, Particles, softDotTexture } from '../fx.js';
import { settings } from '../settings.js';
import { t } from '../i18n.js';
import { ACT1, surface, rbox, Batch, glow, card, FONT } from '../look.js';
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

const SLAM = 0.8, BOOM = SLAM + 1.2, TURN = BOOM + 3, LOOK = TURN + 2.4, FADE = LOOK + 4.5, END = FADE + 1.3;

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

  let clock = 0, stage = 0, ended = false;
  const ease = k => { k = Math.max(0, Math.min(1, k)); return k * k * (3 - 2 * k); };
  const at = new THREE.Vector3(0, 1.4, 0);

  return {
    group, colliders: [], interactables: [], envIntensity: 0.15, grade: ACT1,
    fog: new THREE.FogExp2(ACT1.fog, 0.05),
    onEnter() {
      clock = 0; stage = 0; ended = false;
      signArt.paint(); dust.clear(); door.dent(0); door.group.scale.y = 0.04;
      player.set(0, -2.5, Math.PI); player.frozen = true;
      ctx.objective(null); ctx.status('bct_listening'); ctx.compass.set(null);
    },
    debugSkip() { if (!ended) { ended = true; ctx.end(); } },   // F8
    update(dt) {
      if (ended) return;
      clock += dt;
      ctx.hands.set('idle');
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
      // silence
      if (stage === 2 && clock >= BOOM + 1) { stage = 3; ctx.status('bct_listening'); }
      // turn round: the way down
      const k = ease((clock - TURN) / (LOOK - TURN));
      player.yaw = Math.PI * (1 + k);
      player.pitch = -0.2 * k;
      player.pos.z = -2.5 - 1.2 * k - 0.35 * ease((clock - LOOK) / (FADE - LOOK));
      if (stage === 3 && clock >= FADE) { stage = 4; document.getElementById('fade').style.opacity = 1; }
      if (clock >= END) { ended = true; ctx.end(); }
      dust.update(dt);
    },
  };
}
