// Outdoor props (Poly Haven, CC0) for the prologue: fence, dead trees, logs, stumps, rocks, weeds, shrubs.
// Every piece is placed by hand (same every time). One InstancedMesh per piece and mesh: shared geometry and materials, few draw calls.
import * as THREE from 'three';
import { loadParts } from '../assets.js';
import { murk } from '../look.js';

// [piece, x, z, yaw, scale]. The fence uses its own snap steps (see fenceRuns): wide panel 2 m, narrow panel 1 m, corner arms 1 m.
const TREES = [[-5.7, 3.4, 0.7, 1.0, 1], [5.8, -2.8, 2.1, 1.15, -1], [-5.9, -10.5, 4.0, 0.85, 1],
  [-11.4, -19.8, 1.3, 1.2, -1], [5.9, -13.8, 5.2, 0.95, 1], [5.8, -20.5, 3.1, 1.1, -1]];   // + or - = tilt direction (and which end is up)
const LYING = [['log_big', -7.0, -1.5, 1.35, 1], ['log_long', 6.7, 4.5, 1.7, 1], ['log_big', 7.2, -11.5, 1.6, 1],
  ['stump_01', -5.9, 9.2, 0.5, 1], ['stump_02', 5.8, 9.0, 2, 0.9], ['stump_01', 6.2, -17.0, 3.3, 1.1], ['stump_02', -12.2, -11.5, 4.4, 1]];
const ROCKS = [['rock_11', -5.6, -12.2, 0.4, 0.75], ['rock_13', -5.7, -18.7, 2.2, 0.6], ['rock_07', -8.8, -11.2, 1.1, 0.65], ['rock_10', -9.4, -19.4, 3, 0.7],
  ['rock_08', -5.3, 6.4, 0.8, 0.9], ['rock_12', 5.4, 10.6, 2.5, 0.85], ['rock_07', 5.5, -9.5, 4.2, 0.8], ['rock_13', -7.6, 7.2, 5.5, 0.7], ['rock_09', 6.2, 6.6, 1.3, 0.8],
  ['boulder_09', -5.9, 0.6, 1.9, 8], ['boulder_09', 6.3, -4.8, 0.2, 10], ['boulder_09', -5.1, -22.5, 3.7, 7]];   // boulder_09 is the pebble scan (rock_09.glb): scaled up
const BRANCHES = [['branch_a', -4.1, 3.5, 0.6, 1], ['branch_b', 3.9, 1.2, 2.2, 1], ['branch_c', -3.6, -3.6, 4.1, 1], ['branch_a', 4.2, -9.4, 1.4, 1.1],
  ['branch_b', -3.2, -9.2, 5.2, 1], ['branch_c', 3.4, -17.8, 0.3, 1.2], ['branch_a', -6.4, 4.7, 2.9, 1], ['branch_b', 6.7, 7.5, 3.6, 1],
  ['branch_c', 8.4, -9.4, 1.9, 1], ['branch_a', -10.6, -15.8, 0.9, 1], ['branch_b', 7.6, -16.4, 4.7, 1], ['branch_c', -7, -5, 2.4, 1.1]];
// shrubs (x1.5-2) at the fence and the path edges
const SHRUBS = [['shrub_a', -5.3, 4.1, 0.3, 1.8], ['shrub_c', 5.2, 3.0, 1.5, 1.6], ['shrub_b', -5.1, -5.6, 2.8, 2], ['shrub_d', 5.3, -5.8, 4.4, 1.7],
  ['shrub_a', 5.0, -8.6, 3.2, 1.9], ['shrub_b', -5.2, -8.4, 0.9, 1.6], ['shrub_c', 8.2, -6.4, 5.1, 1.8], ['shrub_d', -8.4, -6.5, 2.2, 2],
  ['shrub_a', 11.0, -6.4, 1.1, 1.7], ['shrub_b', -11.2, -6.3, 3.9, 1.6], ['shrub_c', 11.8, -12.5, 0.4, 1.8], ['shrub_d', -11.8, -14, 4.8, 1.9],
  ['shrub_a', 11.9, -20, 2.6, 1.6], ['shrub_b', -11.9, -21.5, 1.7, 1.8], ['shrub_c', -5.2, 9, 5.8, 1.7], ['shrub_d', 5.3, 8.4, 3.4, 1.6]];
// weeds: a deterministic scatter along lines (a line = [x0, z0, x1, z1, count])
const WEED_LINES = [[4.9, -6.5, 12.2, -6.5, 6], [-4.9, -6.5, -12.2, -6.5, 6], [12.2, -7.5, 12.2, -23, 6], [-12.2, -7.5, -12.2, -23, 6],
  [4.7, 12, 4.7, -6, 5], [-4.7, 12, -4.7, -11, 5], [4.7, -8, 4.7, -22, 4], [-6.2, -18, -6.2, -23, 2]];
const WEED_NAMES = ['weed_a', 'weed_b', 'weed_c', 'weed_d', 'weed_e'];

// Half sizes on the ground (x, z) for the colliders, from the models. Heights are not needed: the boxes are 2 m tall.
const HALF = { log_big: [2.03, 0.53], log_long: [1.52, 0.2], stump_01: [0.71, 0.8], stump_02: [0.76, 0.7], rock_07: [0.85, 0.61], rock_08: [0.6, 0.49],
  rock_09: [0.81, 0.51], boulder_09: [0.04, 0.07], rock_10: [1.1, 0.77], rock_11: [0.98, 0.77], rock_12: [0.79, 0.72], rock_13: [1.05, 0.57] };

const FILES = ['log_big', 'log_long', 'stump_01', 'stump_02', 'branches', 'rocks_moss', 'rock_09', 'weeds', 'shrub_03', 'fence', 'fir_cards'];
// Material tuning: the scans are bright and shiny; in the dark they would glow under the flashlight.
// sat = how much colour stays: the scans are orange and green, at night they must be dark cold grey-brown shapes
const TUNE = { fence: { color: [0.5, 0.5, 0.5], sat: 0.6 }, default: { color: [0.2, 0.2, 0.24], sat: 0.3 } };
TUNE.fir_cards = { color: [0.05, 0.07, 0.08], sat: 0.3 };   // near-black blue-green silhouettes; the fog takes the far ones
const WOOD = { color: [0.11, 0.11, 0.14], sat: 0.25 };   // bare wood is pale: it must be dark or the moon makes it glow
for (const f of ['log_big', 'log_long', 'stump_01', 'stump_02']) TUNE[f] = WOOD;

export async function buildProps(group, colliders, firs = []) {
  const maps = await Promise.all(FILES.map(f => loadParts(f)));
  if (maps.some(m => !m)) return null;   // a file is missing: no props, the game still plays
  const parts = new Map();
  maps.forEach((m, i) => m.forEach((o, name) => parts.set(FILES[i] === 'rock_09' ? 'boulder_09' : name, { o, file: FILES[i] })));   // same name as a mossy rock

  const jobs = new Map();   // 'piece|cell' -> {name, matrices}: one InstancedMesh per 14 m cell, so frustum culling can drop the cells behind the player
  const M = new THREE.Matrix4(), tmp = new THREE.Matrix4(), q = new THREE.Quaternion(), up = new THREE.Vector3(0, 1, 0);
  const add = (name, m) => {
    if (!parts.has(name)) return console.warn('prop missing: ' + name);
    const key = `${name}|${Math.floor(m.elements[12] / 14)},${Math.floor(m.elements[14] / 14)}`;
    (jobs.get(key) || jobs.set(key, { name, list: [] }).get(key)).list.push(m.clone());
  };
  const put = (name, x, z, yaw, s) => add(name, M.compose(new THREE.Vector3(x, 0, z), q.setFromAxisAngle(up, yaw), new THREE.Vector3(s, s, s)));
  const block = (name, x, z, yaw, s) => {   // the box around a turned piece
    const [hx, hz] = HALF[name], c = Math.abs(Math.cos(yaw)), n = Math.abs(Math.sin(yaw));
    const ex = (hx * c + hz * n) * s * 0.85, ez = (hx * n + hz * c) * s * 0.85;   // a little smaller than the piece: it is round, not a box
    colliders.push(new THREE.Box3(new THREE.Vector3(x - ex, 0, z - ez), new THREE.Vector3(x + ex, 2, z + ez)));
  };

  // standing dead trees: log_big on end, 0.25 m sunk, centred over its spot (the log's centre line is 0.53 m up its side)
  for (const [x, z, yaw, s, tilt] of TREES) {
    M.makeTranslation(x, 2.03 * s - 0.25, z)
      .multiply(tmp.makeRotationY(yaw)).multiply(tmp.makeRotationZ(tilt * Math.PI / 2))
      .multiply(tmp.makeScale(s, s, s)).multiply(tmp.makeTranslation(0, -0.53, 0));
    add('log_big', M);
    colliders.push(new THREE.Box3(new THREE.Vector3(x - 0.45 * s, 0, z - 0.45 * s), new THREE.Vector3(x + 0.45 * s, 2, z + 0.45 * s)));
  }
  for (const [n, x, z, yaw, s] of [...LYING, ...ROCKS]) { put(n, x, z, yaw, s); block(n, x, z, yaw, s); }
  for (const [n, x, z, yaw, s] of [...BRANCHES, ...SHRUBS]) put(n, x, z, yaw, s);
  WEED_LINES.forEach(([x0, z0, x1, z1, count], l) => {
    for (let i = 0; i < count; i++) {
      const k = (i + 0.5) / count, h = Math.sin((i + 1) * 12.9898 + l * 78.233) * 43758.5453, r = h - Math.floor(h);   // fixed "noise"
      put(WEED_NAMES[(i + l) % 5], x0 + (x1 - x0) * k + (r - 0.5) * 0.7, z0 + (z1 - z0) * k + (((r * 7) % 1) - 0.5) * 0.7, r * 6.28, 3 + r * 1.5);
    }
  });

  // fence: east and west runs along z = -7 (the gate is the gap between the old gate posts), then north to the building.
  // Pieces keep their own snap origin: a post sits at 0, a panel spans back from its post (-1.93..-0.07 / -0.93..-0.07), the corner reaches 1 m along +x and -z.
  const fence = (x, z, ry, name) => put(name, x, z, ry, 1);
  for (const side of [1, -1]) {
    const X = side * 12.6, east = side > 0 ? 0 : Math.PI;   // panels run along the line, away from the gate
    for (let i = 0; i < 3; i++) { fence(side * (4.6 + 2 * i), -7, east, 'fence_post'); fence(side * (6.6 + 2 * i), -7, east, 'fence_panel_wide'); }
    fence(side * 10.6, -7, east, 'fence_post'); fence(side * 11.6, -7, east, 'fence_panel'); fence(side * 11.6, -7, east, 'fence_post');
    fence(X, -7, side > 0 ? Math.PI / 2 : 0, 'fence_corner');
    for (let i = 0; i < 8; i++) {   // north: posts every 2 m, from z = -8
      fence(X, -8 - 2 * i, Math.PI / 2, 'fence_post'); fence(X, -10 - 2 * i, Math.PI / 2, 'fence_panel_wide');
    }
    fence(X, -24, Math.PI / 2, 'fence_post_end');
    colliders.push(new THREE.Box3(new THREE.Vector3(Math.min(side * 4.5, X - 0.2), 0, -7.2), new THREE.Vector3(Math.max(side * 4.5, X + 0.2), 2.5, -6.8)),
      new THREE.Box3(new THREE.Vector3(X - 0.2, 0, -24.2), new THREE.Vector3(X + 0.2, 2.5, -6.8)));
  }

  // Chain-link wire is thinner than a pixel far away (a 0.5 cut-off drops it) but a hazy screen up close with a low one:
  // the cut-off goes from 0.4 within 2.5 m to 0.12 beyond 8 m, so near diamonds stay crisp and far wire stays visible.
  const wire = c => {
    c.map.anisotropy = 8;
    const colour = c.onBeforeCompile;
    c.onBeforeCompile = s => {
      colour(s);
      s.fragmentShader = s.fragmentShader.replace('#include <alphatest_fragment>',
        'if (diffuseColor.a < mix(0.4, 0.12, smoothstep(2.5, 8.0, vFogDepth))) discard;');
    };
    c.customProgramCacheKey = () => 'murkwire';
  };
  // one InstancedMesh per mesh of each piece; materials are copied once per source material and tuned
  const mats = new Map(), thin = [];
  const tune = (m, file) => {
    if (!mats.has(m)) {
      // Lambert, not the scan's Standard material: the car's 110-candela headlights add a specular sheen that ignores the dark albedo (it read as a glow)
      const t = TUNE[file] || TUNE.default;
      const c = new THREE.MeshLambertMaterial({ name: m.name, map: m.map, normalMap: m.normalMap, normalScale: m.normalScale, side: m.side, alphaTest: m.alphaTest });
      c.color.setRGB(...t.color);
      murk(c, t.sat);
      if (file === 'fence' && c.alphaTest) wire(c);
      mats.set(m, c);
    }
    return mats.get(m);
  };
  for (const { name, list } of jobs.values()) {
    const { o, file } = parts.get(name);
    o.traverse(mesh => {
      if (!mesh.isMesh) return;
      const inst = new THREE.InstancedMesh(mesh.geometry, tune(mesh.material, file), list.length);
      const order = list.map((_, i) => i);
      if (/^(weed|shrub)/.test(name)) order.sort((a, b) => a % 2 - b % 2 || a - b);   // evens first: Low draws a spread-out half
      order.forEach((from, i) => inst.setMatrixAt(i, tmp.multiplyMatrices(list[from], mesh.matrixWorld)));
      inst.receiveShadow = true;   // the flashlight's shadow falls on them; they cast none (cost)
      inst.instanceMatrix.needsUpdate = true;
      group.add(inst);
      if (/^(weed|shrub)/.test(name)) thin.push([inst, list.length]);
    });
  }
  // fir cards: one InstancedMesh per variant, no shadows, no collision (all are 6 m or more from the walkable area)
  ['fir_a', 'fir_b', 'fir_c'].forEach((name, v) => {
    const list = firs.filter((_, i) => i % 3 === v);
    parts.get(name).o.traverse(mesh => {
      if (!mesh.isMesh) return;
      const inst = new THREE.InstancedMesh(mesh.geometry, tune(mesh.material, 'fir_cards'), list.length);
      list.forEach(([x, z, yaw, s], i) => inst.setMatrixAt(i, tmp.multiplyMatrices(M.compose(new THREE.Vector3(x, 0, z), q.setFromAxisAngle(up, yaw), new THREE.Vector3(s, s, s)), mesh.matrixWorld)));
      group.add(inst);
    });
  });
  return {   // Low draws every other weed and shrub (they are the most triangles)
    setQuality(high) { for (const [inst, n] of thin) inst.count = high ? n : Math.ceil(n / 2); },
  };
}
