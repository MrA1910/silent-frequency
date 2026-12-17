// Flashback: Mom's hospital room, from the chair beside her bed (Maya is 23). Julian records Mom's voice at the foot of the bed.
// Maya holds Mom's hand: her own overlay arm (area.hands), kept still in the world while she looks around a little.
// Entered with ctx.visit('hospital'); ends with a hard cut back (ctx.leave()), or hold E to skip.
import * as THREE from 'three';
import { rbox, Batch, glow, lightCone } from '../look.js';
import { softDotTexture } from '../fx.js';
import { img } from '../assets.js';
import { canvasTexture, trace } from './flashback.js';

const END = 30, SKIP = 1.5, SIGN = [16.5, 26];
// [time, caption, signed by Mom?]; null clears
const LINES = [[2.5, 'hosp_1'], [9, 'hosp_2', true], [14, null], [SIGN[0], 'hosp_3', true], [SIGN[1], null]];
// Positions are in pixels of the concept sheets (tools/crop-concepts.js), mapped onto a plane in front of Maya.
const METRE = 1.6 / 1000, DIST = -1.5, EYE = 1.2, CENTRE = [1350, 720];
const toWorld = (x, y) => [(x - CENTRE[0]) * METRE, EYE - (y - CENTRE[1]) * METRE];
const L = { x0: 95, x1: 1520, y0: 215, y1: 1449 }, Rt = { ...L, x0: 1520, x1: 2576 };
// her raised hand, above the cuff, and the wrist it turns on
const HAND = [[998, 728], [1008, 690], [1022, 640], [1045, 590], [1062, 545], [1088, 518], [1108, 519], [1137, 528], [1138, 558], [1124, 594], [1124, 612], [1140, 616], [1163, 618], [1162, 646], [1133, 680], [1106, 704], [1082, 735], [1056, 760], [1022, 752]];
const WRIST = [1032, 748];

// The left tile with the raised hand painted out (cloth from beside it), and the hand on its own.
function split() {
  const source = img('mom_hospital_l'), k = source.width / (L.x1 - L.x0), map = (x, y) => [(x - L.x0) * k, (y - L.y0) * k];
  const layer = draw => {
    const c = document.createElement('canvas'); c.width = source.width; c.height = source.height;
    draw(c.getContext('2d')); return c;
  };
  const patch = layer(p => {
    p.filter = 'blur(4px)'; p.lineWidth = 16 * k; p.fillStyle = p.strokeStyle = '#000';
    trace(p, HAND, map); p.fill(); p.stroke();
    p.filter = 'none'; p.globalCompositeOperation = 'source-in';
    p.drawImage(source, -150 * k, -25 * k);
  });
  const body = layer(g => { g.drawImage(source, 0, 0); g.drawImage(patch, 0, 0); });
  const xs = HAND.map(p => p[0]), ys = HAND.map(p => p[1]);
  const x0 = Math.min(...xs), y0 = Math.min(...ys), w = Math.max(...xs) - x0, h = Math.max(...ys) - y0;
  const c = document.createElement('canvas'); c.width = w * k; c.height = h * k;
  const g = c.getContext('2d');
  g.filter = 'blur(1.5px)'; trace(g, HAND, (x, y) => [(x - x0) * k, (y - y0) * k]); g.fill();
  g.filter = 'none'; g.globalCompositeOperation = 'source-in';
  g.drawImage(source, -(x0 - L.x0) * k, -(y0 - L.y0) * k);
  return { body: canvasTexture(body), hand: canvasTexture(c), x0, y0, w, h };
}

export function buildHospital(ctx) {
  const { player, hands } = ctx;
  const group = new THREE.Group();
  const std = (color, roughness = 0.85, extra = {}) => new THREE.MeshStandardMaterial({ color, roughness, vertexColors: true, ...extra });
  const wall = std(0x8fa0a8, 0.95), floor = std(0x4f5c63, 0.6), steel = std(0xa9b3b8, 0.35, { metalness: 0.6 }), curtain = std(0x6f868c, 0.95), dark = std(0x1b2226, 0.7);
  const b = new Batch();
  const add = (w_, h, d, mat, x, y, z, o = {}) => b.add(rbox(w_, h, d, 0.02), mat, x, y, z, { ao: 0, tint: 1, ...o });
  add(7, 0.1, 6, floor, 0, -0.05, -1);
  add(7, 3, 0.1, wall, 0, 1.5, -2.6, { ao: 0.6 });
  add(0.1, 3, 6, wall, -3, 1.5, -1, { ao: 0.6 }); add(0.1, 3, 6, wall, 3, 1.5, -1, { ao: 0.6 });
  add(7, 0.1, 6, wall, 0, 2.95, -1);
  for (let i = 0; i < 7; i++) add(0.16, 2.3, 0.1, curtain, -2.75 + i * 0.13, 1.35, -2.45, { tint: i % 2 ? 0.8 : 1 });   // drawn-back curtain
  for (let i = 0; i < 9; i++) add(1.3, 0.035, 0.03, steel, 1.15, 1.55 + i * 0.1, -2.5);   // blinds
  add(0.6, 0.42, 0.14, dark, -0.55, 2.25, -2.48);   // monitor over the bed
  b.add(new THREE.CylinderGeometry(0.012, 0.012, 1.9, 8), steel, -1.75, 1.45, -2.2, { ao: 0 });   // drip stand
  b.add(new THREE.CylinderGeometry(0.075, 0.075, 0.24, 12), std(0xcfe0e6, 0.2), -1.66, 2.2, -2.2, { ao: 0, tint: 1 });
  b.build(group);

  // grey rain light in the window, and nothing else that is warm
  const pane = new THREE.Mesh(new THREE.PlaneGeometry(1.3, 1), new THREE.MeshBasicMaterial({ color: 0x93abbb, fog: false }));
  pane.position.set(1.15, 1.98, -2.54); group.add(pane);
  const halo = glow(2.8, 2.2, 0x9fbdd0, 0.22); halo.position.set(1.15, 1.95, -2.4); group.add(halo);
  const beam = lightCone(2.6, 1.2, 0xa9c6d8, 0.05); beam.position.set(1.15, 2.1, -2.45); beam.rotation.set(-0.55, Math.PI, 0); group.add(beam);
  const window_ = new THREE.PointLight(0xa9c6d8, 4, 8, 1.6); window_.position.set(1.1, 2, -2);
  group.add(new THREE.HemisphereLight(0xb7c8d4, 0x252d33, 1.3), window_);
  // the heart monitor: a green trace, drawn once and swept by moving its texture
  const ecgC = document.createElement('canvas'); ecgC.width = 256; ecgC.height = 128;
  const eg = ecgC.getContext('2d');
  eg.strokeStyle = '#7fe0b0'; eg.lineWidth = 3; eg.beginPath();
  [[0, 72], [70, 72], [84, 60], [96, 72], [112, 72], [122, 20], [134, 108], [146, 72], [186, 72], [204, 52], [222, 72], [256, 72]].forEach(([x, y], i) => eg[i ? 'lineTo' : 'moveTo'](x, y));
  eg.stroke();
  const ecg = canvasTexture(ecgC); ecg.wrapS = THREE.RepeatWrapping;
  const trace_ = new THREE.Mesh(new THREE.PlaneGeometry(0.52, 0.32), new THREE.MeshBasicMaterial({ map: ecg, transparent: true, fog: false }));
  trace_.position.set(-0.55, 2.25, -2.405); group.add(trace_);

  const motes = new THREE.BufferGeometry(), mp = new Float32Array(160 * 3);
  for (let i = 0; i < 160; i++) mp.set([(Math.random() - 0.5) * 4, Math.random() * 2.6, -2.3 + Math.random() * 2], i * 3);
  motes.setAttribute('position', new THREE.BufferAttribute(mp, 3));
  const dust = new THREE.Points(motes, new THREE.PointsMaterial({ map: softDotTexture(), size: 0.02, color: 0xbcd0dc, transparent: true, opacity: 0.45, depthWrite: false }));
  group.add(dust);

  /* ---------- the cut-outs: Julian behind the foot of the bed, Mom and the bed, her signing hand on top ---------- */
  const COLD = new THREE.Color(0x8496a3);
  const layer = (map, x, y, w, h, order, z, parent = group) => {
    const d = (DIST + z) / DIST, [wx, wy] = toWorld(x + w / 2, y + h / 2);   // nearer layers shrink, so they line up from her eyes
    const m = new THREE.Mesh(new THREE.PlaneGeometry(w * METRE * d, h * METRE * d),
      new THREE.MeshBasicMaterial({ map, color: COLD, transparent: true, depthWrite: false, fog: false }));
    m.position.set(wx * d, EYE + (wy - EYE) * d, DIST + z); m.renderOrder = order; m.userData.noAO = true; parent.add(m);
    return m;
  };
  const still = name => { const t = new THREE.Texture(img(name)); t.colorSpace = THREE.SRGBColorSpace; t.needsUpdate = true; return t; };
  const jh = 1500, jw = jh * 745 / 2055;
  const julian = layer(still('julian_hospital'), 2010, 190, jw, jh, 1, -0.06);
  const rec = glow(0.035, 0.035, 0xff3030, 0.9); rec.position.set(...toWorld(2010 + jw * 0.21, 190 + jh * 0.15), DIST - 0.05); rec.renderOrder = 2; group.add(rec);
  const art = split();
  layer(art.body, L.x0, L.y0, L.x1 - L.x0, L.y1 - L.y0, 3, 0);
  layer(still('mom_hospital_r'), Rt.x0, Rt.y0, Rt.x1 - Rt.x0, Rt.y1 - Rt.y0, 3, 0);
  const wrist = new THREE.Group(); group.add(wrist);
  const [px, py] = toWorld(...WRIST);
  const hand = layer(art.hand, art.x0, art.y0, art.w, art.h, 4, 0.004, wrist);
  wrist.position.set(px, py, 0); hand.position.x -= px; hand.position.y -= py;

  const skip = document.getElementById('skip'), skipBar = skip.querySelector('.bar');
  const subs = document.getElementById('subs');
  // at this angle the arm mesh is seen from inside in places: without back faces the bed shows through it
  const sides = side => hands.rigs?.r.obj.traverse(o => { if (o.material) { o.material.side = side; o.material.needsUpdate = true; } });
  let clock = 0, held = 0, next = 0, sign = 0, fov = 60;
  return {
    group, colliders: [], interactables: [], memory: true, hands: true,
    fog: new THREE.FogExp2(0x131c23, 0.03), envIntensity: 0.1,
    grade: { shadow: [0.0, 0.016, 0.036], high: [0.9, 0.97, 1.06], crush: 0.01 },
    dreamTint: [0.015, 0.04, 0.075],
    onEnter() {
      clock = 0; held = 0; next = 0; sign = 0;
      player.set(0, 0, 0, 0);
      Object.assign(player, { height: EYE, eye: EYE, frozen: true, lookLimit: { yaw0: 0, yaw: 0.1, pitch: 0.07 } });
      // right hand laid over Mom's on the blanket, left arm out of the memory (the BCT came later)
      hands.poses.holdMom = { l: [-0.6, -1.2, -0.3, 0, 0, 0, 0.5, 0.5], r: [0.055, -0.112, -0.5, 0.25, 0.7, -0.3, 0.6, 0.55] };
      hands.reset(); hands.set('holdMom');
      Object.assign(hands.now, { l: [...hands.poses.holdMom.l], r: [...hands.poses.holdMom.r] });
      fov = hands.camera.fov; hands.camera.fov = 70; hands.camera.updateProjectionMatrix();
      subs.style.bottom = '2.5%';
      hands.scene.environmentIntensity = 1.8;   // no torch in a memory: without this her sleeve is a black hole
      sides(THREE.DoubleSide);
      skip.classList.remove('hidden'); skipBar.style.width = '0';
    },
    onLeave() {
      skip.classList.add('hidden'); subs.style.bottom = '';
      hands.reset(); hands.root.rotation.set(0, 0, 0); hands.scene.environmentIntensity = 0.5; sides(THREE.FrontSide);
      hands.camera.fov = fov; hands.camera.updateProjectionMatrix();
    },
    debugSkip() { ctx.leave(); },   // F8
    update(dt) {
      clock += dt;
      held = ctx.keys.KeyE ? held + dt : 0;
      skipBar.style.width = Math.min(100, held / SKIP * 100) + '%';
      if (clock >= END || held >= SKIP) return ctx.leave();
      if (next < LINES.length && clock >= LINES[next][0]) {
        const [, key, signed] = LINES[next++];
        ctx.caption(key, signed && { name: 'name_mom' });
      }
      hands.root.rotation.set(-player.pitch, -player.yaw, 0);
      // she signs slowly: the hand turns on its wrist and lifts a little
      const signing = (clock > 9 && clock < 14) || (clock > SIGN[0] && clock < SIGN[1]);
      sign += ((signing ? 1 : 0) - sign) * Math.min(1, dt * 3);
      wrist.rotation.z = sign * (Math.sin(clock * 2.3) * 0.2 + Math.sin(clock * 3.7) * 0.07);
      wrist.position.x = px + sign * Math.sin(clock * 1.7) * 0.022;
      wrist.position.y = py + sign * (0.012 + Math.sin(clock * 2.9) * 0.016);
      julian.position.y += Math.cos(clock * 0.7) * dt * 0.004;
      rec.material.opacity = 0.65 + 0.25 * Math.sin(clock * 1.6);
      ecg.offset.x = clock * 0.45;
      dust.position.y = Math.sin(clock * 0.25) * 0.06;
    },
  };
}
