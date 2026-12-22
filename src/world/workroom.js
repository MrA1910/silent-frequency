// Julian's work room (§19 step 12): his laptop wired into a 1978 patch panel. Mom's voicemail plays on it,
// that opens the hospital memory, and his keycard opens the Security Wing door.
// The room runs from z = 0 (the dormitory door) to z = -11 (the Security Wing door); x = -4..4. Desk left, whiteboard right.
import * as THREE from 'three';
import { COLORS, softDotTexture } from '../fx.js';
import { settings } from '../settings.js';
import { t } from '../i18n.js';
import { ACT1, surface, rbox, Batch, lightCone, glow, card, wrap, FONT } from '../look.js';
import { chalkArrow, lamp } from '../systems/guide.js';
import { openNote } from '../ui/notes.js';
import { img } from '../assets.js';

const W = 4, END = -11, H = 3, DESK_X = -3.45, DESK_Z = -5.2, TOP = 0.79;
// [time, caption] of the voicemail; at PLAY_END the memory takes over
const LINES = [[1, 'vm_1'], [5, 'vm_2'], [8.5, 'vm_3'], [13, 'vm_4'], [17, 'vm_5']], PLAY_END = 21.5;

export function buildWorkroom(ctx) {
  const { player, ripples, shake } = ctx;
  const group = new THREE.Group(), colliders = [];
  const box = (x0, z0, x1, z1, y0 = 0, y1 = H) => colliders.push(new THREE.Box3(new THREE.Vector3(x0, y0, z0), new THREE.Vector3(x1, y1, z1)));
  let seed = 12;
  const R = (a, b) => a + (b - a) * ((seed = seed * 16807 % 2147483647) / 2147483647);

  const concrete = surface('concrete', { color: 0x8f969a });
  const trim = surface('concrete', { color: 0x5f676c });
  const floor = surface('floor', { color: 0x4f5450 });
  const rust = surface('rust', { metalness: 0.45, color: 0x9c8577 });
  const dark = surface('metal', { color: 0x1c1f22, roughness: 0.9 });
  const olive = surface('metal', { color: 0x59604f, metalness: 0.5, roughness: 0.62 });
  const beige = surface('metal', { color: 0x8c8670, metalness: 0.2, roughness: 0.6 });
  const paperish = surface('concrete', { color: 0xb3ad9b });
  const can = surface('metal', { color: 0x4f8f63, metalness: 0.7, roughness: 0.35 });
  const cyl = (r0, r1, h, seg = 10) => new THREE.CylinderGeometry(r0, r1, h, seg);
  const mesh = (geo, mat, x, y, z, parent = group) => { const m = new THREE.Mesh(geo, mat); m.position.set(x, y, z); parent.add(m); return m; };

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
  for (const [z, face] of [[0, -1], [END, 1]]) {
    part(1.2, 2.1, 0.1, 0, 1.05, z + face * 0.04, rust);
    for (const s of [-1, 1]) part(0.12, 2.25, 0.16, s * 0.68, 1.125, z + face * 0.06, dark);
    part(1.48, 0.14, 0.16, 0, 2.25, z + face * 0.06, dark, { ao: 0 });
    b.add(cyl(0.03, 0.03, 0.2), dark, 0.42, 1.05, z + face * 0.12, { rz: Math.PI / 2, ao: 0 });
  }
  for (const z of [-3, -8]) {
    for (const s of [-1, 1]) part(0.22, H, 0.45, s * (W - 0.09), H / 2, z, trim);
    part(W * 2, 0.25, 0.4, 0, H - 0.12, z, trim, { ao: 0 });
  }
  b.add(cyl(0.07, 0.07, -END), rust, 3.3, H - 0.35, END / 2, { rx: Math.PI / 2, ao: 0 });
  // card reader beside the far door
  part(0.16, 0.26, 0.07, 1.05, 1.25, END + 0.04, dark, { ao: 0 });

  // the desk, a chair pushed back, shelves of binders
  part(0.95, 0.06, 2.3, DESK_X, TOP - 0.03, DESK_Z, rust, { ao: 0 });
  for (const dz of [-1.07, 1.07]) part(0.85, TOP - 0.06, 0.07, DESK_X, (TOP - 0.06) / 2, DESK_Z + dz, olive);
  box(-W, DESK_Z - 1.2, DESK_X + 0.5, DESK_Z + 1.2, 0, 0.9);
  part(0.45, 0.06, 0.45, -2.3, 0.46, DESK_Z + 1.25, dark, { ao: 0, ry: 0.7 });
  part(0.45, 0.5, 0.05, -2.15, 0.75, DESK_Z + 1.43, dark, { ao: 0, ry: 0.7 });
  b.add(cyl(0.03, 0.03, 0.44), dark, -2.3, 0.22, DESK_Z + 1.25, { ao: 0 });
  part(0.5, 1.9, 1.4, 3.72, 0.95, -9.5, olive); box(3.4, -10.3, W, -8.7);
  for (let i = 0; i < 18; i++) part(0.3, R(0.28, 0.34), 0.06, 3.42, [0.45, 1.05, 1.65][i % 3], -10.05 + Math.floor(i / 3) * 0.21, i % 4 ? beige : rust, { ao: 0, tint: R(0.6, 1) });
  // empty energy drinks, printouts
  for (const [x, z, y, down] of [[-3.2, -4.25, TOP], [-3.1, -4.35, TOP], [-3.6, -6.2, TOP], [-3.3, -6.15, TOP, 1], [-2.5, -4.4, 0, 1], [-2.8, -6.7, 0], [-1.9, -5.5, 0, 1]])
    b.add(cyl(0.028, 0.028, 0.135), can, x, y + (down ? 0.028 : 0.068), z, { ao: 0, rz: down ? Math.PI / 2 : 0, ry: R(0, 3), tint: R(0.6, 1) });
  for (let i = 0; i < 34; i++) part(0.21, 0.004, 0.29, R(-3.2, 1.2), 0.004 + i * 0.0002, R(-8.5, -2.5), paperish, { ao: 0, ry: R(0, 6), tint: R(0.55, 0.9) });
  part(0.22, 0.05, 0.3, -3.6, TOP + 0.025, -4.45, paperish, { ao: 0, ry: 0.2 });

  // the 1978 patch panel over the desk
  part(0.12, 0.9, 1.6, -W + 0.06, 1.75, DESK_Z, beige, { ao: 0 });
  for (let r = 0; r < 5; r++) for (let c = 0; c < 11; c++) b.add(cyl(0.016, 0.016, 0.03, 8), dark, -W + 0.125, 1.42 + r * 0.16, DESK_Z - 0.68 + c * 0.136, { rz: Math.PI / 2, ao: 0 });
  b.build(group);

  // cables: sagging from the panel to the laptop, and across the floor to the door
  const cableMats = [0x111315, 0x6b1512, 0x1d3a4f, 0x6b5a1a].map(color => new THREE.MeshStandardMaterial({ color, roughness: 0.55 }));
  const cable = (pts, i, r = 0.008) => mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts.map(p => new THREE.Vector3(...p))), 24, r, 5), cableMats[i % 4], 0, 0, 0);
  for (let i = 0; i < 9; i++) {
    const z = DESK_Z - 0.6 + i * 0.15;
    cable([[-3.88, R(1.45, 2.05), z], [-3.8, R(0.95, 1.15), (z + DESK_Z) / 2], [-3.69, TOP + 0.02, DESK_Z + R(-0.14, 0.14)]], i);
  }
  for (let i = 0; i < 5; i++) cable([[-3.6, TOP, DESK_Z - 1], [-2.9, 0.02, -6.6 - i * 0.1], [-1 + i * 0.3, 0.02, -8 - R(0, 1)], [1.05, 0.02, -10.6], [1.05, 1.1, END + 0.06]], i, 0.011);

  for (const s of [-1, 1]) {
    const low = glow(-END, 0.8, 0x000000, 0.75, false); low.rotation.set(-Math.PI / 2, 0, Math.PI / 2); low.position.set(s * (W - 0.1), 0.006, END / 2); group.add(low);
    const top = glow(-END, 1, 0x000000, 0.7, false); top.rotation.y = -s * Math.PI / 2; top.position.set(s * (W - 0.04), H, END / 2); group.add(top);
  }
  chalkArrow(group, -W + 0.02, 1.5, -1.5, Math.PI / 2);
  lamp(group, 1.2, 0.12, -10.4);

  /* ---------- lights: desk lamp, laptop, card reader ---------- */
  group.add(new THREE.HemisphereLight(0x6d84a8, 0x1c1712, 1.5));
  const deskLight = new THREE.PointLight(0xffc27a, 6, 8, 1.6); deskLight.position.set(-3.2, 1.55, DESK_Z + 0.7);
  const shade = mesh(new THREE.ConeGeometry(0.16, 0.16, 16, 1, true), new THREE.MeshStandardMaterial({ color: 0x2c3a30, roughness: 0.5, metalness: 0.5, side: THREE.DoubleSide }), -3.5, 1.3, DESK_Z + 0.82);
  shade.rotation.z = 0.5;
  mesh(cyl(0.012, 0.012, 0.52), dark, -3.62, 1.04, DESK_Z + 0.82);
  const cone = lightCone(0.6, 0.5, 0xffc27a, 0.07); cone.rotation.x = -Math.PI / 2; cone.position.set(-3.46, 1.26, DESK_Z + 0.82); group.add(cone);
  const screenLight = new THREE.PointLight(0x9fd0ff, 2.2, 3.5, 1.8); screenLight.position.set(-3.1, 1.1, DESK_Z);
  const readerLight = new THREE.PointLight(0xff2a20, 1.8, 6, 1.6); readerLight.position.set(1.05, 1.5, END + 0.5);
  const readerMat = new THREE.MeshBasicMaterial({ color: 0xff3a2a, fog: false });
  mesh(new THREE.SphereGeometry(0.02, 8, 6), readerMat, 1.05, 1.33, END + 0.09);
  group.add(deskLight, screenLight, readerLight);

  /* ---------- the laptop ---------- */
  const laptop = new THREE.Group(); laptop.position.set(-3.45, TOP, DESK_Z); laptop.rotation.y = Math.PI / 2; group.add(laptop);   // local +z = into the room
  const shell = new THREE.MeshStandardMaterial({ color: 0x565c62, metalness: 0.6, roughness: 0.4 });
  mesh(rbox(0.42, 0.018, 0.29, 0.006), shell, 0, 0.009, 0, laptop);
  mesh(rbox(0.36, 0.004, 0.15, 0.002), new THREE.MeshStandardMaterial({ color: 0x0d0f11, roughness: 0.7 }), 0, 0.019, -0.04, laptop);
  const lid = new THREE.Group(); lid.position.set(0, 0.018, -0.145); lid.rotation.x = -0.28; laptop.add(lid);
  mesh(rbox(0.42, 0.28, 0.012, 0.005), shell, 0, 0.14, 0, lid);
  let clock = -1, paintIn = 0, next = 0, rippleIn = 0, camLook = 0;
  // the scripted scare (once per run), only while she looks at the laptop: the screen shows the webcam (camera-on flicker, 0.8 s of her alone,
  // then 0.4 s with a face behind her shoulder; 1.0 s and no flicker with Reduce flashing), then the normal screen. Phases are timed by camT.
  const CAM_ON = 0.25, CAM_CLEAN = 0.8, camFig = () => settings.reduceFlashing ? 1.0 : 0.4;
  let dbgHold = -1;   // testing only: freeze the webcam scare at this time
  let camT = -1, camFrame = 0, camPrint = -1, camBack = new THREE.Vector3(), camSpot = new THREE.Vector3();
  const blk = document.createElement('canvas'); blk.width = 4; blk.height = 3;
  function webcam(g, which) {   // which: 'on' (dark grain only), 'clean', 'figure'. Cover-fit the 4:3 picture, then the webcam look in code.
    const W = 512, Hh = 320;
    g.fillStyle = '#050806'; g.fillRect(0, 0, W, Hh);
    const jit = settings.reduceFlashing ? 1 : 3, jx = (Math.random() - 0.5) * jit, jy = (Math.random() - 0.5) * jit;
    if (which !== 'on') {
      const im = img(which === 'figure' ? 'webcam_figure' : 'webcam_clean');
      if (im) {   // a zoom of 1.3 centred between her and the figure, so both stay big enough to read on the small screen
        const sw = im.width / 1.3, sh = sw * Hh / W; g.filter = which === 'figure' ? 'brightness(1.8) contrast(1.15)' : 'brightness(1.3) contrast(1.1)';
        g.drawImage(im, im.width * 0.52 - sw / 2, (im.height - sh) / 2, sw, sh, jx - 2, jy - 2, W + 4, Hh + 4); g.filter = 'none';
      }
      if (!settings.reduceFlashing) for (let k = 0; k < 5; k++) {   // a few compression blocks: smeared, coarse squares
        const bw = 32 + Math.random() * 48, bh = 24 + Math.random() * 24, x = Math.random() * (W - bw), y = Math.random() * (Hh - bh);
        blk.getContext('2d').drawImage(g.canvas, x, y, bw, bh, 0, 0, 4, 3); g.imageSmoothingEnabled = false; g.drawImage(blk, 0, 0, 4, 3, x, y, bw, bh);
      }
      g.fillStyle = 'rgba(60,92,74,0.22)'; g.fillRect(0, 0, W, Hh);   // green-grey tint
    }
    for (let i = 0; i < 420; i++) { const v = Math.random() * 255 | 0; g.fillStyle = `rgba(${v},${v},${v},${which === 'on' ? 0.5 : 0.16})`; g.fillRect(Math.random() * W, Math.random() * Hh, 2, 2); }   // grain
    g.fillStyle = 'rgba(0,0,0,0.18)'; for (let y = 0; y < Hh; y += 4) g.fillRect(0, y, W, 1);
    g.imageSmoothingEnabled = true;
  }
  // a faint wet footprint (a bare foot, dark and glossy) on the floor where it stood
  let printIn = 0;
  const footprint = (() => {
    const c = document.createElement('canvas'); c.width = 64; c.height = 128; const g = c.getContext('2d'); g.filter = 'blur(1.5px)'; g.fillStyle = '#0a0d0f';
    g.beginPath(); g.ellipse(32, 84, 17, 32, 0, 0, 7); g.fill(); g.beginPath(); g.ellipse(32, 30, 14, 16, 0, 0, 7); g.fill();
    for (const [x, y, r] of [[15, 14, 4.5], [24, 8, 4.5], [34, 6, 4.5], [44, 10, 4.5], [50, 19, 4]]) { g.beginPath(); g.arc(x, y, r, 0, 7); g.fill(); }
    const tex = new THREE.CanvasTexture(c); tex.colorSpace = THREE.SRGBColorSpace;
    const m = new THREE.Mesh(new THREE.PlaneGeometry(0.15, 0.3).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ map: tex, transparent: true, opacity: 0, depthWrite: false, fog: false, polygonOffset: true, polygonOffsetFactor: -2 }));
    m.visible = false; m.renderOrder = 2; m.userData.noAO = true; group.add(m); return m;
  })();
  const screenArt = card(512, 320, g => {
    if (camT >= 0) return webcam(g, camT < CAM_ON ? 'on' : camT < CAM_ON + CAM_CLEAN ? 'clean' : 'figure');
    const p = clock < 0 ? 0 : Math.min(1, clock / PLAY_END);
    g.fillStyle = '#0a1118'; g.fillRect(0, 0, 512, 320);
    g.fillStyle = '#15222e'; g.fillRect(0, 0, 512, 54);
    g.textAlign = 'left'; g.fillStyle = '#cfe3f2'; g.font = '700 26px ' + FONT;
    g.fillText(t('vm_file'), 20, 37, 470);
    for (let i = 0; i < 80; i++) {   // the waveform: speech in clumps, the part already played lit up
      const u = i / 80, syl = Math.abs(Math.sin(i * 0.43) * Math.sin(i * 0.131 + 1));
      let h = 8 + syl * 150 * (0.55 + 0.45 * Math.sin(i * 1.7) ** 2);
      if (clock >= 0 && Math.abs(u - p) < 0.04) h *= 1.15 + 0.2 * Math.sin(clock * 9 + i);
      g.fillStyle = u < p ? '#7fd0ff' : '#3c5467';
      g.fillRect(18 + i * 6, 165 - h / 2, 4, h);
    }
    g.fillStyle = '#e8f4ff'; g.fillRect(17 + p * 476, 70, 2, 190);
    const s = Math.floor(Math.max(0, clock));
    g.font = '400 24px ' + FONT;
    g.fillText(`${clock < 0 ? '▶' : '❚❚'}   0:${String(s).padStart(2, '0')} / 0:${Math.floor(PLAY_END)}`, 20, 298);
  });
  mesh(new THREE.PlaneGeometry(0.39, 0.245), new THREE.MeshBasicMaterial({ map: screenArt.tex, color: 0xc8c8c8 }), 0, 0.142, 0.0075, lid);
  const screenGlow = glow(1.1, 0.8, 0x9fd0ff, 0.14); screenGlow.position.set(0, 0.17, 0.02); laptop.add(screenGlow);

  /* ---------- cassettes, whiteboard, notebook page, keycard ---------- */
  const tapeArt = card(512, 128, g => {
    g.fillStyle = '#14100d'; g.fillRect(0, 0, 512, 128);
    const dates = t('cassette_dates').split('\n');
    for (let i = 0; i < 6; i++) {
      const x = 4 + i * 85;
      g.fillStyle = '#e4dcc4'; g.fillRect(x, 6, 78, 116);
      g.fillStyle = i === 2 ? '#8a1014' : '#1b2a55'; g.textAlign = 'center';
      g.font = 'italic 700 19px ' + FONT;
      g.fillText(t('cassette_label'), x + 39, 40, 72); g.fillText('#' + (i + 1), x + 39, 72, 72);
      g.font = 'italic 16px ' + FONT; g.fillText(dates[i] || '', x + 39, 104, 72);
    }
  });
  const tapes = new THREE.Group(); tapes.position.set(-3.3, TOP, DESK_Z - 0.62); tapes.rotation.y = Math.PI / 2; group.add(tapes);
  mesh(rbox(0.6, 0.02, 0.15, 0.006), cableMats[0], 0, 0.01, 0, tapes);
  const labels = mesh(new THREE.PlaneGeometry(0.6, 0.15), new THREE.MeshBasicMaterial({ map: tapeArt.tex, color: 0x9a9a9a }), 0, 0.022, 0, tapes);
  labels.rotation.x = -Math.PI / 2;

  const boardArt = card(768, 448, g => {
    g.fillStyle = '#d9dcd6'; g.fillRect(0, 0, 768, 448);
    g.textAlign = 'left';
    g.fillStyle = '#16202c'; g.font = '700 92px ' + FONT; g.fillText(t('board_hz'), 46, 130, 680);
    g.strokeStyle = '#16202c'; g.lineWidth = 5; g.beginPath();
    for (let x = 0; x < 660; x += 4) g[x ? 'lineTo' : 'moveTo'](50 + x, 185 + Math.sin(x * 0.05) * 26);
    g.stroke();
    g.fillStyle = '#1b3f8a'; g.font = 'italic 700 48px ' + FONT; g.fillText(t('board_match'), 46, 300, 680);
    g.fillStyle = '#8a1014'; g.font = 'italic 700 58px ' + FONT; g.fillText(t('board_feel'), 46, 394, 680);
    g.strokeStyle = '#8a1014'; g.lineWidth = 4; g.beginPath(); g.moveTo(46, 418); g.lineTo(540, 410); g.stroke();
  });
  mesh(rbox(0.05, 1.3, 2.16, 0.015), dark, W - 0.03, 1.65, -5.2);
  const board = mesh(new THREE.PlaneGeometry(2.08, 1.22), new THREE.MeshBasicMaterial({ map: boardArt.tex, color: 0x777b7e }), W - 0.062, 1.65, -5.2);
  board.rotation.y = -Math.PI / 2;

  const pageArt = card(128, 176, g => {
    g.fillStyle = '#cfc6a8'; g.fillRect(0, 0, 128, 176);
    g.fillStyle = '#2b251d';
    for (let y = 28, i = 0; y < 160; y += 15, i++) g.fillRect(14, y, 58 + (i * 37) % 44, 3);
  });
  const page = mesh(new THREE.PlaneGeometry(0.18, 0.25), new THREE.MeshBasicMaterial({ map: pageArt.tex, color: 0x8d8d8d }), -3.28, TOP + 0.004, DESK_Z + 0.42);
  page.rotation.set(-Math.PI / 2, 0, 1.25);

  const cardArt = card(256, 160, g => {
    g.fillStyle = '#e9e6dc'; g.fillRect(0, 0, 256, 160);
    g.fillStyle = '#c46a14'; g.fillRect(0, 0, 256, 42);
    g.textAlign = 'left'; g.fillStyle = '#fff'; g.font = '700 22px ' + FONT; g.fillText(t('keycard_company'), 12, 30, 232);
    g.fillStyle = '#8d8a84'; g.fillRect(14, 58, 66, 84);
    g.fillStyle = '#17130f'; g.font = '700 24px ' + FONT; wrap(g, t('keycard_name'), 94, 82, 150, 28);
    g.font = '400 19px ' + FONT; g.fillText(t('keycard_access'), 94, 138, 150);
  });
  const cardModel = () => new THREE.Mesh(new THREE.PlaneGeometry(0.135, 0.084), new THREE.MeshBasicMaterial({ map: cardArt.tex, color: 0xb0b0b0, side: THREE.DoubleSide }));
  const keycard = cardModel(); keycard.position.set(-3.13, TOP + 0.006, DESK_Z + 0.16); keycard.rotation.set(-Math.PI / 2, 0, 1.75); group.add(keycard);

  const has = id => ctx.inventory.has(id);
  const seen = () => ctx.found.has('voicemail');
  ctx.addViewer('keycard', cardModel, 'keycard_thought', () => cardArt.paint());
  function objective() { ctx.objective(!seen() ? 'obj_work' : has('keycard') ? 'obj_work_door' : 'obj_work_card'); }

  function play() {
    clock = 0; next = 0; rippleIn = 0;
    ctx.hands.play('press', 0.8); ctx.tutorial(null);
  }
  function stopped() {
    clock = -1; ctx.caption(null); screenArt.paint();
    if (!seen()) ctx.transition(() => ctx.visit('hospital'));
  }

  const at = (x, y, z) => new THREE.Vector3(x, y, z);
  const interactables = [
    { pos: at(-3.45, TOP + 0.16, DESK_Z), radius: 2.5, cone: 16, icon: 'hand', promptKey: 'p_laptop', enabled: () => clock < 0, use: play },
    { pos: keycard.position, radius: 2.4, cone: 11, icon: 'eye', promptKey: 'p_keycard', enabled: () => seen() && clock < 0 && keycard.visible && !has('keycard'),
      use() {
        keycard.visible = false; cardArt.paint();
        ctx.inspect.open(cardModel(), {
          titleKey: 'item_keycard', details: [{ normal: new THREE.Vector3(0, 0, 1), captionKey: 'keycard_thought' }],
          onKeep() { ctx.inventory.add('keycard'); ctx.found.add('keycard'); objective(); }, onBack() { keycard.visible = true; },
        });
      } },
    { pos: page.position, radius: 2.4, cone: 11, icon: 'eye', promptKey: 'p_julianpage',
      use() { ctx.hands.play('reach', 0.6); ctx.found.add('julianpage'); openNote('julianpage_body', () => ctx.say('julianpage_thought', 5), 'julianpage_title'); } },
    { pos: at(-3.3, TOP + 0.03, DESK_Z - 0.62), radius: 2.4, cone: 13, icon: 'eye', promptKey: 'p_cassettes',
      use() { ctx.found.add('cassettes'); ctx.hands.play('reach', 0.6); ctx.say('cassettes_thought', 5); } },
    { pos: board.position, radius: 3, icon: 'eye', promptKey: 'p_board',
      use() { ctx.found.add('whiteboard'); ctx.say('board_thought', 5); } },
    { pos: at(0.3, 1.3, END + 0.15), radius: 2.7, icon: 'hand', promptKey: 'p_work_door',
      use() {
        if (!seen()) return ctx.say('work_laptop_first', 4);
        if (!has('keycard')) return ctx.say('work_locked', 4);
        readerMat.color.set(0x38ff6a); readerLight.color.set(0x38ff6a);
        ctx.hands.play('press', 0.8);
        ripples.emit({ pos: at(1.05, 1.3, END), color: COLORS.cyan, strength: 0.6 });
        ctx.goto('security');
      } },
  ];

  const soft = softDotTexture();
  const dustN = 180, dustPos = new Float32Array(dustN * 3);
  for (let i = 0; i < dustN; i++) dustPos.set([R(-W, W), R(0.1, H), R(END, 0)], i * 3);
  const dustGeo = new THREE.BufferGeometry(); dustGeo.setAttribute('position', new THREE.BufferAttribute(dustPos, 3));
  group.add(new THREE.Points(dustGeo, new THREE.PointsMaterial({ map: soft, size: 0.022, opacity: 0.4, color: 0xb9b0a0, transparent: true, depthWrite: false })));

  let paintedFor = '';
  function repaint() {
    if (paintedFor === settings.lang) return;
    paintedFor = settings.lang;
    for (const a of [screenArt, tapeArt, boardArt, pageArt, cardArt]) a.paint();
  }
  const fwd = new THREE.Vector3(), to = new THREE.Vector3();
  const doorPos = at(0, 0, END), deskPos = at(DESK_X, 0, DESK_Z);

  return {
    group, colliders, interactables, envIntensity: 0.25,
    fog: new THREE.FogExp2(ACT1.fog, 0.055),
    get clock() { return clock; },
    hint() {
      if (clock >= 0) return null;
      if (!seen()) return ['laptop', 'hint_work_laptop'];
      return has('keycard') ? ['workdoor', 'hint_work_door'] : ['keycard', 'hint_work_card'];
    },
    setQuality(high) { dustGeo.setDrawRange(0, high ? dustN : 60); repaint(); },
    onEnter(id) {
      clock = -1; camT = -1; camPrint = -1; camLook = 0; footprint.visible = false; printIn = 0;
      keycard.visible = !has('keycard');
      readerMat.color.set(0xff3a2a); readerLight.color.set(0xff2a20);
      paintedFor = ''; repaint();
      player.set(0, -1.2, 0);
      ctx.status('bct_listening');
      objective();
      if (!id) { ctx.location('loc_work', 4); ctx.checkpoint('workroom'); }
    },
    onReturn() {   // hard cut from the memory back to the desk
      ctx.found.add('voicemail'); ctx.checkpoint('workroom');
      objective(); ctx.say('work_after_thought', 6);
    },
    ...(ctx.debug ? { camT: () => camT, hold: v => { dbgHold = v; } } : {}),   // testing: where the webcam scare is
    debugSkip() {
      clock = -1; ctx.caption(null); ctx.found.add('voicemail'); ctx.inventory.add('keycard'); ctx.found.add('keycard');
      keycard.visible = false; objective();
    },
    update(dt) {
      repaint();
      ctx.compass.set(seen() && has('keycard') ? doorPos : deskPos, 2);
      deskLight.intensity = 6 * (settings.reduceFlashing ? 0.95 + 0.05 * Math.sin(ctx.time * 1.4) : Math.sin(ctx.time * 7) + Math.sin(ctx.time * 19) > 1.65 ? 0.6 : 1);
      if (camT >= 0) {   // the webcam picture, redrawn at about 8 frames a second
        ctx.scareView = true; camT = dbgHold >= 0 ? dbgHold : camT + dt; camFrame -= dt;
        if (camT >= CAM_ON + CAM_CLEAN + camFig()) { camT = -1; screenArt.paint(); camPrint = 3; }
        else if (camFrame <= 0) { camFrame = 0.125; screenArt.paint(); }
      } else if (camPrint >= 0) {   // 3 s after it: if she turns around there is nothing, only a wet footprint where it stood
        camPrint -= dt;
        if (camPrint < 0) camPrint = -1;
        else if (player.forward(fwd).dot(to.subVectors(laptop.position, player.camera.position).setY(0).normalize()) < -0.2 && ctx.once('webcamprint')) { footprint.position.copy(camSpot); footprint.visible = true; printIn = 0; camPrint = -1; }
      } else if (clock < 0 && !seen() && !ctx.inspect.isOpen && !ctx.journal.isOpen) {   // she has been looking at the screen from close by
        const near = player.camera.position.distanceTo(laptop.position) > 0.9 && player.camera.position.distanceTo(laptop.position) < 2.6 && player.forward(fwd).dot(to.subVectors(laptop.position, player.camera.position).normalize()) > 0.906;   // looking at the screen: within 25° of the middle of the view
        camLook = near ? camLook + dt : 0;
        if (camLook > 1.6 && ctx.once('webcam')) {
          camT = 0; camFrame = 0; screenArt.paint(); shake.add(0.06);
          camBack.set(player.pos.x - laptop.position.x, 0, player.pos.z - laptop.position.z).normalize();   // behind her = away from the laptop
          camSpot.set(player.pos.x + camBack.x * 1.1 - camBack.z * 0.35, 0.012, player.pos.z + camBack.z * 1.1 + camBack.x * 0.35); footprint.rotation.y = Math.atan2(camBack.x, camBack.z);
        }
      }
      if (footprint.visible) { printIn = Math.min(1, printIn + dt / 1.5); footprint.material.opacity = 0.7 * printIn; }
      if (clock < 0 || ctx.inspect.isOpen) return;
      clock += dt;
      if (next < LINES.length && clock >= LINES[next][0]) ctx.caption(LINES[next++][1]);
      if ((rippleIn -= dt) <= 0 && clock > 1) {   // her voice, as the BCT feels it
        rippleIn = 0.55;
        ripples.emit({ pos: laptop.position.clone(), color: COLORS.cyan, strength: 0.25 + 0.2 * Math.abs(Math.sin(clock * 2.3)), life: 0.8 });
      }
      if (clock >= PLAY_END) return stopped();
      paintIn -= dt;
      player.camera.getWorldDirection(fwd);
      if (paintIn <= 0 && fwd.dot(to.subVectors(laptop.position, player.camera.position).normalize()) > 0.3) { paintIn = 0.05; screenArt.paint(); }
    },
  };
}
