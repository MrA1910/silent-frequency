// Sub-Level 1: a flooded corridor under the service door. Stealth tutorial with the Shadow Figure, Julian's note.
// The corridor runs from z = 0 (stairs) to z = -45 (Security Wing door); x = -2.5..2.5, +x is on the right.
import * as THREE from 'three';
import { COLORS, Patterns, Particles, makeWater, softDotTexture } from '../fx.js';
import { bloodDecal } from '../textures.js';
import { settings } from '../settings.js';
import { t } from '../i18n.js';
import { ACT1, surface, rbox, Batch, jitter, lightCone, glow, card, wrap, FONT } from '../look.js';
import { chalkArrow, lamp } from '../systems/guide.js';
import { openNote } from '../ui/notes.js';
import { makeBrain, BEAT } from '../entities/figureBrain.js';
import { createShadowFigure } from '../entities/shadowFigure.js';

const END = -45, H = 3.1, WATER = 0.05, BULB_Z = -22, BULB = 9, RED = 1.1;   // the red lamp is only a soft dim pool

export function buildSublevel1(ctx) {
  const { player, ripples, shake } = ctx;
  const group = new THREE.Group(), colliders = [];
  const box = (x0, z0, x1, z1, y0 = 0, y1 = 4) => colliders.push(new THREE.Box3(new THREE.Vector3(x0, y0, z0), new THREE.Vector3(x1, y1, z1)));
  let seed = 11;   // same layout every run
  const R = (a, b) => a + (b - a) * ((seed = seed * 16807 % 2147483647) / 2147483647);

  const concrete = surface('concrete', { color: 0x9aa0a4 });
  const trim = surface('concrete', { color: 0x6c7378 });
  const floor = surface('floor', { color: 0x5a605e });
  const rust = surface('rust', { metalness: 0.45, color: 0xa88c7c });
  const metal = surface('metal', { metalness: 0.65, color: 0x9aa4ac });
  const dark = surface('metal', { color: 0x1c1f22, roughness: 0.9 });
  const olive = surface('metal', { color: 0x6b7058, metalness: 0.5, roughness: 0.55 });
  const cyl = (r0, r1, h, seg = 10) => new THREE.CylinderGeometry(r0, r1, h, seg);

  /* ---------- shell: floor, ceiling, walls with the alcove and two side passages ---------- */
  const b = new Batch();
  const slab = (x0, x1, z0, z1, mat = concrete) => {   // a wall block with its collider
    b.add(rbox(x1 - x0, H, z1 - z0, 0.03), mat, (x0 + x1) / 2, H / 2, (z0 + z1) / 2);
    box(x0, z0, x1, z1);
  };
  slab(-3.3, -2.5, -28.8, 0.4); slab(-3.3, -2.5, END, -31.2);
  slab(2.5, 3.3, -12.6, 0.4); slab(2.5, 3.3, -28.8, -15.6); slab(2.5, 3.3, END, -31.2);
  slab(4.4, 4.9, -15.6, -12.6, trim);                                   // alcove: back wall and sides
  slab(3.3, 4.4, -12.6, -12.2); slab(3.3, 4.4, -16, -15.6);
  for (const s of [-1, 1]) {   // side passages
    for (const z of [-28.6, -31.4]) {
      b.add(rbox(4.2, H, 0.4, 0.03), concrete, s * 5.4, H / 2, z, { tint: 0.55 });
      box(Math.min(s * 3.3, s * 7.5), z - 0.2, Math.max(s * 3.3, s * 7.5), z + 0.2);
    }
    b.add(rbox(0.3, 0.35, 2.5, 0.05), trim, s * 2.55, 2.93, -30, { ao: 0 });   // lintel
    box(s < 0 ? -5.6 : 5.2, -31.2, s < 0 ? -5.2 : 5.6, -28.8);
  }
  b.add(rbox(16, 0.3, 48, 0.02), floor, 0, -0.16, -22, { ao: 0 });
  b.add(rbox(16, 0.3, 48, 0.02), trim, 0, H + 0.15, -22, { ao: 0, tint: 0.55 });
  box(-8, END - 1, 8, 2, H, 4);                                         // ceiling (stops thrown things)
  box(-2.5, END - 0.6, 2.5, END + 0.1); box(-2.5, 0.1, 2.5, 0.8);       // both ends
  b.add(rbox(5.6, H, 0.5, 0.03), concrete, 0, H / 2, END - 0.3);
  b.add(rbox(5.6, H, 0.4, 0.03), concrete, 0, H / 2, 0.6, { tint: 0.7 });
  // the stairs Maya came down, and the service door at the top
  for (let i = 0; i < 4; i++) b.add(rbox(1.8, 0.16, 0.24, 0.02), trim, 0, 0.08 + i * 0.16, -0.45 + i * 0.22, { ao: 0 });
  b.add(rbox(1.5, 2.0, 0.1), rust, 0, 1.65, 0.36);
  // ribs, beams, skirting and formwork seams
  for (let z = -4.5; z > END; z -= 4.5) {
    for (const s of [-1, 1]) if (!(z < -28 && z > -32) && !(s > 0 && z < -12 && z > -16.2)) b.add(rbox(0.22, H, 0.45, 0.04), trim, s * 2.45, H / 2, z);
    b.add(rbox(5, 0.22, 0.45, 0.04), trim, 0, H - 0.1, z, { ao: 0 });
  }
  for (const s of [-1, 1]) for (const [z0, z1] of s < 0 ? [[-28.8, 0], [END, -31.2]] : [[-12.6, 0], [-28.8, -15.6], [END, -31.2]]) {
    b.add(rbox(0.12, 0.3, z1 - z0, 0.03), dark, s * 2.48, 0.15, (z0 + z1) / 2, { ao: 0 });
    b.add(rbox(0.04, 0.025, z1 - z0, 0.005), dark, s * 2.49, 1.9, (z0 + z1) / 2, { ao: 0, tint: 0.5 });
    const pts = [];   // cables sagging along the wall
    for (let i = 0; i <= 8; i++) pts.push(new THREE.Vector3(s * 2.44, 2.62 - (i % 2) * R(0.08, 0.22), z0 + (z1 - z0) * i / 8));
    b.add(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 40, 0.018, 5), dark, 0, 0, 0, { ao: 0 });
  }
  // rusty ceiling pipes with flanges and hangers
  for (const [x, y, r] of [[-1.7, 2.75, 0.11], [-1.35, 2.88, 0.06], [1.55, 2.72, 0.14]]) {
    b.add(cyl(r, r, -END, 10), rust, x, y, END / 2, { rx: Math.PI / 2, ao: 0 });
    for (let z = -2; z > END; z -= R(2.6, 4.4)) {
      b.add(cyl(r + 0.035, r + 0.035, 0.09, 12), metal, x, y, z, { rx: Math.PI / 2, ao: 0 });
      b.add(rbox(0.03, H - y, 0.05, 0.008), dark, x, (H + y) / 2, z - 0.2, { ao: 0 });
    }
  }
  b.add(cyl(0.05, 0.05, 2.7, 8), rust, -2.36, 1.45, -8.6, { ao: 0 });   // a down pipe with its valve
  b.add(new THREE.TorusGeometry(0.17, 0.022, 8, 20), rust, -2.27, 1.3, -8.6, { ry: Math.PI / 2, ao: 0 });
  for (let i = 0; i < 70; i++) {   // rubble along the walls
    const s = i % 2 ? 1 : -1, z = R(END + 1, -1);
    if (z < -28 && z > -32) continue;
    b.add(jitter(new THREE.IcosahedronGeometry(R(0.05, 0.14), 0), 0.04), trim, s * R(2.05, 2.4), 0.03, z, { ry: R(0, 3), ao: 0 });
  }

  /* ---------- filing cabinet to hide behind ---------- */
  // a tall cabinet fallen on its side across the alcove mouth: 0.85 m high, Maya peeks over the top edge when crouched
  b.add(rbox(0.7, 0.85, 1.8, 0.03), olive, 2.95, 0.425, -14.65);
  for (let i = 0; i < 4; i++) {
    const z = -15.3 + i * 0.44, out = [0.28, 0.05, 0.18, 0.4][i];   // drawers half open, sliding out toward the corridor
    b.add(rbox(0.02 + out, 0.55, 0.36, 0.008), olive, 2.6 - out / 2, 0.45, z, { tint: 0.75 });
    b.add(rbox(0.03, 0.025, 0.16, 0.006), metal, 2.58 - out, 0.5, z);
  }
  b.add(rbox(0.5, 0.3, 0.6, 0.06), dark, 2.95, 0.8, -14.2, { rz: 0.35, tint: 0.6 });   // the dent
  box(2.55, -15.56, 3.3, -13.74, 0, 0.85);
  const sheet = new THREE.MeshBasicMaterial({ color: 0x8a8a78 });
  for (let i = 0; i < 14; i++) {   // papers spilled in the water
    const m = new THREE.Mesh(new THREE.PlaneGeometry(0.2, 0.28), sheet);
    m.rotation.set(-Math.PI / 2, 0, R(0, 3)); m.position.set(R(1.6, 2.5), WATER + 0.006 + i * 0.0004, R(-15.4, -13.3)); group.add(m);
  }

  /* ---------- shelf with cans and bottles ---------- */
  for (const y of [0.55, 1.0]) b.add(rbox(0.4, 0.05, 1.5, 0.01), rust, -2.28, y, -3.4, { ao: 0 });
  for (const z of [-2.7, -4.1]) b.add(rbox(0.05, 1.05, 0.05, 0.01), rust, -2.12, 0.52, z);

  /* ---------- Security Wing door ---------- */
  b.add(rbox(1.5, 2.1, 0.12, 0.02), metal, 0, 1.05, END + 0.02, { tint: 0.8 });
  for (const x of [-0.88, 0.88]) b.add(rbox(0.24, 2.35, 0.26, 0.03), trim, x, 1.17, END + 0.08);
  b.add(rbox(2, 0.24, 0.26, 0.03), trim, 0, 2.34, END + 0.08);
  for (const y of [0.5, 1.6]) b.add(rbox(1.36, 0.08, 0.03, 0.01), rust, 0, y, END + 0.1);
  b.add(new THREE.TorusGeometry(0.2, 0.025, 8, 22), rust, 0, 1.1, END + 0.14, { ao: 0 });
  b.build(group);

  // fake ambient occlusion and water stains
  for (const s of [-1, 1]) {
    const low = glow(46, 0.7, 0x000000, 0.75, false); low.rotation.set(-Math.PI / 2, 0, Math.PI / 2); low.position.set(s * 2.4, 0.005, END / 2); group.add(low);
    const top = glow(46, 0.9, 0x000000, 0.7, false); top.rotation.y = -s * Math.PI / 2; top.position.set(s * 2.43, H, END / 2); group.add(top);
  }
  for (let i = 0; i < 34; i++) {
    const s = i % 2 ? 1 : -1, z = R(END + 1, -1), h = R(0.8, 2.4);
    if ((z < -28 && z > -32) || (z < -12 && z > -16)) continue;
    const m = glow(R(0.15, 0.7), h, R(0, 1) < 0.35 ? 0x2a1006 : 0x000000, R(0.45, 0.8), false);
    m.rotation.y = -s * Math.PI / 2; m.position.set(s * (2.485 - i * 0.0002), H - h / 2, z); group.add(m);
  }
  for (const s of [-1, 1]) for (let i = 0; i < 4; i++) {   // the passages fade into black
    const veil = new THREE.Mesh(new THREE.PlaneGeometry(2.4, H), new THREE.MeshBasicMaterial({ color: 0x000000, transparent: true, opacity: i === 3 ? 1 : 0.45, depthWrite: i === 3 }));
    veil.userData.noAO = true; veil.rotation.y = -s * Math.PI / 2; veil.position.set(s * (3.6 + i), H / 2, -30); group.add(veil);
  }

  /* ---------- blood (black grime with Reduce gore) ---------- */
  const bloodMats = [['smear', 0, 0, -2.485, 1.25, -11.5], ['hand', 1, 0.3, 2.485, 1.3, -17.2], ['smear', 1, 0, -2.485, 0.9, -26], ['hand', 3, -0.35, 0.45, 1.35, END + 0.16]]
    .map(([kind, seed, rot, x, y, z]) => {
      const size = kind === 'hand' ? R(0.52, 0.64) : R(1.1, 1.45);
      const mat = new THREE.MeshStandardMaterial({ ...bloodDecal(kind, seed, rot), transparent: true, depthWrite: false, roughness: 1, polygonOffset: true, polygonOffsetFactor: -4 });
      const m = new THREE.Mesh(new THREE.PlaneGeometry(size, size), mat);
      m.userData.noAO = true; m.position.set(x, y, z);
      if (Math.abs(x) > 2) m.rotation.y = x < 0 ? Math.PI / 2 : -Math.PI / 2;
      group.add(m);
      return mat;
    });

  /* ---------- 1978 details: warning signs and a stopped clock ---------- */
  const signArt = card(512, 256, g => {
    g.fillStyle = '#c2a63e'; g.fillRect(0, 0, 512, 256);
    for (let i = 0; i < 200; i++) { g.fillStyle = `rgba(70,35,12,${0.08 + (i % 6) * 0.03})`; g.fillRect(i * 97 % 512, i * 53 % 256, 2 + i % 9, 3 + i % 19); }
    g.strokeStyle = '#1d1a15'; g.lineWidth = 10; g.strokeRect(14, 14, 484, 228);
    g.fillStyle = '#1d1a15'; g.textAlign = 'center'; g.font = '700 46px ' + FONT;
    wrap(g, t('siren_sign'), 256, 92, 440, 70);
  });
  const signMat = new THREE.MeshStandardMaterial({ map: signArt.tex, roughness: 0.6, color: 0x9a9a9a });
  for (const [x, z] of [[-2.47, -6.5], [2.47, -24], [-2.47, -40]]) {
    const m = new THREE.Mesh(new THREE.PlaneGeometry(0.9, 0.45), signMat);
    m.position.set(x, 1.75, z); m.rotation.y = x < 0 ? Math.PI / 2 : -Math.PI / 2; group.add(m);
  }
  const clockArt = card(256, 256, g => {
    g.clearRect(0, 0, 256, 256);
    g.fillStyle = '#cfc8b2'; g.strokeStyle = '#1b1a18'; g.lineWidth = 12; g.beginPath(); g.arc(128, 128, 118, 0, 7); g.fill(); g.stroke();
    const line = (turn, from, to, w) => {
      const a = turn * Math.PI * 2, s = Math.sin(a), c = -Math.cos(a);
      g.lineWidth = w; g.lineCap = 'round'; g.beginPath(); g.moveTo(128 + s * from, 128 + c * from); g.lineTo(128 + s * to, 128 + c * to); g.stroke();
    };
    for (let i = 0; i < 12; i++) line(i / 12, 94, 108, 5);
    line((11 + 41 / 60) / 12, 0, 60, 10); line(41 / 60, 0, 92, 6);   // 23:41
    g.strokeStyle = 'rgba(30,30,30,.6)'; g.lineWidth = 2; g.beginPath(); g.moveTo(60, 40); g.lineTo(140, 130); g.lineTo(120, 190); g.lineTo(170, 240); g.moveTo(140, 130); g.lineTo(230, 90); g.stroke();
  });
  clockArt.paint();
  const clock = new THREE.Mesh(new THREE.CircleGeometry(0.24, 32), new THREE.MeshStandardMaterial({ map: clockArt.tex, roughness: 0.2, color: 0x8a8a8a }));
  clock.rotation.order = 'YXZ'; clock.rotation.set(0, Math.PI / 2, 0.14); clock.position.set(-2.46, 2.15, -13); group.add(clock);

  /* ---------- water ---------- */
  const waterMat = makeWater(0);
  waterMat.uniforms.uOpacity.value = 0.55;
  const water = new THREE.Mesh(new THREE.PlaneGeometry(16, 46), waterMat);
  water.rotation.x = -Math.PI / 2; water.position.set(0, WATER, END / 2 + 0.3); group.add(water);
  const u = waterMat.uniforms;
  u.uLightPos.value[0].set(0, H - 0.5, BULB_Z); u.uLightCol.value[0].set(0xffd9a0);
  u.uLightPos.value[1].set(0, 2.5, END + 0.4); u.uLightCol.value[1].set(0xff2a20).multiplyScalar(0.1);
  const ring = (x, z, s) => waterMat.userData.addDrop(x, z, s, ctx.time);

  /* ---------- lights: weak flickering bulb, red emergency lamp, cold spill on the stairs ---------- */
  const hemi = new THREE.HemisphereLight(0x6d84a8, 0x1c1712, 1.7);
  const bulb = new THREE.PointLight(0xffd9a0, BULB, 13, 1.6); bulb.position.set(0, H - 0.5, BULB_Z);
  const red = new THREE.PointLight(0xff2a20, RED, 11, 1.6); red.position.set(0, 2.6, END + 0.6);
  const spill = new THREE.PointLight(0x8fb0e0, 3, 7, 2); spill.position.set(0, 2.6, -0.6);
  group.add(hemi, bulb, red, spill);
  const bulbGlass = new THREE.Mesh(new THREE.SphereGeometry(0.07, 10, 8), new THREE.MeshBasicMaterial({ color: 0xffe2b0, fog: false }));
  bulbGlass.position.copy(bulb.position);
  const cord = new THREE.Mesh(cyl(0.008, 0.008, 0.45, 5), dark); cord.position.set(0, H - 0.25, BULB_Z);
  const halo = glow(1.5, 1.5, 0xffd9a0, 0.4); halo.position.copy(bulb.position);
  const cone = lightCone(2.6, 1.4, 0xffd9a0, 0.09); cone.rotation.x = -Math.PI / 2; cone.position.copy(bulb.position);
  group.add(bulbGlass, cord, halo, cone);
  const redGlass = new THREE.Mesh(rbox(0.26, 0.14, 0.12, 0.04), new THREE.MeshBasicMaterial({ color: 0xff3a2a, fog: false }));
  redGlass.position.set(0, 2.62, END + 0.2);
  const redHalo = glow(1.8, 1.2, 0xff2a20, 0.3); redHalo.position.set(0, 2.62, END + 0.3); redHalo.material.fog = false;
  group.add(redGlass, redHalo);

  /* ---------- guidance: chalk arrows and Julian's lantern ---------- */
  for (const [s, z] of [[-1, -5], [-1, -10.5], [1, -19.3], [-1, -27], [1, -34], [-1, -41]]) {
    const a = chalkArrow(group, s * 2.485, 1.45, z, -s * Math.PI / 2);
    if (s > 0) a.rotation.z = Math.PI;   // on the right wall it must still point deeper
  }
  const lantern = lamp(group, 2.05, WATER, -12.1);
  for (const m of lantern.children.slice(3)) m.material.opacity *= 0.6;   // the battery is running down

  /* ---------- things to find ---------- */
  const badgeArt = card(384, 256, g => {
    g.fillStyle = '#cfc7ac'; g.fillRect(0, 0, 384, 256); g.fillStyle = '#5a1f1c'; g.fillRect(0, 0, 384, 54);
    for (let i = 0; i < 90; i++) { g.fillStyle = `rgba(60,55,30,${0.05 + (i % 5) * 0.03})`; g.fillRect(i * 89 % 384, 54 + i * 47 % 200, 3 + i % 11, 2 + i % 9); }
    g.textAlign = 'center'; g.fillStyle = '#eee6d0'; g.font = '700 26px ' + FONT; g.fillText('BLACKWOOD · 1978', 192, 37, 360);
    g.fillStyle = '#17130f'; g.font = '700 46px ' + FONT; g.fillText(t('okafor_name'), 192, 118, 350);
    g.font = '400 27px ' + FONT; g.fillText(t('okafor_role'), 192, 168, 350);
    g.font = '700 27px ' + FONT; g.fillText(t('okafor_project'), 192, 214, 350);
  });
  const memoArt = card(384, 512, g => {
    g.fillStyle = '#6a4c2c'; g.fillRect(0, 0, 384, 512);
    g.fillStyle = '#d6cfb6'; g.fillRect(22, 44, 340, 450);
    g.fillStyle = '#7d848a'; g.fillRect(132, 14, 120, 48);
    g.textAlign = 'center'; g.fillStyle = '#17130f'; g.font = '700 30px ' + FONT; g.fillText(t('memo_title'), 192, 108, 300);
    g.fillRect(48, 124, 288, 3);
    g.font = '400 25px ' + FONT;
    let y = 168; for (const part of t('memo_body').split('\n')) y = wrap(g, part, 192, y, 325, 38) + 12;
    g.fillStyle = '#6a4c2c'; g.beginPath(); g.moveTo(264, 494); g.lineTo(362, 440); g.lineTo(362, 494); g.fill();   // torn corner
  });
  const paper = (art, w, h) => new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ map: art.tex, color: 0x9a9a9a, side: THREE.DoubleSide }));
  const badge = paper(badgeArt, 0.19, 0.127); badge.rotation.set(-Math.PI / 2, 0, 0.6); badge.position.set(-0.9, WATER + 0.008, -7.2); group.add(badge);
  const memo = paper(memoArt, 0.24, 0.32); memo.rotation.order = 'YXZ'; memo.rotation.set(-0.32, -Math.PI / 2, 0); memo.position.set(2.3, 0.62, -9.4); group.add(memo);
  const crate = new THREE.Mesh(rbox(0.3, 0.45, 0.6, 0.03), surface('rust', { color: 0x8a7a60, vertexColors: false })); crate.position.set(2.34, 0.22, -9.4); group.add(crate);

  const noteArt = card(256, 320, g => {
    g.fillStyle = '#d9d2bd'; g.fillRect(0, 0, 256, 320);
    g.strokeStyle = '#2a3440'; g.lineWidth = 3;
    for (let y = 60; y < 270; y += 34) { g.beginPath(); g.moveTo(28, y); for (let x = 28; x < 215 - (y * 7 % 60); x += 9) g.lineTo(x, y + Math.sin(x * 1.3 + y) * 5); g.stroke(); }
    g.font = 'italic 40px serif'; g.fillStyle = '#2a3440'; g.fillText('— J', 168, 300);
    g.fillStyle = 'rgba(214,200,150,.85)'; g.fillRect(84, 0, 88, 28);
  });
  noteArt.paint();
  const note = paper(noteArt, 0.26, 0.33); note.rotation.order = 'YXZ'; note.rotation.set(0, -Math.PI / 2, -0.05); note.position.set(2.47, 1.42, -18.4); group.add(note);

  // pick up, turn over, keep or put back
  const look = (id, mesh, art, w, h, thought) => () => {
    mesh.visible = false; ctx.found.add(id); art.paint();
    ctx.inspect.open(paper(art, w, h), {
      titleKey: 'item_' + id,
      details: [{ normal: new THREE.Vector3(0, 0, 1), captionKey: thought }],
      onKeep() { ctx.inventory.add(id); }, onBack() { mesh.visible = true; },
    });
  };
  const has = id => ctx.inventory.has(id);
  const interactables = [
    { pos: badge.position, radius: 2.4, icon: 'eye', promptKey: 'p_okafor', enabled: () => !has('okafor'), use: look('okafor', badge, badgeArt, 0.19, 0.127, 'okafor_thought') },
    { pos: memo.position, radius: 2.4, icon: 'eye', promptKey: 'p_memo', enabled: () => !has('memo'), use: look('memo', memo, memoArt, 0.24, 0.32, 'memo_thought') },
    { pos: note.position, radius: 2.3, icon: 'eye', promptKey: 'p_note', use() {
      ctx.found.add('note'); ctx.hands.play('reach', 0.5);
      openNote('note_text', () => ctx.say('maya_sign_1', 4.5, { name: 'name_maya' }));
    } },
    { pos: new THREE.Vector3(0, 1.2, END + 0.2), radius: 2.4, icon: 'hand', promptKey: 'p_enter_sec',
      enabled: () => brain.state === 'gone', use() { ctx.hands.play('press', 0.8); ctx.goto('security'); } },
  ];

  /* ---------- cans and bottles ---------- */
  const canGeo = cyl(0.04, 0.04, 0.12, 14);
  const bottleGeo = new THREE.LatheGeometry([[0.001, -0.11], [0.04, -0.11], [0.042, 0.02], [0.016, 0.075], [0.016, 0.12], [0.001, 0.12]].map(([x, y]) => new THREE.Vector2(x, y)), 14);
  const canMat = surface('rust', { vertexColors: false, color: 0xb0a090, metalness: 0.6 });
  const glassMat = new THREE.MeshStandardMaterial({ color: 0x3d6a48, roughness: 0.15, metalness: 0.3 });
  for (const [z, bottle, up] of [[-2.8, false, true], [-3.15, true, true], [-3.5, false, true], [-3.85, true, true], [-3.1, false, false], [-3.7, true, false]])
    interactables.push(ctx.thrower.rock(group, -2.2, z, {
      y: (up ? 1.025 : 0.575) + (bottle ? 0.11 : 0.06), geo: bottle ? bottleGeo : canGeo, mat: bottle ? glassMat : canMat, promptKey: bottle ? 'p_pick_bottle' : 'p_pick_can',
    }));

  /* ---------- drips, breath, dust ---------- */
  const soft = softDotTexture();
  const drops = new Particles(group, 40, { color: 0xbcd0e0, size: 0.05, map: soft, gravity: -9.8, opacity: 0.9 });
  const breath = new Particles(group, 40, { color: 0xc8d4e0, size: 0.11, map: soft, opacity: 0.09, drag: 1.6, gravity: 0.12 });
  const drips = [[-1.7, 2.63, -4.5], [1.55, 2.57, -8], [-1.35, 2.81, -13.5], [1.55, 2.57, -19], [-1.7, 2.63, -25], [1.55, 2.57, -33], [-1.7, 2.63, -38], [1.55, 2.57, -43]]
    .map(([x, y, z]) => ({ x, y, z, every: R(1.8, 4), left: R(0.3, 3), falling: -1 }));
  const n = 300, dustPos = new Float32Array(n * 3);
  for (let i = 0; i < n; i++) dustPos.set([R(-2.4, 2.4), R(0.1, 2.9), R(END, 0)], i * 3);
  const dustGeo = new THREE.BufferGeometry(); dustGeo.setAttribute('position', new THREE.BufferAttribute(dustPos, 3));
  const dust = new THREE.Points(dustGeo, new THREE.PointsMaterial({ map: soft, size: 0.025, opacity: 0.4, color: 0x9fb4cc, transparent: true, depthWrite: false }));
  group.add(dust);

  /* ---------- the Shadow Figure ---------- */
  const brain = makeBrain(), figure = createShadowFigure({ bulbZ: BULB_Z });
  group.add(figure.object, figure.shadow);
  // two glimpses before the real encounter (scare only, they cannot kill): far down the corridor, then at the mouth of the left passage
  const glimpse = [createShadowFigure(), createShadowFigure()], GL_AT = [[0.4, -23], [-2.25, -29.8]], fake = { x: 0, z: 0, heading: 0, state: 'listen', moving: false, clock: 0 };
  for (const g of glimpse) { g.object.visible = false; group.add(g.object); }
  const gs = [0, 0], gSeen = [0, 0], gAway = [0, 0];
  let forcedOff = false, blink = 0, dying = false, dieT = 0, enteredAt = 0, titleUntil = 0;
  const thud = Patterns.thudDrag(BEAT);
  // wall ripples around Maya's palm while she hides (camera space, drawn with the hands)
  const palm = [0, 1, 2].map(() => {
    const m = new THREE.Mesh(new THREE.RingGeometry(0.92, 1, 40), new THREE.MeshBasicMaterial({ color: COLORS.amber, transparent: true, opacity: 0, depthWrite: false }));
    m.position.set(-0.34, -0.13, -0.57); m.visible = false; ctx.hands.scene.add(m);
    return m;
  });

  let beat = -1, pressT = 9, breathT = 2, toldThrow = false, paintedFor = '';
  const hidden = () => player.pos.x > 2.75 && player.pos.z < -12.6 && player.pos.z > -15.6;
  const leanOut = new THREE.Vector3();

  // each glimpse has its own trigger: 0 = waiting, 1 = showing, 2 = gone. A stands ~20 m ahead of Maya on the right, B at the mouth of the left passage
  const lookAt = (x, z) => { const f = player.forward(), dx = x - player.pos.x, dz = z - player.pos.z; return (f.x * dx + f.z * dz) / ((Math.hypot(f.x, f.z) * Math.hypot(dx, dz)) || 1); };
  function updateGlimpses(dt) {
    if (brain.state !== 'off') { for (const g of glimpse) g.object.visible = false; return; }
    glimpse.forEach((g, i) => {
      const at = GL_AT[i];
      if (gs[i] === 0) {
        if (ctx.time < titleUntil || gs.includes(1)) return;   // not under the area title, and only one at a time
        if (i === 0 && player.pos.z < -3.5 && lookAt(0.4, player.pos.z - 20) > 0.9) { at[0] = 0.4; at[1] = Math.max(END + 4, player.pos.z - 20); }
        else if (!(i === 1 && player.pos.z < -7.5 && player.pos.z > -11 && lookAt(at[0], at[1]) > 0.8)) return;
        gs[i] = 1; gSeen[i] = gAway[i] = 0; g.object.visible = true; g.fade.value = 0;
      }
      if (gs[i] !== 1) return;
      const dx = at[0] - player.pos.x, dz = at[1] - player.pos.z, look = lookAt(at[0], at[1]);
      fake.x = at[0]; fake.z = at[1]; fake.heading = Math.atan2(-dx, -dz);
      g.animate(dt, ctx.time, fake, player.pos.z); g.fade.value = Math.min(1, g.fade.value + dt * 1.2); g.shadow.visible = false;
      if (look > 0.85) gSeen[i] += dt; else gAway[i] += dt;
      if (gSeen[i] > 2 && blink <= 0) blink = 0.45;   // the flashlight flickers, and it is gone
      if ((gSeen[i] > 2 && blink > 0 && blink < 0.25) || gAway[i] > 0.4 || look < 0.4) { g.object.visible = false; gs[i] = 2; }
    });
  }
  // the flashlight flickers and dies when the figure is within 6 m (switched really off), and comes back once it is further than 9 m
  function updateFlash(dt) {
    const d = brain.active ? Math.hypot(brain.x - player.pos.x, brain.z - player.pos.z) : 99;
    if (d < 6) dying = true; else if (d > 9) dying = false;
    const calm = settings.reduceFlashing, top = calm ? 2.5 : 1.6;
    dieT = dying ? Math.min(top, dieT + dt) : Math.max(0, dieT - dt * 1.2);
    let m = 1;
    if (dieT > 0) m = calm ? 1 - dieT / top : dieT < 1.2 ? (Math.sin(dieT * 55) > 0.1 ? 1 : 0.06) : 0;
    if (blink > 0) { blink = Math.max(0, blink - dt); m *= calm ? 1 - 0.9 * Math.sin(Math.PI * (1 - blink / 0.45)) : Math.sin(blink * 70) > 0 ? 1 : 0.05; }
    player.flashMul = m;
    if (dying && dieT >= top) { if (player.flashOn) { player.flashOn = false; forcedOff = true; } }   // dead: F cannot light it either
    else if (!dying && forcedOff) { player.flashOn = true; forcedOff = false; }
  }

  // caught: the silhouette rushes the camera until its eyes fill the view, then black
  const eye = new THREE.Vector3();
  let scare = null;
  function updateScare(dt) {
    scare.t += dt;
    const { x, z } = scare, o = figure.object.position;
    if (scare.from === null) {   // starts from where its eyes already are, so it never jumps back
      figure.object.updateMatrixWorld(true);
      figure.eyes(eye, 0);
      scare.from = Math.max(0.3, (eye.x - player.pos.x) * x + (eye.z - player.pos.z) * z);
    }
    // half a second to reach her, then its eyes hold in front of hers until the cut
    const k = Math.min(1, scare.t / 0.5), d = scare.from + (0.17 - scare.from) * k ** 1.4;
    scare.body.heading = Math.atan2(-x, -z); scare.body.clock += dt;
    figure.animate(dt, ctx.time, scare.body, player.pos.z);
    figure.fade.value = 1; figure.shadow.visible = false;
    figure.object.updateMatrixWorld(true);
    figure.eyes(eye, k).sub(o);
    scare.body.x = o.x = player.pos.x + x * d - eye.x; scare.body.z = o.z = player.pos.z + z * d - eye.z;
    const turn = Math.atan2(-x, -z) - player.yaw, ease = Math.min(1, dt * 16);
    player.yaw += Math.atan2(Math.sin(turn), Math.cos(turn)) * ease;
    player.eye += (eye.y + o.y - player.eye) * k; player.height = player.eye;
    player.pitch += (0 - player.pitch) * ease;
    if (!settings.reduceFlashing) shake.add(dt * 1.5 * k);
    if (scare.t >= 0.7) { scare.done = true; ctx.death(); }
  }

  function updateFigure(dt) {
    if (scare) { if (!scare.done) updateScare(dt); return; }
    updateGlimpses(dt);
    updateFlash(dt);
    if (brain.state === 'off' && player.pos.z < -9.5 && ctx.time - enteredAt > 5.5 && gs[0] !== 1 && gs[1] !== 1) {
      brain.start(4); ctx.location(null);
      ctx.tutorial('warn_figure', 0, true);
      ctx.objective('obj_hide'); ctx.status('bct_warning');
    }
    const event = brain.update(dt, player.pos, hidden());
    if (event === 'gone') { ctx.tutorial(null); ctx.status('bct_listening'); ctx.objective('obj_security'); ctx.checkpoint('afterFigure'); }
    if (brain.state === 'lunge') {   // the lunge is the jump scare: it always ends in a catch
      const dx = brain.x - player.pos.x, dz = brain.z - player.pos.z, d = Math.hypot(dx, dz) || 1;
      scare = { t: 0, x: dx / d, z: dz / d, from: null, done: false, body: { x: brain.x, z: brain.z, heading: 0, state: 'lunge', moving: true, clock: brain.clock } };
      ctx.scare(true, 0.6);
      for (const m of palm) m.visible = false;
    }
    figure.object.visible = !['off', 'wait', 'gone'].includes(brain.state);
    if (figure.object.visible) { figure.animate(dt, ctx.time, brain, player.pos.z); ctx.enemyAt(figure.object.position); }
    const now = Math.floor(brain.clock / BEAT);
    if (brain.moving && now !== beat) {
      beat = now; pressT = 0;
      shake.add(0.45 * Math.max(0, 1 - Math.hypot(brain.x - player.pos.x, brain.z - player.pos.z) / 22));
      ring(brain.x, brain.z, 2);
    }
    // while hiding and still, her palm on the wall feels each step
    const pressing = brain.active && hidden() && player.moveAmount < 0.2 && !ctx.inspect.isOpen;
    ctx.hands.set(pressing ? 'wall' : 'idle');
    pressT += dt;
    palm.forEach((m, i) => {
      const age = pressT - i * 0.16;
      m.visible = pressing && age > 0 && age < 0.9;
      if (m.visible) { m.scale.setScalar(0.02 + age * 0.05); m.material.opacity = 0.8 * (1 - age / 0.9); }
    });
  }

  function repaint() {   // follows the language and Reduce gore
    for (const m of bloodMats) m.color.set(settings.reduceGore ? 0x0c0c0c : 0x8f7d7d);
    if (paintedFor !== settings.lang) { paintedFor = settings.lang; signArt.paint(); badgeArt.paint(); memoArt.paint(); }
  }

  const area = {
    group, colliders, interactables, envIntensity: 0.25, brain, glimpse, figure,
    fog: new THREE.FogExp2(ACT1.fog, 0.055),
    splash(p) { ring(p.x, p.z, 2.5); return true; },
    hint: () => (brain.state === 'off' ? ['walk', 'hint_walk'] : brain.state === 'gone' ? ['secdoor', 'hint_secdoor'] : null),
    // crouched behind the cabinet, she leans up and out of the alcove to throw
    throwFrom: () => (player.crouching && hidden() ? leanOut.set(1.9, 1.75, Math.max(-15, Math.min(-13, player.pos.z))) : null),
    setQuality(high) { dustGeo.setDrawRange(0, high ? n : 90); repaint(); },
    onLeave() { for (const m of palm) m.visible = false; player.flashMul = 1; if (forcedOff) { player.flashOn = true; forcedOff = false; } },
    hideIcons: () => ['wait', 'walk', 'check', 'listen', 'sniff', 'lunge'].includes(brain.state),
    // at: undefined = first time down the stairs, otherwise the checkpoint being loaded
    onEnter(at) {
      const passed = at === 'afterFigure';
      brain.reset(); if (passed) brain.state = 'gone';
      scare = null; figure.eyes(eye, 0);
      enteredAt = ctx.time; titleUntil = at ? 0 : ctx.time + 5.2;   // the title: 4 s, then its CSS fade
      gs[0] = gs[1] = passed ? 2 : 0; blink = dieT = 0; dying = forcedOff = false; player.flashMul = 1;
      for (const g of glimpse) g.object.visible = false;
      figure.object.visible = false; beat = -1; pressT = 9; toldThrow = passed;
      area.onLeave(); repaint();
      badge.visible = !has('okafor'); memo.visible = !has('memo');
      drops.clear(); breath.clear();
      if (passed) player.set(3.7, -15, Math.PI / 2); else player.set(0, -1.3, 0);
      player.inWater = true;
      player.onStep = p => ring(p.pos.x, p.pos.z, 1.2);
      ctx.vibes.subscribe(e => brain.hear(e, player.pos));
      ripples.addEmitter({ getPos: () => brain, color: COLORS.amber, strength: 1, range: 30, active: () => brain.active, pattern: () => (brain.moving ? thud(brain.clock) : 0) });
      ctx.status('bct_listening');
      ctx.objective(passed ? 'obj_security' : 'obj_explore_sl1');
      if (!at) { ctx.location('loc_sl1', 4); ctx.tutorial('tut_noise', 9); ctx.checkpoint('sl1'); }
    },
    update(dt) {
      if (ctx.thrower.carried && !toldThrow) { toldThrow = true; ctx.tutorial('tut_throw', 9); }
      updateFigure(dt);
      ctx.compass.set(new THREE.Vector3(0, 0, END - 15), Math.sin(ctx.time * 2.3) + Math.sin(ctx.time * 5.1) > 0.5 ? 0 : 1);

      for (const d of drips) {
        if (d.falling < 0) {
          if ((d.left -= dt) > 0) continue;
          d.left = d.every; d.falling = Math.sqrt(2 * (d.y - WATER) / 9.8);
          drops.spawn(d.x, d.y, d.z, 0, 0, 0, d.falling);
        } else if ((d.falling -= dt) < 0) {
          const pos = new THREE.Vector3(d.x, 0, d.z);
          ring(d.x, d.z, 0.9);
          ripples.emit({ pos, color: COLORS.silver, strength: 0.3, range: 9, life: 0.8 });
          ctx.vibes.emit({ pos, strength: 1, source: 'world' });
        }
      }
      drops.update(dt);

      breathT -= dt;
      if (breathT <= 0) {
        breathT = 3.4 + Math.random();
        const f = player.forward(), c = player.camera.position;
        for (let i = 0; i < 14; i++) breath.spawn(c.x + f.x * 0.45, c.y - 0.14 + f.y * 0.45, c.z + f.z * 0.45,
          f.x * 0.35 + (Math.random() - 0.5) * 0.12, (Math.random() - 0.5) * 0.08, f.z * 0.35 + (Math.random() - 0.5) * 0.12, 1 + Math.random() * 0.6);
      }
      breath.update(dt);
      dust.position.set(Math.sin(ctx.time * 0.13) * 0.1, Math.sin(ctx.time * 0.3) * 0.05, Math.sin(ctx.time * 0.07) * 0.3);

      // the bulb: a slow tired dimming when "reduce flashing" is on, short dropouts when off
      const k = settings.reduceFlashing ? 0.85 + 0.15 * Math.sin(ctx.time * 1.7)
        : Math.sin(ctx.time * 13) + Math.sin(ctx.time * 31) > 1.3 ? 0.25 : 1;
      bulb.intensity = BULB * k; halo.material.opacity = 0.4 * k; cone.material.uniforms.uK.value = 0.09 * k;
      red.intensity = RED * (0.9 + 0.1 * Math.sin(ctx.time * 1.3));
    },
  };
  return area;
}
