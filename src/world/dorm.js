// The 1978 staff dormitory (§19 step 11): a quiet room. No enemy, only finds, a radio that moves by itself,
// something under the floor grates, and one locker that opens on its own.
// The room runs from z = 0 (the stairs from the pump room) to z = -20; x = -5.5..5.5. Lockers on the far right.
import * as THREE from 'three';
import { COLORS, Particles, softDotTexture } from '../fx.js';
import { settings } from '../settings.js';
import { t } from '../i18n.js';
import { ACT1, surface, rbox, Batch, lightCone, glow, card, wrap, FONT } from '../look.js';
import { chalkArrow, lamp } from '../systems/guide.js';
import { makeSlider } from '../systems/drag.js';
import { openNote } from '../ui/notes.js';
import { img } from '../assets.js';
import { placeIndoor } from './indoor.js';

const W = 5.5, END = -20, H = 3.1;
const BUNKS = [...[0, 1, 2, 3, 4, 5].map(i => [-1, -2.6 - i * 2.35]), ...[0, 1, 2, 3, 4].map(i => [1, -2.6 - i * 2.6])];   // [side, z]: eleven
const LOCKERS = [-14.7, -15.25, -15.8, -16.35, -16.9, -17.45, -18];
const OPENABLE = [1, 3, 5], GHOST = 6;
const GRATES = [[0, -4.4], [-0.9, -9], [0.8, -13.4], [-0.3, -17.6]];

export function buildDorm(ctx) {
  const { player, ripples, shake } = ctx;
  const group = new THREE.Group(), colliders = [];
  const box = (x0, z0, x1, z1, y0 = 0, y1 = H) => colliders.push(new THREE.Box3(new THREE.Vector3(x0, y0, z0), new THREE.Vector3(x1, y1, z1)));
  let seed = 11;
  const R = (a, b) => a + (b - a) * ((seed = seed * 16807 % 2147483647) / 2147483647);

  const concrete = surface('concrete', { color: 0x8f969a });
  const trim = surface('concrete', { color: 0x5f676c });
  const floor = surface('floor', { color: 0x50544f });
  const rust = surface('rust', { metalness: 0.45, color: 0x9c8577 });
  const dark = surface('metal', { color: 0x1c1f22, roughness: 0.9 });
  const olive = surface('metal', { color: 0x59604f, metalness: 0.5, roughness: 0.62 });
  const blanket = surface('concrete', { color: 0x5b5f48 });
  const sheet = surface('concrete', { color: 0xb3ad9b });
  const cyl = (r0, r1, h, seg = 8) => new THREE.CylinderGeometry(r0, r1, h, seg);

  /* ---------- shell ---------- */
  const b = new Batch();
  const part = (w, h, d, x, y, z, mat = concrete, o = {}) => b.add(rbox(w, h, d, Math.min(0.03, w / 3, h / 3, d / 3)), mat, x, y, z, o);
  part(W * 2, 0.4, -END, 0, -0.21, END / 2, floor, { ao: 0 });
  part(W * 2 + 1, 0.3, -END + 1, 0, H + 0.15, END / 2, trim, { ao: 0, tint: 0.5 });
  for (const s of [-1, 1]) part(0.6, H, -END + 1, s * (W + 0.3), H / 2, END / 2);
  part(W * 2 + 1, H, 0.6, 0, H / 2, 0.3, concrete, { tint: 0.7 });
  part(W * 2 + 1, H, 0.6, 0, H / 2, END - 0.3);
  box(-W - 1, 0, W + 1, 1); box(-W - 1, END - 1, W + 1, END);
  box(-W - 1, END, -W, 0); box(W, END, W + 1, 0);
  box(-W, END, W, 0, H, H + 1);
  for (const [z, face] of [[0, -1], [END, 1]]) {   // both doors, in steel frames
    part(1.2, 2.1, 0.1, 0, 1.05, z + face * 0.04, rust);
    for (const s of [-1, 1]) part(0.12, 2.25, 0.16, s * 0.68, 1.125, z + face * 0.06, dark);
    part(1.48, 0.14, 0.16, 0, 2.25, z + face * 0.06, dark, { ao: 0 });
    b.add(cyl(0.03, 0.03, 0.2), dark, 0.42, 1.05, z + face * 0.12, { rz: Math.PI / 2, ao: 0 });
  }
  for (let z = -3.8; z > END; z -= 5.2) {
    for (const s of [-1, 1]) part(0.22, H, 0.45, s * (W - 0.09), H / 2, z, trim);
    part(W * 2, 0.25, 0.4, 0, H - 0.12, z, trim, { ao: 0 });
  }
  for (const s of [-1, 1]) b.add(cyl(0.07, 0.07, -END, 10), rust, s * 4.6, H - 0.35, END / 2, { rx: Math.PI / 2, ao: 0 });

  /* ---------- the eleven bunks ---------- */
  const props = [];
  BUNKS.forEach(([s, z], i) => {
    const x = s * 4.45;
    for (const dx of [-0.98, 0.98]) for (const dz of [-0.4, 0.4]) b.add(cyl(0.025, 0.025, dx * s > 0 ? 0.95 : 0.7), dark, x + dx, dx * s > 0 ? 0.475 : 0.35, z + dz);
    for (const h of [0.7, 0.92]) b.add(cyl(0.02, 0.02, 0.8), dark, x + s * 0.98, h, z, { rx: Math.PI / 2, ao: 0 });
    part(2.0, 0.05, 0.84, x, 0.4, z, dark, { ao: 0 });
    part(1.94, 0.13, 0.8, x, 0.49, z, sheet, { ao: 0, tint: R(0.7, 1) });
    part(0.42, 0.12, 0.56, x + s * 0.7, 0.61, z + R(-0.08, 0.08), sheet, { ao: 0, ry: R(-0.3, 0.3) });
    if (i % 3 !== 1) part(R(0.9, 1.3), 0.09, 0.88, x - s * R(0.25, 0.4), 0.59, z, blanket, { ao: 0, ry: R(-0.12, 0.12), tint: R(0.7, 1) });
    const dz = R(-0.15, 0.15), ry = R(-0.25, 0.25);
    props.push(['military_crate_a', x - s * 0.5, z + dz, ry, { s: 0.8, nc: 1 }]);   // footlocker under it (the bunk's box covers it)
    box(x - 1.02, z - 0.45, x + 1.02, z + 0.45, 0, 1);
  });
  // small things people left
  for (let i = 0; i < 16; i++) part(R(0.08, 0.24), R(0.01, 0.05), R(0.1, 0.3), R(-3, 3), 0.015, R(END + 1, -1), i % 3 ? sheet : rust, { ao: 0, ry: R(0, 3) });

  /* ---------- lockers: hollow where a door can open, one block where not ---------- */
  for (let i = 0; i < LOCKERS.length; i++) {
    const z = LOCKERS[i], open = OPENABLE.includes(i) || i === GHOST;
    if (!open) { part(0.5, 1.9, 0.53, 5.25, 0.95, z, olive); for (const y of [1.6, 1.68, 1.76]) part(0.02, 0.025, 0.3, 4.99, y, z, dark, { ao: 0 }); continue; }
    part(0.04, 1.9, 0.53, 5.48, 0.95, z, dark, { ao: 0, tint: 0.6 });
    for (const dz of [-0.255, 0.255]) part(0.5, 1.9, 0.02, 5.25, 0.95, z + dz, olive);
    for (const y of [0.03, 1.88]) part(0.5, 0.04, 0.53, 5.25, y, z, olive, { ao: 0 });
    if (i !== GHOST) part(0.46, 0.025, 0.49, 5.25, 1.2, z, olive, { ao: 0 });
  }
  box(4.95, LOCKERS.at(-1) - 0.3, W, LOCKERS[0] + 0.3);
  // the desk under the roster
  part(0.6, 0.05, 1.3, -5.15, 0.78, -17.7, rust, { ao: 0 });
  for (const dz of [-0.58, 0.58]) part(0.5, 0.78, 0.06, -5.15, 0.39, -17.7 + dz, dark);
  box(-W, -18.4, -4.8, -17, 0, 0.85);
  b.build(group);
  // the scripted scare (once per run): one bunk's blanket has a body under it, breathing. Once she has looked at it and looks away, it is flat.
  const lump = new THREE.Group();
  {
    const [s, z] = BUNKS[2]; lump.position.set(s * 4.45, 0.57, z);
    // a person curled on their side under the blanket, head to the wall: head, a high shoulder, the back, the hip, knees drawn up (x along the bunk, toward the wall = +; z across it)
    const body = new THREE.MeshStandardMaterial({ color: 0x14120f, roughness: 1, metalness: 0 });
    const part = (rx, ry, rz, x, y, z = 0, ry2 = 0) => { const m = new THREE.Mesh(new THREE.SphereGeometry(1, 16, 12), body); m.scale.set(rx, ry, rz); m.position.set(s * x, y, z); m.rotation.y = ry2; lump.add(m); };
    part(0.13, 0.13, 0.12, 0.84, 0.13, 0.06);               // the head, on the pillow
    part(0.14, 0.19, 0.3, 0.58, 0.16, -0.02);               // the shoulders (the high one)
    part(0.3, 0.15, 0.2, 0.22, 0.12, 0);                    // the back
    part(0.2, 0.19, 0.27, -0.12, 0.13, 0);                  // the hip
    part(0.3, 0.11, 0.1, 0.0, 0.1, -0.24, 0.35);            // thighs, pulled up
    part(0.13, 0.12, 0.1, 0.28, 0.1, -0.27);                // the knees
    part(0.26, 0.07, 0.08, -0.2, 0.07, -0.29, -0.3);        // the shins folded back
    part(0.1, 0.06, 0.08, -0.48, 0.05, -0.2);               // the feet
    group.add(lump);
  }
  let lumpState = 0, lumpSeen = 0;   // 0 waiting, 1 looked at, 2 flat
  const lumpAt = new THREE.Vector3(), fwd3 = new THREE.Vector3();
  function updateLump(dt) {
    lump.scale.y = 1 + 0.07 * Math.sin(ctx.time * 1.3);
    if (lumpState === 2) return;
    lump.getWorldPosition(lumpAt).sub(player.camera.position);
    const d = lumpAt.length(), dot = lumpAt.normalize().dot(player.forward(fwd3));
    if (lumpState === 0) { lumpSeen = d > 1.5 && d < 7.5 && dot > 0.906 ? lumpSeen + dt : 0; if (lumpSeen > 0.9) lumpState = 1; }   // looked at: within 25° of the middle of the view
    else if (dot < 0.15 && d > 2 && ctx.once('lump')) { lumpState = 2; lump.visible = false; ripples.emit({ pos: lump.position.clone(), color: COLORS.silver, strength: 0.4, life: 1 }); }
  }
  // Poly Haven props in the gaps between bunks and in the corners; the aisle, the lockers and the desk stay free
  placeIndoor(group, colliders, [...props,
    ['cardboard_box', 5.0, -3.9, 0.4], ['cardboard_box', 5.05, -3.85, 1.1, { y: 0.34, nc: 1 }], ['military_crate_a', 5.1, -6.5, Math.PI / 2], ['cardboard_box', 5.0, -1.0, 0.3],
    ['cardboard_box', -5.1, -15.9, 0.2], ['cardboard_box', -5.05, -15.95, 0.8, { y: 0.34, nc: 1 }], ['cardboard_box', -5.05, -19.1, 0.5],
    ['military_crate_b', 4.9, -19.3, Math.PI / 2],
  ]);

  const doorGeo = new Batch(), doorProto = new THREE.Group();
  doorGeo.add(rbox(0.025, 1.84, 0.5, 0.008), olive, 0, 0.95, -0.25, { ao: 0 });
  for (const y of [1.6, 1.68, 1.76]) doorGeo.add(rbox(0.03, 0.025, 0.3, 0.008), dark, -0.01, y, -0.25, { ao: 0 });
  doorGeo.add(rbox(0.05, 0.14, 0.035, 0.01), dark, -0.03, 1.05, -0.43, { ao: 0 });
  doorGeo.build(doorProto);
  const hinge = i => { const g = doorProto.clone(); g.position.set(4.99, 0, LOCKERS[i] + 0.25); group.add(g); return g; };
  const doors = OPENABLE.map(hinge), ghostDoor = hinge(GHOST);
  ghostDoor.position.z -= 0.5; ghostDoor.scale.z = -1;   // hinged on the far side, or its own door would hide the coat from her
  const coat = new THREE.Group();   // what hangs in the locker that opens by itself
  const cb = new Batch();
  cb.add(cyl(0.14, 0.2, 0.95, 10), sheet, 0, 1.1, 0, { ao: 0, tint: 0.8 });
  cb.add(cyl(0.07, 0.07, 0.62, 10), sheet, 0, 1.53, 0, { rx: Math.PI / 2, ao: 0, tint: 0.8 });
  for (const dz of [-0.28, 0.28]) cb.add(cyl(0.055, 0.065, 0.75, 8), sheet, 0, 1.17, dz, { ao: 0, tint: 0.65 });
  cb.add(cyl(0.008, 0.008, 0.2), dark, 0, 1.68, 0, { ao: 0 });
  cb.build(coat);
  coat.scale.x = 0.6; coat.scale.z = 0.72; coat.position.set(5.22, 0, LOCKERS[GHOST]); group.add(coat);

  for (const s of [-1, 1]) {
    const low = glow(-END, 0.8, 0x000000, 0.75, false); low.rotation.set(-Math.PI / 2, 0, Math.PI / 2); low.position.set(s * (W - 0.1), 0.006, END / 2); group.add(low);
    const top = glow(-END, 1, 0x000000, 0.7, false); top.rotation.y = -s * Math.PI / 2; top.position.set(s * (W - 0.04), H, END / 2); group.add(top);
  }

  /* ---------- floor grates, and what is under them ---------- */
  const grates = GRATES.map(([x, z]) => {
    const g = new THREE.Group(); g.position.set(x, 0, z);
    const hole = new THREE.Mesh(new THREE.PlaneGeometry(0.95, 0.65), new THREE.MeshBasicMaterial({ color: 0x000000 }));
    hole.rotation.x = -Math.PI / 2; hole.position.y = 0.004;
    const bars = new THREE.Group(), gb = new Batch();
    for (let i = 0; i < 7; i++) gb.add(rbox(0.035, 0.03, 0.7, 0.008), rust, -0.42 + i * 0.14, 0.02, 0, { ao: 0 });
    gb.build(bars); g.add(hole, bars); group.add(g);
    return { x, z, bars };
  });

  /* ---------- lights ---------- */
  group.add(new THREE.HemisphereLight(0x6d84a8, 0x1c1712, 1.6));
  const lamps = [-5, -15.5].map(z => {
    const l = new THREE.PointLight(0xffc27a, 7, 11, 1.6); l.position.set(0, H - 0.5, z);
    const bulb = new THREE.Mesh(new THREE.SphereGeometry(0.07, 10, 8), new THREE.MeshBasicMaterial({ color: 0xffdcaa, fog: false }));
    bulb.position.copy(l.position);
    const halo = glow(1.6, 1.6, 0xffc27a, 0.28); halo.position.copy(l.position);
    const cone = lightCone(2.5, 2.1, 0xffc27a, 0.06); cone.rotation.x = -Math.PI / 2; cone.position.copy(l.position);
    group.add(l, bulb, halo, cone);
    return l;
  });
  const exitLight = new THREE.PointLight(0xff2a20, 1.8, 7, 1.6); exitLight.position.set(0, 2.7, END + 0.6);
  const exitGlass = new THREE.Mesh(rbox(0.3, 0.14, 0.12, 0.04), new THREE.MeshBasicMaterial({ color: 0xff3a2a, fog: false }));
  exitGlass.position.set(0, 2.55, END + 0.15);
  group.add(exitLight, exitGlass);

  chalkArrow(group, -W + 0.02, 1.5, -1.6, Math.PI / 2);
  lamp(group, -1.4, 0.12, -1.3);

  /* ---------- papers ---------- */
  const lined = card(128, 176, g => {
    g.fillStyle = '#cfc6a8'; g.fillRect(0, 0, 128, 176);
    g.fillStyle = '#2b251d';
    for (let y = 28, i = 0; y < 160; y += 15, i++) g.fillRect(14, y, 58 + (i * 37) % 44, 3);
  });
  lined.paint();
  const paperMat = new THREE.MeshBasicMaterial({ map: lined.tex, color: 0x8d8d8d, side: THREE.DoubleSide });
  const page = (x, y, z, rx, ry, rz) => {
    const m = new THREE.Mesh(new THREE.PlaneGeometry(0.18, 0.25), paperMat);
    m.position.set(x, y, z); m.rotation.set(rx, ry, rz, 'YXZ'); group.add(m); return m;
  };
  const pages = [
    page(-4.1, 0.69, BUNKS[2][1], -Math.PI / 2, 0, 0.3),
    page(5.22, 1.35, LOCKERS[OPENABLE[0]], -0.25, -Math.PI / 2, 0),
    page(5.22, 1.35, LOCKERS[OPENABLE[2]], -0.25, -Math.PI / 2, 0),
  ];

  // The team photo: the real print (team_photo_1978.jpg) aged hard, Dr. Vance's face scribbled out in pen (same ink as the roster),
  // a caption in ink on the border. From the second look on a very faint figure stands in the doorway between the woman and Okafor.
  const PW = 640, PH = 576, PX = 28, PY = 28, PRW = 584, PRH = 438;   // canvas, and the print area (4:3 like the file)
  const INK = () => (settings.reduceGore ? '#0c0a08' : '#7a0a0e');          // the roster's red
  const BIRO = () => (settings.reduceGore ? '#0c0a08' : '#4a1410');          // dark red-brown ballpoint
  const photoArt = card(PW, PH, g => {
    let sd = 7; const rnd = () => (sd = sd * 16807 % 2147483647) / 2147483647;   // fixed seed: the same dirt on every repaint
    g.fillStyle = '#d6cdb3'; g.fillRect(0, 0, PW, PH);
    for (let i = 0; i < 300; i++) { g.fillStyle = `rgba(110,85,45,${0.04 + rnd() * 0.09})`; g.fillRect(rnd() * PW, rnd() * PH, 1 + rnd() * 3, 1 + rnd() * 3); }
    g.save(); g.beginPath(); g.rect(PX, PY, PRW, PRH); g.clip();
    g.filter = 'sepia(0.6) saturate(0.55) contrast(0.68) brightness(1.12) blur(0.5px)';   // a 1970s print: yellow, washed out, soft
    g.drawImage(img('team_photo_1978'), PX, PY, PRW, PRH); g.filter = 'none';
    if (ctx.flags.has('photo2')) {   // the doorway: dark, small, faint, drawn before the grain so it sits in it
      const sp = img('shadow_stand'), h = 0.19 * PRH, w = h * sp.width / sp.height;
      g.save(); g.beginPath(); g.rect(PX + 0.465 * PRW, PY + 0.35 * PRH, 0.07 * PRW, 0.17 * PRH); g.clip();   // the gap above the two shoulders
      g.globalAlpha = 0.65; g.filter = 'blur(1.1px)';
      g.drawImage(sp, PX + 0.497 * PRW - w / 2, PY + 0.355 * PRH, w, h * 1.02);
      g.restore();
    }
    g.globalCompositeOperation = 'multiply'; g.fillStyle = 'rgba(214,184,112,0.32)'; g.fillRect(PX, PY, PRW, PRH);   // yellowed
    g.globalCompositeOperation = 'source-over'; g.fillStyle = 'rgba(232,222,196,0.22)'; g.fillRect(PX, PY, PRW, PRH);   // faded
    const vg = g.createRadialGradient(PX + PRW / 2, PY + PRH / 2, PRH * 0.3, PX + PRW / 2, PY + PRH / 2, PRW * 0.62);   // darker corners
    vg.addColorStop(0, 'rgba(40,25,8,0)'); vg.addColorStop(1, 'rgba(40,25,8,0.5)');
    g.fillStyle = vg; g.fillRect(PX, PY, PRW, PRH);
    const px = g.getImageData(PX, PY, PRW, PRH), d = px.data;   // film grain
    for (let i = 0; i < d.length; i += 4) { const n = (rnd() - 0.5) * 40; d[i] += n; d[i + 1] += n; d[i + 2] += n * 0.9; }
    g.putImageData(px, PX, PY);
    for (const [x, y, r] of [[PX + 540, PY + 40, 60], [PX + 50, PY + 400, 80], [PX + 330, PY + 430, 40]]) {   // stains
      const st = g.createRadialGradient(x, y, r * 0.4, x, y, r);
      st.addColorStop(0, 'rgba(90,60,25,0.16)'); st.addColorStop(1, 'rgba(90,60,25,0)');   // soft blot, no ring
      g.fillStyle = st; g.beginPath(); g.arc(x, y, r, 0, 7); g.fill();
    }
    g.lineWidth = 1;
    for (let i = 0; i < 7; i++) {   // scratches: long, thin, pale
      const x = PX + rnd() * PRW, y = PY + rnd() * PRH * 0.4, l = 60 + rnd() * 200;
      g.strokeStyle = `rgba(255,250,235,${0.25 + rnd() * 0.3})`; g.beginPath(); g.moveTo(x, y); g.quadraticCurveTo(x + (rnd() - 0.5) * 14, y + l / 2, x + (rnd() - 0.5) * 20, y + l); g.stroke();
    }
    for (let i = 0; i < 60; i++) { g.fillStyle = rnd() < 0.5 ? 'rgba(255,250,235,0.5)' : 'rgba(30,20,10,0.4)'; g.fillRect(PX + rnd() * PRW, PY + rnd() * PRH, 1 + rnd() * 2, 1 + rnd() * 2); }   // dust
    g.restore();
    // Dr. Vance (the one with grey hair and glasses, far left): his face scribbled out, angry back and forth
    const fx = PX + 0.24 * PRW, fy = PY + 0.39 * PRH, fw = 0.04 * PRW, fh = 0.085 * PRH;
    g.lineCap = g.lineJoin = 'round';
    const scratch = (n, al) => {   // pale lines where the pen tore through the surface
      for (let i = 0; i < n; i++) {
        const x = fx + (rnd() - 0.5) * fw * 2.2, y = fy + (rnd() - 0.5) * fh * 2.2, a = rnd() * Math.PI, l = 14 + rnd() * 22;
        g.strokeStyle = `rgba(247,240,222,${al * (0.6 + rnd() * 0.4)})`; g.lineWidth = 0.8 + rnd() * 0.6;
        g.beginPath(); g.moveTo(x, y); g.quadraticCurveTo(x + Math.cos(a) * l / 2 + (rnd() - 0.5) * 6, y + Math.sin(a) * l / 2 + (rnd() - 0.5) * 6, x + Math.cos(a) * l, y + Math.sin(a) * l); g.stroke();
      }
    };
    const hatch = (ang, n, w, al) => {   // fast back-and-forth strokes in one direction, uneven pressure
      const dx = Math.cos(ang), dy = Math.sin(ang), px = -dy, py = dx;
      const ext = (Math.abs(px) * fw + Math.abs(py) * fh) * 0.95, len = Math.abs(dx) * fw + Math.abs(dy) * fh;
      for (let i = 0; i < n; i++) {
        const o = (i / (n - 1) - 0.5) * 2 * ext + (rnd() - 0.5) * 5, half = len * (0.8 + rnd() * 0.4), sg = i % 2 ? 1 : -1;
        g.strokeStyle = BIRO(); g.globalAlpha = al * (0.55 + rnd() * 0.45); g.lineWidth = w * (0.6 + rnd() * 0.9);
        g.beginPath(); g.moveTo(fx + px * o - dx * half * sg + (rnd() - 0.5) * 4, fy + py * o - dy * half * sg + (rnd() - 0.5) * 4);
        g.quadraticCurveTo(fx + px * o + (rnd() - 0.5) * 8, fy + py * o + (rnd() - 0.5) * 8, fx + px * o + dx * half * sg, fy + py * o + dy * half * sg + (rnd() - 0.5) * 4);
        g.stroke();
      }
    };
    scratch(6, 0.85);
    hatch(0.35, 16, 1.7, 0.92); hatch(-0.5, 13, 1.5, 0.88); hatch(1.2, 10, 1.4, 0.8); hatch(-1.3, 8, 1.2, 0.72); hatch(0.05, 7, 2.1, 0.7);
    scratch(4, 0.5); g.globalAlpha = 1;
    // the caption, in ink on the border
    g.save(); g.translate(PW / 2, PY + PRH + 62); g.rotate(-0.014);
    g.textAlign = 'center'; g.fillStyle = '#272131'; g.font = "400 36px 'Ink Free', 'Segoe Print', 'NotoSans', 'NotoThai', 'NotoLao', cursive";
    g.fillText(t('teamphoto_caption'), 0, 0, 560); g.restore();
  });
  const rosterArt = card(384, 544, g => {
    g.fillStyle = '#d6cfb6'; g.fillRect(0, 0, 384, 544);
    g.textAlign = 'left'; g.fillStyle = '#17130f';
    g.font = '700 23px ' + FONT;
    let y = wrap(g, t('roster_title'), 30, 58, 328, 38) - 10;
    g.fillRect(30, y, 324, 3); y += 42;
    g.font = '400 23px ' + FONT;
    t('roster_names').split('\n').forEach((name, i) => {
      g.fillStyle = '#17130f'; g.fillText(`${i + 1}.  ${name}`, 34, y, 318);
      if (i === 0) {   // Dr. Arthur Vance, struck out in pen, twice
        const w = Math.min(318, g.measureText(`1.  ${name}`).width);
        g.strokeStyle = settings.reduceGore ? '#0c0a08' : '#7a0a0e'; g.lineWidth = 3.5;
        for (const d of [-9, -5]) { g.beginPath(); g.moveTo(64, y + d); g.lineTo(42 + w, y + d - 5); g.stroke(); }
      }
      y += 36;
    });
  });
  const sheetOf = (art, w, h) => new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ map: art.tex, color: 0x9a9a9a, side: THREE.DoubleSide }));
  const photo = sheetOf(photoArt, 0.32, 0.288);
  photo.position.set(5.2, 1.38, LOCKERS[OPENABLE[1]]); photo.rotation.set(-0.2, -Math.PI / 2, 0, 'YXZ'); group.add(photo);
  const roster = sheetOf(rosterArt, 0.48, 0.68);
  roster.position.set(-W + 0.02, 1.55, -17.7); roster.rotation.y = Math.PI / 2; group.add(roster);
  // from the journal (Kept tab): the same inspect view. Looking again counts as a later look.
  ctx.addViewer('teamphoto', () => sheetOf(photoArt, 0.32, 0.288), () => (ctx.flags.has('photo2') ? 'teamphoto_thought2' : 'teamphoto_thought'),
    () => photoArt.paint(), () => { ctx.flags.add('photo2'); photoArt.paint(); });
  ctx.addViewer('roster', () => sheetOf(rosterArt, 0.24, 0.34), 'roster_thought', () => rosterArt.paint());

  /* ---------- the radio ---------- */
  const radio = new THREE.Group();
  const rb = new Batch();
  rb.add(rbox(0.34, 0.2, 0.11, 0.02), rust, 0, 0.1, 0, { ao: 0 });
  rb.add(rbox(0.13, 0.14, 0.02, 0.008), dark, -0.085, 0.1, 0.06, { ao: 0 });
  rb.add(cyl(0.004, 0.004, 0.34, 6), dark, 0.13, 0.35, -0.03, { rz: -0.35, ao: 0 });
  rb.build(radio);
  const dialMat = new THREE.MeshBasicMaterial({ color: 0xffb860 });
  const dial = new THREE.Mesh(new THREE.PlaneGeometry(0.13, 0.075), dialMat); dial.position.set(0.075, 0.125, 0.057);
  const needle = new THREE.Mesh(new THREE.PlaneGeometry(0.007, 0.068), new THREE.MeshBasicMaterial({ color: 0x1a0806 })); needle.position.set(0.075, 0.125, 0.059);
  const halo = glow(0.8, 0.6, 0xffb860, 0.22); halo.position.set(0.07, 0.13, 0.08);
  radio.add(dial, needle, halo);
  radio.position.set(3.75, 0.56, BUNKS[8][1]); radio.rotation.y = -1.15; group.add(radio);

  /* ---------- finds and doors ---------- */
  const has = id => ctx.inventory.has(id);
  const look = (id, obj, art, w, h, thought, after) => () => {
    obj.visible = false; ctx.found.add(id);
    art.paint();
    ctx.inspect.open(sheetOf(art, w, h), {
      titleKey: 'item_' + id,
      details: [{ normal: new THREE.Vector3(0, 0, 1), captionKey: typeof thought === 'function' ? thought() : thought }],
      onKeep() { ctx.inventory.add(id); after?.(); }, onBack() { obj.visible = true; after?.(); },
    });
  };
  const read = n => () => {
    ctx.hands.play('reach', 0.6); ctx.found.add('diary' + n);
    openNote(`diary${n}_body`, () => ctx.say(`diary${n}_thought`, 4.5), `diary${n}_title`);
  };

  // literal settings on each door: test/systems.mjs reads them from here
  const swing = i => v => { doors[i].rotation.y = v * 1.9; };
  const opened = () => {
    ctx.hands.kick(); shake.add(0.12);
    ripples.emit({ pos: new THREE.Vector3(5, 1.2, player.pos.z), color: COLORS.silver, strength: 0.5 });
  };
  const sliders = [
    makeSlider({ axis: [-1, 0], pixels: 150, falls: 0.15, onChange: swing(0), onDone: opened }),
    makeSlider({ axis: [-1, 0], pixels: 150, falls: 0.15, onChange: swing(1), onDone: opened }),
    makeSlider({ axis: [-1, 0], pixels: 150, falls: 0.15, onChange: swing(2), onDone: opened }),
  ];
  const lockerItems = sliders.map((drag, i) => ({ pos: new THREE.Vector3(4.95, 1.15, LOCKERS[OPENABLE[i]]), radius: 2.1, icon: 'drag', drag,
    promptKey: 'p_locker', holdKey: 'p_locker_hold', enabled: () => !drag.done }));
  const interactables = [
    ...lockerItems,
    { pos: pages[0].position, radius: 2.3, icon: 'eye', promptKey: 'p_diary', use: read(1) },
    { pos: pages[1].position, radius: 2.1, icon: 'eye', promptKey: 'p_diary', enabled: () => sliders[0].done, use: read(2) },
    { pos: pages[2].position, radius: 2.1, icon: 'eye', promptKey: 'p_diary', enabled: () => sliders[2].done, use: read(3) },
    { pos: photo.position, radius: 2.1, icon: 'eye', promptKey: 'p_teamphoto', enabled: () => sliders[1].done && !has('teamphoto'),
      use: look('teamphoto', photo, photoArt, 0.32, 0.288, () => (ctx.flags.has('photo2') ? 'teamphoto_thought2' : 'teamphoto_thought'), () => { ctx.flags.add('photo2'); photoArt.paint(); }) },
    { pos: roster.position, radius: 2.4, icon: 'eye', promptKey: 'p_roster', enabled: () => !has('roster'),
      use: look('roster', roster, rosterArt, 0.24, 0.34, 'roster_thought') },
    { pos: radio.position, radius: 2.3, icon: 'eye', promptKey: 'p_radio',
      use() { ctx.found.add('radio'); ctx.hands.play('reach', 0.6); ctx.say('radio_thought', 5); } },
    { pos: new THREE.Vector3(0, 1.5, END + 0.15), radius: 2.7, icon: 'hand', promptKey: 'p_dorm_exit',
      use() { ctx.hands.play('press', 0.8); ctx.goto('workroom'); } },
  ];

  /* ---------- the Listeners hint: three knocks under one grate, then scratching ---------- */
  const soft = softDotTexture();
  const puffs = new Particles(group, 180, { color: 0x8b8172, size: 0.045, map: soft, gravity: -0.25, drag: 1.3, opacity: 0.4 });
  let grate, wait, beat, clock, scratch, tick, needleTo, told, ghost;
  function underFloor(dt) {
    clock += dt;
    if ((wait -= dt) <= 0) {
      if (beat < 3) {
        if (beat === 0) {   // it has moved on to the grate nearest her
          const d = g => (g === grate ? 1e9 : Math.hypot(g.x - player.pos.x, g.z - player.pos.z));
          grate = grates.reduce((a, g) => (d(g) < d(a) ? g : a));
        }
        for (let i = 0; i < 16; i++) puffs.spawn(grate.x + R(-0.4, 0.4), 0.04, grate.z + R(-0.28, 0.28), R(-0.15, 0.15), R(0.5, 1.3), R(-0.15, 0.15), R(1.6, 3));
        ripples.emit({ pos: new THREE.Vector3(grate.x, -1.5, grate.z), color: COLORS.amber, strength: 0.6, range: 16, life: 0.9 });
        shake.add(0.07); needleTo = R(-0.05, 0.05);
        beat++; wait = 0.75;
      } else {
        scratch = 1.6; beat = 0; wait = R(6, 9);
        if (!told) { told = true; ctx.say('dorm_below_thought', 5); }
      }
    }
    if (scratch > 0) {
      scratch -= dt;
      if ((tick -= dt) <= 0) {
        tick = 0.22;
        ripples.emit({ pos: new THREE.Vector3(grate.x, -1.5, grate.z), color: COLORS.amber, strength: 0.28, range: 12, life: 0.5, jag: 1 });
      }
    }
    for (const g of grates) g.bars.position.x = g === grate && scratch > 0 ? Math.sin(clock * 47) * 0.012 : 0;
    puffs.update(dt);
    // the needle twitches with the knocks, and now and then with nothing at all
    if (Math.random() < dt * 0.6) needleTo = R(-0.05, 0.05);
    needle.position.x += (0.075 + needleTo - needle.position.x) * Math.min(1, dt * 14);
    const k = settings.reduceFlashing ? 0.85 + 0.15 * Math.sin(clock * 1.3) : 0.75 + 0.25 * Math.sin(clock * 5) * Math.sin(clock * 1.7);
    dialMat.color.setRGB(k, 0.62 * k, 0.28 * k);
  }

  /* ---------- the fake scare ---------- */
  const fwd = new THREE.Vector2(), to = new THREE.Vector2();
  function ghostLocker(dt) {
    if (ghost < 0) {
      if (player.pos.z > -8) return;
      fwd.set(-Math.sin(player.yaw), -Math.cos(player.yaw));
      to.set(5 - player.pos.x, LOCKERS[GHOST] - player.pos.z).normalize();
      // only while she is looking at it: with no sound, a door behind her never happened
      if (fwd.dot(to) < 0.8) return;
      ghost = 0;
    }
    if (ghost > 8) return;
    const was = ghost; ghost += dt;
    const p = Math.min(1, Math.max(0, (ghost - 0.3) / 2.3));
    ghostDoor.rotation.y = -1.75 * p * p * (3 - 2 * p);
    if (was < 0.3 && ghost >= 0.3) ripples.emit({ pos: new THREE.Vector3(5, 1.2, LOCKERS[GHOST]), color: COLORS.silver, strength: 0.7, life: 2.2 });
    if (was < 2.6 && ghost >= 2.6) { shake.add(0.25); ctx.say('dorm_locker_thought', 4.5); }
  }

  let paintedFor = '';
  function repaint() {
    const key = settings.lang + settings.reduceGore + ctx.flags.has('photo2');
    if (paintedFor !== key) { paintedFor = key; photoArt.paint(); rosterArt.paint(); }
  }
  const exitPos = new THREE.Vector3(0, 0, END);
  const dustN = 220, dustPos = new Float32Array(dustN * 3);
  for (let i = 0; i < dustN; i++) dustPos.set([R(-W, W), R(0.1, H), R(END, 0)], i * 3);
  const dustGeo = new THREE.BufferGeometry(); dustGeo.setAttribute('position', new THREE.BufferAttribute(dustPos, 3));
  group.add(new THREE.Points(dustGeo, new THREE.PointsMaterial({ map: soft, size: 0.022, opacity: 0.4, color: 0xb9b0a0, transparent: true, depthWrite: false })));

  return {
    group, colliders, interactables, envIntensity: 0.25, sliders,
    fog: new THREE.FogExp2(ACT1.fog, 0.055),
    get ghost() { return ghost; },
    hint() {
      const pages = [1, 2, 3].filter(n => ctx.found.has('diary' + n)).length;
      if (pages === 3) return ['dormexit', 'hint_dorm_exit'];
      const near = lockerItems.find(it => !it.drag.done && player.pos.distanceTo(it.pos) < 2.3);
      if (near) return ['locker' + near.drag.progress, ['hint_locker', ctx.interact.key(near)]];
      return ['dorm' + pages, 'hint_dorm'];
    },
    setQuality(high) { dustGeo.setDrawRange(0, high ? dustN : 70); repaint(); },
    onEnter(at) {
      for (const s of sliders) s.reset();
      grate = grates[0]; wait = 4; beat = 0; clock = scratch = tick = needleTo = 0; told = false;
      ghost = -1; ghostDoor.rotation.y = 0;
      lumpSeen = 0; lumpState = ctx.flags.has('fear_lump') ? 2 : 0; lump.visible = lumpState < 2;
      photo.visible = !has('teamphoto'); roster.visible = !has('roster');
      puffs.clear(); repaint();
      player.set(0, -1.2, 0);
      player.inWater = false; player.onStep = null;
      ctx.status('bct_listening');
      ctx.objective('obj_dorm');
      if (!at) { ctx.location('loc_dorm', 4); ctx.checkpoint('dorm'); }
    },
    update(dt) {
      underFloor(dt);
      ghostLocker(dt);
      updateLump(dt);
      ctx.compass.set(exitPos, 2);
      const k = settings.reduceFlashing ? 0.9 + 0.1 * Math.sin(ctx.time * 1.4) : Math.sin(ctx.time * 9) + Math.sin(ctx.time * 23) > 1.55 ? 0.45 : 1;
      lamps[0].intensity = 7; lamps[1].intensity = 7 * k;
    },
  };
}
