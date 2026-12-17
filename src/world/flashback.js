// Flashback: a warm kitchen seen by young Maya. Mom turns and signs. Look and walk a few steps only.
// Entered with ctx.visit('flashback'); ends with a hard cut back (ctx.leave()), or hold E to skip.
import * as THREE from 'three';
import { rbox, Batch, glow, lightCone } from '../look.js';
import { softDotTexture } from '../fx.js';
import { img } from '../assets.js';

const END = 36, SKIP = 1.5;
// [time, caption]; the last one is the "I love you" sign
const LINES = [[7, 'mom_1'], [13.5, 'mom_2'], [19.5, 'mom_3'], [26, 'mom_4']];

// mom_body covers this box of the concept sheet (tools/crop-concepts.js); her hands are traced in the same pixels.
const BODY = { x: 230, y: 90, w: 805, h: 1359 };
const HANDS = [
  [[478, 745], [500, 690], [525, 605], [545, 610], [552, 668], [600, 620], [650, 600], [697, 628], [690, 652], [692, 712], [645, 762], [550, 818], [508, 802]],
  [[598, 800], [625, 772], [665, 775], [722, 770], [716, 728], [740, 722], [765, 768], [815, 850], [792, 918], [700, 908], [618, 866], [612, 838], [652, 834], [598, 816]],
];
const METRE = 1.02 / BODY.h, TOP = 1.7;   // metres per sheet pixel; height of the top of her hair
const toWorld = (x, y) => [(x - BODY.x - BODY.w / 2) * METRE, TOP - (y - BODY.y) * METRE];

export function canvasTexture(c) {
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace;
  return t;
}
export function trace(g, points, map) {
  g.beginPath();
  points.forEach(([x, y], i) => g[i ? 'lineTo' : 'moveTo'](...map(x, y)));
  g.closePath();
}
// The whole figure without hands (cardigan from lower down covers them), with soft dark legs to the floor.
function momBody() {
  const source = img('mom_body'), k = source.width / BODY.w, map = (x, y) => [(x - BODY.x) * k, (y - BODY.y) * k];
  const c = document.createElement('canvas'); c.width = source.width; c.height = Math.ceil(TOP / METRE * k);
  const g = c.getContext('2d');
  g.filter = 'blur(2px)'; g.fillStyle = '#2c211b';
  for (const [x0, x1] of [[0.29, 0.49], [0.52, 0.72]]) g.fillRect(x0 * c.width, source.height - 40, (x1 - x0) * c.width, c.height);
  g.filter = 'none';
  g.drawImage(source, 0, 0);
  const patch = document.createElement('canvas'); patch.width = source.width; patch.height = source.height;
  const p = patch.getContext('2d');
  p.filter = 'blur(5px)'; p.lineWidth = 22 * k; p.strokeStyle = p.fillStyle = '#000';
  for (const hand of HANDS) { trace(p, hand, map); p.fill(); p.stroke(); }
  p.filter = 'none';
  p.globalCompositeOperation = 'source-in';
  p.drawImage(source, 0, -360 * k);
  g.drawImage(patch, 0, 0);
  return canvasTexture(c);
}
// One of her hands cut from the figure, plus where it rests (world units).
function chestHand(points) {
  const source = img('mom_body'), k = source.width / BODY.w;
  const xs = points.map(p => p[0]), ys = points.map(p => p[1]);
  const x0 = Math.min(...xs), y0 = Math.min(...ys), w = Math.max(...xs) - x0, h = Math.max(...ys) - y0;
  const c = document.createElement('canvas'); c.width = w * k; c.height = h * k;
  const g = c.getContext('2d');
  g.filter = 'blur(2px)'; trace(g, points, (x, y) => [(x - x0) * k, (y - y0) * k]); g.fill();
  g.filter = 'none'; g.globalCompositeOperation = 'source-in';
  g.drawImage(source, -(x0 - BODY.x) * k, -(y0 - BODY.y) * k);
  return { map: canvasTexture(c), w: w * METRE, h: h * METRE, home: toWorld(x0 + w / 2, y0 + h / 2) };
}

function woodTexture() {
  const c = document.createElement('canvas'); c.width = c.height = 256;
  const g = c.getContext('2d');
  for (let x = 0; x < 256; x += 32) {
    g.fillStyle = `hsl(28, 46%, ${34 + Math.random() * 10}%)`; g.fillRect(x, 0, 32, 256);
    for (let i = 0; i < 26; i++) { g.fillStyle = 'rgba(60,30,10,.2)'; g.fillRect(x + Math.random() * 30, Math.random() * 256, 1.5, 20 + Math.random() * 60); }
    g.fillStyle = 'rgba(40,20,5,.55)'; g.fillRect(x, 0, 1.5, 256);
  }
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.wrapS = t.wrapT = THREE.RepeatWrapping;
  return t;
}

export function buildFlashback(ctx) {
  const { player } = ctx;
  const group = new THREE.Group();
  const std = (color, roughness = 0.8, extra = {}) => new THREE.MeshStandardMaterial({ color, roughness, vertexColors: true, ...extra });
  const wood = std(0xffffff, 0.65, { map: woodTexture() });
  const wall = std(0xe2b77c, 0.95), cream = std(0xf2e3c4, 0.7), green = std(0x7e8f63, 0.75), steel = std(0xb9b2a4, 0.35, { metalness: 0.6 });
  const b = new Batch();
  const add = (w_, h, d, mat, x, y, z, o = {}) => b.add(rbox(w_, h, d, 0.03), mat, x, y, z, { ao: 0, tint: 1, ...o });
  add(4.4, 0.1, 5.4, wood, 0, -0.05, 0);
  add(4.4, 2.8, 0.1, wall, 0, 1.4, -2.55, { ao: 0.6 }); add(4.4, 2.8, 0.1, wall, 0, 1.4, 2.55, { ao: 0.6 });
  add(0.1, 2.8, 5.2, wall, -2.2, 1.4, 0, { ao: 0.6 }); add(0.1, 2.8, 5.2, wall, 2.2, 1.4, 0, { ao: 0.6 });
  add(4.4, 0.1, 5.4, cream, 0, 2.85, 0);
  add(3.4, 0.86, 0.6, green, 0, 0.43, -2.2); add(3.5, 0.06, 0.66, wood, 0, 0.9, -2.18);   // counter
  for (const x of [-1.3, -0.45, 0.45, 1.3]) { add(0.76, 0.66, 0.03, cream, x, 0.43, -1.89); add(0.05, 0.14, 0.04, steel, x + 0.28, 0.5, -1.86); }
  add(1.5, 0.07, 0.14, wood, 0, 1.3, -2.46); add(1.5, 0.07, 0.1, wood, 0, 2.25, -2.48);   // window frame
  for (const x of [-0.72, 0, 0.72]) add(0.06, 0.95, 0.08, wood, x, 1.78, -2.47);
  for (const x of [-0.95, 0.95]) add(0.34, 1.2, 0.08, std(0xc7643f, 0.9), x, 1.75, -2.45);   // curtains
  add(1.1, 0.05, 0.8, wood, -1.45, 0.72, 0.1);   // table and chair
  for (const x of [-1.9, -1.0]) for (const z of [-0.22, 0.42]) add(0.06, 0.7, 0.06, wood, x, 0.36, z);
  add(0.42, 0.05, 0.42, wood, -1.3, 0.46, 0.85); add(0.42, 0.5, 0.05, wood, -1.3, 0.74, 1.06);
  for (const [x, z] of [[-1.47, 0.68], [-1.13, 0.68], [-1.47, 1.02], [-1.13, 1.02]]) add(0.04, 0.45, 0.04, wood, x, 0.23, z);
  b.add(new THREE.CylinderGeometry(0.13, 0.15, 0.2, 20), steel, 0.95, 1.03, -2.15, { ao: 0, tint: 1 });   // kettle
  b.add(new THREE.TorusGeometry(0.1, 0.015, 8, 20, Math.PI), steel, 0.95, 1.13, -2.15, { ao: 0 });
  for (const [x, z, col] of [[-1.3, 0, 0xc7643f], [-1.65, 0.25, 0x4f7a8c]]) b.add(new THREE.CylinderGeometry(0.05, 0.045, 0.1, 14), std(col, 0.4), x, 0.8, z, { ao: 0, tint: 1 });
  for (const x of [-1.2, -0.95, -0.7]) b.add(new THREE.CylinderGeometry(0.07, 0.07, 0.22, 14), std(0xd9a441, 0.3), x, 1.04, -2.3, { ao: 0 });   // jars
  b.build(group);

  const pane = new THREE.Mesh(new THREE.PlaneGeometry(1.44, 0.92), new THREE.MeshBasicMaterial({ color: 0xffd58a, fog: false }));
  pane.position.set(0, 1.78, -2.49); group.add(pane);
  const halo = glow(3, 2.2, 0xffc46b, 0.35); halo.position.set(0, 1.8, -2.35); group.add(halo);
  const beam = lightCone(3.2, 1.3, 0xffd08a, 0.09); beam.position.set(0, 2.0, -2.4); beam.rotation.set(-0.45, Math.PI, 0); group.add(beam);
  const sun = new THREE.PointLight(0xffb259, 5, 8, 1.6); sun.position.set(0.2, 1.9, -1.9);
  const lampLight = new THREE.PointLight(0xffdca8, 7, 9, 1.6); lampLight.position.set(-0.5, 2.3, 0.6);
  const shade = new THREE.Mesh(new THREE.ConeGeometry(0.26, 0.18, 20, 1, true), new THREE.MeshBasicMaterial({ color: 0xffdca8, side: THREE.DoubleSide }));
  shade.position.set(-0.5, 2.45, 0.6);
  group.add(new THREE.HemisphereLight(0xffe6bd, 0x7a4c2c, 1.5), sun, lampLight, shade);
  const motes = new THREE.BufferGeometry(), mp = new Float32Array(300 * 3);
  for (let i = 0; i < 300; i++) mp.set([(Math.random() - 0.5) * 3.6, Math.random() * 2.4, (Math.random() - 0.5) * 4], i * 3);
  motes.setAttribute('position', new THREE.BufferAttribute(mp, 3));
  const dust = new THREE.Points(motes, new THREE.PointsMaterial({ map: softDotTexture(), size: 0.025, color: 0xffe2b0, transparent: true, opacity: 0.7, depthWrite: false }));
  group.add(dust);

  /* ---------- Mom: a soft cut-out that always faces Maya, so she reads as a memory ---------- */
  const mom = new THREE.Group(); mom.position.set(0.15, 0, -1.45); group.add(mom);
  const sway = new THREE.Group(); mom.add(sway);
  const layers = [];
  const layer = (map, w, h, order, parent = sway) => {
    const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h),
      new THREE.MeshBasicMaterial({ map, transparent: true, depthWrite: false, fog: false }));
    m.renderOrder = order; m.userData.noAO = true; parent.add(m); layers.push(m);
    return m;
  };
  const bodyMap = momBody();
  const warm = glow(1.1, 1.7, 0xffc46b, 0.22); warm.position.set(0, 1.15, -0.05); sway.add(warm);
  const bodyWidth = BODY.w * METRE;
  layer(bodyMap, bodyWidth, TOP, 1).position.y = TOP / 2;
  const echo = layer(bodyMap, bodyWidth, TOP, 2);   // faint second image: the edges of a memory never settle
  // side -1 is her right hand, on the left of the picture
  const limbs = HANDS.map((points, i) => {
    const rest = chestHand(points), hand = new THREE.Group(); sway.add(hand);
    const near = layer(rest.map, rest.w, rest.h, 3 + i, hand);
    const open = new THREE.Texture(img(i ? 'mom_hand_r' : 'mom_hand_l')); open.colorSpace = THREE.SRGBColorSpace; open.needsUpdate = true;
    const [ow, oh] = i ? [214 * METRE, 194 * METRE] : [235 * METRE, 242 * METRE];
    const far = layer(open, ow, oh, 5 + i, hand);
    return { side: i ? 1 : -1, hand, near, far, home: new THREE.Vector3(rest.home[0], rest.home[1], 0.02 + i * 0.005), angle: 0, mix: 0 };
  });
  const tint = new THREE.Color(), BACKLIT = new THREE.Color(0x3a2314), LIT = new THREE.Color(0xc4ab92);

  function poseHands(dt, t, mode) {
    const k = Math.min(1, dt * 7), beat = Math.floor(t * 1.9);
    for (const a of limbs) {
      const s = a.side, n = (Math.sin((beat * 3 + s) * 91.7) + 1) / 2;
      let x = a.home.x, y = a.home.y, angle = 0, mix = 0;
      if (mode === 'work') { x = s * 0.1; y = 0.98 + Math.sin(t * 5 + s) * 0.015; angle = s * 0.5; }
      if (mode === 'sign') {   // a new shape every beat: in front of the chest, apart, up or down
        x = a.home.x + s * n * 0.1 + Math.sin(t * 3 + s) * 0.015;
        y = a.home.y + (((beat + (s > 0 ? 1 : 0)) % 3) - 1) * 0.055 + Math.cos(t * 4 + s * 2) * 0.015;
        angle = s * (n - 0.5) * 0.9;
        mix = (beat + (s > 0 ? 1 : 0)) % 2;
      }
      if (mode === 'ily') { x = s < 0 ? -0.1 : a.home.x; y = s < 0 ? 1.34 : a.home.y - 0.12; mix = s < 0 ? 1 : 0; }
      a.angle += (angle - a.angle) * k;
      a.mix += (mix - a.mix) * Math.min(1, dt * 12);
      a.hand.position.x += (x - a.hand.position.x) * k;
      a.hand.position.y += (y - a.hand.position.y) * k;
      a.hand.position.z = a.home.z;
      a.hand.rotation.z = a.angle;
      a.near.material.opacity = 1 - a.mix; a.far.material.opacity = a.mix;
    }
  }

  const box = (x0, z0, x1, z1) => new THREE.Box3(new THREE.Vector3(x0, 0, z0), new THREE.Vector3(x1, 2, z1));
  const colliders = [box(-3, -3, 3, -0.45), box(-3, 1.75, 3, 3), box(-3, -3, -0.75, 3), box(1.1, -3, 3, 3)];
  const skip = document.getElementById('skip'), skipBar = skip.querySelector('.bar');
  let clock = 0, held = 0, next = 0;

  return {
    group, colliders, interactables: [], memory: true,
    fog: new THREE.FogExp2(0x3a2414, 0.02), envIntensity: 0.12,
    grade: { shadow: [0.055, 0.025, 0.0], high: [1.08, 1.0, 0.88], crush: 0 },
    onEnter() {
      clock = 0; held = 0; next = 0;
      player.set(0.1, 1.4, 0.05, 0.2);
      player.height = 1.05; player.eye = 1.05;   // a seven year old
      for (const a of limbs) a.hand.position.copy(a.home);
      poseHands(1, 0, 'work');
      ctx.tutorial('tut_memory', 5);
      skip.classList.remove('hidden'); skipBar.style.width = '0';
    },
    onLeave() { skip.classList.add('hidden'); },
    debugSkip() { ctx.leave(); },   // F8
    update(dt) {
      clock += dt;
      held = ctx.keys.KeyE ? held + dt : 0;
      skipBar.style.width = Math.min(100, held / SKIP * 100) + '%';
      if (clock >= END || held >= SKIP) return ctx.leave();
      // Until she turns she is a dim, narrow shape against the window; then the light finds her face.
      const turn = THREE.MathUtils.smoothstep(clock, 4, 6);
      const smile = THREE.MathUtils.smoothstep(clock, 25, 27);
      mom.rotation.y = Math.atan2(player.pos.x - mom.position.x, player.pos.z - mom.position.z);
      sway.scale.x = 1 - Math.sin(turn * Math.PI) * 0.45;
      sway.rotation.z = Math.sin(clock * 0.8) * 0.012 - smile * 0.02;
      sway.position.x = Math.sin(clock * 0.55) * 0.012;
      tint.copy(BACKLIT).lerp(LIT, turn);
      for (const m of layers) m.material.color.copy(tint);
      echo.position.set(Math.sin(clock * 1.3) * 0.012, TOP / 2 + Math.cos(clock * 1.1) * 0.008, 0.01);
      echo.material.opacity = 0.16;
      warm.material.opacity = 0.18 + Math.sin(clock * 0.9) * 0.03 + smile * 0.12;
      if (next < LINES.length && clock >= LINES[next][0]) ctx.caption(LINES[next++][1], { name: 'name_mom', ily: next === LINES.length });
      poseHands(dt, clock, clock < 4.5 ? 'work' : clock >= LINES[3][0] ? 'ily' : clock >= 6.5 ? 'sign' : 'rest');
      dust.position.y = Math.sin(clock * 0.25) * 0.08;
    },
  };
}
