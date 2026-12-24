// Julian's camp (step 18): a small, safe foam room at the end of the maze. Sleeping bag, empty cans, a lantern, his drawings of the three tuning forks
// (the hint for step 20: the same data as the puzzle, forkData.js) and his cracked phone with the video diary (ui/diary.js, replayable from the journal).
// Leaving ends Chapter 2 for now ("to be continued"). Checkpoint `camp`. The BCT stays dead and the UV torch stays (AREA_GEAR).
import * as THREE from 'three';
import { ACT2, surface, rbox, Batch, glow, card, FONT } from '../look.js';
import { wedgeMesh, panel } from './wedges.js';
import { addProp } from './ch2Props.js';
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
  // bag, cans and phone come from ch2_props.glb (ch2Props.js); the plain shapes are only for a build without the file
  const plain = (geo, color, x = 0, y = 0, z = 0) => { const m = new THREE.Mesh(geo, new THREE.MeshStandardMaterial({ color, roughness: 0.9 })); m.position.set(x, y, z); return m; };
  const pb = new Batch();
  pb.add(rbox(1.0, 0.7, 0.7, 0.02), crate, 1.5, 0.35, -1.0, { ry: 0.05 });
  pb.add(rbox(0.4, 0.3, 0.4, 0.02), crate, 1.75, 0.15, 0.2, { ry: 0.5 });
  pb.build(group);
  const bag = addProp(group, 'SleepingBag', plain(rbox(0.8, 0.16, 1.9, 0.07), 0x56707f, 0, 0.09)); bag.position.set(-1.45, 0, -0.4); bag.rotation.y = 0.12;
  const canGeo = new THREE.CylinderGeometry(0.04, 0.04, 0.11, 12);
  // [x, y of the floor or crate under it, z, lying]
  for (const [x, y, z, lying] of [[-0.5, 0, 0.5, true], [-0.8, 0, 0.9], [0.4, 0, 1.0, true], [1.1, 0.7, -1.2], [1.9, 0.3, 0.1], [-0.2, 0, -0.9, true]]) {
    const c = addProp(group, 'Can', plain(canGeo, 0xa0603a, 0, 0.055));
    c.position.set(x, y + (lying ? 0.04 : 0), z); c.rotation.set(0, x * 2, lying ? Math.PI / 2 : 0, 'YXZ');
  }
  // the lantern: dark frame, amber glass with ribs, a wire handle, a cap
  const lantern = new THREE.Group(); lantern.position.set(1.32, 0.7, -1.0); group.add(lantern);
  const frame = new THREE.MeshStandardMaterial({ color: 0x1d1f22, metalness: 0.8, roughness: 0.45 });
  const glass = new THREE.MeshStandardMaterial({ color: 0xffb04a, emissive: 0xff9a2e, emissiveIntensity: 0.9, roughness: 0.3 });
  const base = new THREE.Mesh(new THREE.CylinderGeometry(0.085, 0.095, 0.05, 16), frame), cap = new THREE.Mesh(new THREE.CylinderGeometry(0.055, 0.09, 0.06, 16), frame), tube = new THREE.Mesh(new THREE.CylinderGeometry(0.07, 0.07, 0.2, 16, 1, true), glass);
  glass.side = THREE.DoubleSide;
  base.position.y = 0.025; tube.position.y = 0.15; cap.position.y = 0.28; lantern.add(base, tube, cap);
  for (let i = 0; i < 4; i++) { const a = i * Math.PI / 2, rib = new THREE.Mesh(new THREE.CylinderGeometry(0.006, 0.006, 0.22, 5), frame); rib.position.set(Math.cos(a) * 0.072, 0.15, Math.sin(a) * 0.072); lantern.add(rib); }
  const handle = new THREE.Mesh(new THREE.TorusGeometry(0.075, 0.006, 6, 18, Math.PI), frame); handle.position.y = 0.31; lantern.add(handle);
  const lanternGlow = glow(0.45, 0.45, 0xffa24a, 0.22); lanternGlow.position.y = 0.16; lanternGlow.onBeforeRender = (r, sc, cam) => lanternGlow.lookAt(cam.position); lantern.add(lanternGlow);
  const pool = glow(2.4, 2.4, 0xffa24a, 0.18); pool.rotation.x = -Math.PI / 2; pool.position.set(1.32, 0.71, -1.0); group.add(pool);
  const light = new THREE.PointLight(0xffa24a, 3, 8, 1.6); light.position.set(1.0, 1.9, -0.3); group.add(light);   // up and back, so nothing close to it burns out

  // the phone leans on the lantern side of the crate, screen to the room, bigger than life so the cracks can be read from a step away
  const phone = addProp(group, 'Phone', plain(rbox(0.08, 0.012, 0.14, 0.004), 0x3c4148));
  phone.position.set(1.57, 0.81, -0.86); phone.rotation.set(1.2, -1.0, 0, 'YXZ'); phone.scale.setScalar(1.6);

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
    use() { if (!seen()) return ctx.say('camp_phone_first', 4); ctx.goto('listeners'); } };

  return {
    group, colliders, interactables: [phoneItem, sketchItem, doorItem], envIntensity: 0.1, grade: ACT2,
    fog: new THREE.FogExp2(ACT2.fog, 0.05),
    danger: () => false,
    hint: () => seen() ? ['leave', 'hint_camp_leave'] : ['phone', 'hint_camp_phone'],
    onEnter(at) {
      sketchArt.paint();
      player.set(0, 1.8, 0, 0);
      ctx.compass.set(null);
      objective();
      if (!at) ctx.after(1.2, () => ctx.checkpoint('camp'));
    },
    debugSkip() { if (!seen()) { ctx.flags.add('diary_seen'); ctx.inventory.add('julianphone'); ctx.found.add('julianphone'); objective(); } else ctx.goto('listeners'); },
    update() { ctx.hands.set('idle'); },
  };
}
