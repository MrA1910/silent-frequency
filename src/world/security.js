// Security & Monitoring Wing (Act I): breaker box, the 1978 tape, lip reading, then the loop (entities/lureLoop.js):
// the camera room with its heavy door and the lure buttons, three PA speakers, the keypad and the wheel of the blast door.
// The room is x = -9..9, z = -8..8. South (+z) is the door Maya came in by, north (-z) the blast door.
import * as THREE from 'three';
import { COLORS, Particles, softDotTexture } from '../fx.js';
import { settings } from '../settings.js';
import { t } from '../i18n.js';
import { ACT1, surface, rbox, Batch, glow, card, wrap, FONT } from '../look.js';
import { makeSlider, makeWheel } from '../systems/drag.js';
import { chalkArrow } from '../systems/guide.js';
import { makeLipLine, showLip } from '../ui/subtitles.js';
import { buildChase, MIRRORS, MIRROR_Y } from './chase.js';
import { FURNITURE, inRoom } from '../entities/wailerBrain.js';
import { ALL } from '../entities/lureLoop.js';
import { makeBlastDoor } from './exit.js';
import { makeTape } from './tape.js';
import { makeCctv } from './cctv.js';
import { bloodDecal, fingerWriting } from '../textures.js';

const H = 3.6, TAPE = 27, FLARE = 23, STROBE = 3;
const BOX = new THREE.Vector3(-2.4, 1.4, 7.86), SCREEN = new THREE.Vector3(0, 1.36, -0.78);
const BLAST = new THREE.Vector3(0, 1.3, -8);
const fwd = new THREE.Vector3(), to = new THREE.Vector3();

export function buildSecurity(ctx) {
  const { player, ripples, shake } = ctx;
  const group = new THREE.Group(), colliders = [];
  const box = (x0, z0, x1, z1, y1 = 4) => colliders.push(new THREE.Box3(new THREE.Vector3(x0, 0, z0), new THREE.Vector3(x1, y1, z1)));
  let seed = 23;   // same clutter every run
  const R = (a, b) => a + (b - a) * ((seed = seed * 16807 % 2147483647) / 2147483647);

  const concrete = surface('concrete', { color: 0x8d9296 });
  const trim = surface('concrete', { color: 0x5f666c });
  const floor = surface('floor', { color: 0x4c5254 });
  const metal = surface('metal', { metalness: 0.6, color: 0x8b959e });
  const dark = surface('metal', { color: 0x1a1d20, roughness: 0.85 });
  const olive = surface('metal', { color: 0x62684f, metalness: 0.45, roughness: 0.55 });
  const rust = surface('rust', { metalness: 0.45, color: 0x9c8272 });
  const beige = surface('metal', { color: 0x8c8670, metalness: 0.2, roughness: 0.6 });
  const cyl = (r0, r1, h, seg = 12) => new THREE.CylinderGeometry(r0, r1, h, seg);
  const mesh = (geo, mat, x, y, z, parent = group) => { const m = new THREE.Mesh(geo, mat); m.position.set(x, y, z); parent.add(m); return m; };

  /* ---------- shell ---------- */
  const b = new Batch();
  const slab = (x, y, z, w, h, d, mat = concrete, opts) => b.add(rbox(w, h, d, 0.03), mat, x, y, z, opts);
  slab(0, -0.15, 0, 18.8, 0.3, 16.8, floor, { ao: 0 });
  slab(0, H + 0.15, 0, 18.8, 0.3, 16.8, trim, { ao: 0, tint: 0.5 });
  slab(0, H / 2, 8.2, 18.8, H, 0.4); slab(-9.2, H / 2, 0, 0.4, H, 16);
  slab(9.2, H / 2, -6.25, 0.4, H, 3.5); slab(9.2, H / 2, 4.75, 0.4, H, 6.5);   // east wall, around the window
  slab(9.2, 0.5, -1.5, 0.4, 1, 6); slab(9.2, 3.1, -1.5, 0.4, 1, 6);
  for (const y of [1, 2.6]) slab(8.96, y, -1.5, 0.14, 0.1, 6.2, dark, { ao: 0 });
  for (const z of [-4.5, -2.5, -0.5, 1.5]) slab(8.96, 1.8, z, 0.14, 1.6, 0.1, dark, { ao: 0 });
  for (const s of [-1, 1]) slab(s * 5.375, H / 2, -8.2, 8.05, H, 0.4);   // north wall, around the blast door
  slab(0, 3.15, -8.2, 2.7, 0.9, 0.4);
  box(-10, -9, 10, -8); box(-10, 8, 10, 9); box(-10, -9, -9, 9); box(9, -9, 10, 9);
  for (const x of [-4.2, 4.2]) for (const z of [-3.6, 2.6]) {   // pillars: cover for the chase
    slab(x, H / 2, z, 0.85, H, 0.85);
    slab(x, 0.1, z, 1, 0.2, 1, trim); slab(x, H - 0.1, z, 1, 0.2, 1, trim, { ao: 0 });
    for (const y of [1.2, 2.4]) slab(x, y, z, 0.87, 0.03, 0.87, dark, { ao: 0 });
  }
  // the camera room: closed on three sides, a heavy door in the east wall (its walls are in FURNITURE: colliders and the blast stop at them)
  slab(-6.95, H / 2, -4.6, 4.1, H, 0.3); slab(-6.95, H / 2, 1.15, 4.1, H, 0.3);
  slab(-5.05, H / 2, -2.55, 0.3, H, 4.4); slab(-5.05, H / 2, 1.125, 0.3, H, 0.35); slab(-5.05, 2.85, 0.3, 0.3, 1.5, 1.3);
  for (const z of [-0.42, 1.02]) slab(-5.05, 1.05, z, 0.36, 2.1, 0.14, trim);
  slab(-7.0, 0.76, -4.05, 2.2, 0.07, 0.7, rust, { ao: 0 });   // the control desk with the lure buttons
  for (const x of [-8.0, -6.0]) slab(x, 0.37, -4.05, 0.1, 0.74, 0.62, rust);
  box(-8.15, -4.45, -5.85, -3.65, 1.1);
  for (const [x, y, z, w, h] of [[6.6, 0.4, 7.35, 0.8, 0.8], [7.55, 0.3, 7.4, 0.6, 0.6], [6.95, 1.05, 7.3, 0.5, 0.5], [8.2, 0.35, 6.5, 0.7, 0.7]]) slab(x, y, z, w, h, w, olive);   // storage crates
  box(6.15, 6.9, 7.8, 7.8, 1.3); box(7.85, 6.15, 8.55, 6.85, 0.75);
  for (let z = -6; z <= 6; z += 4) slab(0, H - 0.12, z, 18, 0.24, 0.35, trim, { ao: 0 });   // beams
  for (const x of [-8.6, 8.6]) b.add(cyl(0.09, 0.09, 15.8), rust, x, H - 0.45, 0, { rx: Math.PI / 2, ao: 0 });
  for (const s of [-1, 1]) slab(s * 8.97, 0.15, 0, 0.08, 0.3, 16, dark, { ao: 0 });
  // furniture: the same boxes stop her and stop the blast
  for (const [x0, z0, x1, z1, y1] of FURNITURE) box(x0, z0, x1, z1, y1);
  // the steel door she came through
  slab(0, 1.05, 7.97, 1.3, 2.1, 0.12, metal, { tint: 0.75 });
  for (const x of [-0.76, 0.76]) slab(x, 1.17, 7.93, 0.2, 2.35, 0.2, trim);
  slab(0, 2.34, 7.93, 1.72, 0.22, 0.2, trim);
  slab(0.45, 1.05, 7.88, 0.08, 0.3, 0.08, dark);
  // blast door and keypad
  // the door hangs on a hinge at its right edge and swings open (away from her) when the wheel is fully turned
  const doorPivot = new THREE.Group(); doorPivot.position.set(1.35, 0, -7.93); group.add(doorPivot);
  const blastDoor = makeBlastDoor(); blastDoor.group.position.x = -1.35; doorPivot.add(blastDoor.group);
  const beyond = new THREE.Mesh(new THREE.BoxGeometry(2.7, 2.7, 1.8), new THREE.MeshBasicMaterial({ color: 0x010102, side: THREE.BackSide, fog: false }));
  beyond.position.set(0, 1.35, -8.9); group.add(beyond);   // the dark behind it
  for (const x of [-1.55, 1.55]) slab(x, 1.45, -7.86, 0.4, 2.9, 0.3, trim);
  slab(0, 2.95, -7.86, 3.5, 0.4, 0.3, trim);
  slab(2.05, 1.35, -7.95, 0.3, 0.42, 0.1, dark);
  for (let i = 0; i < 12; i++) slab(1.97 + (i % 3) * 0.08, 1.38 - Math.floor(i / 3) * 0.07, -7.89, 0.055, 0.045, 0.02, beige, { ao: 0 });
  const keyLamp = mesh(new THREE.SphereGeometry(0.016, 8, 6), new THREE.MeshBasicMaterial({ color: COLORS.crimson }), 2.05, 1.5, -7.89);
  // two monitors on the north wall: broken by the first blast, then they mirror the room
  for (const [x, ry] of MIRRORS) {
    slab(x, MIRROR_Y, -7.87, 0.94, 0.72, 0.2, beige, { ao: 0, ry });
    box(x - 0.47, -8, x + 0.47, -7.65);
  }

  /* ---------- console: CRT and two tape decks ---------- */
  slab(0, 0.45, -1, 3, 0.9, 0.9, olive); slab(0, 0.93, -1, 3.15, 0.06, 1, dark, { ao: 0 });
  slab(0, 1.36, -1.08, 0.86, 0.72, 0.56, beige, { ao: 0 });
  for (let i = 0; i < 14; i++) slab(-1.3 + i * 0.2, 0.97, -0.62, 0.08, 0.03, 0.06, i % 5 ? dark : rust, { ao: 0 });
  const reels = [];
  const reelMat = new THREE.MeshStandardMaterial({ color: 0x9aa0a6, metalness: 0.7, roughness: 0.35 });
  const tapeMat = new THREE.MeshStandardMaterial({ color: 0x2a1c12, roughness: 0.5 });
  for (const x of [-1.02, 1.02]) {
    slab(x, 1.3, -1.12, 0.72, 0.7, 0.3, beige, { ao: 0 });
    slab(x, 1.08, -0.955, 0.6, 0.14, 0.03, dark, { ao: 0 });
    for (const dx of [-0.17, 0.17]) {
      const reel = new THREE.Group(); reel.position.set(x + dx, 1.42, -0.95); group.add(reel); reels.push(reel);
      mesh(cyl(0.11, 0.11, 0.025, 20), tapeMat, 0, 0, 0, reel).rotation.x = Math.PI / 2;
      mesh(new THREE.TorusGeometry(0.14, 0.012, 6, 28), reelMat, 0, 0, 0.012, reel);
      for (let i = 0; i < 3; i++) mesh(rbox(0.27, 0.03, 0.01, 0.004), reelMat, 0, 0, 0.018, reel).rotation.z = i * Math.PI / 3;
    }
  }

  /* ---------- desks with monitor banks ---------- */
  const noise = document.createElement('canvas'); noise.width = 96; noise.height = 72;
  const noiseG = noise.getContext('2d'), noiseImg = noiseG.createImageData(96, 72);
  const noiseTex = new THREE.CanvasTexture(noise); noiseTex.colorSpace = THREE.SRGBColorSpace;
  const staticMat = new THREE.MeshBasicMaterial({ map: noiseTex, color: 0x000000 });
  const deadMat = new THREE.MeshStandardMaterial({ color: 0x0a0d0e, roughness: 0.12, metalness: 0.4 });
  const screenGeo = new THREE.PlaneGeometry(0.4, 0.3), screens = [];   // screens: what a blast can break
  const smash = m => screens.push({ mesh: m, mat: m.material });
  const desk = (x, z, face) => {   // face: +1 looks east, -1 west
    slab(x, 0.74, z, 0.85, 0.06, 1.8, rust, { ao: 0 });
    for (const dz of [-0.8, 0.8]) slab(x, 0.36, z + dz, 0.75, 0.72, 0.08, olive);
    for (const [i, dz] of [-0.45, 0.45].entries()) {
      slab(x - face * 0.08, 1.02, z + dz, 0.5, 0.48, 0.56, beige, { ao: 0 });
      const screen = mesh(screenGeo, (i + Math.round(z)) % 3 ? staticMat : deadMat, x + face * 0.176, 1.03, z + dz);
      screen.rotation.y = face * Math.PI / 2; smash(screen);
    }
  };
  desk(-6.4, 2.6, 1); for (const z of [-3.4, -0.4, 2.6]) desk(6.4, z, -1);   // the west desks at z = -3.4 and -0.4 are the camera room now
  for (const z of [3.6, 4.5, 5.4, 6.3]) {   // filing cabinets on the west wall
    slab(-8.65, 0.8, z, 0.6, 1.6, 0.85, olive);
    for (let i = 0; i < 4; i++) { slab(-8.34, 0.25 + i * 0.37, z, 0.02, 0.33, 0.77, olive, { tint: 0.7 }); slab(-8.32, 0.33 + i * 0.37, z, 0.03, 0.025, 0.2, metal); }
  }

  // Dr. Vance's desk, north-west corner
  slab(-6.6, 0.76, -6.9, 1.9, 0.07, 0.95, rust, { ao: 0 });
  for (const x of [-7.45, -5.75]) slab(x, 0.37, -6.9, 0.1, 0.74, 0.85, rust);
  b.build(group);

  /* ---------- 1978 clutter ---------- */
  const chair = (x, z, ry, tipped) => {
    const c = new Batch(), g = new THREE.Group();
    c.add(rbox(0.45, 0.06, 0.45, 0.02), dark, 0, 0.46, 0, { ao: 0 });
    c.add(rbox(0.45, 0.5, 0.05, 0.02), dark, 0, 0.75, 0.2, { ao: 0 });
    for (const dx of [-0.19, 0.19]) for (const dz of [-0.19, 0.19]) c.add(cyl(0.02, 0.02, 0.46, 6), metal, dx, 0.23, dz, { ao: 0 });
    c.build(g);
    g.rotation.set(tipped ? -Math.PI / 2 : 0, ry, 0, 'YXZ'); g.position.set(x, tipped ? 0.24 : 0, z); group.add(g);
  };
  chair(-4.5, 2.4, 0.6, true); chair(5.3, -2.1, -1.9, true); chair(1.4, 1.1, 2.6, true); chair(-1.1, 0.3, 0.3, false); chair(-5.6, -5.6, 3.6, true); chair(5.6, 3.2, -1.4, false);
  const sheetGeo = new THREE.PlaneGeometry(0.21, 0.29);
  const sheetMat = new THREE.MeshStandardMaterial({ color: 0x8f8a78, roughness: 0.95, polygonOffset: true, polygonOffsetFactor: -2 });
  const sheets = [];
  for (let i = 0; i < 70; i++) {
    const s = mesh(sheetGeo, sheetMat, R(-8, 8), 0.004 + i * 0.00004, R(-7, 7));
    s.rotation.set(-Math.PI / 2, 0, R(0, 6.3)); sheets.push(s);
  }
  const china = new THREE.MeshStandardMaterial({ color: 0xb9b2a0, roughness: 0.3 });
  const mug = (x, y, z) => {
    mesh(cyl(0.045, 0.04, 0.1, 16), china, x, y + 0.05, z);
    mesh(new THREE.TorusGeometry(0.028, 0.007, 6, 14), china, x + 0.05, y + 0.05, z);
  };
  mug(-0.55, 0.96, -0.7); mug(6.45, 0.77, -0.4);
  const glassTray = new THREE.MeshStandardMaterial({ color: 0x4a5a55, roughness: 0.15, metalness: 0.3 });
  for (const [x, y, z] of [[0.55, 0.975, -0.66], [-6.25, 0.785, 2.6], [-6, 0.81, -6.7]]) {
    mesh(cyl(0.075, 0.06, 0.03, 16), glassTray, x, y, z);
    for (let i = 0; i < 4; i++) mesh(cyl(0.006, 0.006, 0.07, 6), sheetMat, x + R(-0.04, 0.04), y + 0.022, z + R(-0.04, 0.04)).rotation.set(Math.PI / 2, 0, R(0, 6.3));
  }

  // calendar, writing on the wall, chalk
  const calArt = card(384, 448, g => {
    g.fillStyle = '#cdc6ae'; g.fillRect(0, 0, 384, 448); g.fillStyle = '#5a1f1c'; g.fillRect(0, 0, 384, 96);
    g.textAlign = 'center'; g.fillStyle = '#eee6d0'; g.font = '700 34px ' + FONT; g.fillText(t('cal_month'), 192, 60, 360);
    g.fillStyle = '#17130f'; g.font = '700 28px ' + FONT;
    for (let d = 1; d <= 31; d++) g.fillText(d, 36 + ((d - 1) % 7) * 52, 150 + Math.floor((d - 1) / 7) * 62);   // 1 Oct 1978 was a Sunday
    g.strokeStyle = '#8a1014'; g.lineWidth = 5; g.beginPath(); g.ellipse(348, 202, 27, 24, -0.2, 0, 6.6); g.stroke();
  });
  const paperMat = map => new THREE.MeshStandardMaterial({ map, roughness: 0.9, color: 0xa8a8a8 });
  mesh(new THREE.PlaneGeometry(0.62, 0.72), paperMat(calArt.tex), 3.6, 1.65, -7.98);
  const writeArt = card(1024, 320, g => fingerWriting(g, t('wall_singing'), '400 128px ' + FONT, settings.lang));
  const writeMat = new THREE.MeshStandardMaterial({ map: writeArt.tex, color: 0xffffff, transparent: true, depthWrite: false, roughness: 0.88, polygonOffset: true, polygonOffsetFactor: -4 });
  mesh(new THREE.PlaneGeometry(5.6, 1.75), writeMat, -5.2, 2.3, -7.98).userData.noAO = true;
  const chalkArt = card(512, 256, g => {
    g.clearRect(0, 0, 512, 256);
    g.fillStyle = 'rgba(230,226,212,.95)'; g.textAlign = 'center'; g.font = '700 92px ' + FONT;
    g.fillText(t('chalk_power'), 256, 120, 480);
  });
  const chalkMat = new THREE.MeshBasicMaterial({ map: chalkArt.tex, color: 0x8a8a8a, transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -4 });
  const chalkSign = mesh(new THREE.PlaneGeometry(0.9, 0.45), chalkMat, -1.4, 1.85, 7.99);
  chalkSign.rotation.y = Math.PI; chalkSign.userData.noAO = true;
  chalkArrow(group, -1.4, 1.5, 7.99, Math.PI);
  chalkArrow(group, -0.7, 0.012, 6.6, 2.1, true);
  chalkArrow(group, -1.7, 0.012, 7.1, 2.1, true);

  /* ---------- breaker box ---------- */
  const panel = new THREE.Group(); panel.position.set(BOX.x, BOX.y, 7.98); panel.rotation.y = Math.PI; group.add(panel);   // local +z = into the room
  const boxMat = surface('metal', { color: 0x5d666c, metalness: 0.6, vertexColors: false });
  const redMat = new THREE.MeshStandardMaterial({ color: 0x8a1c14, roughness: 0.45, emissive: 0x2a0503 });
  mesh(rbox(0.9, 0.9, 0.06, 0.01), boxMat, 0, 0, 0.02, panel);
  for (const [x, y, w, h] of [[0, 0.46, 0.96, 0.05], [0, -0.46, 0.96, 0.05], [-0.46, 0, 0.05, 0.9], [0.46, 0, 0.05, 0.9]]) mesh(rbox(w, h, 0.3, 0.01), boxMat, x, y, 0.15, panel);
  const lampMats = [], levers = [-0.27, 0, 0.27].map(x => {
    mesh(rbox(0.07, 0.42, 0.02, 0.008), deadMat, x, -0.05, 0.06, panel);
    const lm = new THREE.MeshBasicMaterial({ color: 0x3a0806 }); lampMats.push(lm);
    mesh(new THREE.SphereGeometry(0.025, 10, 8), lm, x, 0.3, 0.07, panel);
    const arm = new THREE.Group(); arm.position.set(x, -0.05, 0.07); panel.add(arm);
    mesh(cyl(0.018, 0.018, 0.2), metal.clone(), 0, 0, 0.09, arm).rotation.x = Math.PI / 2;
    arm.children[0].material.vertexColors = false;
    mesh(rbox(0.17, 0.06, 0.07, 0.02), redMat, 0, 0, 0.2, arm);
    return arm;
  });
  const hinge = new THREE.Group(); hinge.position.set(-0.47, 0, 0.32); panel.add(hinge);   // local -x is on the viewer's left
  mesh(rbox(0.94, 0.94, 0.035, 0.012), boxMat, 0.47, 0, 0, hinge);
  mesh(rbox(0.05, 0.16, 0.05, 0.012), redMat, 0.86, 0, 0.035, hinge);

  /* ---------- things to find ---------- */
  const paper = (art, w, h) => new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ map: art.tex, color: 0x9a9a9a, side: THREE.DoubleSide }));
  const lines = (g, text, x, y, width, step) => { for (const part of text.split('\n')) y = wrap(g, part, x, y, width, step) + 14; return y; };
  const logArt = card(384, 512, g => {
    g.fillStyle = '#d5ccb0'; g.fillRect(0, 0, 384, 512);
    g.strokeStyle = 'rgba(60,80,110,.35)'; for (let y = 90; y < 500; y += 36) { g.beginPath(); g.moveTo(20, y); g.lineTo(364, y); g.stroke(); }
    g.textAlign = 'center'; g.fillStyle = '#17130f'; g.font = '700 30px ' + FONT; g.fillText(t('log_date'), 192, 62, 340);
    g.font = 'italic 25px ' + FONT; lines(g, t('log_body'), 192, 118, 340, 36);
  });
  const plateArt = card(512, 96, g => {
    g.fillStyle = '#6b552a'; g.fillRect(0, 0, 512, 96);
    g.fillStyle = '#17130f'; g.textAlign = 'center'; g.font = '700 46px ' + FONT; g.fillText(t('vance_plate'), 256, 64, 480);
  });
  mesh(new THREE.PlaneGeometry(0.42, 0.08), paperMat(plateArt.tex), -6.6, 0.835, -6.46).rotation.x = -0.25;
  const glassesModel = () => {
    const g = new THREE.Group();
    const frame = new THREE.MeshStandardMaterial({ color: 0x3a2c1c, metalness: 0.5, roughness: 0.35, emissive: 0x0c0804 });
    const lens = new THREE.MeshBasicMaterial({ color: 0xa8c4cc, transparent: true, opacity: 0.18, depthWrite: false, side: THREE.DoubleSide });
    for (const x of [-0.035, 0.035]) {
      mesh(new THREE.TorusGeometry(0.028, 0.0035, 8, 28), frame, x, 0, 0, g);
      mesh(new THREE.CircleGeometry(0.028, 28), lens, x, 0, 0, g);
      mesh(rbox(0.006, 0.006, 0.11, 0.002), frame, x * 1.85, 0, -0.055, g);
    }
    mesh(rbox(0.018, 0.005, 0.005, 0.002), frame, 0, 0.008, 0, g);
    const crack = new THREE.LineBasicMaterial({ color: 0xeef6f8 });
    g.add(new THREE.LineSegments(new THREE.BufferGeometry().setFromPoints(
      [[0, 0, -0.02, 0.022], [0, 0, 0.024, 0.012], [0, 0, -0.01, -0.025], [0, 0, 0.02, -0.018], [-0.011, 0.012, 0.004, 0.018]]
        .flatMap(([x0, y0, x1, y1]) => [new THREE.Vector3(0.035 + x0, y0, 0.001), new THREE.Vector3(0.035 + x1, y1, 0.001)])), crack));
    return g;
  };
  const glasses = glassesModel(); glasses.rotation.set(-Math.PI / 2, 0, 0.4); glasses.scale.setScalar(1.4); glasses.position.set(-6.25, 0.805, -6.75); group.add(glasses);
  const logbook = paper(logArt, 0.26, 0.35); logbook.rotation.set(-Math.PI / 2, 0, -0.15); logbook.position.set(-6.85, 0.802, -6.8); group.add(logbook);

  // Julian's backpack, beside the console
  const pack = new THREE.MeshStandardMaterial({ color: 0x2f4a3c, roughness: 0.85 });
  mesh(rbox(0.36, 0.44, 0.24, 0.09), pack, 1.95, 0.22, -0.75).rotation.set(0, -0.4, 0.06);
  mesh(rbox(0.28, 0.2, 0.08, 0.03), pack, 1.9, 0.15, -0.6).rotation.y = -0.4;
  mesh(new THREE.TorusGeometry(0.07, 0.012, 6, 16, Math.PI), pack, 1.95, 0.45, -0.75).rotation.y = -0.4;
  const wrapArt = card(256, 128, g => {
    g.fillStyle = '#b9bec2'; g.fillRect(0, 0, 256, 128); g.fillStyle = '#c46a14'; g.fillRect(0, 24, 256, 80);
    g.fillStyle = '#111'; g.textAlign = 'center'; g.font = '700 30px ' + FONT; g.fillText(t('wrap_label'), 128, 74, 236);
    g.strokeStyle = 'rgba(255,255,255,.5)'; for (let i = 0; i < 14; i++) { g.beginPath(); g.moveTo((i * 71) % 256, 0); g.lineTo((i * 43) % 256, 128); g.stroke(); }
  });
  const wrapper = paper(wrapArt, 0.16, 0.08); wrapper.rotation.set(-Math.PI / 2, 0, 0.7); wrapper.position.set(1.75, 0.015, -0.3); group.add(wrapper);
  const printArt = card(512, 384, g => {
    g.fillStyle = '#dcd8c8'; g.fillRect(0, 0, 512, 384);
    g.strokeStyle = '#2c3a4a'; g.lineWidth = 3;
    g.beginPath(); g.moveTo(40, 170); g.lineTo(200, 150); g.quadraticCurveTo(300, 140, 360, 60); g.lineTo(360, 300); g.quadraticCurveTo(300, 220, 200, 210); g.lineTo(40, 190); g.closePath(); g.stroke();
    for (let x = 60; x < 340; x += 46) { g.beginPath(); g.moveTo(x, 120); g.lineTo(x, 250); g.setLineDash([6, 6]); g.stroke(); g.setLineDash([]); }
    g.fillStyle = '#2c3a4a'; g.textAlign = 'center'; g.font = '700 26px ' + FONT; g.fillText(t('print_title'), 256, 38, 480);
    g.fillStyle = '#8a1014'; g.font = 'italic 700 30px ' + FONT; wrap(g, t('print_hand'), 256, 326, 470, 36);
    g.strokeStyle = '#8a1014'; g.beginPath(); g.ellipse(360, 180, 36, 140, 0, 0, 7); g.stroke();
  });
  const printout = paper(printArt, 0.36, 0.27); printout.rotation.order = 'YXZ'; printout.rotation.set(-1.15, 0.2, 0); printout.position.set(2.2, 0.09, -0.35); group.add(printout);

  const has = id => ctx.inventory.has(id);
  const look = (id, world, make, thought, arts = []) => () => {
    world.visible = false; ctx.found.add(id); arts.forEach(a => a.paint());
    ctx.inspect.open(make(), {
      titleKey: 'item_' + id, details: [{ normal: new THREE.Vector3(0, 0, 1), captionKey: thought }],
      onKeep() { ctx.inventory.add(id); }, onBack() { world.visible = true; },
    });
  };
  const found = [['glasses', glasses, glassesModel, 'glasses_thought', []], ['logbook', logbook, () => paper(logArt, 0.26, 0.35), 'log_thought', [logArt]],
    ['wrapper', wrapper, () => paper(wrapArt, 0.16, 0.08), 'wrapper_thought', [wrapArt]], ['printout', printout, () => paper(printArt, 0.36, 0.27), 'print_thought', [printArt]]];

  for (const [id, , make, thought, arts] of found) ctx.addViewer(id, make, thought, () => arts.forEach(a => a.paint()));

  /* ---------- observation window: the brass horn in the dark ---------- */
  mesh(new THREE.BoxGeometry(5, H, 8), new THREE.MeshBasicMaterial({ color: 0x010102, side: THREE.BackSide, fog: false }), 11.9, H / 2, -1.5);
  const brass = new THREE.MeshStandardMaterial({ color: 0x3a2c14, metalness: 0.7, roughness: 0.6, emissive: 0x0a0702, side: THREE.DoubleSide });
  const horn = mesh(new THREE.LatheGeometry([[0.12, 0], [0.16, 0.7], [0.28, 1.3], [0.55, 1.8], [1.0, 2.15], [1.45, 2.3]].map(([x, y]) => new THREE.Vector2(x, y)), 40), brass, 12.6, 1.75, -1.5);
  horn.rotation.z = Math.PI / 2;   // bell toward the window
  for (const [y, r] of [[0.7, 0.17], [1.8, 0.56], [2.3, 1.46]]) mesh(new THREE.TorusGeometry(r, 0.035, 8, 40), brass, 12.6 - y, 1.75, -1.5).rotation.y = Math.PI / 2;
  const pane = mesh(new THREE.PlaneGeometry(6, 1.6), new THREE.MeshStandardMaterial({ color: 0x6a8a90, transparent: true, opacity: 0.09, roughness: 0.05, metalness: 0.5, depthWrite: false }), 9.02, 1.8, -1.5);
  pane.rotation.y = -Math.PI / 2;
  // they beat on this glass in 1978. Children of the pane, so they rattle with it.
  const printMats = [0, 1, 2, 3].map(i => new THREE.MeshStandardMaterial({ ...bloodDecal('hand', i, [0.35, -0.25, 0.1, -0.55][i]), transparent: true, depthWrite: false, roughness: 1, polygonOffset: true, polygonOffsetFactor: -4 }));
  [[0, -0.45, 0.02, 0.6], [1, -0.02, 0.1, 0.57], [2, 0.42, 0.14, 0.62], [3, -2.05, -0.1, 0.55], [1, 1.95, 0.05, 0.5]].forEach(([i, x, y, size]) => {
    mesh(new THREE.PlaneGeometry(size, size), printMats[i], x, y, 0.006, pane).userData.noAO = true;
  });

  /* ---------- lights ---------- */
  const hemi = new THREE.HemisphereLight(0x6d84a8, 0x1c1712, 0.3);
  const red = new THREE.PointLight(0xff2a20, 3.5, 8, 1.6); red.position.set(BOX.x, 2.5, 7.2);
  const tubes = [new THREE.PointLight(0xdcebe4, 0, 16, 1.4), new THREE.PointLight(0xdcebe4, 0, 16, 1.4)];
  tubes[0].position.set(-3, H - 0.5, 1.5); tubes[1].position.set(3, H - 0.5, -3.5);
  const crtLight = new THREE.PointLight(0xbfd8d0, 0, 4, 2); crtLight.position.set(0, 1.45, -0.4);
  group.add(hemi, red, crtLight, ...tubes);
  const tubeMat = new THREE.MeshBasicMaterial({ color: 0x16191a }), halos = [];
  for (const x of [-3, 3]) for (const z of [-5, -0.5, 4]) {
    mesh(rbox(0.34, 0.07, 1.5, 0.02), dark, x, H - 0.28, z).material.vertexColors = true;
    for (const dx of [-0.08, 0.08]) mesh(cyl(0.028, 0.028, 1.4, 8), tubeMat, x + dx, H - 0.33, z).rotation.x = Math.PI / 2;
    const halo = glow(1.1, 2.4, 0xcfe6da, 0); halo.position.set(x, H - 0.36, z); halo.rotation.x = Math.PI / 2; group.add(halo); halos.push(halo);
  }
  dark.side = THREE.FrontSide;
  const redGlass = mesh(rbox(0.22, 0.11, 0.09, 0.03), new THREE.MeshBasicMaterial({ color: 0xff3a2a, fog: false }), BOX.x, 2.3, 7.93);
  const redHalo = glow(1.4, 1, 0xff2a20, 0.4); redHalo.position.set(BOX.x, 2.3, 7.88); redHalo.rotation.y = Math.PI; group.add(redHalo);
  redGlass.userData.noAO = true;
  for (const s of [[-4.4, -8, 6, 0.8], [3, -8, 4, 1.2], [-8.98, -2, 5, 1], [8.98, 5, 4, 1]]) {   // water stains
    const m = glow(s[3], R(1.4, 2.6), 0x000000, 0.6, false); m.position.set(s[0], H - 1, s[1] === -8 ? -7.985 : s[1]);
    if (Math.abs(s[0]) > 8) { m.position.set(s[0], H - 1, s[1]); m.rotation.y = -Math.sign(s[0]) * Math.PI / 2; }
    group.add(m);
  }

  const soft = softDotTexture();
  const n = 260, dustPos = new Float32Array(n * 3);
  for (let i = 0; i < n; i++) dustPos.set([R(-8.5, 8.5), R(0.1, H - 0.2), R(-7.5, 7.5)], i * 3);
  const dustGeo = new THREE.BufferGeometry(); dustGeo.setAttribute('position', new THREE.BufferAttribute(dustPos, 3));
  const dust = new THREE.Points(dustGeo, new THREE.PointsMaterial({ map: soft, size: 0.022, opacity: 0.35, color: 0xa8b4bc, transparent: true, depthWrite: false }));
  group.add(dust);

  /* ---------- the tape ---------- */
  const tapeCanvas = document.createElement('canvas'); tapeCanvas.width = 256; tapeCanvas.height = 192;
  const tg = tapeCanvas.getContext('2d');
  const tapeTex = new THREE.CanvasTexture(tapeCanvas); tapeTex.colorSpace = THREE.SRGBColorSpace;
  const tape = makeTape(ctx.renderer, tapeTex);   // tapeCanvas is only its text and static layer
  const crtMat = new THREE.MeshBasicMaterial({ map: tape.texture });
  smash(mesh(new THREE.PlaneGeometry(0.64, 0.48), crtMat, SCREEN.x, SCREEN.y, SCREEN.z - 0.005));
  const lead = makeLipLine('lip_lead', 3, 11), tech = makeLipLine('lip_tech', 15, 24);
  let power, state, clock, powerT, paintIn, noiseIn, dipIn, dip, stuck, seen, lipShown, nagged, paintedFor = '';

  const static_ = strength => {
    for (let i = 0; i < 900 * strength; i++) { const v = Math.random() * 255; tg.fillStyle = `rgba(${v},${v},${v},${0.25 + 0.6 * strength})`; tg.fillRect(Math.random() * 256, Math.random() * 192, 2 + Math.random() * 3, 1.5); }
  };

  function paintTape() {
    const c = clock, filming = state === 'play' && c < 24;
    tg.clearRect(0, 0, 256, 192);
    if (state === 'off') { tg.fillStyle = '#030404'; tg.fillRect(0, 0, 256, 192); }
    else if (state === 'idle' || state === 'missed' || state === 'done') {
      tg.fillStyle = '#1b201f'; tg.fillRect(0, 0, 256, 192); static_(0.12);
      tg.fillStyle = '#c8d0cc'; tg.textAlign = 'center'; tg.font = '700 17px ' + FONT;
      tg.fillText(t('cam_label'), 128, 90, 236); tg.fillText('❚❚', 128, 122);
    } else if (state === 'rewind') {
      tg.fillStyle = '#222'; tg.fillRect(0, 0, 256, 192); static_(0.5);
      tg.fillStyle = '#eee'; tg.font = '700 34px ' + FONT; tg.textAlign = 'center'; tg.fillText('◀◀', 128, 108);
    } else if (!filming) { tg.fillStyle = '#333'; tg.fillRect(0, 0, 256, 192); static_(1); }
    if (filming) {
      tg.fillStyle = '#e4e8e4'; tg.font = '700 11px ' + FONT;
      tg.textAlign = 'left'; tg.fillText(t('cam_label'), 8, 14, 240);
      tg.textAlign = 'right'; tg.fillText('OCT 14 1978  23:41:' + String(7 + Math.floor(c)).padStart(2, '0'), 248, 184);
    } else for (let y = 0; y < 192; y += 3) { tg.fillStyle = 'rgba(0,0,0,.28)'; tg.fillRect(0, y, 256, 1); }
    tapeTex.needsUpdate = true;
    const flare = filming && c >= FLARE && c < FLARE + (settings.reduceFlashing ? 0.45 : 0.16);
    const line = playing(), zoom = line && player.zoom > 0.6 && watching() ? (line === lead ? 'lead' : 'tech') : null;
    tape.render(filming, c, flare, zoom, ctx.time);
    crtMat.map = tape.texture;
  }

  function startTape() {
    state = 'play'; clock = 0; nagged = null; stuck = 0;
    ctx.objective('obj_tape'); lipTip();
  }
  function endTape() {
    hideLip();
    if (tech.progress < 0.95) { state = 'missed'; missedTip(); stuck = 0; }
    else {
      state = 'done';
      ctx.found.add('code'); ctx.checkpoint('security_tape');
      ctx.say('code_learned', 6); ctx.objective('obj_room'); ctx.tutorial(null);
      chase.soon();
    }
    paintTape();
  }
  function hideLip() { if (lipShown) { lipShown = false; ctx.caption(null); } }
  const playing = () => (state !== 'play' ? null : [lead, tech].find(l => clock >= l.from && clock < l.to) || null);
  // is the crosshair anywhere on the CRT (from the front)?
  function watching() {
    const cam = player.camera;
    to.subVectors(SCREEN, cam.position);
    const d = to.length();
    cam.getWorldDirection(fwd);
    return cam.position.z > SCREEN.z && d < 7 && fwd.angleTo(to) < Math.atan(0.42 / d) + 0.09;
  }

  /* ---------- the camera room's door, the lure buttons, the PA speakers, the wheel of the blast door ---------- */
  let shutWant = false, doorK = 0, knock = 0;
  const doorCol = new THREE.Box3(new THREE.Vector3(-5.2, 0, -0.35), new THREE.Vector3(-4.9, 3.6, 0.95));
  const pivot = new THREE.Group(); pivot.position.set(-5.05, 0, 0.95); group.add(pivot);
  const leaf = new THREE.Group(); leaf.position.set(0, 1.05, -0.65); pivot.add(leaf);
  mesh(rbox(0.14, 2.1, 1.3, 0.02), metal.clone(), 0, 0, 0, leaf);
  for (const y of [-0.6, 0, 0.6]) mesh(rbox(0.18, 0.1, 1.2, 0.02), rust, 0, y, 0, leaf);
  mesh(cyl(0.05, 0.05, 0.3, 10), dark, 0.12, 0, 0.45, leaf).rotation.x = Math.PI / 2;
  const setDoor = shut => {
    shutWant = shut;
    const at = colliders.indexOf(doorCol);
    if (shut && at < 0) colliders.push(doorCol); else if (!shut && at >= 0) colliders.splice(at, 1);
  };
  const doorPos = new THREE.Vector3(-5.05, 1.2, 0.3);
  const inDoorway = () => Math.abs(player.pos.x + 5.05) < 0.8 && player.pos.z > -0.5 && player.pos.z < 1.1;

  const plates = {};   // a label for every button and every speaker; repainted with the language
  const labelArt = id => plates[id] ??= card(256, 96, g => {
    g.fillStyle = '#1b1e20'; g.fillRect(0, 0, 256, 96); g.strokeStyle = '#8a8f93'; g.lineWidth = 4; g.strokeRect(4, 4, 248, 88);
    g.fillStyle = '#e2dccb'; g.textAlign = 'center'; g.font = '700 46px ' + FONT; g.fillText(t('lure_' + id), 128, 64, 230);
  });
  const labelMesh = (id, w, h) => new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ map: labelArt(id).tex, color: 0xb0b0b0, polygonOffset: true, polygonOffsetFactor: -3 }));
  const btn = ALL.map((sp, i) => {
    const alarm = i === 3, x = -7.55 + i * 0.6, g = new THREE.Group();
    const lm = new THREE.MeshBasicMaterial({ color: 0x38ff6a }), cap = new THREE.MeshStandardMaterial({ color: alarm ? 0xa0201a : 0x8a1c14, roughness: 0.4, emissive: 0x1a0402 });
    if (alarm) {   // the fire-alarm lever, on the wall above the desk (it appears once all three speakers are gone)
      g.position.set(-6.4, 1.5, -4.43);
      mesh(rbox(0.34, 0.46, 0.08, 0.02), dark, 0, 0, 0.04, g);
      mesh(rbox(0.07, 0.3, 0.07, 0.02), cap, 0, -0.02, 0.1, g).rotation.x = 0.35;
      mesh(new THREE.SphereGeometry(0.022, 10, 8), lm, 0.12, 0.17, 0.09, g);
      const pl = labelMesh(sp.id, 0.36, 0.135); pl.position.set(0, 0.34, 0.012); g.add(pl);
      g.visible = false;
    } else {
      g.position.set(x, 0, -4.0);
      mesh(cyl(0.115, 0.125, 0.04, 20), dark, 0, 0.815, 0, g);
      mesh(cyl(0.085, 0.09, 0.05, 20), cap, 0, 0.86, 0, g);
      mesh(new THREE.SphereGeometry(0.02, 10, 8), lm, 0, 0.84, -0.19, g);
      const pl = labelMesh(sp.id, 0.4, 0.15); pl.rotation.x = -Math.PI / 2; pl.position.set(0, 0.797, 0.21); g.add(pl);
    }
    group.add(g);
    return { g, lm, cap, pos: alarm ? new THREE.Vector3(-6.4, 1.5, -4.3) : new THREE.Vector3(x, 0.88, -4.0) };
  });

  // 1978 public-address horns; a blast smashes one, the bell can be rung again and again
  const brassM = new THREE.MeshStandardMaterial({ color: 0x6b5a34, metalness: 0.6, roughness: 0.5, side: THREE.DoubleSide });
  const brokenM = new THREE.MeshStandardMaterial({ color: 0x1b1a18, metalness: 0.3, roughness: 0.9, side: THREE.DoubleSide });
  const horns = Object.fromEntries(ALL.map(sp => {
    const g = new THREE.Group(); g.position.set(...sp.mount); g.rotation.y = sp.ry; group.add(g);   // local +z points into the hall
    const body = new THREE.Group(); g.add(body);
    let shell;
    if (sp.id === 'alarm') {
      shell = mesh(new THREE.SphereGeometry(0.17, 18, 10, 0, Math.PI * 2, 0, Math.PI / 2), brassM, 0, 0, 0.1, body); shell.rotation.x = Math.PI / 2;
      mesh(cyl(0.012, 0.012, 0.2, 6), dark, 0, 0, 0.1, body).rotation.x = Math.PI / 2;
    } else {
      mesh(rbox(0.3, 0.3, 0.2, 0.03), dark, 0, 0, 0.1, body);
      shell = mesh(new THREE.CylinderGeometry(0.26, 0.07, 0.5, 22, 1, true), brassM, 0, 0, 0.42, body); shell.rotation.x = Math.PI / 2;
    }
    const pl = labelMesh(sp.id, 0.5, 0.19); pl.position.set(0, -0.36, 0.02); g.add(pl);
    return [sp.id, { g, body, shell, blare: false, broken: false }];
  }));
  const speakerPos = id => new THREE.Vector3(...ALL.find(x => x.id === id).mount);

  // the wheel on the blast door: 3 turns, the door lifts a little as it turns
  const WX = -2.3;   // the wheel hangs on the wall left of the door, chest high, on a pipe housing
  const wheelMesh = new THREE.Group(); wheelMesh.position.set(WX, 1.3, -7.6); wheelMesh.scale.setScalar(0.9); group.add(wheelMesh);
  mesh(cyl(0.11, 0.13, 0.42, 14), dark, WX, 1.3, -7.8).rotation.x = Math.PI / 2;
  mesh(cyl(0.035, 0.035, 0.75, 8), metal, WX + 0.45, 1.3, -7.8).rotation.z = Math.PI / 2;   // the rod from the wheel into the door frame
  for (const x of [WX + 0.2, WX + 0.45]) mesh(cyl(0.06, 0.06, 0.05, 10), dark, x, 1.3, -7.8).rotation.z = Math.PI / 2;
  // three heavy steel bolts across the door's left edge: turning the wheel pulls them back out of the door
  const bolts = [0.55, 1.35, 2.15].map(y => {
    const g = mesh(cyl(0.05, 0.05, 0.7, 12), metal, -1.4, y, -7.68); g.rotation.z = Math.PI / 2;
    mesh(rbox(0.12, 0.2, 0.08, 0.01), dark, -1.75, y, -7.68); return g;
  });
  const wheelMat = new THREE.MeshStandardMaterial({ color: 0x8a2a1c, roughness: 0.5, metalness: 0.5 });
  mesh(new THREE.TorusGeometry(0.4, 0.045, 10, 36), wheelMat, 0, 0, 0, wheelMesh);
  for (let i = 0; i < 3; i++) mesh(cyl(0.025, 0.025, 0.8, 8), wheelMat, 0, 0, 0, wheelMesh).rotation.z = i * Math.PI / 3;
  mesh(cyl(0.09, 0.09, 0.12, 14), dark, 0, 0, 0, wheelMesh).rotation.x = Math.PI / 2;
  const wheel = makeWheel({ pixels: 420, onChange: v => { wheelMesh.rotation.z = -v * 6 * Math.PI; bolts.forEach((b, i) => { b.position.x = -1.4 - 0.55 * Math.max(0, Math.min(1, (v - i * 0.15) / 0.55)); }); chase.loop.wheel = v; } });
  const turning = () => ctx.interact.current === wheelItem && (ctx.interact.dragging || (settings.holdE && ctx.keys.KeyE));
  const room = {
    shut: () => shutWant, turning, bang() { knock = 1; },
    blare(id, on) { horns[id].blare = on; },
    smash(id) { const h = horns[id]; h.blare = false; if (id !== 'alarm') { h.broken = true; h.shell.material = brokenM; h.body.rotation.z = 0.4; h.body.position.y = -0.06; } },
    speakerPos,
  };

  /* ---------- the Wailer ---------- */
  let cctv;   // made below, once the Wailer exists
  const chase = buildChase(ctx, { group, screens, sheets, pane, lamp: keyLamp, deadMat, room, onBlast: (x, z, n) => cctv.blast(x, z, n), onEscape() {
    out = 0; outFrom.copy(player.pos); outYaw = Math.atan2(Math.sin(player.yaw), Math.cos(player.yaw)); outPitch = player.pitch;
    player.frozen = true; shake.add(0.35);
    ctx.status('bct_warning'); ctx.after(1.7, () => ctx.status('bct_listening'));   // the BCT calms as the door gives way
    ripples.emit({ pos: BLAST.clone(), color: COLORS.silver, strength: 1.1, life: 1.4, jag: 0.3 });
  } });

  cctv = makeCctv(ctx, { group, box, brain: chase.brain, wailer: chase.wailer, hunting: () => chase.state === 'play', hide: [dust, ...chase.particles], decoyOk: () => chase.calm() && chase.loop.phase === 'watch' });

  /* ---------- the way out: the door lifts, her hands go first ---------- */
  let out = -1, outYaw = 0, outPitch = 0;
  const outFrom = new THREE.Vector3();
  const ease = k => { k = Math.max(0, Math.min(1, k)); return k * k * (3 - 2 * k); };
  // the heavy door, the lamps on the desk, the horns shaking while they blare
  function updateRoom(dt) {
    doorK += Math.sign((shutWant ? 1 : 0) - doorK) * Math.min(Math.abs((shutWant ? 1 : 0) - doorK), dt * 1.6);
    pivot.rotation.y = -1.5 * (1 - ease(doorK));
    knock = Math.max(0, knock - dt * 4); leaf.position.x = -0.07 * knock;
    const lp = chase.loop, lure = lp.phase === 'lure';
    ALL.forEach((sp, i) => {
      const on = chase.state === 'play' && lp.available(sp.id) && !lure && lp.phase !== 'done', ringing = lure && lp.pressed?.id === sp.id;
      btn[i].lm.color.set(ringing ? (Math.floor(ctx.time * 5) % 2 ? 0xff3a2a : 0x4a0a06) : on ? 0x38ff6a : 0x0d1a10);
      btn[i].cap.emissive.set(on ? 0x5a0f08 : 0x120403);
      const h = horns[sp.id], k = h.blare ? Math.sin(ctx.time * 70) : 0;
      h.body.scale.setScalar(1 + 0.05 * k); h.g.rotation.z = 0.03 * k;
    });
    btn[3].g.visible = lp.alarmOpen;
  }

  // the door opens on a pale light from the corridor behind it, with dust drifting out
  const doorDust = new Particles(group, 90, { color: 0xc9d2da, size: 0.04, map: softDotTexture(), opacity: 0.6, drag: 0.5 });
  const doorGlow = glow(3.4, 3.8, 0xdfeaf5, 0); doorGlow.position.set(0, 1.9, -7.6); group.add(doorGlow);
  const floorGlow = glow(3.6, 5, 0xcfe0f0, 0); floorGlow.rotation.x = -Math.PI / 2; floorGlow.position.set(0, 0.03, -5.6); group.add(floorGlow);
  function updateOut(dt) {
    doorDust.update(dt);
    if (out < 0) { doorGlow.material.opacity = floorGlow.material.opacity = 0; return; }
    out += dt;
    const lit = ease(out / 1.6) * (settings.reduceFlashing ? 0.4 : 0.6);
    doorGlow.material.opacity = lit; floorGlow.material.opacity = lit * 0.7;
    if (out < 3.5) for (let i = 0; i < 2; i++) doorDust.spawn(Math.random() * 2.2 - 1.1, 0.3 + Math.random() * 2.8, -7.6, (Math.random() - 0.5) * 0.15, Math.random() * 0.05, 0.3 + Math.random() * 0.5, 3);
    doorPivot.rotation.y = -1.7 * ease(out / 1.6);
    const a = ease(out / 1.4), b = ease((out - 1.5) / 1.5);
    player.pos.x = outFrom.x * (1 - a);
    player.pos.z = outFrom.z + (-6.7 - outFrom.z) * a - 1.8 * b;
    player.yaw = outYaw * (1 - a); player.pitch = outPitch * (1 - a);
    if (out < 1.6 && Math.random() < dt * 8) shake.add(0.08);
    if (out > 1.4) ctx.hands.set('press');
    if (out > 2) ctx.goto('exit');
  }
  // bits of broken wall to throw
  const chunks = [[1.9, 0.9], [-2.6, -2.2], [3.3, -4.9], [-3.3, 3.8]].map(([x, z]) => Object.assign(ctx.thrower.rock(group, x, z), { cone: 40 }));

  /* ---------- interaction ---------- */
  const tipOpen = () => ripples.emit({ pos: BOX.clone(), color: COLORS.silver, strength: 0.6, life: 0.9 });
  const cover = makeSlider({ axis: [-1, 0], pixels: 130, onChange: v => { hinge.rotation.y = -v * 2; }, onDone() { ctx.hands.kick(); shake.add(0.15); tipOpen(); } });
  const pulls = levers.map((arm, i) => makeSlider({
    axis: [0, 1], pixels: 130, speed: 2.2,
    onChange: v => { arm.rotation.x = -0.75 + v * 1.5; },
    onDone() {
      lampMats[i].color.set(0x38ff6a); ctx.hands.kick(); shake.add(0.35); tipOpen();
      ctx.vibes.emit({ pos: BOX.clone(), strength: 4, source: 'world' });
      if (pulls.every(p => p.done)) powerOn();
    },
  }));
  function powerOn() {
    power = true; powerT = 0; state = 'idle'; stuck = 0; cctv.setPower(true);
    ctx.objective('obj_tape'); ctx.tutorial(null); shake.add(0.3); paintTape();
  }
  const drag = (slider, key, enabled) => ({ pos: BOX, radius: 2.6, cone: 45, icon: 'drag', promptKey: key, holdKey: key + '_hold', drag: slider, enabled });
  const coverItem = drag(cover, 'p_cover', () => !cover.done);
  const leverItems = pulls.map((p, i) => drag(p, 'p_lever', () => cover.done && !p.done && pulls.slice(0, i).every(q => q.done)));
  const thing = (pos, key, enabled, use, o = {}) => ({ pos, radius: 2.4, cone: 40, icon: 'hand', promptKey: key, enabled, use, ...o });
  const brainInRoom = () => chase.state === 'play' && inRoom(chase.brain.x, chase.brain.z);
  const wheelItem = { pos: new THREE.Vector3(WX, 1.3, -7.5), radius: 2.6, cone: 60, icon: 'drag', promptKey: 'p_wheel', holdKey: 'p_wheel_hold', drag: wheel, ownTip: true,   // the prompt already says it: no second tip with the same words
    enabled: () => chase.state === 'play' && chase.loop.code && !wheel.done };
  const doorItems = [
    thing(doorPos, 'p_door_shut', () => !shutWant && !inDoorway() && !brainInRoom(), () => { setDoor(true); ctx.hands.play('press', 0.7); ctx.tutorial(null); }, { cone: 60 }),
    thing(doorPos, 'p_door_open', () => shutWant && chase.loop.phase !== 'bang', () => { setDoor(false); ctx.hands.play('press', 0.7); }, { cone: 60 }),
  ];
  const buttonItems = ALL.map((sp, i) => thing(btn[i].pos, sp.id === 'alarm' ? 'p_alarm' : 'p_lure',
    () => chase.state === 'play' && chase.loop.available(sp.id) && chase.loop.phase !== 'lure' && chase.loop.phase !== 'done',
    () => { ctx.hands.play('press', 0.6); chase.press(sp.id); }, { radius: 2.3, cone: 16 }));
  const interactables = [
    coverItem, ...leverItems, ...chunks, chase.keypadItem, wheelItem, ...doorItems, ...buttonItems,
    { pos: SCREEN, radius: 3.2, cone: 35, icon: 'hand', promptKey: 'p_replay', enabled: () => state === 'missed',
      use() { state = 'rewind'; clock = 0; ctx.hands.play('press', 0.8); ctx.tutorial(null); paintTape(); } },
    { marker: true, icon: 'mouth', radius: 7, pos: new THREE.Vector3(0, 1.82, SCREEN.z), enabled: () => !!playing() },
    ...found.map(([id, world, make, thought, arts]) => ({
      pos: world.position, radius: 2.4, cone: 30, icon: 'eye', promptKey: 'p_' + id, enabled: () => world.visible && !has(id), use: look(id, world, make, thought, arts),
    })),
  ];

  function repaint() {   // follows the language and Reduce gore
    const key = settings.lang + settings.reduceGore;
    if (paintedFor === key) return;
    paintedFor = key;
    for (const m of printMats) m.color.set(settings.reduceGore ? 0x0c0c0c : 0x8f7d7d);
    writeMat.color.set(settings.reduceGore ? 0x0c0c0c : 0x8f7d7d);
    for (const a of [calArt, writeArt, chalkArt, plateArt, logArt, wrapArt, printArt, ...Object.values(plates)]) a.paint();
    paintTape();
  }

  const lipTip = () => ctx.tutorial(ctx.thrower.carried ? 'tut_lips_z' : 'tut_lips', 0, false, () => state !== 'play' || player.zoom > 0.6);
  const missedTip = () => ctx.tutorial('tape_missed', 0, false, () => state !== 'missed');

  // a hint again when nothing has moved for a while
  function updateHint(dt) {
    const now = `${state}${cover.progress}${pulls.map(p => p.progress)}`;
    if (now !== seen || state === 'play' || state === 'rewind' || state === 'done') { seen = now; stuck = 0; return; }
    if (ctx.tipUp || (stuck += dt) < 13) return;
    stuck = 0;
    if (!power) {
      const near = player.pos.distanceTo(to.set(BOX.x, 0, BOX.z)) < 3;
      const item = cover.done ? leverItems[0] : coverItem;
      ctx.tutorial(near ? [ctx.interact.key(item), 'tip_touchpad'] : 'hint_power', 0, false, () => `${state}${cover.progress}${pulls.map(p => p.progress)}` !== now);
    } else if (state === 'missed') missedTip();
    else ctx.tutorial('hint_tape', 0, false, () => state !== 'idle');
  }

  function updateLights(dt) {
    let k = 0;
    if (power) {
      powerT += dt;
      if (powerT < STROBE) {
        k = settings.reduceFlashing ? (powerT / STROBE) * (0.8 + 0.2 * Math.sin(powerT * 3.5))
          : Math.sin(powerT * 41) + Math.sin(powerT * 23) > 0.2 ? 1 : 0.05;
      } else {
        if ((dipIn -= dt) <= 0) { dipIn = 7 + Math.random() * 8; dip = settings.reduceFlashing ? 1.6 : 0.25; }
        dip -= dt;
        k = dip <= 0 ? 1 : settings.reduceFlashing ? 1 - 0.15 * Math.sin((1 - dip / 1.6) * Math.PI) : 0.35;
      }
    }
    // the Wailer drains the lights: mostly shadow, so the flashlight finds it
    const dim = chase.darkness;
    k *= 1 - dim * (settings.reduceFlashing ? 0.8 : Math.sin(ctx.time * 19) + Math.sin(ctx.time * 47) > 1.4 ? 0.3 : 0.82);
    for (const l of tubes) l.intensity = 14 * k;
    for (const h of halos) h.material.opacity = 0.3 * k;
    tubeMat.color.setRGB(0.008 + 0.8 * k, 0.01 + 0.92 * k, 0.01 + 0.86 * k);
    hemi.intensity = (0.3 + 0.9 * k) * 0.82;   // the facility is a little darker (fear pass)
    red.intensity = power ? 1 : 3.5 * (0.9 + 0.1 * Math.sin(ctx.time * 1.3));
    ctx.scene.environmentIntensity = (0.08 + 0.2 * k) * 0.8;
    crtLight.intensity = power ? (state === 'play' ? 1.6 : 0.6) : 0;
    staticMat.color.setScalar(power && powerT > 0.4 ? 0.55 * Math.max(0.3, k) : 0);
    if (power && (noiseIn -= dt) <= 0) {
      noiseIn = settings.reduceFlashing ? 0.3 : 0.09;
      for (let i = 0; i < noiseImg.data.length; i += 4) {
        const v = (settings.reduceFlashing ? 60 + Math.random() * 60 : Math.random() * 200) * ((i / 384 | 0) % 3 ? 1 : 0.6);
        noiseImg.data[i] = noiseImg.data[i + 1] = noiseImg.data[i + 2] = v; noiseImg.data[i + 3] = 255;
      }
      noiseG.putImageData(noiseImg, 0, 0); noiseTex.needsUpdate = true;
    }
  }

  function updateTape(dt) {
    if (ctx.inspect.isOpen) return hideLip();   // an item in her hand: the tape waits
    if (power && state === 'idle' && powerT > STROBE && player.pos.z > SCREEN.z && Math.hypot(player.pos.x - SCREEN.x, player.pos.z - SCREEN.z) < 3.5) startTape();
    if (state === 'rewind') {
      clock += dt;
      for (const r of reels) r.rotation.z += dt * 16;
      if (clock >= 2) startTape();
    } else if (state === 'play') {
      clock += dt;
      for (const r of reels) r.rotation.z -= dt * 2.2;
      if (clock >= TAPE) return endTape();
    } else return;
    paintIn -= dt;
    ctx.player.camera.getWorldDirection(fwd);
    if (paintIn <= 0 && fwd.dot(to.subVectors(SCREEN, player.camera.position).normalize()) > 0.3) { paintIn = 0.05; paintTape(); }

    const line = playing();
    if (!line) return hideLip();
    const zoomed = player.zoom > 0.6;
    if (zoomed && watching()) line.read(dt);
    showLip(t('lip_label'), t(line.key), settings.lang, line.progress); lipShown = true;
    if (!zoomed && clock - line.from > 1.2 && nagged !== line) {
      nagged = line; lipTip();
      document.getElementById('tutorial').classList.add('pulse');
    } else if (zoomed) document.getElementById('tutorial').classList.remove('pulse');
  }

  return {
    group, colliders, interactables, envIntensity: 0.08,
    fog: new THREE.FogExp2(ACT1.fog, 0.04),
    setQuality(high) { dustGeo.setDrawRange(0, high ? n : 80); chase.setQuality(high); cctv.setQuality(high); repaint(); },
    onLeave() { hideLip(); chase.dispose(); cctv.dispose(); tape.dispose(); },
    // at: undefined = first time through the door, otherwise the checkpoint being loaded
    onEnter(at) {
      const done = at === 'security_tape' || at === 'chase';
      cover.reset(); pulls.forEach(p => p.reset());
      power = false; state = 'off'; clock = 0; powerT = 0; paintIn = noiseIn = 0; dipIn = 9; dip = 0; stuck = 0; lipShown = false; nagged = null;
      lead.progress = tech.progress = 0;
      for (const m of lampMats) m.color.set(0x3a0806);
      for (const [id, world] of found) world.visible = !has(id);
      if (done) {
        cover.finish(); pulls.forEach(p => p.finish());
        power = true; for (const m of lampMats) m.color.set(0x38ff6a);   // the checkpoint comes after the power: lights, lamps, monitors, cameras
        powerT = STROBE; state = 'done'; lead.progress = tech.progress = 1;
        ctx.tutorial(null); shake.trauma = 0; ripples.clear();
        player.set(0, 1.8, 0);
      } else player.set(0, 6.6, 0);
      ctx.status('bct_listening');
      ctx.objective(done ? 'obj_room' : 'obj_power');
      ctx.compass.set(BLAST);
      paintedFor = ''; repaint();
      chase.reset(); chase.subscribe(); cctv.reset(); cctv.setPower(done);
      out = -1; doorPivot.rotation.y = 0; bolts.forEach(b => { b.position.x = -1.4; }); doorDust.clear();
      setDoor(false); doorK = 0; knock = 0; wheel.reset();
      for (const h of Object.values(horns)) { h.blare = h.broken = false; h.shell.material = brassM; h.body.rotation.z = 0; h.body.position.y = 0; }
      if (!done) ctx.location('loc_sec', 4);
      if (at === 'chase') { chase.resume(); wheel.set(chase.loop.wheel); }
      else if (done) chase.soon();
      else if (!at) { chase.newRun(); ctx.checkpoint('security'); }
    },
    chase, cctv,
    zoomMore: () => cctv.aim()?.fit ?? 0,
    fear: sec => cctv.fear(sec),
    zoomAim: () => cctv.aim(),
    // the how-to-play card for the cameras: power is back and the Wailer has not come yet
    cardReady: () => power && powerT > STROBE + 0.5 && chase.state === 'idle',
    // testing only (F8): read the tape, then end the chase, then skip the door
    // what to say if she has not moved on for a while (main.js shows it)
    // a how-to-play card may show only while nothing can reach her: before it arrives, or with her in the camera room
    danger: () => chase.state === 'lunge' || (chase.state === 'play' && !chase.calm()),
    lureReady: () => chase.lureReady(),
    hint() {   // what to say if she has not moved on for a while
      if (out >= 0 || chase.state !== 'play' || ctx.keypad.isOpen) return null;
      const p = chase.loop.phase;
      if (p === 'watch') return ['lure', 'hint_lure'];
      if (p === 'lure') return chase.loop.code ? (chase.loop.wheel < 1 ? ['wheel', 'hint_wheel'] : null) : ['keypad', 'hint_keypad'];
      return null;
    },
    debugSkip() {
      if (out >= 0) return ctx.goto('exit');
      if (state === 'done') return chase.skip();
      if (!power) return;
      lead.progress = tech.progress = 1; endTape();
    },
    update(dt) {
      repaint();
      updateLights(dt);
      updateTape(dt);
      updateHint(dt);
      chase.update(dt);
      cctv.update(dt);
      updateRoom(dt);
      const cur = ctx.interact.current;
      ctx.hands.set(cur?.drag ? 'pull' : cur ? 'reach' : ctx.keypad.isOpen ? 'keypad' : 'idle');
      updateOut(dt);
      dust.position.set(Math.sin(ctx.time * 0.11) * 0.2, Math.sin(ctx.time * 0.3) * 0.05, Math.sin(ctx.time * 0.07) * 0.2);
    },
  };
}
