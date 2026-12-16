// Prologue "Rain on Concrete": intro cards, car interior, exterior path, crowbar in the trunk, chained service door.
import * as THREE from 'three';
import { COLORS, makeWater, Rain, WindshieldRain, softDotTexture } from '../fx.js';
import { withRepeat, rand } from '../textures.js';
import { settings } from '../settings.js';
import { ACT1, surface, rbox, Batch, jitter, treeGeometry, skyDome, lightCone, glow, card, FONT } from '../look.js';
import { t } from '../i18n.js';
import { img } from '../assets.js';
import { makeSlider, makeJerk } from '../systems/drag.js';
import { footprints, lamp } from '../systems/guide.js';
import { buildShed, SHED } from './shed.js';

const CAR_Z = 8, DOOR_Z = -24, BASE_HEMI = 1.7, BASE_MOON = 2.4;
const CAR_YAW = -Math.PI / 4;   // parked at an angle, so the driver's side window looks at the building
const R = (a, b) => a + (b - a) * rand();
const nearShed = (x, z, m) => x > SHED.x0 - m && x < SHED.x1 + m * 0.2 && z > SHED.z0 - m * 0.5 && z < SHED.z1 + m * 0.5;

// A head from a concept crop, cut as a soft oval. (cx, cy, rx, ry) = the head inside the picture, 0..1.
function head(name, [cx, cy, rx, ry]) {
  const source = img(name), w = rx * 2 * source.width, h = ry * 2 * source.height;
  const c = document.createElement('canvas'); c.width = w; c.height = h;
  const g = c.getContext('2d');
  g.drawImage(source, (cx - rx) * source.width, (cy - ry) * source.height, w, h, 0, 0, w, h);
  g.globalCompositeOperation = 'destination-in';
  g.scale(w / 2, h / 2);
  const soft = g.createRadialGradient(1, 1, 0.62, 1, 1, 1);
  soft.addColorStop(0, '#000'); soft.addColorStop(1, 'rgba(0,0,0,0)');
  g.fillStyle = soft; g.fillRect(0, 0, 2, 2);
  return c;
}

// The family photo: painted bodies with the real faces, faded, stained, creased, with tape on two corners.
function photoTexture() {
  const c = document.createElement('canvas'); c.width = 640; c.height = 480;
  const g = c.getContext('2d');
  g.scale(2, 2);   // drawn in 320 x 240 units
  g.fillStyle = '#d8d0bc'; g.fillRect(8, 8, 304, 224);
  const sky = g.createLinearGradient(0, 20, 0, 200);
  sky.addColorStop(0, '#b9ae94'); sky.addColorStop(0.65, '#a89a7c'); sky.addColorStop(0.66, '#8d8a66'); sky.addColorStop(1, '#6f6c4e');
  g.fillStyle = sky; g.fillRect(20, 20, 280, 188);
  g.save(); g.beginPath(); g.rect(20, 20, 280, 188); g.clip();   // the figures stay inside the print
  const person = (x, top, h, shirt, face) => {
    g.filter = 'blur(0.7px)';
    g.fillStyle = '#a9846a'; g.fillRect(x - h * 0.065, top + h * 0.3, h * 0.13, h * 0.14);   // neck
    const cloth = g.createLinearGradient(x - h * 0.3, 0, x + h * 0.3, 0);
    cloth.addColorStop(0, '#332a22'); cloth.addColorStop(0.45, shirt); cloth.addColorStop(1, '#2b241e');
    g.fillStyle = cloth; g.beginPath(); g.moveTo(x - h * 0.27, top + h);
    g.bezierCurveTo(x - h * 0.3, top + h * 0.5, x - h * 0.2, top + h * 0.43, x - h * 0.06, top + h * 0.39);
    g.quadraticCurveTo(x, top + h * 0.45, x + h * 0.06, top + h * 0.39);
    g.bezierCurveTo(x + h * 0.2, top + h * 0.43, x + h * 0.3, top + h * 0.5, x + h * 0.27, top + h); g.fill();
    g.filter = 'sepia(0.4) saturate(0.9) brightness(1.15) blur(0.5px)';
    const fh = h * 0.5, fw = fh * face.width / face.height;
    g.drawImage(face, x - fw / 2, top - h * 0.07, fw, fh);
    g.filter = 'none';
  };
  person(162, 70, 150, '#7c4a42', head('mom_portrait', [0.5, 0.47, 0.42, 0.45]));
  person(92, 82, 144, '#56684f', head('maya_face', [0.56, 0.42, 0.37, 0.4]));
  person(232, 56, 164, '#46586a', head('julian_badge', [0.5, 0.42, 0.37, 0.41]));   // no glasses: a younger Julian
  g.restore();
  g.fillStyle = 'rgba(216,208,188,0.2)'; g.fillRect(20, 20, 280, 188);   // faded
  for (const [x, y, r] of [[284, 34, 30], [34, 196, 36], [190, 218, 14]]) {   // stains
    const s = g.createRadialGradient(x, y, r * 0.4, x, y, r);
    s.addColorStop(0, 'rgba(90,60,25,0.07)'); s.addColorStop(0.9, 'rgba(90,60,25,0.2)'); s.addColorStop(1, 'rgba(90,60,25,0)');
    g.fillStyle = s; g.beginPath(); g.arc(x, y, r, 0, 7); g.fill();
  }
  for (const [x0, y0, x1, y1] of [[8, 96, 130, 232], [232, 8, 312, 70]]) {   // creases where it was bent
    for (const [dx, style] of [[0, 'rgba(60,40,20,0.35)'], [1.2, 'rgba(255,248,225,0.55)']]) {
      g.strokeStyle = style; g.lineWidth = 1; g.beginPath(); g.moveTo(x0 + dx, y0); g.quadraticCurveTo((x0 + x1) / 2 + 6, (y0 + y1) / 2 - 6, x1 + dx, y1); g.stroke();
    }
  }
  g.fillStyle = 'rgba(235,225,180,0.75)';
  for (const [x, y, a] of [[18, 14, -0.7], [302, 14, 0.7]]) { g.save(); g.translate(x, y); g.rotate(a); g.fillRect(-34, -11, 68, 22); g.restore(); }
  const tex = new THREE.CanvasTexture(c); tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

// A slightly curled sheet: the sides lift and one corner is bent forward.
function bentPlane(w, h) {
  const geo = new THREE.PlaneGeometry(w, h, 10, 8), p = geo.attributes.position;
  for (let i = 0; i < p.count; i++) {
    const u = p.getX(i) / w * 2, v = p.getY(i) / h * 2;
    p.setZ(i, u * u * w * 0.04 + Math.max(0, u - v - 1.2) * w * 0.12);
  }
  return geo;
}


export function buildPrologue(ctx) {
  const { player, ripples, shake } = ctx;
  const group = new THREE.Group(), colliders = [];
  const wall = (x0, z0, x1, z1) => colliders.push(new THREE.Box3(new THREE.Vector3(x0, 0, z0), new THREE.Vector3(x1, 2, z1)));

  const concrete = surface('concrete', { color: 0xb4b8bc });
  const trim = surface('concrete', { color: 0x80868c });
  const rust = surface('rust', { metalness: 0.35, color: 0xb59c8c });
  const metal = surface('metal', { metalness: 0.65, color: 0xaab4bc });
  const paint = surface('metal', { color: 0x35526a, metalness: 0.55, roughness: 0.45 });   // wet car paint
  const dark = surface('metal', { color: 0x1c1f22, roughness: 0.9 });
  const rubber = surface('mud', { color: 0x3a3c40 });
  const cloth = surface('concrete', { color: 0x4a525a });
  const bark = surface('mud', { color: 0x9a8a78 });
  const stone = surface('concrete', { color: 0x777a78, roughness: 0.75 });
  const black = new THREE.MeshBasicMaterial({ color: 0x000000 });
  const cyl = (r0, r1, h, seg = 8) => new THREE.CylinderGeometry(r0, r1, h, seg);
  const tube = (points, r, seg = 24) => new THREE.TubeGeometry(
    new THREE.CatmullRomCurve3(points.map(p => new THREE.Vector3(...p))), seg, r, 6);
  const flat = (mesh, x, y, z, parent = group) => { mesh.rotation.x = -Math.PI / 2; mesh.position.set(x, y, z); parent.add(mesh); return mesh; };

  /* ---------- sky and two cold "moon" lights (low: contrast comes from the local lamps) ---------- */
  const fog = new THREE.FogExp2(ACT1.fog, 0.024), background = new THREE.Color(ACT1.fog);
  const HOR = new THREE.Color(0x4a5f7a), TOP = new THREE.Color(0x141b27), FLASH = new THREE.Color(0x8d9bb0);
  const sky = skyDome(HOR, TOP); group.add(sky);
  const hemi = new THREE.HemisphereLight(0x6d84a8, 0x1c1712, BASE_HEMI);
  const moon = new THREE.DirectionalLight(0x8fb0e0, BASE_MOON);   // from behind the building: rim light on edges
  moon.position.set(-6, 13, -40);   // low behind the building: long wet reflections down the path
  group.add(hemi, moon);

  /* ---------- ground, tracks, puddles ---------- */
  const groundGeo = new THREE.PlaneGeometry(60, 70, 1, 1);
  const ground = new THREE.Mesh(groundGeo, surface('mud', { color: 0xc4bdb2, vertexColors: false }));
  for (const k of ['map', 'normalMap', 'roughnessMap']) ground.material[k] = withRepeat(ground.material[k], 20, 23);
  flat(ground, 0, 0, -6).receiveShadow = true;

  const tread = document.createElement('canvas'); tread.width = 64; tread.height = 128;
  const tg = tread.getContext('2d');
  tg.fillStyle = 'rgba(0,0,0,.75)';
  for (let y = 0; y < 128; y += 16) { tg.beginPath(); tg.moveTo(6, y); tg.lineTo(32, y + 8); tg.lineTo(58, y); tg.lineTo(58, y + 6); tg.lineTo(32, y + 14); tg.lineTo(6, y + 6); tg.fill(); }
  tg.fillStyle = 'rgba(0,0,0,.35)'; tg.fillRect(2, 0, 60, 128);
  const treadTex = new THREE.CanvasTexture(tread); treadTex.wrapT = THREE.RepeatWrapping; treadTex.repeat.set(1, 32);
  const rutMat = new THREE.MeshStandardMaterial({ color: 0x0a0907, map: treadTex, transparent: true, roughness: 0.15, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -1 });

  const waterMat = makeWater(1);
  const puddles = [[-2.2, 3, 1.3], [1.8, -1, 1.6], [-1, -8, 2], [2.6, -13, 1.2], [-2.4, -17, 1.5], [0.8, -21, 1.3], [3, 6, 1], [-0.8, 4.5, 0.7], [0.9, -4.5, 0.6]];
  for (const [x, z, r] of puddles) {
    const geo = new THREE.CircleGeometry(r, 28), p = geo.attributes.position;
    for (let i = 1; i < p.count - 1; i++) { const k = R(0.7, 1.15); p.setXY(i, p.getX(i) * k, p.getY(i) * k); }
    p.setXY(p.count - 1, p.getX(1), p.getY(1));
    flat(new THREE.Mesh(geo, waterMat), x, 0.015, z);
  }
  const inPuddle = () => puddles.some(([x, z, r]) => Math.hypot(player.pos.x - x, player.pos.z - z) < r);

  /* ---------- rocks and fallen branches ---------- */
  const rocks = new THREE.InstancedMesh(jitter(new THREE.IcosahedronGeometry(0.14, 1), 0.07), stone, 260);
  rocks.geometry.setAttribute('color', new THREE.BufferAttribute(new Float32Array(rocks.geometry.attributes.position.count * 3).fill(1), 3));
  const o = new THREE.Object3D(), tint = new THREE.Color();
  for (let i = 0; i < rocks.count; i++) {
    const s = 0.25 + rand() ** 3 * 2.2, x = s > 1 ? (i % 2 ? 1 : -1) * R(3.2, 8) : R(-6, 6);
    o.position.set(x, 0.02 * s, R(DOOR_Z + 0.6, 14));
    if (nearShed(x, o.position.z, 0.5)) o.position.x = -x; o.rotation.set(rand() * 6, rand() * 6, rand() * 6);
    o.scale.set(s, s * R(0.4, 0.8), s * R(0.7, 1.3)); o.updateMatrix(); rocks.setMatrixAt(i, o.matrix);
    rocks.setColorAt(i, tint.setScalar(R(0.5, 1.1)));
  }
  rocks.receiveShadow = rocks.castShadow = true; group.add(rocks);
  const debris = new Batch();
  for (let i = 0; i < 26; i++) {
    const x = (i % 2 ? 1 : -1) * R(1.8, 6), z = R(DOOR_Z + 3, 10), a = R(0, 3.14), len = R(0.5, 1.4);
    if (nearShed(x, z, 1)) continue;
    debris.add(jitter(cyl(0.015, 0.045, len, 5), 0.02), bark, x, 0.05, z, { rz: Math.PI / 2, ry: a, ao: 0 });
    debris.add(cyl(0.008, 0.02, len * 0.5, 4), bark, x + 0.1, 0.07, z + 0.1, { rz: Math.PI / 2 - 0.3, ry: a + 0.8, ao: 0 });
  }
  debris.build(group);

  /* ---------- trees: three uneven shapes ---------- */
  const treeMat = new THREE.MeshLambertMaterial({ vertexColors: true, side: THREE.DoubleSide });
  const forests = [0, 1, 2].map(() => new THREE.InstancedMesh(treeGeometry(), treeMat, 48));
  for (const f of forests) {
    for (let i = 0; i < f.count; i++) {
      let x = (i % 2 ? 1 : -1) * R(5.8, 20); const z = R(-23, 22), s = R(0.75, 1.55);
      if (nearShed(x, z, 4)) x -= 9;
      o.position.set(x, 0, z); o.rotation.set((rand() - 0.5) * 0.09, rand() * 6, (rand() - 0.5) * 0.09);
      o.scale.set(s, s * R(0.85, 1.25), s); o.updateMatrix(); f.setMatrixAt(i, o.matrix);
      f.setColorAt(i, tint.setScalar(R(0.6, 1.1)));
    }
    group.add(f);
  }
  wall(-6, DOOR_Z, -4.6, SHED.z0); wall(-6, SHED.z1, -4.5, 13); wall(4.5, DOOR_Z, 6, 13); wall(-4.5, 12, 4.5, 13);   // invisible path walls

  /* ---------- observatory ---------- */
  const faceZ = DOOR_Z - 4, F = DOOR_Z;   // F = front face of the building
  const b = new Batch();
  b.add(rbox(10.1, 10, 8, 0.06), concrete, -5.95, 5, faceZ); b.add(rbox(10.1, 10, 8, 0.06), concrete, 5.95, 5, faceZ, { tint: 0.92 });
  b.add(rbox(1.86, 7.9, 7.98, 0.02), concrete, 0, 6.05, faceZ);
  b.add(rbox(23, 0.7, 9, 0.08), trim, 0, 10.2, faceZ);
  b.add(rbox(22.6, 0.22, 0.5, 0.05), trim, 0, 4.2, F + 0.1); b.add(rbox(22.6, 0.22, 0.5, 0.05), trim, 0, 7.6, F + 0.1);   // ledges
  b.add(rbox(3.4, 0.28, 1.4, 0.05), trim, 0, 2.56, F + 0.5);                                   // door canopy
  for (const x of [-1.02, 1.02]) b.add(rbox(0.22, 2.3, 0.3), trim, x, 1.15, F + 0.06);        // door frame
  b.add(rbox(2.26, 0.22, 0.3), trim, 0, 2.21, F + 0.06);
  b.add(rbox(2.6, 0.12, 0.9, 0.04), trim, 0, 0.03, F + 0.55, { ao: 0 });                       // step
  for (const x of [-9.5, -6.5, -3.5, 3.5, 6.5, 9.5]) b.add(rbox(0.7, 9.8, 0.8, 0.07), trim, x, 4.9, F + 0.3);
  for (const x of [-8, -5, 5, 8]) for (const y of [2.6, 5.9]) {   // deep window recesses with broken frames
    b.add(rbox(1.6, 1.1, 0.02), dark, x, y, F + 0.02, { ao: 0, tint: 0.25 });
    for (const s of [-1, 1]) {
      b.add(rbox(0.14, 1.3, 0.34), trim, x + s * 0.87, y, F + 0.14);
      b.add(rbox(1.9, 0.14, 0.34), trim, x, y + s * 0.62, F + 0.14);
    }
    b.add(rbox(2.1, 0.09, 0.45), trim, x, y - 0.72, F + 0.2);
    b.add(rbox(0.05, 1.1, 0.05), metal, x + R(-0.3, 0.3), y, F + 0.08);
    b.add(rbox(R(0.6, 1.6), 0.05, 0.05), metal, x, y + R(-0.2, 0.3), F + 0.08, { rz: R(-0.12, 0.12) });
  }
  for (let x = -10.4; x <= 10.5; x += 1.6) if (Math.abs(x) > 1.4) b.add(rbox(0.03, 9.6, 0.02, 0.005), dark, x, 5, F + 0.012, { tint: 0.5 });   // panel seams
  for (const x of [-2.1, -1.85, 2.45, 7.0]) {   // drain pipes and conduit with clamps
    const r = x === -1.85 ? 0.045 : 0.09;
    b.add(cyl(r, r, 9.8, 10), rust, x, 4.9, F + 0.22);
    for (let y = 0.7; y < 9.5; y += 1.7) b.add(cyl(r + 0.03, r + 0.03, 0.09, 10), metal, x, y, F + 0.22);
  }
  b.add(tube([[-2.1, 3.4, F + 0.3], [-1.2, 2.95, F + 0.9], [-0.2, 3.05, F + 0.5]], 0.018), dark, 0, 0, 0, { ao: 0 });   // cables
  b.add(tube([[2.45, 5, F + 0.3], [4, 4.1, F + 0.55], [7, 4.9, F + 0.3]], 0.025), dark, 0, 0, 0, { ao: 0 });
  b.add(tube([[-6.5, 9.8, F + 0.75], [-3.6, 7.4, F + 0.85], [-2.1, 8.2, F + 0.3]], 0.025), dark, 0, 0, 0, { ao: 0 });
  b.add(tube([[1.3, 2.4, F + 0.15], [1.6, 1.1, F + 0.2], [1.35, 0.1, F + 0.5]], 0.02), dark, 0, 0, 0, { ao: 0 });
  b.add(rbox(0.34, 0.46, 0.14), metal, 1.45, 1.45, F + 0.1);                                   // junction box
  for (const [x, y] of [[-2.8, 1.1], [3, 2.9]]) {   // vents
    b.add(rbox(0.8, 0.6, 0.08), metal, x, y, F + 0.04);
    for (let i = -2; i <= 2; i++) b.add(rbox(0.68, 0.045, 0.06, 0.008), dark, x, y + i * 0.1, F + 0.1, { rx: 0.5 });
  }
  for (let i = 0; i < 34; i++) {   // bent rebar poking out of broken concrete
    const x = i < 22 ? R(-10.5, 10.5) : R(-4.4, -2.6), y = i < 22 ? 10.55 : R(0.1, 0.9);
    b.add(cyl(0.012, 0.012, R(0.3, 0.9), 5), rust, x, y + 0.2, F + (i < 22 ? 0.2 : 0.75), { rz: R(-0.7, 0.7), rx: R(-0.3, 0.8), ao: 0 });
  }
  for (let i = 0; i < 40; i++) {   // rubble along the wall
    const x = (i % 2 ? 1 : -1) * R(1.5, 10);
    b.add(rbox(R(0.12, 0.55), R(0.08, 0.3), R(0.12, 0.45), 0.03), trim, x, 0.08, F + R(0.3, 1), { ry: R(0, 3), rz: R(-0.4, 0.4) });
  }
  b.build(group);
  wall(-11, faceZ, 11, DOOR_Z + 1);   // 1 m standoff keeps the lock in view; flat, so nothing to snag on
  const hole = new THREE.Mesh(new THREE.PlaneGeometry(1.86, 2.3), black); hole.position.set(0, 1.1, DOOR_Z - 0.02); group.add(hole);
  // contact shadow where wall meets mud, and water stains down the wall
  flat(glow(23, 2.2, 0x000000, 0.9, false), 0, 0.01, F + 0.2);
  for (let i = 0; i < 22; i++) {
    const h = R(1, 4), s = glow(R(0.15, 0.7), h, rand() < 0.35 ? 0x2a1006 : 0x000000, R(0.45, 0.8), false);
    s.position.set((i % 2 ? 1 : -1) * R(1.3, 10.5), (rand() < 0.6 ? 9.7 : 4) - h / 2, F + 0.45 + i * 0.001);
    if (Math.abs(s.position.x) > 1.4) group.add(s);
  }

  const dishRust = surface('rust', { side: THREE.DoubleSide, color: 0x8d8078, metalness: 0.5 });
  const d = new Batch();
  const tilt = new THREE.Group(); tilt.position.set(2, 13, faceZ + 1); tilt.rotation.set(0.9, 0, 0.25); group.add(tilt);
  d.add(new THREE.SphereGeometry(5, 28, 10, 0, Math.PI * 2, Math.PI - 0.85, 0.85), dishRust, 0, 5, 0, { ao: 0 });
  d.add(new THREE.TorusGeometry(3.76, 0.09, 6, 36), metal, 0, 1.7, 0, { rx: Math.PI / 2, ao: 0 });
  d.add(cyl(0.08, 0.08, 4, 6), rust, 0, 2, 0, { ao: 0 });
  d.add(new THREE.SphereGeometry(0.3, 8, 6), rust, 0, 4, 0, { ao: 0 });
  for (let i = 0; i < 4; i++) { const a = i * Math.PI / 2; d.add(tube([[Math.cos(a) * 3.7, 1.7, Math.sin(a) * 3.7], [0, 4, 0]], 0.04, 2), metal, 0, 0, 0, { ao: 0 }); }
  d.build(tilt, false);
  d.add(cyl(0.35, 0.6, 3, 8), rust, 2, 11.8, faceZ + 1, { ao: 0 });
  d.build(group, false);

  // caged lamp over the door: the one warm light out here
  const LAMP = 0xffb26b;
  const lampBulb = new THREE.Mesh(new THREE.SphereGeometry(0.09, 10, 8), new THREE.MeshBasicMaterial({ color: 0xffd9a8, fog: false }));
  lampBulb.position.set(0, 2.33, F + 0.75); group.add(lampBulb);
  const cage = new Batch();
  for (let i = 0; i < 6; i++) { const a = i * Math.PI / 3; cage.add(cyl(0.006, 0.006, 0.26, 4), dark, Math.cos(a) * 0.13, 2.33, F + 0.75 + Math.sin(a) * 0.13, { ao: 0 }); }
  cage.add(new THREE.TorusGeometry(0.13, 0.008, 4, 14), dark, 0, 2.21, F + 0.75, { rx: Math.PI / 2, ao: 0 });
  cage.build(group, false);
  const doorLamp = new THREE.SpotLight(LAMP, 14, 11, 1.15, 0.8, 1.3);
  doorLamp.position.set(0, 2.35, F + 0.75); doorLamp.target.position.set(0, 0, F + 1.2); group.add(doorLamp, doorLamp.target);
  const lampCone = lightCone(2.4, 1.5, LAMP, 0.14); lampCone.rotation.x = -Math.PI / 2; lampCone.position.copy(doorLamp.position); group.add(lampCone);
  const lampPool = flat(glow(3.6, 3, LAMP, 0.22), 0, 0.02, F + 1.3);
  const lampHalo = glow(1.6, 1.6, LAMP, 0.45); lampHalo.material.fog = false; lampHalo.position.set(0, 2.33, F + 0.86); group.add(lampHalo);

  /* ---------- car (about 4.5 m long) ---------- */
  const car = new THREE.Group(); car.position.z = CAR_Z; car.rotation.y = CAR_YAW; group.add(car);
  car.updateMatrixWorld();
  const inCar = (x, y, z) => car.localToWorld(new THREE.Vector3(x, y, z));
  // tyre tracks: out from under the car at its angle, then bending back down the path it drove up
  const drive = new THREE.CubicBezierCurve3(inCar(0, 0, -1.65), inCar(0, 0, 5), new THREE.Vector3(0, 0, CAR_Z + 5), new THREE.Vector3(0, 0, CAR_Z + 25));
  const driveLen = drive.getLength();
  for (const side of [-0.95, 0.95]) {   // same spacing as the wheels
    const pos = [], uv = [], index = [], N = 48;
    for (let i = 0; i <= N; i++) {
      const k = i / N, c = drive.getPointAt(k), d = drive.getTangentAt(k);
      for (const [w, u] of [[-0.17, 0], [0.17, 1]]) { pos.push(c.x + d.z * (side + w), 0.006, c.z - d.x * (side + w)); uv.push(u, k * driveLen / 24); }
      if (i < N) { const a = i * 2; index.push(a, a + 2, a + 1, a + 1, a + 2, a + 3); }
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    geo.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
    geo.setIndex(index); geo.computeVertexNormals();
    group.add(new THREE.Mesh(geo, rutMat));
  }
  const c = new Batch();
  const body = (w, h, depth, x, y, z, mat = paint, opts = {}, r = 0.09) => c.add(rbox(w, h, depth, r), mat, x, y, z, { ao: 0.5, tint: 1, ...opts });
  body(1.9, 0.1, 2.3, 0, 0.35, -0.1, dark);                                                   // floor
  for (const x of [-0.93, 0.93]) {
    body(0.1, 0.6, 2.3, x, 0.65, -0.1);                                                       // doors
    body(0.13, 0.05, 2.3, x * 0.99, 0.97, -0.1, rubber);                                      // window seal
    body(0.015, 0.55, 0.015, x * 1.055, 0.66, -0.55, dark); body(0.015, 0.55, 0.015, x * 1.055, 0.66, 0.6, dark);   // door gaps
    body(0.03, 0.035, 0.16, x * 1.065, 0.84, 0.35, metal);                                    // handle
    body(0.07, 0.75, 0.07, x * 0.95, 1.24, -0.84, paint, { rx: 0.35 }, 0.03);                 // A-pillar
    body(0.07, 0.65, 0.12, x * 0.95, 1.25, 0.55, paint, {}, 0.03);                            // B-pillar
    body(0.2, 0.11, 0.09, x * 1.14, 1.02, -0.78, paint, {}, 0.04);                            // mirror
    for (const z of [-1.65, 1.2]) c.add(new THREE.TorusGeometry(0.43, 0.06, 6, 16, Math.PI), paint, x * 1.02, 0.36, z, { ry: Math.PI / 2, ao: 0 });   // arches
  }
  body(1.86, 0.07, 1.6, 0, 1.6, 0.05);                                                        // roof
  body(1.9, 0.5, 1.45, 0, 0.6, -1.75, paint, {}, 0.18);                                       // hood
  body(0.02, 0.02, 1.35, -0.45, 0.855, -1.75, dark); body(0.02, 0.02, 1.35, 0.45, 0.855, -1.75, dark);   // hood creases
  body(1.9, 0.06, 0.97, 0, 0.38, 1.5, dark);                                                  // trunk floor
  for (const x of [-0.92, 0.92]) body(0.07, 0.52, 0.97, x, 0.63, 1.5, paint, {}, 0.03);       // trunk sides
  body(1.9, 0.32, 0.07, 0, 0.53, 1.96, paint, {}, 0.03);                                      // low trunk sill
  body(1.82, 0.5, 0.05, 0, 0.62, 1.03, dark);                                                 // back of the seats
  body(1.96, 0.16, 0.14, 0, 0.44, -2.49, metal, {}, 0.06); body(1.96, 0.16, 0.14, 0, 0.44, 2.0, metal, {}, 0.06);   // bumpers
  for (let i = 0; i < 5; i++) body(0.7, 0.018, 0.03, 0, 0.54 + i * 0.045, -2.49, metal);      // grille
  body(1.8, 0.18, 0.4, 0, 0.82, -1.02, rubber, {}, 0.07);                                     // dashboard
  body(0.46, 0.12, 0.2, -0.38, 0.94, -0.93, rubber, {}, 0.05);                                // gauge hood
  body(0.3, 0.07, 1.2, 0, 0.5, -0.4, rubber, {}, 0.03);                                       // centre console
  c.add(cyl(0.015, 0.02, 0.16), metal, 0, 0.6, -0.35, { rx: -0.25, ao: 0 });                  // gear stick
  c.add(new THREE.SphereGeometry(0.035, 8, 6), dark, 0, 0.69, -0.37, { ao: 0 });
  for (const x of [-0.78, -0.2, 0.62]) body(0.14, 0.05, 0.02, x, 0.86, -0.81, dark);          // air vents
  body(0.5, 0.6, 0.15, 0.4, 0.8, 0.45, cloth, {}, 0.07); body(0.26, 0.2, 0.12, 0.4, 1.2, 0.47, cloth, {}, 0.05);   // passenger seat
  c.add(new THREE.TorusGeometry(0.19, 0.022, 8, 28), rubber, -0.38, 0.84, -0.66, { rx: -0.4, ao: 0 });
  c.add(cyl(0.05, 0.05, 0.04, 12), dark, -0.38, 0.84, -0.66, { rx: 1.17, ao: 0 });
  for (const a of [Math.PI / 2, -Math.PI / 2, Math.PI]) body(0.03, 0.18, 0.02, -0.38 + Math.sin(a) * 0.09, 0.84 + Math.cos(a) * 0.083, -0.66 - Math.cos(a) * 0.035, rubber, { rx: -0.4, rz: -a }, 0.008);
  for (const x of [-0.6, 0.15]) body(0.62, 0.012, 0.012, x + 0.2, 0.96, -0.95, dark, { rz: 0.16 }, 0.004);   // wipers
  body(0.24, 0.07, 0.03, 0, 1.47, -0.7, dark);                                                // rear-view mirror
  for (const [x, z] of [[-0.95, -1.65], [0.95, -1.65], [-0.95, 1.2], [0.95, 1.2]]) {
    c.add(new THREE.TorusGeometry(0.26, 0.11, 10, 20), rubber, x, 0.37, z, { ry: Math.PI / 2, ao: 0 });
    c.add(cyl(0.19, 0.19, 0.16, 14), metal, x, 0.37, z, { rz: Math.PI / 2, ao: 0 });
  }
  c.build(car, false);
  flat(glow(3, 6, 0x000000, 0.85, false), 0, 0.012, -0.2, car);   // shadow under the car

  // a photo taped to the dashboard: Maya, Julian and their mother
  const photo = new THREE.Mesh(bentPlane(0.2, 0.15),
    new THREE.MeshBasicMaterial({ map: photoTexture(), color: 0x8f8f8f, transparent: true }));
  photo.position.set(0.3, 0.875, -0.8); photo.rotation.set(-0.12, -0.2, -0.05); car.add(photo);
  // the same photo in the hand: picture in front, handwriting on the back
  function makePhoto() {
    const back = card(320, 240, g => {
      g.fillStyle = '#d8d0bc'; g.fillRect(0, 0, 320, 240);
      g.strokeStyle = 'rgba(120,90,45,.25)'; g.strokeRect(10, 10, 300, 220);
      g.fillStyle = '#1f2a44'; g.textAlign = 'center';
      g.font = "700 30px 'Ink Free', 'Segoe Print', 'NotoSans', 'NotoThai', 'NotoLao', cursive";
      g.fillText(t('photo_back'), 160, 128, 290);
    });
    back.paint();
    const m = new THREE.Group(), geo = bentPlane(0.2, 0.15);
    const front = new THREE.Mesh(geo, new THREE.MeshBasicMaterial({ map: photo.material.map, color: 0xb8b8b8, transparent: true }));
    const rearGeo = geo.clone().rotateY(Math.PI), rp = rearGeo.attributes.position;
    for (let i = 0; i < rp.count; i++) rp.setZ(i, -rp.getZ(i));
    const rear = new THREE.Mesh(rearGeo, new THREE.MeshBasicMaterial({ map: back.tex, color: 0xb8b8b8, side: THREE.DoubleSide }));
    front.position.z = 0.0008; rear.position.z = -0.0008;
    const through = card(320, 240, g => {
      g.clearRect(0, 0, 320, 240);
      g.save(); g.translate(320, 0); g.scale(-1, 1);   // ink seen from the wrong side
      g.fillStyle = 'rgba(20,28,60,0.34)'; g.textAlign = 'center';
      g.font = "700 30px 'Ink Free', 'Segoe Print', 'NotoSans', 'NotoThai', 'NotoLao', cursive";
      g.fillText(t('photo_back'), 160, 70, 290); g.restore();
      g.fillStyle = 'rgba(0,0,0,0.35)'; g.beginPath(); g.moveTo(320, 160); g.lineTo(226, 236); g.lineTo(320, 240); g.fill();
      g.fillStyle = '#d8d0bc'; g.beginPath(); g.moveTo(320, 164); g.lineTo(232, 240); g.lineTo(238, 172); g.closePath(); g.fill();
      g.strokeStyle = '#1f2a44'; g.lineWidth = 3.5; g.lineCap = 'round'; g.beginPath();
      for (const y of [190, 207]) { g.moveTo(248, y); g.bezierCurveTo(256, y - 14, 262, y + 8, 272, y - 4); g.bezierCurveTo(278, y - 12, 284, y + 4, 290, y - 6); }
      g.stroke();
    });
    through.paint();
    const ghost = new THREE.Mesh(geo, new THREE.MeshBasicMaterial({ map: through.tex, color: 0xd0d0d0, transparent: true, depthWrite: false }));
    ghost.position.z = 0.0016;
    m.add(front, rear, ghost);
    return m;
  }

  const rainGlass = new WindshieldRain();
  const glass = new THREE.Mesh(new THREE.PlaneGeometry(1.76, 0.72),
    new THREE.MeshBasicMaterial({ map: rainGlass.tex, transparent: true, depthWrite: false, fog: false, side: THREE.DoubleSide }));
  glass.position.set(0, 1.24, -0.84); glass.rotation.x = 0.35; car.add(glass);
  const cabin = new THREE.PointLight(0x8fbccc, 1.1, 2.6, 2); cabin.position.set(0, 1.05, -0.55); car.add(cabin);
  const basic = color => new THREE.MeshBasicMaterial({ color });
  const lit = (w, h, x, y, z, color, ry = 0) => { const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), basic(color)); m.position.set(x, y, z); m.rotation.y = ry; car.add(m); };
  lit(0.26, 0.06, -0.02, 0.855, -0.815, 0x0d3d46);                                            // dash display
  for (const x of [-0.45, -0.31]) lit(0.09, 0.05, x, 0.95, -0.825, 0x4a300f);                 // gauges
  for (const x of [-0.7, 0.7]) lit(0.22, 0.1, x, 0.64, 2.078, 0x7a0d0d);                      // tail lights

  const HEAD = 0xffe9bd;
  const beam = new THREE.SpotLight(HEAD, 110, 45, 0.55, 0.75, 1.25);
  beam.position.set(0, 0.75, -2.55); beam.target.position.set(0, 0.1, -16); car.add(beam, beam.target);
  for (const x of [-0.65, 0.65]) {
    const lens = new THREE.Mesh(rbox(0.28, 0.15, 0.06, 0.04), basic(0xfff4d6)); lens.position.set(x, 0.66, -2.49); car.add(lens);
    const halo = glow(0.8, 0.55, HEAD, 0.5); halo.position.set(x, 0.66, -2.54); car.add(halo);
    const cone = lightCone(13, 2.3, HEAD, 0.17); cone.position.set(x, 0.68, -2.55); cone.rotation.set(-0.035, -x * 0.075, 0); car.add(cone);
    flat(glow(2.6, 9, HEAD, 0.09), x * 1.7, 0.02, -8.5, car);
  }
  for (const z of [-1.7, -0.2, 1.2]) { const p = inCar(0, 0, z); wall(p.x - 0.8, p.z - 0.8, p.x + 0.8, p.z + 0.8); }

  // puddles mirror the headlights and the door lamp
  const u = waterMat.uniforms;
  [[inCar(-0.65, 0.68, -2.55), HEAD], [inCar(0.65, 0.68, -2.55), HEAD], [new THREE.Vector3(0, 2.33, F + 0.75), LAMP]].forEach(([p, col], i) => {
    u.uLightPos.value[i].copy(p); u.uLightCol.value[i].set(col).multiplyScalar(0.9);
  });

  /* ---------- service door (2.1 m), chains, crowbar ---------- */
  const hinge = new THREE.Group(); hinge.position.set(-0.9, 0, DOOR_Z + 0.08); group.add(hinge);
  const h = new Batch();
  h.add(rbox(1.8, 2.1, 0.1, 0.015), rust, 0.9, 1.05, 0, { tint: 1 });
  for (const y of [0.45, 1.05, 1.65]) h.add(rbox(1.66, 0.09, 0.03, 0.01), rust, 0.9, y, 0.065, { tint: 0.7 });
  for (const x of [0.1, 0.9, 1.7]) for (let y = 0.15; y < 2; y += 0.3) h.add(new THREE.SphereGeometry(0.022, 6, 4), metal, x, y, 0.058);
  h.add(rbox(0.08, 0.3, 0.09), metal, 1.6, 1.05, 0.11);
  h.build(hinge);
  const chainMat = new THREE.MeshStandardMaterial({ color: 0x62676b, metalness: 0.8, roughness: 0.45 });
  const linkGeo = new THREE.TorusGeometry(0.066, 0.018, 6, 12), links = [];
  for (const slope of [1, -1]) for (let i = 0; i < 19; i++) {
    const m = new THREE.Mesh(linkGeo, chainMat);
    const home = new THREE.Vector3(-0.99 + i * 0.11, 1.12 + slope * (i - 9) * 0.048 - Math.sin(i / 18 * Math.PI) * 0.05, DOOR_Z + 0.22);
    m.rotation.set(i % 2 ? 1.2 : 0, 0, slope * 0.41); m.castShadow = true; group.add(m);
    links.push({ m, home, vy: 0 });
  }

  /* ---------- crowbar (in the trunk), trunk lid, foggy side window ---------- */
  const barGeo = tube([[0, -0.85, 0], [0, -0.1, 0], [0, 0.03, 0], [-0.07, 0.07, 0]], 0.022);
  const barMat = new THREE.MeshStandardMaterial({ color: 0x8c1f1a, metalness: 0.6, roughness: 0.3, emissive: 0x240605 });
  const tagCanvas = document.createElement('canvas'); tagCanvas.width = 384; tagCanvas.height = 96;
  const tagMap = new THREE.CanvasTexture(tagCanvas); tagMap.colorSpace = THREE.SRGBColorSpace;
  function paintTag() {   // one shared texture: repainted so it follows the chosen language
    const q = tagCanvas.getContext('2d');
    q.fillStyle = '#d8d0bc'; q.fillRect(0, 0, 384, 96);
    q.fillStyle = '#1f1a14'; q.textAlign = 'center'; q.textBaseline = 'middle'; q.font = "700 46px 'NotoSans', 'NotoThai', 'NotoLao', sans-serif";
    q.fillText(t('crowbar_tape'), 192, 50, 360);
    tagMap.needsUpdate = true;
  }
  function makeCrowbar() {
    paintTag();
    const g = new THREE.Group();
    g.add(new THREE.Mesh(barGeo, barMat));
    const tag = new THREE.Mesh(new THREE.PlaneGeometry(0.4, 0.1), new THREE.MeshBasicMaterial({ map: tagMap, color: 0xb0b0b0 }));
    tag.position.set(0, -0.45, -0.024); tag.rotation.set(0, Math.PI, Math.PI / 2); g.add(tag);
    const paper = new THREE.MeshBasicMaterial({ color: 0xa8a08c, side: THREE.DoubleSide });
    for (const y of [-0.61, -0.29]) { const band = new THREE.Mesh(new THREE.CylinderGeometry(0.026, 0.026, 0.035, 10, 1, true), paper); band.position.y = y; g.add(band); }
    const corner = new THREE.Mesh(new THREE.PlaneGeometry(0.05, 0.07), paper); corner.position.set(0.042, -0.34, -0.018); corner.rotation.z = -0.35; g.add(corner);
    const ink = new THREE.MeshBasicMaterial({ color: 0x1f1a14 });
    for (const dy of [-0.012, 0.01]) { const line = new THREE.Mesh(new THREE.PlaneGeometry(0.03, 0.005), ink); line.position.set(0.042, -0.34 + dy, -0.017); line.rotation.z = -0.35; g.add(line); }
    return g;
  }
  const trunkBar = makeCrowbar(); trunkBar.rotation.z = -Math.PI / 2; trunkBar.position.set(0.4, 0.47, 1.55); car.add(trunkBar);
  const doorBar = makeCrowbar();   // the same crowbar, later in Maya's hands
  const aim = new THREE.Vector3(-0.25, 0.45, -0.85).normalize();
  doorBar.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), aim);
  doorBar.userData.offset = aim.clone().multiplyScalar(0.55);

  const trunkGlow = glow(1.7, 0.9, 0xffd9a8, 0.35); trunkGlow.rotation.x = -Math.PI / 2; trunkGlow.position.set(0, 0.425, 1.5); car.add(trunkGlow);   // trunk lamp
  const lid = new THREE.Group(); lid.position.set(0, 0.9, 1.03); car.add(lid);
  const lb = new Batch();
  lb.add(rbox(1.9, 0.07, 0.99, 0.03), paint, 0, 0, 0.49, { ao: 0, tint: 1 });
  lb.add(rbox(0.3, 0.03, 0.06, 0.01), metal, 0, 0.05, 0.92, { ao: 0, tint: 1 });
  lb.build(lid);

  const fogCanvas = document.createElement('canvas'); fogCanvas.width = 256; fogCanvas.height = 112;
  const fg = fogCanvas.getContext('2d');
  const fogTex = new THREE.CanvasTexture(fogCanvas); fogTex.colorSpace = THREE.SRGBColorSpace;
  const fogGlass = new THREE.Mesh(new THREE.PlaneGeometry(1.34, 0.56), new THREE.MeshBasicMaterial({ map: fogTex, transparent: true, depthWrite: false, fog: false }));
  fogGlass.position.set(-0.94, 1.28, -0.12); fogGlass.rotation.y = Math.PI / 2; car.add(fogGlass);
  // an animated hand on the glass until she starts wiping
  const handArt = card(128, 160, g => {
    g.fillStyle = 'rgba(242,234,214,0.95)'; g.strokeStyle = 'rgba(20,16,12,0.85)'; g.lineWidth = 5; g.lineJoin = 'round';
    for (const [x, y, w, h] of [[30, 26, 17, 80], [50, 10, 17, 92], [70, 18, 17, 86], [90, 36, 15, 70], [30, 80, 75, 68]]) {
      g.beginPath(); g.roundRect(x, y, w, h, 9); g.stroke(); g.fill();
    }
    g.save(); g.translate(30, 112); g.rotate(-0.75); g.beginPath(); g.roundRect(-18, -34, 19, 52, 9); g.stroke(); g.fill(); g.restore();
  });
  handArt.paint();
  const hint = new THREE.Mesh(new THREE.PlaneGeometry(0.13, 0.163), new THREE.MeshBasicMaterial({ map: handArt.tex, transparent: true, depthWrite: false, depthTest: false, fog: false }));
  hint.rotation.y = Math.PI / 2; hint.visible = false; hint.userData.noAO = true; car.add(hint);

  const cursor = { u: 0.5, v: 0.5, t: 0 };
  // Only the middle of the glass counts (no corners, no edge behind the pillar), and about 58% of that is enough.
  const spots = [];
  for (let j = 0; j < 4; j++) for (let i = 0; i < 9; i++) {
    if ((i === 0 || i === 8) && (j === 0 || j === 3)) continue;
    spots.push([(0.14 + i * 0.09) * 256, (0.17 + j * 0.22) * 112]);
  }
  const cleared = new Set(), TARGET = Math.ceil(spots.length * 0.58);
  let fogDirty = false, lastWipe = -9, wiping = 0, idle = 0;
  function paintFog() {
    fg.globalCompositeOperation = 'source-over';
    fg.clearRect(0, 0, 256, 112); fg.fillStyle = 'rgba(52,64,78,0.9)'; fg.fillRect(0, 0, 256, 112);
    for (let i = 0; i < 900; i++) { fg.fillStyle = `rgba(160,180,200,${Math.random() * 0.22})`; fg.fillRect(Math.random() * 256, Math.random() * 112, 1.5, 1.5); }
    fogDirty = false; fogTex.needsUpdate = true;
    cleared.clear(); cursor.u = cursor.v = 0.5; cursor.t = 0; lastWipe = -9; wiping = idle = 0; fogGlass.material.opacity = 1;
  }
  function wipeAt(u, v) {
    if (wiped) return;
    lastWipe = ctx.time;
    fg.globalCompositeOperation = 'destination-out';
    const x = u * 256, y = v * 112, gr = fg.createRadialGradient(x, y, 20, x, y, 46);
    gr.addColorStop(0, 'rgba(0,0,0,.97)'); gr.addColorStop(1, 'rgba(0,0,0,0)');
    fg.fillStyle = gr; fg.beginPath(); fg.arc(x, y, 46, 0, 7); fg.fill();
    fogDirty = true;
    spots.forEach(([sx, sy], n) => { if (Math.hypot(sx - x, sy - y) < 32) cleared.add(n); });
    if (cleared.size >= TARGET) finishWipe();
  }
  function finishWipe() {   // the rest of the fog fades away in update()
    if (wiped) return;
    wiped = true; hint.visible = false; ctx.tutorial(null);
    ripples.emit({ pos: doorPoint, color: COLORS.silver, strength: 0.5, range: 60 });
  }
  const wipeTip = () => ctx.dragTip(['tut_wipe_' + (settings.holdE ? 'hold' : settings.dragMode === 'toggle' ? 'click' : 'drag')], () => wiped);
  const clamp01 = x => Math.max(0.02, Math.min(0.98, x));
  const wipe = {
    move(dx, dy) { cursor.u = clamp01(cursor.u + dx / 230); cursor.v = clamp01(cursor.v + dy / 140); wipeAt(cursor.u, cursor.v); },
    auto(dt) { cursor.t += dt; cursor.u = 0.5 + Math.sin(cursor.t * 5) * 0.42; cursor.v = 0.2 + (cursor.t * 0.45) % 0.6; wipeAt(cursor.u, cursor.v); },
    finish: finishWipe,
    update() {},
    get done() { return wiped; },
    get progress() { return wiped ? 1 : cleared.size / TARGET; },
  };
  // wiping for 8 s is enough; 15 s of nothing brings the tip back
  function updateWipe(dt) {
    const open = seated && remembered && !wiped;
    hint.visible = open && lastWipe < 0;
    if (hint.visible) hint.position.set(-0.925, 1.19, -0.12 + Math.sin(ctx.time * 2.6) * 0.2);
    if (wiped) fogGlass.material.opacity = Math.max(0, fogGlass.material.opacity - dt * 1.2);
    if (!open) return;
    if (ctx.time - lastWipe < 0.5) { wiping += dt; idle = 0; if (wiping >= 8) finishWipe(); }
    else if (!ctx.tipUp && (idle += dt) >= 15) { idle = 0; wipeTip(); }
  }

  const trunk = makeSlider({
    pixels: 200, falls: 0.15,
    onChange: v => { lid.rotation.x = -v * 1.25; trunkGlow.material.opacity = 0.35 * Math.min(1, v * 3); },
    onDone() { shake.add(0.12); noise(inCar(0, 0.9, 1.5), 3, 0.6); },
  });
  const pry = makeJerk({
    count: 4,
    onJerk(n) {
      ctx.hands.kick(); shake.add(0.3); noise(doorPoint, 5, 0.9, 0.7);
      for (const l of links) l.m.position.y = l.home.y - n * 0.008 - Math.random() * 0.012;
    },
    onDone: breakChain,
  });
  // one vibration: entities hear it through the bus, the player sees it as a ripple
  function noise(pos, strength, ring = 0.8, jag = 0.2) {
    ctx.vibes.emit({ pos: pos.clone(), strength, source: 'world' });
    ripples.emit({ pos: pos.clone(), color: COLORS.silver, strength: ring, jag, life: 0.9 });
  }
  function breakChain() {
    opening = true; falling = true; player.frozen = true;
    ctx.hands.holdTool(null); ctx.hands.set('idle'); ctx.objective(null);
    shake.add(0.6);
    noise(doorPoint, 9, 1.2, 1);
    ctx.after(2, () => ctx.goto('sl1'));
  }

  /* ---------- gate and sign ---------- */
  const GATE_Z = -7;
  const gate = new Batch();
  for (const s of [-1, 1]) {
    gate.add(rbox(0.22, 2.5, 0.22, 0.04), rust, s * 4.3, 1.25, GATE_Z);
    // the gate leaf, swung open along the path
    for (let i = 0; i < 7; i++) gate.add(cyl(0.018, 0.018, 1.8, 6), rust, s * (4.25 - i * 0.04), 1.05, GATE_Z - 0.25 - i * 0.28, { ao: 0.4 });
    for (const y of [0.25, 1.85]) gate.add(rbox(0.05, 0.07, 2.0, 0.01), rust, s * 4.14, y, GATE_Z - 1.05, { ry: s * 0.14 });
    for (const x of [6.2, 8.1, 10]) gate.add(cyl(0.05, 0.06, 2.3, 6), rust, s * x, 1.15, GATE_Z, { ao: 0.4 });
    for (const y of [1.0, 1.55, 2.1]) {   // barbed wire into the trees
      gate.add(cyl(0.006, 0.006, 5.8, 4), metal, s * 7.2, y, GATE_Z, { rz: Math.PI / 2, ao: 0 });
      for (let x = 4.6; x < 10; x += 0.35) gate.add(new THREE.TetrahedronGeometry(0.035), metal, s * x, y, GATE_Z, { rx: x * 7, ry: x * 3, ao: 0 });
    }
  }
  gate.add(cyl(0.05, 0.05, 1.3, 8), rust, -2.9, 0.65, GATE_Z - 0.05);
  gate.build(group);
  const signArt = card(512, 352, g => {
    g.fillStyle = '#b9b29c'; g.fillRect(0, 0, 512, 352);
    for (let i = 0; i < 260; i++) { g.fillStyle = `rgba(${90 + i % 40},${45 + i % 20},15,${0.05 + (i % 7) * 0.025})`; const x = i * 97 % 512, y = i * 53 % 352, e = Math.min(x, 512 - x, y, 352 - y) < 40 ? 3 : 1; g.fillRect(x, y, (2 + i % 9) * e, (3 + i % 23) * e); }
    g.strokeStyle = '#2a241c'; g.lineWidth = 8; g.strokeRect(12, 12, 488, 328);
    g.fillStyle = '#1d1a15'; g.textAlign = 'center';
    g.font = '700 34px ' + FONT; g.fillText(t('sign_name'), 256, 74, 460);
    g.font = '400 28px ' + FONT; g.fillText(t('sign_station'), 256, 128, 460);
    g.fillText(t('sign_year'), 256, 172, 460); g.fillText(t('sign_property'), 256, 216, 460);
    g.fillStyle = '#7a0a0e'; g.font = '700 58px ' + FONT; g.fillText(t('sign_no'), 256, 300, 460);
  });
  function makeSign() {
    signArt.paint();
    const m = new THREE.Group();
    const face = new THREE.Mesh(new THREE.PlaneGeometry(1.45, 1.0), new THREE.MeshStandardMaterial({ map: signArt.tex, roughness: 0.7, emissive: 0xffffff, emissiveMap: signArt.tex, emissiveIntensity: 0.06, color: 0x8a8a8a }));
    const plate = new THREE.Mesh(rbox(1.5, 1.05, 0.03, 0.01), new THREE.MeshStandardMaterial({ color: 0x4e3322, metalness: 0.5, roughness: 0.6 }));
    face.position.z = 0.018; m.add(plate, face);
    return m;
  }
  const signPost = makeSign(); signPost.position.set(-2.9, 1.55, GATE_Z); signPost.rotation.y = 0.18; group.add(signPost);
  wall(-3.0, GATE_Z - 0.15, -2.8, GATE_Z + 0.05);

  /* ---------- Julian's van ---------- */
  const van = new THREE.Group(); van.position.set(3.1, 0, -20); group.add(van);
  const vanPaint = surface('metal', { color: 0x9a9f9c, metalness: 0.4, roughness: 0.35 });   // white paint, wet
  const vb = new Batch();
  const vp = (w, h, d, x, y, z, mat = vanPaint, o = {}) => vb.add(rbox(w, h, d, 0.05), mat, x, y, z, { ao: 0.5, tint: 1, ...o });
  vp(2.0, 0.12, 1.5, 0, 0.55, 0, dark);                                   // cab floor
  vp(2.05, 1.75, 2.5, 0, 1.45, 2.0);                                      // cargo box
  vp(2.0, 0.55, 0.75, 0, 0.78, -1.1); vp(2.0, 0.16, 0.14, 0, 0.45, -1.52, metal); vp(2.0, 0.16, 0.14, 0, 0.45, 3.3, metal);
  vp(2.0, 0.1, 1.55, 0, 2.2, 0.0);                                        // roof
  vp(0.1, 1.6, 1.45, 0.95, 1.35, 0);                                      // far side
  vp(1.95, 1.6, 0.08, 0, 1.35, 0.72, rubber);                             // back of the cab
  for (const x of [-0.95, 0.95]) vp(0.08, 1.15, 0.08, x, 1.62, -0.78, vanPaint, { rx: 0.22 });   // windscreen posts
  vp(0.1, 0.2, 1.4, -0.95, 0.66, 0);                                      // sill under the open door
  vp(1.85, 0.3, 0.3, 0, 1.08, -0.6, rubber);                              // dashboard
  vp(0.75, 0.16, 0.75, -0.3, 0.86, 0.2, cloth); vp(0.12, 0.75, 0.7, 0.1, 1.25, 0.25, cloth);   // driver's seat
  for (const [x, z] of [[-0.98, -0.95], [0.98, -0.95], [-0.98, 2.5], [0.98, 2.5]]) {
    vb.add(new THREE.TorusGeometry(0.3, 0.12, 10, 20), rubber, x, 0.42, z, { ry: Math.PI / 2, ao: 0 });
    vb.add(cyl(0.21, 0.21, 0.18, 14), metal, x, 0.42, z, { rz: Math.PI / 2, ao: 0 });
  }
  for (const x of [-0.6, 0.6]) vp(0.3, 0.14, 0.05, x, 0.85, -1.49, dark);
  vb.build(van);
  flat(glow(3.2, 6.2, 0x000000, 0.8, false), 0, 0.012, 0.9, van);
  const dome = glow(1.1, 1.3, 0xffd9a8, 0.28); dome.rotation.x = -Math.PI / 2; dome.position.set(-0.3, 0.955, 0.2); van.add(dome);
  const vanDoor = new THREE.Group(); vanDoor.position.set(-1.02, 0, -0.68); van.add(vanDoor);   // hinged at the front
  const vd = new Batch();
  const dp = (w, h, d, y, z, mat = vanPaint) => vd.add(rbox(w, h, d, 0.02), mat, 0, y, z, { ao: 0, tint: 1 });
  dp(0.07, 0.75, 1.36, 1.13, 0.68); dp(0.07, 0.09, 1.36, 2.1, 0.68); dp(0.07, 0.6, 0.09, 1.8, 0.05); dp(0.07, 0.6, 0.09, 1.8, 1.31);
  dp(0.04, 0.03, 0.18, 1.35, 1.15, metal);
  vd.build(vanDoor);
  wall(2.05, -21.6, 4.2, -16.7);

  const coffee = new THREE.Group(); coffee.position.set(-0.45, 1.23, -0.55); van.add(coffee);
  coffee.add(new THREE.Mesh(cyl(0.045, 0.035, 0.12, 14), new THREE.MeshStandardMaterial({ color: 0xd8d0bc, roughness: 0.6, emissive: 0x222018 })));
  const lidTop = new THREE.Mesh(cyl(0.048, 0.048, 0.015, 14), new THREE.MeshStandardMaterial({ color: 0x17130f })); lidTop.position.y = 0.068; coffee.add(lidTop);

  const badgeArt = card(256, 384, g => {
    g.fillStyle = '#e6e2d6'; g.fillRect(0, 0, 256, 384); g.fillStyle = '#26404f'; g.fillRect(0, 0, 256, 64);
    g.fillStyle = '#fff'; g.textAlign = 'center'; g.font = '700 30px ' + FONT; g.fillText('BLACKWOOD', 128, 42);
    g.drawImage(img('julian_badge'), 68, 90, 120, 145);
    g.fillStyle = '#17130f'; g.font = '700 30px ' + FONT; g.fillText(t('badge_name'), 128, 290, 236);
    g.font = '400 20px ' + FONT; g.fillText(t('badge_role'), 128, 330, 236);
  });
  const orderArt = card(320, 420, g => {
    g.fillStyle = '#e2ded2'; g.fillRect(0, 0, 320, 420); g.fillStyle = '#17130f'; g.textAlign = 'center';
    g.font = '700 34px ' + FONT; g.fillText(t('order_title'), 160, 62, 280);
    g.fillRect(30, 82, 260, 3);
    g.font = '700 22px ' + FONT;
    const words = t('order_body').split(' '); let line = '', y = 130;
    for (const w of words) { if (line && g.measureText(line + ' ' + w).width > 270) { g.fillText(line, 160, y, 280); y += 36; line = w; } else line = line ? line + ' ' + w : w; }
    g.fillText(line, 160, y, 280);
    g.font = '400 20px ' + FONT; g.fillText(t('order_who'), 160, y + 60, 280); g.fillText('2026', 160, y + 96);
    g.fillStyle = 'rgba(20,20,20,.35)'; for (let i = 0; i < 5; i++) g.fillRect(40, 300 + i * 18, 200 + (i * 47) % 40, 4);
    g.strokeStyle = 'rgba(122,10,14,.55)'; g.lineWidth = 5; g.beginPath(); g.ellipse(250, 385, 46, 22, -0.3, 0, 7); g.stroke();
  });
  const sheet = (art, w, h) => {
    art.paint();
    return new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ map: art.tex, color: 0x9a9a9a, side: THREE.DoubleSide }));
  };
  const lying = (mesh, x, z, turn) => { mesh.rotation.set(-Math.PI / 2, 0, turn); mesh.position.set(x, 0.965, z); van.add(mesh); return mesh; };
  const badge = lying(sheet(badgeArt, 0.12, 0.18), -0.45, -0.05, 0.5);
  const order = lying(sheet(orderArt, 0.23, 0.3), -0.35, 0.42, -1.3);
  const vanSlider = makeSlider({
    axis: [-1, 0], pixels: 160,
    onChange: v => { vanDoor.rotation.y = -(0.22 + v * 1.1); },
    onDone() { shake.add(0.08); noise(van.localToWorld(new THREE.Vector3(-1.2, 1.2, 0)), 3, 0.5); ctx.say('van_thought', 4); },
  });
  lamp(group, 1.55, 0, F + 0.95);   // the work lamp Julian left on

  /* ---------- rain, dust and mist ---------- */
  const rain = new Rain(group);
  const soft = softDotTexture();
  const motes = (n, size, opacity, spread, yMax) => {
    const pos = new Float32Array(n * 3);
    for (let i = 0; i < n; i++) pos.set([(Math.random() - 0.5) * spread, Math.random() * yMax, (Math.random() - 0.5) * spread], i * 3);
    const geo = new THREE.BufferGeometry(); geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    const points = new THREE.Points(geo, new THREE.PointsMaterial({ map: soft, size, opacity, color: 0x9fb4cc, transparent: true, depthWrite: false }));
    points.frustumCulled = false; group.add(points); return points;
  };
  const dust = motes(700, 0.03, 0.5, 18, 3.5);
  const mist = motes(90, 2.6, 0.045, 26, 0.7);

  /* ---------- state ---------- */
  let readPhone, called, remembering, remembered, wiped, tapping, tapped, seated, opening, falling, nextStrike, strike, glassWait = 0;

  const doorPoint = new THREE.Vector3(0, 1.15, DOOR_Z + 0.15);   // slides sideways with the player
  const armed = () => ctx.inventory.has('crowbar');
  const outside = () => !seated && !opening;
  const wipeItem = { pos: inCar(-0.94, 1.28, -0.12), radius: 1.6, icon: 'hand', drag: wipe, cone: 70, ownTip: true,   // the glass is close and wide: aiming anywhere on it must work
   
    promptKey: 'p_wipe', holdKey: 'p_wipe_hold', enabled: () => seated && remembered && !wiped };
  const world = obj => obj.getWorldPosition(new THREE.Vector3());
  const look = (id, model, detail, extra = {}) => {   // inspect something and add it to "Found"
    ctx.found.add(id);
    ctx.inspect.open(model, { titleKey: 'item_' + id, keepable: false, details: detail, ...extra });
  };
  const front = new THREE.Vector3(0, 0, 1), rear = new THREE.Vector3(0, 0, -1);
  const photoItem = { pos: world(photo), radius: 1.6, icon: 'eye', promptKey: 'p_photo',
    enabled: () => seated && called && !remembered && !remembering,
    use() {
      photo.visible = false;
      look('photo', makePhoto(), [
        { normal: front, captionKey: 'photo_caption' },
        { normal: rear, captionKey: 'photo_back_line', onSeen() {
          remembering = true; ctx.objective(null);
          ctx.after(3, () => ctx.transition(() => ctx.visit('flashback')));
        } },
      ], { onBack() { photo.visible = true; if (!remembering) ctx.objective('obj_photo_back'); } });
    } };
  const vanItem = { pos: van.localToWorld(new THREE.Vector3(-1.1, 1.25, 0.35)), radius: 2.4, icon: 'drag', drag: vanSlider,
    promptKey: 'p_van', holdKey: 'p_van_hold', enabled: () => outside() && !vanSlider.done };
  const inVan = () => outside() && vanSlider.done;
  const vanThings = [
    { pos: world(badge), radius: 2.6, icon: 'eye', promptKey: 'p_badge', enabled: () => inVan() && !ctx.inventory.has('badge'),
      use() {
        badge.visible = false;
        look('badge', sheet(badgeArt, 0.12, 0.18), [{ normal: front, captionKey: 'badge_thought' }],
          { keepable: true, onKeep() { ctx.inventory.add('badge'); }, onBack() { badge.visible = true; } });
      } },
    { pos: world(order), radius: 2.6, icon: 'eye', promptKey: 'p_order', enabled: inVan,
      use() {
        order.visible = false;
        look('order', sheet(orderArt, 0.23, 0.3), [{ normal: front, captionKey: 'order_thought' }], { onBack() { order.visible = true; } });
      } },
    { pos: world(coffee), radius: 2.6, icon: 'hand', promptKey: 'p_coffee', enabled: inVan,
      use() { ctx.hands.play('reach', 0.6); ctx.found.add('coffee'); ctx.say('coffee_thought', 4); } },
  ];
  const signItem = { pos: world(signPost), radius: 3.2, icon: 'eye', promptKey: 'p_sign', enabled: outside,
    use() { look('sign', makeSign(), [{ normal: front, captionKey: 'sign_thought' }]); } };
  const trunkItem = { pos: inCar(0, 0.92, 1.9), radius: 2.4, icon: 'drag', drag: trunk,
    promptKey: 'p_trunk', holdKey: 'p_trunk_hold', enabled: () => outside() && !trunk.done };
  const pryItem = { pos: doorPoint, radius: 2.4, icon: 'drag', drag: pry,
    promptKey: 'p_pry', holdKey: 'p_pry_hold', enabled: () => outside() && armed() && shed.cut };
  const shed = buildShed(ctx, { group, colliders, doorPoint, noise, outside, armed, lightning: () => { nextStrike = 0; } });
  const interactables = [
    photoItem,
    wipeItem,
    signItem,
    vanItem,
    ...vanThings,
    { pos: null, promptKey: 'p_tap_bct', enabled: () => seated && wiped && !tapping, use() {
      tapping = true; ctx.hands.play('tap', 1.6);   // her hand goes to the coil behind her right ear
      for (const at of [0.7, 1.1]) ctx.after(at, () => shake.add(0.3));   // two taps, felt as bumps
      ctx.after(1.9, () => {
        tapped = true;
        ctx.hands.play('check', 2);
        ctx.status('bct_calibrated');
        for (const a of [-0.45, 0, 0.45]) ripples.emit({ angle: Math.PI + a, color: COLORS.cyan, strength: a ? 0.6 : 1, life: 1.8 });
        ctx.tutorial('tut_ripple', 8);
      });
    } },
    { pos: null, promptKey: 'p_exit_car', enabled: () => seated && tapped, use() { ctx.transition(() => getOut()); } },
    trunkItem,
    { pos: inCar(0, 0.5, 1.55), radius: 2.4, icon: 'eye', promptKey: 'p_crowbar',
      enabled: () => outside() && trunk.done && !armed(),
      use() {
        trunkBar.visible = false; ctx.found.add('crowbar');
        ctx.inspect.open(makeCrowbar(), {
          titleKey: 'item_crowbar',
          details: [{ normal: new THREE.Vector3(0, 0, -1), captionKey: 'crowbar_detail' }],
          onKeep() { ctx.inventory.add('crowbar'); ctx.objective('obj_reach_door'); },
          onBack() { trunkBar.visible = true; },
        });
      } },
    ...shed.interactables,
    pryItem,
    { ...footprints(group, [1.5, -19.9], [0.15, DOOR_Z + 1.7], 0.6), enabled: () => !seated },   // Julian's, from the van to the door
    ...[[-2.6, 4.2], [1.9, 1.5], [-1.7, -5], [2.2, -9.5], [-2.1, -14], [-2.4, -20.5]].map(([x, z]) => ctx.thrower.rock(group, x, z)),
  ];

  function getOut(reload) {
    seated = false;
    player.seated = false; player.frozen = false; player.lookLimit = null; player.flashOn = true;
    const p = inCar(-1.7, 0, 0.2);   // out of the driver's door
    player.set(p.x, p.z, 0);
    player.eye = 1.65;
    ctx.compass.set(new THREE.Vector3(0, 0, DOOR_Z), 1);   // Julian's phone: a weak signal, far under the building
    cabin.intensity = 0;
    rain.mesh.visible = true;
    ctx.status('bct_listening');
    ctx.objective('obj_reach_door');
    if (!reload) ctx.checkpoint('outside');
  }

  return {
    group, colliders, interactables, fog, background,
    // what to say if she has not moved on for a while (main.js shows it). The wipe re-tips itself.
    hint() {
      if (seated) {
        if (!called) return null;
        if (!remembered) return remembering ? null : ctx.found.has('photo') ? ['back', 'hint_photo_back'] : ['photo', 'tut_photo'];
        return !wiped ? null : !tapped ? (tapping ? null : ['tap', 'hint_tap']) : ['exit', 'hint_exit'];
      }
      if (opening) return null;
      const drag = (id, key, item) => [id + item.drag.progress, player.pos.distanceTo(item.pos) < 2.6 ? [key, ctx.interact.key(item)] : key];
      if (armed()) return shed.cut ? drag('pry', 'hint_pry', pryItem) : shed.hint(drag);
      return trunk.done ? ['crowbar', 'hint_crowbar'] : drag('trunk', 'hint_trunk', trunkItem);
    },
    debugSkip: () => shed.debugSkip(),
    splash(p) {
      const wet = puddles.some(([x, z, r]) => Math.hypot(p.x - x, p.z - z) < r);
      if (wet) waterMat.userData.addDrop(p.x, p.z, 2, ctx.time);
      return wet;
    },
    setQuality(high) {
      shed.repaint();
      rain.geo.setDrawRange(0, (high ? rain.n : 1500) * 2);
      dust.geometry.setDrawRange(0, high ? 700 : 200);
      mist.geometry.setDrawRange(0, high ? 90 : 30);
    },
    onEnter(at) {
      const out = at === 'outside' || at === 'shed';
      readPhone = false; called = false; remembering = false; remembered = false; wiped = false; tapping = false; tapped = false; seated = true; opening = false; falling = false; strike = 0; nextStrike = 5;
      hinge.rotation.y = 0; cabin.intensity = 1.1;
      paintTag(); signArt.paint(); badgeArt.paint(); orderArt.paint(); vanSlider.reset();
      photo.visible = order.visible = true;
      if (!out) { ctx.found.clear(); ctx.inventory.delete('badge'); ctx.inventory.delete('crowbar'); ctx.inventory.delete('cutters'); }
      shed.onEnter(at);
      badge.visible = !ctx.inventory.has('badge'); trunkBar.visible = !ctx.inventory.has('crowbar'); trunk.reset(); pry.reset();
      paintFog();
      for (const l of links) { l.m.position.copy(l.home); l.vy = 0; }
      const seat = inCar(-0.38, 0, 0.1);
      player.set(seat.x, seat.z, CAR_YAW, -0.08);
      player.seated = true; player.frozen = true; player.eye = 1.18; player.flashOn = false;
      player.lookLimit = { yaw0: CAR_YAW, yaw: 1.3, pitch: 0.6 };
      player.flash.intensity = 0;
      player.onStep = p => { if (inPuddle()) waterMat.userData.addDrop(p.pos.x, p.pos.z, 1, ctx.time); };
      rain.mesh.visible = false;
      ctx.status('bct_offline');
      ctx.objective(null);
      if (out) { wiped = tapped = called = remembered = true; fogGlass.material.opacity = 0; getOut(true); }
      if (at === 'shed') { trunk.restore(); player.set(SHED.x1 - 1.5, -15.5, Math.PI / 2); }
    },
    intro() {
      ctx.location('intro_1', 3);
      ctx.after(3.8, () => ctx.location('intro_2', 3));
      ctx.after(7.6, () => ctx.location('intro_3', 3));
      ctx.after(11.6, () => ctx.phone.open(() => {   // texts, then his last video call
        readPhone = true;
        ctx.phone.video(key => ctx.caption(key, { name: 'name_julian', hands: false }), () => {
          called = true;
          ctx.after(1.5, () => ctx.tutorial('tut_photo', 0, false, () => ctx.found.has('photo')));   // a short pause after the static
        });
      }));
    },
    introLength: 11.6,
    onReturn() {   // hard cut from the warm kitchen back to the cold car
      remembered = true; photo.visible = true;
      wipeTip();
    },
    onModeChange() { if (seated && remembered && !wiped) wipeTip(); },
    update(dt) {
      updateWipe(dt);
      shed.update(dt);
      glassWait += dt;
      if (seated && glassWait > 0.05) {
        rainGlass.update(glassWait); glassWait = 0;
        if (fogDirty) { fogTex.needsUpdate = true; fogDirty = false; }
      }
      // what the hands are doing follows what the player is aiming at
      const now = ctx.interact.current, hands = ctx.hands;
      // she leans her head to the right while her hand is at her ear
      const lean = hands.gesture === 'tap' && hands.left > 0 ? -0.09 : 0;
      player.roll += (lean - player.roll) * Math.min(1, dt * 6);
      hands.set(now === pryItem || shed.cutTool(now) ? 'pull' : now === wipeItem ? 'wipe' : now === trunkItem || now === vanItem ? 'reach' : 'idle');
      hands.offset[0] = (cursor.u - 0.5) * 0.3; hands.offset[1] = (0.5 - cursor.v) * 0.14;
      const tool = now === pryItem || shed.pryTool(now) ? doorBar : shed.cutTool(now) ? shed.handCutters : null;
      if (tool) hands.holdTool(tool);
      else if (hands.tool === doorBar || hands.tool === shed.handCutters) hands.holdTool(ctx.thrower.carried ? ctx.thrower.held : null);
      doorPoint.x = THREE.MathUtils.clamp(player.pos.x, -0.9, 0.9);
      if (!seated) { rain.mesh.visible = !shed.inside(); player.inWater = inPuddle(); rain.update(dt, player.pos.x, player.pos.z); }
      sky.position.set(player.pos.x, 0, player.pos.z);
      dust.position.set(Math.sin(ctx.time * 0.11) * 0.6, Math.sin(ctx.time * 0.3) * 0.08, Math.sin(ctx.time * 0.07) * 0.6 - 4);
      mist.position.set(Math.sin(ctx.time * 0.05) * 2, 0, Math.cos(ctx.time * 0.04) * 2 - 6);

      // door lamp: tired bulb. Steady when "reduce flashing" is on.
      const s = settings.reduceFlashing ? 1 : (Math.sin(ctx.time * 13) + Math.sin(ctx.time * 31) > 1.3 ? 0.35 : 1);
      doorLamp.intensity = 14 * s; lampCone.material.uniforms.uK.value = 0.14 * s; lampHalo.material.opacity = 0.45 * s; lampPool.material.opacity = 0.22 * s;

      if (falling) {
        for (const l of links) {
          l.vy -= 9 * dt;
          l.m.position.y = Math.max(0.1, l.m.position.y + l.vy * dt);
          if (l.m.position.y > 0.1) l.m.position.z += dt * 0.25;
        }
        hinge.rotation.y = Math.min(1.45, hinge.rotation.y + dt * (hinge.rotation.y < 0.15 ? 0.3 : 1.6));
      }

      // silent lightning: one slow dim swell when "reduce flashing" is on, a double flicker when off
      nextStrike -= dt;
      if (nextStrike <= 0) { nextStrike = 7 + Math.random() * 9; strike = 2.5; }
      strike = Math.max(0, strike - dt);
      let k = 0;
      if (strike > 0) {
        const age = 2.5 - strike;
        k = settings.reduceFlashing ? Math.sin(age / 2.5 * Math.PI) * 0.12
          : age < 0.12 ? 0.8 : age < 0.22 ? 0.1 : Math.max(0, 0.6 - (age - 0.22));
      }
      hemi.intensity = (BASE_HEMI + k * 2) * shed.dim;
      moon.intensity = (BASE_MOON + k * 4) * shed.dim;
      sky.material.uniforms.uHor.value.copy(HOR).lerp(FLASH, k);
      sky.material.uniforms.uTop.value.copy(TOP).lerp(FLASH, k * 0.5);
    },
  };
}
