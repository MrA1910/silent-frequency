// The flooded pump hall (§19 step 10): three valves, pumps that surge and mask her footsteps, the Shadow Figure's second hunt,
// and a basin that drains to show the drawbridge to the stairs down.
// The hall runs from z = 0 (the door from Sub-Level 1) to z = -34; x = -9.2..9.2. Deep basin beyond z = -24.2.
import * as THREE from 'three';
import { COLORS, Patterns, Particles, makeWater, softDotTexture } from '../fx.js';
import { settings } from '../settings.js';
import { t } from '../i18n.js';
import { ACT1, surface, rbox, Batch, jitter, lightCone, glow, card, wrap, FONT } from '../look.js';
import { chalkArrow, lamp } from '../systems/guide.js';
import { makeWheel } from '../systems/drag.js';
import { makeHallBrain, HALL, BEAT } from '../entities/figureBrain.js';
import { createShadowFigure } from '../entities/shadowFigure.js';
import { createHaunt } from '../entities/figureFx.js';
import { placeIndoor } from './indoor.js';

const W = 9.2, EDGE = -24.2, END = -34, H = 5, DEEP = -2.2;
const PUMPS = [[-1, -7], [1, -14], [-1, -19.5]];        // [side, z]; housings at |x| 4.3..6.9, valves face the aisle
const SHALLOW = [0.12, 0.09, 0.06, 0.015], BASIN = [0.07, -0.6, -1.35, -2.5];   // water height with 0..3 pumps started
const SURGE = 8, CYCLE = 14;                            // seconds the pumps roar, out of every cycle
// crouched inside one of these she is hidden; lean = where a throw from there starts, so it clears the cover
const HIDES = [
  { x0: -W, x1: -6.9, z0: -8.7, z1: -5.3, lean: [-6.6, 2.1] },
  { x0: 6.9, x1: W, z0: -15.7, z1: -12.3, lean: [6.6, 2.1] },
  { x0: -W, x1: -6.9, z0: -21.2, z1: -17.8, lean: [-6.6, 2.1] },
  { x0: 7.05, x1: W, z0: -23.6, z1: -18.6, lean: [6.3, 1.6] },   // under the walkway
];

export function buildPumproom(ctx) {
  const { player, ripples, shake } = ctx;
  const group = new THREE.Group(), colliders = [];
  const Box = (x0, z0, x1, z1, y0 = 0, y1 = 6) => new THREE.Box3(new THREE.Vector3(x0, y0, z0), new THREE.Vector3(x1, y1, z1));
  const box = (...a) => colliders.push(Box(...a));
  let seed = 23;
  const R = (a, b) => a + (b - a) * ((seed = seed * 16807 % 2147483647) / 2147483647);

  const concrete = surface('concrete', { color: 0x969da1 });
  const trim = surface('concrete', { color: 0x666e73 });
  const floor = surface('floor', { color: 0x565d5b });
  const rust = surface('rust', { metalness: 0.45, color: 0xa88c7c });
  const metal = surface('metal', { metalness: 0.65, color: 0x9aa4ac });
  const dark = surface('metal', { color: 0x1c1f22, roughness: 0.9 });
  const green = surface('metal', { color: 0x4f6258, metalness: 0.5, roughness: 0.6 });
  const yellow = surface('metal', { color: 0xa8872a, metalness: 0.35, roughness: 0.65 });
  const red = surface('metal', { color: 0x8c2a20, metalness: 0.5, roughness: 0.5, vertexColors: false });
  const cyl = (r0, r1, h, seg = 12) => new THREE.CylinderGeometry(r0, r1, h, seg);

  /* ---------- shell ---------- */
  const b = new Batch();
  const part = (w, h, d, x, y, z, mat = concrete, o = {}) => b.add(rbox(w, h, d, 0.03), mat, x, y, z, o);
  part(W * 2, 0.4, -EDGE, 0, -0.21, EDGE / 2, floor, { ao: 0 });
  part(W * 2, 0.4, EDGE - END, 0, DEEP - 0.2, (EDGE + END) / 2, floor, { ao: 0, tint: 0.5 });   // basin floor
  part(W * 2, -DEEP, 0.3, 0, DEEP / 2, EDGE + 0.15, trim, { ao: 0, tint: 0.6 });                  // the drop
  part(W * 2 + 1, 0.3, -END + 1, 0, H + 0.15, END / 2, trim, { ao: 0, tint: 0.5 });
  for (const s of [-1, 1]) part(0.6, H - DEEP, -END + 1, s * (W + 0.3), (H + DEEP) / 2, END / 2);
  part(W * 2 + 1, H, 0.6, 0, H / 2, 0.3, concrete, { tint: 0.7 });
  for (const s of [-1, 1]) part(W - 0.85, H - DEEP, 0.6, s * (W + 0.85) / 2, (H + DEEP) / 2, END - 0.3);   // end wall, around the stair door
  part(1.7, H - 2.3, 0.6, 0, (H + 2.3) / 2, END - 0.3); part(1.7, -DEEP, 0.6, 0, DEEP / 2, END - 0.3);
  box(-W - 1, 0, W + 1, 1); box(-W - 1, END - 1, W + 1, END);
  box(-W - 1, END, -W, 0); box(W, END, W + 1, 0);
  box(-W, END, W, 0, H, 6);
  part(1.5, 2.0, 0.1, 0, 1.0, -0.04, rust);                                                     // the door she came through
  // stairs going down behind the drawbridge
  for (let i = 0; i < 7; i++) part(1.7, 0.2, 0.32, 0, -0.1 - i * 0.19, END - 0.6 - i * 0.3, trim, { ao: 0, tint: 0.8 - i * 0.1 });
  for (const s of [-1, 1]) part(0.2, 4.4, 2.6, s * 0.95, 0.4, END - 1.8, dark, { ao: 0, tint: 0.4 });
  part(2.1, 0.2, 2.6, 0, 2.4, END - 1.8, dark, { ao: 0, tint: 0.3 });
  const black = new THREE.Mesh(new THREE.PlaneGeometry(2.1, 4.4), new THREE.MeshBasicMaterial({ color: 0x000000 }));   // the stairs go on into the dark
  black.position.set(0, 0.4, END - 2.6); group.add(black);
  // landing in front of the stairs
  part(3.2, -DEEP, 2.4, 0, DEEP / 2, END + 1.2, trim, { ao: 0 });
  // ribs and beams
  for (let z = -4; z > END; z -= 5) {
    for (const s of [-1, 1]) part(0.3, H, 0.6, s * (W - 0.12), H / 2, z, trim);
    part(W * 2, 0.35, 0.5, 0, H - 0.17, z, trim, { ao: 0 });
  }
  // yellow line and posts along the drop, depth bars on the basin wall
  part(W * 2, 0.02, 0.18, 0, 0.01, EDGE + 0.12, yellow, { ao: 0 });
  for (const x of [-8, -6, -4, -2, 2, 4, 6, 8]) b.add(cyl(0.04, 0.04, 1, 8), yellow, x, 0.5, EDGE + 0.12);
  for (const s of [-1, 1]) {
    part(W - 1.2, 0.05, 0.05, s * (W + 1.2) / 2, 0.95, EDGE + 0.12, yellow, { ao: 0 });
    for (const y of [-0.6, -1.35]) part(0.04, 0.07, EDGE - END, s * (W - 0.02), y, (EDGE + END) / 2, yellow, { ao: 0 });
  }
  box(-W, EDGE - 0.2, -1.2, EDGE + 0.2, 0, 0.6); box(1.2, EDGE - 0.2, W, EDGE + 0.2, 0, 0.6);
  box(-1.45, END + 2.4, -1.2, EDGE, 0, 0.6); box(1.2, END + 2.4, 1.45, EDGE, 0, 0.6);   // the sides of the bridge
  box(-W, END, -1.45, END + 2.6, 0, 0.6); box(1.45, END, W, END + 2.6, 0, 0.6);
  const gate = Box(-1.2, EDGE - 0.2, 1.2, EDGE + 0.2, 0, 0.6);   // emptied once the drawbridge is down
  colliders.push(gate);

  /* ---------- pumps, valve walkways, the high walkway ---------- */
  for (const [s, z] of PUMPS) {
    const x = s * 5.6;
    part(2.6, 1.55, 3, x, 0.775, z, green);
    part(2.75, 0.18, 3.15, x, 1.66, z, metal, { ao: 0 });
    b.add(cyl(0.62, 0.62, 2.2, 16), green, x, 2.2, z, { rx: Math.PI / 2, ao: 0 });
    for (const dz of [-1.12, 1.12]) b.add(cyl(0.72, 0.72, 0.14, 16), rust, x, 2.2, z + dz, { rx: Math.PI / 2, ao: 0 });
    for (let i = 0; i < 5; i++) part(0.04, 0.08, 2.2, s * 4.28, 0.5 + i * 0.22, z, dark, { ao: 0 });
    box(Math.min(s * 4.3, s * 6.9), z - 1.5, Math.max(s * 4.3, s * 6.9), z + 1.5, 0, 1.75);
    // metal walkway in front of the valve
    part(1.5, 0.05, 3.6, s * 3.55, 0.025, z, metal, { ao: 0, tint: 0.7 });
    for (let i = 0; i < 9; i++) part(1.4, 0.02, 0.05, s * 3.55, 0.058, z - 1.6 + i * 0.4, dark, { ao: 0 });
    b.add(cyl(0.09, 0.11, 1.25, 10), rust, s * 4.14, 0.625, z);
    b.add(cyl(0.05, 0.05, 0.42, 8), metal, s * 3.93, 1.25, z, { rz: Math.PI / 2, ao: 0 });
  }
  part(2.3, 0.1, 5.4, 8.05, 1.9, -21.1, metal, { ao: 0, tint: 0.7 });
  for (const z of [-18.6, -21.1, -23.6]) { b.add(cyl(0.05, 0.05, 1.9, 8), rust, 6.98, 0.95, z); b.add(cyl(0.035, 0.035, 0.95, 6), yellow, 6.98, 2.42, z); }
  part(0.05, 0.05, 5.2, 6.98, 2.88, -21.1, yellow, { ao: 0 });
  box(6.4, -22.55, 7.1, -20.65, 0, 1);
  // desk by the door, rubble
  part(1.1, 0.06, 0.6, 2.6, 0.9, -0.75, rust, { ao: 0 });
  for (const x of [2.12, 3.08]) part(0.06, 0.9, 0.5, x, 0.45, -0.75, dark);
  box(2.05, -1.05, 3.15, -0.45, 0, 0.95);
  for (let i = 0; i < 60; i++) {
    const s = i % 2 ? 1 : -1;
    b.add(jitter(new THREE.IcosahedronGeometry(R(0.05, 0.15), 0), 0.04), trim, s * R(8.5, 9.05), 0.03, R(EDGE + 1, -1), { ry: R(0, 3), ao: 0 });
  }
  b.build(group);
  // Poly Haven props along the walls. The aisle (|x| < 2.9) is the Shadow Figure's path and the pump housings are the cover: keep both clear.
  // The three drums under the walkway replace the old box (its collider stays); the hat floats at (7.9, -10.2) and the cans lie in the hide spots.
  placeIndoor(group, colliders, [
    ['drum_steel', -8.7, -3.2], ['drum_steel', -8.2, -3.9], ['drum_plastic', -8.75, -4.8], ['drum_steel', 8.7, -2.3], ['drum_plastic', 8.3, -3.2], ['drum_plastic', 8.75, -1.2],
    ['military_crate_a', 8.4, -8.4, Math.PI / 2], ['military_crate_a', 8.4, -8.4, Math.PI / 2, { y: 0.3, nc: 1 }], ['drum_steel', 8.7, -11.0],
    ['drum_steel', -8.7, -11.2], ['drum_steel', -8.1, -11.9], ['military_crate_a', -8.4, -13.6, Math.PI / 2], ['military_crate_a', -8.4, -13.6, Math.PI / 2, { y: 0.3, nc: 1 }],
    ['drum_plastic', -8.7, -16.2], ['military_crate_b', 8.4, -17.0, Math.PI / 2],
    ['drum_steel', 6.75, -22.25, 0, { nc: 1 }], ['drum_steel', 6.75, -21.6, 0, { nc: 1 }], ['drum_steel', 6.75, -20.95, 0, { nc: 1 }],
  ]);

  // pipes stay separate meshes: they shake while the pumps roar
  const pipeGeo = cyl(1, 1, 1, 10);
  const pipes = [];
  const pipe = (r, len, x, y, z, rx = 0, rz = 0) => {
    const m = new THREE.Mesh(pipeGeo, rust);
    m.scale.set(r, len, r); m.position.set(x, y, z); m.rotation.set(rx, 0, rz);
    group.add(m); pipes.push({ m, x, y });
  };
  for (const s of [-1, 1]) pipe(0.19, -EDGE, s * 7.6, 3.9, EDGE / 2, Math.PI / 2);
  pipe(0.11, -EDGE, -1.1, 4.45, EDGE / 2, Math.PI / 2);
  for (const [s, z] of PUMPS) { pipe(0.16, 1.2, s * 5.6, 3.3, z); pipe(0.16, 2, s * 6.6, 3.9, z, 0, Math.PI / 2); }

  // fake ambient occlusion
  for (const s of [-1, 1]) {
    const low = glow(-EDGE, 0.9, 0x000000, 0.75, false); low.rotation.set(-Math.PI / 2, 0, Math.PI / 2); low.position.set(s * (W - 0.1), 0.006, EDGE / 2); group.add(low);
    const top = glow(-END, 1.2, 0x000000, 0.7, false); top.rotation.y = -s * Math.PI / 2; top.position.set(s * (W - 0.04), H, END / 2); group.add(top);
  }

  /* ---------- the drawbridge: up against the stair door until the water is gone ---------- */
  const span = END + 2.3 - EDGE;   // negative: hinge at the landing, reaching back to the edge
  const bridge = new THREE.Group(); bridge.position.set(0, 0, END + 2.3); group.add(bridge);
  const bb = new Batch(), len = -span;
  bb.add(rbox(2.4, 0.12, len, 0.03), metal, 0, -0.06, len / 2, { ao: 0, tint: 0.75 });
  for (let i = 0; i < 16; i++) bb.add(rbox(2.3, 0.03, 0.06, 0.01), dark, 0, 0.015, 0.3 + i * (len - 0.5) / 15, { ao: 0 });
  for (const s of [-1, 1]) {
    bb.add(rbox(0.06, 0.06, len, 0.015), yellow, s * 1.16, 0.95, len / 2, { ao: 0 });
    for (let i = 0; i < 4; i++) bb.add(cyl(0.035, 0.035, 0.95, 6), yellow, s * 1.16, 0.47, 0.3 + i * (len - 0.6) / 3, { ao: 0 });
  }
  bb.build(bridge);
  const grate = new THREE.Group();   // the drain she finds at the bottom
  grate.position.set(HALL.drain[0], 0, HALL.drain[1]);   // where the figure rises from, and sinks back into
  group.add(grate);
  const gb = new Batch();
  for (let i = 0; i < 9; i++) gb.add(rbox(0.08, 0.06, 2.2, 0.015), rust, -1 + i * 0.25, 0.03, 0, { ao: 0 });
  gb.build(grate);
  const drainHole = new THREE.Mesh(new THREE.PlaneGeometry(2.3, 2.3), new THREE.MeshBasicMaterial({ color: 0x000000 }));
  drainHole.rotation.x = -Math.PI / 2; drainHole.position.y = 0.005; grate.add(drainHole);

  /* ---------- the valve wheels ---------- */
  const wheelGeo = new Batch(), wheelRoot = new THREE.Group();
  wheelGeo.add(new THREE.TorusGeometry(0.4, 0.04, 10, 32), red, 0, 0, 0, { ry: Math.PI / 2, ao: 0 });
  for (let i = 0; i < 3; i++) wheelGeo.add(cyl(0.025, 0.025, 0.8, 8), red, 0, 0, 0, { rx: i * Math.PI / 3, ao: 0 });
  wheelGeo.add(cyl(0.08, 0.08, 0.1, 12), metal, 0, 0, 0, { rz: Math.PI / 2, ao: 0 });
  wheelGeo.build(wheelRoot);
  const lampOff = new THREE.Color(0x7a1a12), lampOn = new THREE.Color(0x38ff6a);
  const valves = PUMPS.map(([s, z]) => {
    const mesh = wheelRoot.clone(); mesh.position.set(s * 3.72, 1.25, z); group.add(mesh);
    const light = new THREE.Mesh(new THREE.SphereGeometry(0.06, 10, 8), new THREE.MeshBasicMaterial({ color: lampOff, fog: false }));
    light.position.set(s * 4.22, 1.95, z + 0.9); group.add(light);
    const spot = glow(1.4, 1.4, 0xffc27a, 0.16); spot.position.set(s * 4.2, 1.4, z); spot.rotation.y = -s * Math.PI / 2; group.add(spot);
    return { s, z, mesh, light, pos: mesh.position };
  });

  /* ---------- water ---------- */
  const shallowMat = makeWater(0), basinMat = makeWater(0);
  shallowMat.uniforms.uOpacity.value = 0.55; basinMat.uniforms.uOpacity.value = 0.93;
  const shallow = new THREE.Mesh(new THREE.PlaneGeometry(W * 2, -EDGE), shallowMat);
  shallow.rotation.x = -Math.PI / 2; shallow.position.set(0, SHALLOW[0], EDGE / 2); group.add(shallow);
  const basin = new THREE.Mesh(new THREE.PlaneGeometry(W * 2, EDGE - END), basinMat);
  basin.rotation.x = -Math.PI / 2; basin.position.set(0, BASIN[0], (EDGE + END) / 2); group.add(basin);
  for (const m of [shallowMat, basinMat]) {
    m.uniforms.uLightPos.value[0].set(0, H - 0.8, -8); m.uniforms.uLightCol.value[0].set(0xffc27a);
    m.uniforms.uLightPos.value[1].set(0, H - 0.8, -19); m.uniforms.uLightCol.value[1].set(0xffc27a);
  }
  const ring = (x, z, s) => (z > EDGE ? shallowMat : basinMat).userData.addDrop(x, z, s, ctx.time);
  // the scripted scare (once per run): a hand drawn in rings on the water beside her, which spreads out and is gone
  // the scripted scare is made of the water's own ripple rings (lit by the torch like all the water): a palm ring and five finger dents
  const handAt = new THREE.Vector3(), handDir = new THREE.Vector3();
  let handT = -1, handLook = 0, handForce = false, handStep = 0;   // -1 waiting, 0.. showing, -2 done
  const FINGERS = [[-0.3, 0.1], [-0.16, 0.34], [-0.04, 0.42], [0.09, 0.38], [0.2, 0.28]];   // [right, forward] from the palm, metres: thumb, then four fingers

  /* ---------- lights ---------- */
  group.add(new THREE.HemisphereLight(0x6d84a8, 0x1c1712, 1.7));
  const lamps = [-8, -19].map(z => {
    const l = new THREE.PointLight(0xffc27a, 16, 17, 1.5); l.position.set(0, H - 0.8, z);
    const bulb = new THREE.Mesh(new THREE.SphereGeometry(0.09, 10, 8), new THREE.MeshBasicMaterial({ color: 0xffdcaa, fog: false }));
    bulb.position.copy(l.position);
    const halo = glow(2.2, 2.2, 0xffc27a, 0.32); halo.position.copy(l.position);
    const cone = lightCone(3.8, 2.6, 0xffc27a, 0.07); cone.rotation.x = -Math.PI / 2; cone.position.copy(l.position);
    group.add(l, bulb, halo, cone);
    return l;
  });
  const exitLight = new THREE.PointLight(0xff2a20, 2.5, 10, 1.6); exitLight.position.set(0, 2.9, END + 0.7);
  const exitGlass = new THREE.Mesh(rbox(0.3, 0.14, 0.12, 0.04), new THREE.MeshBasicMaterial({ color: 0xff3a2a, fog: false }));
  exitGlass.position.set(0, 2.65, END + 0.15);
  group.add(exitLight, exitGlass);

  chalkArrow(group, -W + 0.02, 1.5, -2.5, Math.PI / 2);
  lamp(group, -1.9, 0.12, -1.6);

  /* ---------- things to find ---------- */
  const memoArt = card(384, 512, g => {
    g.fillStyle = '#4c5358'; g.fillRect(0, 0, 384, 512);
    g.fillStyle = '#d6cfb6'; g.fillRect(22, 44, 340, 450);
    g.fillStyle = '#7d848a'; g.fillRect(132, 14, 120, 48);
    g.textAlign = 'center'; g.fillStyle = '#17130f'; g.font = '700 30px ' + FONT; g.fillText(t('pumpmemo_title'), 192, 108, 300);
    g.fillRect(48, 124, 288, 3);
    g.font = '400 27px ' + FONT;
    let y = 176; for (const line of t('pumpmemo_body').split('\n')) y = wrap(g, line, 192, y, 318, 42) + 16;
    g.fillStyle = 'rgba(90,60,20,.18)'; g.beginPath(); g.arc(290, 430, 58, 0, 7); g.fill();   // coffee ring
  });
  const paper = (art, w, h) => new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ map: art.tex, color: 0x9a9a9a, side: THREE.DoubleSide }));
  const memo = paper(memoArt, 0.24, 0.32);
  memo.rotation.set(-Math.PI / 2, 0, 0.2); memo.position.set(2.55, 0.94, -0.75); group.add(memo);

  const makeHat = () => {
    const g = new THREE.Group();
    const shell = surface('rust', { color: 0xc99b2e, vertexColors: false, roughness: 0.5, side: THREE.DoubleSide });
    g.add(new THREE.Mesh(new THREE.SphereGeometry(0.13, 20, 10, 0, Math.PI * 2, 0, Math.PI / 2), shell));
    const brim = new THREE.Mesh(cyl(0.165, 0.165, 0.012, 28), shell); g.add(brim);
    const ridge = new THREE.Mesh(new THREE.TorusGeometry(0.132, 0.014, 6, 24, Math.PI), shell); ridge.rotation.y = Math.PI / 2; g.add(ridge);
    return g;
  };
  const hat = makeHat(); group.add(hat);

  const has = id => ctx.inventory.has(id);
  const look = (id, obj, make, thought) => () => {
    obj.visible = false; ctx.found.add(id);
    ctx.inspect.open(make(), {
      titleKey: 'item_' + id,
      details: [{ normal: new THREE.Vector3(0, 0, 1), captionKey: thought }],
      onKeep() { ctx.inventory.add(id); }, onBack() { obj.visible = true; },
    });
  };

  ctx.addViewer('pumpmemo', () => paper(memoArt, 0.24, 0.32), 'pumpmemo_thought', () => memoArt.paint());
  ctx.addViewer('hardhat', makeHat, 'hardhat_thought');

  /* ---------- state ---------- */
  const brain = makeHallBrain(), figure = createShadowFigure();
  figure.object.visible = false; group.add(figure.object);   // no wall shadow here: that one is made for the corridor
  const haunt = createHaunt(ctx, figure, brain);
  let stage, kicked, clock, surging, down, creak, pulse, beat, status, told, deepTold;
  const hide = () => (player.crouching ? HIDES.find(h => player.pos.x > h.x0 && player.pos.x < h.x1 && player.pos.z > h.z0 && player.pos.z < h.z1) : null);

  function valveDone() {
    stage++;
    ctx.hands.kick(); shake.add(0.5); clock = 0;
    if (stage === 1) {
      brain.start(6);
      ctx.tutorial('warn_pump_figure', 7, true);
    } else if (stage === 3) {
      brain.drain(); surging = false;
      ctx.tutorial(null); ctx.objective('obj_pump_stairs'); ctx.checkpoint('pump_done');
    }
  }
  // literal settings on each wheel: test/systems.mjs reads them from here
  const onTurn = i => v => { valves[i].mesh.rotation.x = v * Math.PI * 6; };
  const wheels = [
    makeWheel({ pixels: 170, onChange: onTurn(0), onDone: valveDone }),
    makeWheel({ pixels: 170, onChange: onTurn(1), onDone: valveDone }),
    makeWheel({ pixels: 170, onChange: onTurn(2), onDone: valveDone }),
  ];
  const stuck = () => !kicked && !wheels[1].done && wheels[1].value >= wheels[1].limit - 0.01;

  const valveItems = valves.map((v, i) => ({ pos: v.pos, radius: 2.3, icon: 'drag', drag: wheels[i],
    promptKey: 'p_valve', holdKey: 'p_valve_hold', enabled: () => !wheels[i].done && !(i === 1 && stuck()) && !haunt.scaring }));
  const interactables = [
    ...valveItems,
    { pos: valves[1].pos, radius: 2.3, icon: 'hand', promptKey: 'p_kick', enabled: stuck,
      use() {
        kicked = true; wheels[1].limit = 1;
        ctx.hands.kick(); shake.add(0.55);
        ctx.vibes.emit({ pos: valves[1].pos.clone(), strength: 7, source: 'valve' });
        ripples.emit({ pos: valves[1].pos, color: COLORS.silver, strength: 1 });
      } },
    { pos: memo.position, radius: 2.4, icon: 'eye', promptKey: 'p_pumpmemo', enabled: () => !has('pumpmemo'),
      use: look('pumpmemo', memo, () => { memoArt.paint(); return paper(memoArt, 0.24, 0.32); }, 'pumpmemo_thought') },
    { pos: hat.position, radius: 2.4, icon: 'eye', promptKey: 'p_hardhat', enabled: () => !has('hardhat'),
      use: look('hardhat', hat, makeHat, 'hardhat_thought') },
    { pos: new THREE.Vector3(0, 1.2, END + 0.4), radius: 2.8, icon: 'hand', promptKey: 'p_pumpstairs', enabled: () => down >= 1,
      use() { ctx.hands.play('press', 0.8); ctx.goto('dorm'); } },
  ];
  for (const h of HIDES) {
    interactables.push({ marker: true, icon: 'foot', pos: new THREE.Vector3((h.x0 + h.x1) / 2, 0.4, (h.z0 + h.z1) / 2), radius: 7, enabled: () => brain.active && !hide() });
  }
  const canGeo = cyl(0.04, 0.04, 0.12, 14), canMat = surface('rust', { vertexColors: false, color: 0xb0a090, metalness: 0.6 });
  for (const [x, z] of [[-2.6, -1.6], [-2.2, -2], [-7.6, -6], [-7.9, -8], [7.7, -12.9], [8.1, -15], [-7.7, -18.5], [-8, -20.4], [7.7, -19.2], [8.2, -23]])
    interactables.push(ctx.thrower.rock(group, x, z, { y: 0.06, geo: canGeo, mat: canMat, promptKey: 'p_pick_can' }));

  /* ---------- drips and dust ---------- */
  const soft = softDotTexture();
  const drops = new Particles(group, 40, { color: 0xbcd0e0, size: 0.05, map: soft, gravity: -9.8, opacity: 0.9 });
  const drips = [[-7.6, 3.7, -4], [7.6, 3.7, -9], [-1.1, 4.3, -13], [7.6, 3.7, -18], [-7.6, 3.7, -23]]
    .map(([x, y, z]) => ({ x, y, z, every: R(1.8, 4), left: R(0.3, 3), falling: -1 }));
  const n = 320, dustPos = new Float32Array(n * 3);
  for (let i = 0; i < n; i++) dustPos.set([R(-W, W), R(0.1, H), R(END, 0)], i * 3);
  const dustGeo = new THREE.BufferGeometry(); dustGeo.setAttribute('position', new THREE.BufferAttribute(dustPos, 3));
  group.add(new THREE.Points(dustGeo, new THREE.PointsMaterial({ map: soft, size: 0.025, opacity: 0.4, color: 0x9fb4cc, transparent: true, depthWrite: false })));

  const thud = Patterns.thudDrag(BEAT);
  const leanOut = new THREE.Vector3();
  let paintedFor = '';
  function repaint() { if (paintedFor !== settings.lang) { paintedFor = settings.lang; memoArt.paint(); } }
  function setStatus(key) { if (key !== status) { status = key; ctx.status(key); } }

  function updatePumps(dt) {
    const was = surging;
    surging = stage > 0 && stage < 3 && clock % CYCLE < SURGE;
    clock += dt;
    brain.masked = surging;
    if (surging && !was) {   // the roar draws it to the running pump farthest from Maya, or the last valve can never be turned
      const far = ([s, z]) => Math.hypot(s * 2.9 - player.pos.x, z - player.pos.z);
      const [s, z] = PUMPS.filter((_, i) => wheels[i].done).sort((a, b) => far(b) - far(a))[0] ?? PUMPS[0];
      if (clock > 7) ctx.vibes.emit({ pos: new THREE.Vector3(s * 4.2, 1, z), strength: 9, source: 'pump' });
    }
    if (surging && brain.active && !told.mask) { told.mask = true; ctx.tutorial('tut_mask', 0, false, () => !surging); }
    pulse -= dt;
    if (surging && pulse <= 0) {
      pulse = 0.75;
      wheels.forEach((w, i) => {
        if (!w.done) return;
        const [s, z] = PUMPS[i];
        ripples.emit({ pos: new THREE.Vector3(s * 5.6, 1.5, z), color: COLORS.silver, strength: 1, range: 30, life: 1.3 });
        ring(s * 3.6, z, 2.6);
      });
      shake.add(0.1);
    }
    const amp = surging ? 0.018 : 0;
    for (const p of pipes) { p.m.position.x = p.x + amp * Math.sin(ctx.time * 41 + p.y); p.m.position.y = p.y + amp * Math.sin(ctx.time * 53 + p.x); }
    setStatus(surging ? 'bct_masked' : brain.active ? 'bct_warning' : 'bct_listening');
  }

  function updateValves(dt) {
    valves.forEach((v, i) => v.light.material.color.copy(wheels[i].done ? lampOn : lampOff));
    const it = ctx.interact.current, i = valveItems.indexOf(it);
    creak -= dt;
    if (i >= 0 && wheels[i].value !== (it.last ?? 0)) {   // a turning valve creaks
      if (creak <= 0 && wheels[i].value > (it.last ?? 0)) {
        creak = 1.3;
        ripples.emit({ pos: v3.copy(valves[i].pos), color: COLORS.silver, strength: 0.6, life: 1 });
        ctx.vibes.emit({ pos: valves[i].pos.clone(), strength: 6, source: 'valve' });
      }
      it.last = wheels[i].value;
    }
    if (stuck() && !told.kick) { told.kick = true; ctx.tutorial('tut_kick', 0, false, () => kicked); }
  }
  const v3 = new THREE.Vector3();

  function updateHand(dt) {
    // once per run: she is looking down at the water 2-6 m ahead (so it is in the torch, near the middle of the view); a hand of rings opens beside that spot
    if (handT === -1 && (handForce || (stage < 3 && !brain.active && clock > 10)) && player.pos.z < -3 && player.pos.z > -22 && !ctx.interact.dragging && !ctx.tipUp) {
      const f = player.forward(v3), wy = (player.pos.z > EDGE ? shallow : basin).position.y + 0.03, c = player.camera.position;
      const dist = f.y < -0.25 ? (c.y - wy) / -f.y : 0;
      handLook = dist > 2 && dist < 6 ? handLook + dt : 0;
      if (handLook > 0.5 && ctx.once('pumphand')) {
        const r = player.yaw, x = c.x + f.x * dist + Math.cos(r) * 0.55, z = c.z + f.z * dist - Math.sin(r) * 0.55;
        handT = 0; handStep = 0; handAt.set(x, wy, z); handDir.set(f.x, 0, f.z).normalize();
        ripples.emit({ pos: handAt.clone(), color: COLORS.silver, strength: 0.3, life: 1.2 });
      }
    }
    if (handT < 0) return;
    handT += dt;
    // beats: the palm and the five finger dents, then the palm and the fingers again, fainter
    const beats = [[0, 0.7, 0.6], [0.8, 0.5, 0.45], [1.7, 0.35, 0.3]];
    while (handStep < beats.length && handT >= beats[handStep][0]) {
      const [, ps, fs] = beats[handStep++], rx = -handDir.z, rz = handDir.x;   // right = forward turned a quarter
      ring(handAt.x, handAt.z, -ps);
      for (const [a, b] of FINGERS) ring(handAt.x + rx * a * 1.3 + handDir.x * b * 1.3, handAt.z + rz * a * 1.3 + handDir.z * b * 1.3, -fs);
    }
    if (handT >= 3.4) handT = -2;
  }

  function updateFigure(dt) {
    if (haunt.scaring) { haunt.caught(dt); return; }
    haunt.flash(dt);
    const event = brain.update(dt, player.pos, !!hide());
    if (event === 'gone') { ctx.tutorial(null); }
    if (haunt.caught(dt)) return;
    figure.object.visible = !['off', 'wait', 'gone'].includes(brain.state);
    if (!figure.object.visible) return;
    figure.animate(dt, ctx.time, brain);
    figure.fade.value = 1 - brain.sink;
    figure.object.position.y = -2.3 * brain.sink;   // it goes down into the drain's shadow
    ctx.enemyAt(figure.object.position);
    const now = Math.floor(brain.clock / BEAT);
    if (brain.moving && now !== beat) {
      beat = now;
      shake.add(0.4 * Math.max(0, 1 - Math.hypot(brain.x - player.pos.x, brain.z - player.pos.z) / 18));
      ring(brain.x, brain.z, 2);
    }
  }

  const area = {
    group, colliders, interactables, envIntensity: 0.25, brain, wheels,
    fog: new THREE.FogExp2(ACT1.fog, 0.048),
    get stage() { return stage; }, get surging() { return surging; },
    ...(ctx.debug ? { fear() { handForce = true; } } : {}),   // testing: skip the waiting (it still needs her eyes on the water)
    splash(p) { if (stage >= 3) return false; ring(p.x, p.z, 2.5); return true; },
    throwFrom() { const h = hide(); return h ? leanOut.set(h.lean[0], h.lean[1], Math.max(h.z0 + 0.4, Math.min(h.z1 - 0.4, player.pos.z))) : null; },
    hint() {
      if (down >= 1) return ['stairs', 'hint_pumpstairs'];
      if (stage >= 3 || brain.state === 'check' || brain.state === 'sniff' || brain.state === 'lunge') return null;
      if (stuck()) return ['kick', 'hint_kick'];
      const next = valveItems.find(it => !it.drag.done);
      return next && ['valve' + stage + next.drag.progress, player.pos.distanceTo(next.pos) < 2.6 ? ['hint_valves', ctx.interact.key(next)] : 'hint_valves'];
    },
    setQuality(high) { dustGeo.setDrawRange(0, high ? n : 90); repaint(); },
    onLeave() { haunt.leave(); },
    onEnter(at) {
      const done = at === 'pump_done';
      haunt.reset();
      brain.reset(); if (done) brain.drain();
      for (const w of wheels) { w.reset(); if (done) w.restore(); }
      for (const it of valveItems) it.last = done ? 1 : 0;
      wheels[1].limit = done ? 1 : 0.34;
      handT = -1; handLook = 0; handForce = false; handStep = 0;
      stage = done ? 3 : 0; kicked = done; clock = 0; surging = false; creak = pulse = 0; beat = -1; status = null;
      told = { mask: done, kick: done, throw: done }; deepTold = -99;
      down = done ? 1 : 0;
      shallow.position.y = SHALLOW[stage]; basin.position.y = BASIN[stage];
      bridge.rotation.x = done ? 0 : -Math.PI / 2;
      if (done) gate.makeEmpty(); else gate.set(new THREE.Vector3(-1.2, 0, EDGE - 0.2), new THREE.Vector3(1.2, 0.6, EDGE + 0.2));
      figure.object.visible = false;
      memo.visible = !has('pumpmemo'); hat.visible = !has('hardhat');
      drops.clear(); repaint();
      if (done) player.set(0, -21.5, 0); else player.set(0, -1.3, 0);
      player.inWater = !done;
      player.onStep = p => { if (stage < 3) ring(p.pos.x, p.pos.z, 1.2); };
      ctx.vibes.subscribe(e => {
        if (brain.hear(e, player.pos) && e.source === 'valve' && brain.state === 'check') ctx.tutorial('warn_heard', 5, true);
      });
      ripples.addEmitter({ getPos: () => brain, color: COLORS.amber, strength: 1, range: 30, active: () => brain.active, pattern: () => (brain.moving ? thud(brain.clock) : 0) });
      setStatus('bct_listening');
      ctx.objective(done ? 'obj_pump_stairs' : 'obj_valves');
      if (!at) { ctx.location('loc_pump', 4); ctx.checkpoint('pump'); }
    },
    update(dt) {
      if (ctx.thrower.carried && !told.throw && brain.active) { told.throw = true; ctx.tutorial('tut_throw', 9); }
      updatePumps(dt);
      updateValves(dt);
      updateHand(dt);
      updateFigure(dt);
      player.inWater = stage < 3;
      ctx.compass.set(v3.set(0, 0, END), stage >= 3 ? 3 : 1);
      if (stage < 3 && player.pos.z < EDGE + 1.3 && ctx.time - deepTold > 15) { deepTold = ctx.time; ctx.tutorial('tut_deep'); }

      // the water falls a stage per valve; once it is gone, the drawbridge comes down
      const ease = Math.min(1, dt * 0.7);
      shallow.position.y += (SHALLOW[stage] - shallow.position.y) * ease;
      basin.position.y += (BASIN[stage] - basin.position.y) * ease;
      if (stage >= 3 && down < 1 && basin.position.y < -1.7) {
        down = Math.min(1, down + dt / 3);
        bridge.rotation.x = -Math.PI / 2 * (1 - down * down * (3 - 2 * down));
        if (down >= 1) { gate.makeEmpty(); shake.add(0.6); }
      }
      hat.position.set(7.9 + Math.sin(ctx.time * 0.4) * 0.15, shallow.position.y + 0.01, -10.2);
      hat.rotation.set(0.25, ctx.time * 0.1, 0.12);

      for (const d of drips) {
        if (d.falling < 0) {
          if ((d.left -= dt) > 0) continue;
          d.left = d.every; d.falling = Math.sqrt(2 * d.y / 9.8);
          drops.spawn(d.x, d.y, d.z, 0, 0, 0, d.falling);
        } else if ((d.falling -= dt) < 0) {
          if (stage < 3) ring(d.x, d.z, 0.9);
          ripples.emit({ pos: new THREE.Vector3(d.x, 0, d.z), color: COLORS.silver, strength: 0.3, range: 9, life: 0.8 });
        }
      }
      drops.update(dt);
      const k = settings.reduceFlashing ? 0.88 + 0.12 * Math.sin(ctx.time * 1.6) : Math.sin(ctx.time * 11) + Math.sin(ctx.time * 29) > 1.4 ? 0.35 : 1;
      lamps[0].intensity = 16 * k; lamps[1].intensity = 16 * (surging ? 0.6 + 0.4 * k : k);
    },
  };
  return area;
}
