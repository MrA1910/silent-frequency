// Julian's camp (step 18): a small, safe foam room at the end of the maze. Sleeping bag, empty cans, a lantern, his drawings of the three tuning forks
// (the hint for step 20: the same data as the puzzle, forkData.js) and his cracked phone with the video diary (ui/diary.js, replayable from the journal).
// Leaving ends Chapter 2 for now ("to be continued"). Checkpoint `camp`. The BCT stays dead and the UV torch stays (AREA_GEAR).
import * as THREE from 'three';
import { ACT2, surface, rbox, Batch, glow, card, FONT } from '../look.js';
import { lamp } from '../systems/guide.js';
import { wedgeMesh, panel } from './wedges.js';
import { FORKS, patternRings } from './forkData.js';

const V3 = (x, y, z) => new THREE.Vector3(x, y, z);
// The diary: four stills. picture2 is used with "Reduce gore". Missing pictures (see docs/diary_pictures.md) use the closest existing one.
export const ENTRIES = [
  { picture: 'julian_call_3', picture2: 'julian_call_2', text: 'diary_1' },
  { picture: 'julian_call_2', text: 'diary_2' },
  { picture: 'listener_head', picture2: 'julian_call_4', text: 'diary_3' },
  { picture: 'julian_call_4', text: 'diary_4' },
];

export function buildCamp(ctx) {
  const { player } = ctx;
  const group = new THREE.Group();
  const metal = surface('metal', { color: 0x4a4e55 }), wall = surface('concrete', { color: 0x2c2f35 }), ply = surface('rust', { color: 0x7a6a56 }), crate = surface('rust', { color: 0x6a5a48 });

  /* ---------- the room: 6 x 5 m, foam on every side but the door wall ---------- */
  const b = new Batch();
  b.add(new THREE.BoxGeometry(6.4, 0.2, 5.4), metal, 0, -0.1, 0, { ao: 0 });
  b.add(new THREE.BoxGeometry(6.4, 0.2, 5.4), wall, 0, 3.1, 0, { ao: 0 });
  for (const z of [-2.6, 2.6]) b.add(new THREE.BoxGeometry(6.4, 3.2, 0.2), wall, 0, 1.5, z, { ao: 0 });
  for (const x of [-3.1, 3.1]) b.add(new THREE.BoxGeometry(0.2, 3.2, 5.4), wall, x, 1.5, 0, { ao: 0 });
  b.build(group);
  const list = [];
  panel(list, V3(0, 1.5, 2.5), V3(0, 0, -1), V3(-1, 0, 0), 6, 3, null);
  panel(list, V3(-3, 1.5, 0), V3(1, 0, 0), V3(0, 0, -1), 5, 3, null);
  panel(list, V3(3, 1.5, 0), V3(-1, 0, 0), V3(0, 0, 1), 5, 3, null);
  panel(list, V3(0, 3, 0), V3(0, -1, 0), V3(1, 0, 0), 6, 5, null);
  group.add(wedgeMesh(list));
  const colliders = [
    new THREE.Box3(V3(-3.3, 0, -3.2), V3(3.3, 3, -2.05)), new THREE.Box3(V3(-3.3, 0, 2.05), V3(3.3, 3, 3.2)),
    new THREE.Box3(V3(-3.2, 0, -3.2), V3(-2.05, 3, 3.2)), new THREE.Box3(V3(2.05, 0, -3.2), V3(3.2, 3, 3.2)),
    new THREE.Box3(V3(0.95, 0, -1.4), V3(2.05, 1, -0.6)),   // the crate table
  ];

  /* ---------- the way out: a plain steel door in the far wall ---------- */
  const doorMesh = new THREE.Mesh(rbox(2.2, 2.4, 0.14, 0.03), surface('metal', { color: 0x6a7279 })); doorMesh.position.set(0, 1.2, -2.42); group.add(doorMesh);

  /* ---------- bed, cans, table with the lantern and the phone ---------- */
  const bag = new THREE.MeshStandardMaterial({ color: 0x3d4a3a, roughness: 1 }), pillow = new THREE.MeshStandardMaterial({ color: 0x8a8f94, roughness: 1 });
  const pb = new Batch();
  pb.add(rbox(0.85, 0.18, 1.95, 0.08), bag, -1.45, 0.09, -0.4, { ry: 0.12, ao: 0 });
  pb.add(rbox(0.5, 0.1, 0.34, 0.04), pillow, -1.42, 0.22, -1.25, { ry: 0.12, ao: 0 });
  pb.add(rbox(1.0, 0.7, 0.7, 0.02), crate, 1.5, 0.35, -1.0, { ry: 0.05 });
  pb.add(rbox(0.4, 0.3, 0.4, 0.02), crate, 1.75, 0.15, 0.2, { ry: 0.5 });
  pb.build(group);
  const can = new THREE.MeshStandardMaterial({ color: 0x8c8f93, metalness: 0.6, roughness: 0.5 }), canGeo = new THREE.CylinderGeometry(0.04, 0.04, 0.11, 12);
  for (const [x, y, z, rz] of [[-0.5, 0.04, 0.5, Math.PI / 2], [-0.8, 0.055, 0.9, 0], [0.4, 0.04, 1.0, Math.PI / 2], [1.1, 0.755, -1.2, 0], [1.9, 0.355, 0.1, 0], [-0.2, 0.04, -0.9, Math.PI / 2]]) {
    const m = new THREE.Mesh(canGeo, can); m.position.set(x, y, z); m.rotation.z = rz; m.rotation.y = x * 2; group.add(m);
  }
  lamp(group, 1.35, 0.7, -1.0, 0xffa24a);
  const light = new THREE.PointLight(0xffa24a, 6, 9, 1.5); light.position.set(1.3, 1.15, -0.9); group.add(light);

  const phoneArt = card(128, 256, g => {   // a dark screen, cracked, with a faint glow
    g.fillStyle = '#0b1114'; g.fillRect(0, 0, 128, 256);
    g.fillStyle = 'rgba(150,205,225,.55)'; g.fillRect(8, 8, 112, 240);
    g.strokeStyle = 'rgba(220,235,240,.8)'; g.lineWidth = 1.5;
    for (const pts of [[[78, 0], [60, 70], [30, 120], [0, 150]], [[60, 70], [100, 110], [128, 140]], [[60, 70], [70, 150], [58, 256]], [[30, 120], [50, 190]]]) { g.beginPath(); pts.forEach(([x, y], i) => i ? g.lineTo(x, y) : g.moveTo(x, y)); g.stroke(); }
  });
  const phone = new THREE.Group(); phone.position.set(1.6, 0.83, -0.98); phone.rotation.set(-0.3, -0.25, 0); group.add(phone);
  phone.add(new THREE.Mesh(rbox(0.11, 0.22, 0.014, 0.005), new THREE.MeshStandardMaterial({ color: 0x15171a, roughness: 0.5 })));
  const scr = new THREE.Mesh(new THREE.PlaneGeometry(0.095, 0.2), new THREE.MeshBasicMaterial({ map: phoneArt.tex })); scr.position.z = 0.0075; phone.add(scr);
  const phoneGlow = glow(0.5, 0.5, 0x8fd0e8, 0.45); phoneGlow.position.z = 0.02; phone.add(phoneGlow);

  /* ---------- Julian's drawings: three forks, three patterns (data: forkData.js) ---------- */
  const sketchArt = card(768, 288, g => {
    g.fillStyle = '#cfc2a0'; g.fillRect(0, 0, 768, 288);
    g.strokeStyle = g.fillStyle = '#1d1a14'; g.lineCap = g.lineJoin = 'round';
    FORKS.forEach((f, i) => {
      const cx = 128 + i * 256, s = [1, 0.78, 0.58][i];
      g.font = '800 40px ' + FONT; g.textAlign = 'center'; g.fillText(f.tag, cx - 78, 52);
      g.lineWidth = 6;   // the fork: two prongs on a stem
      const top = 78, bot = 252, mid = top + (bot - top) * (1 - s) * 0.4;
      g.beginPath(); g.moveTo(cx - 78 - 14, mid); g.lineTo(cx - 78 - 14, top + 60 * s + mid - top); g.quadraticCurveTo(cx - 78, top + 90 * s + mid - top, cx - 78 + 14, top + 60 * s + mid - top); g.lineTo(cx - 78 + 14, mid); g.stroke();
      g.beginPath(); g.moveTo(cx - 78, top + 80 * s + mid - top); g.lineTo(cx - 78, bot - 20); g.stroke();
      g.lineWidth = 4;   // its pattern on the mercury
      g.beginPath(); g.arc(cx + 38, 150, 80, 0, Math.PI * 2); g.stroke();
      patternRings(f, 96).forEach(ring => { g.beginPath(); ring.forEach(([x, y], k) => k ? g.lineTo(cx + 38 + x * 76, 150 + y * 76) : g.moveTo(cx + 38 + x * 76, 150 + y * 76)); g.stroke(); });
    });
  });
  const sketchPos = V3(2.03, 1.5, 0.7);
  const board = new THREE.Mesh(new THREE.BoxGeometry(1.7, 0.7, 0.04), ply); board.position.copy(sketchPos); board.rotation.y = -Math.PI / 2; group.add(board);
  const sketch = new THREE.Mesh(new THREE.PlaneGeometry(1.6, 0.6), new THREE.MeshStandardMaterial({ map: sketchArt.tex, roughness: 0.9 }));
  sketch.position.copy(sketchPos).add(V3(-0.025, 0, 0)); sketch.rotation.y = -Math.PI / 2; group.add(sketch);

  const hemi = new THREE.HemisphereLight(0x3b3560, 0x07060b, 0.25); group.add(hemi);

  /* ---------- the diary and the way out ---------- */
  const seen = () => ctx.flags.has('diary_seen');
  const objective = () => ctx.objective(seen() ? 'obj_camp_leave' : 'obj_camp_phone');
  function watch(replay) {
    ctx.diary.play(ENTRIES, completed => {
      if (!completed || replay) return;
      if (!seen()) { ctx.flags.add('diary_seen'); ctx.inventory.add('julianphone'); ctx.found.add('julianphone'); ctx.checkpoint('camp'); }
      objective();
    });
  }
  ctx.viewers.julianphone = done => ctx.diary.play(ENTRIES, () => done?.());   // the journal: Kept -> Julian's phone
  const phoneItem = { pos: V3(1.58, 0.85, -0.96), radius: 2.6, cone: 28, icon: 'eye', promptKey: 'p_camp_phone', enabled: () => true, use: () => watch(false) };
  const sketchItem = { pos: sketchPos, radius: 2.8, cone: 30, icon: 'eye', promptKey: 'p_camp_sketch', enabled: () => true,
    use() { ctx.say('camp_sketch_thought', 5); ctx.found.add('forksketch'); } };
  const doorItem = { pos: V3(0, 1.3, -1.9), radius: 3, cone: 55, icon: 'hand', promptKey: 'p_camp_leave', enabled: () => true,
    use() { if (!seen()) return ctx.say('camp_phone_first', 4); ctx.end(); } };

  return {
    group, colliders, interactables: [phoneItem, sketchItem, doorItem], envIntensity: 0.1, grade: ACT2,
    fog: new THREE.FogExp2(ACT2.fog, 0.05),
    danger: () => false,
    hint: () => seen() ? ['leave', 'hint_camp_leave'] : ['phone', 'hint_camp_phone'],
    onEnter(at) {
      phoneArt.paint(); sketchArt.paint();
      player.set(0, 1.8, 0, 0);
      ctx.compass.set(null);
      objective();
      if (!at) ctx.after(1.2, () => ctx.checkpoint('camp'));
    },
    debugSkip() { if (!seen()) { ctx.flags.add('diary_seen'); ctx.inventory.add('julianphone'); ctx.found.add('julianphone'); objective(); } else ctx.end(); },
    update() { ctx.hands.set('idle'); phoneGlow.material.opacity = 0.3 + 0.08 * Math.sin(ctx.time * 2); },
  };
}
