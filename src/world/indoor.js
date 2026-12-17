// Indoor props (Poly Haven, CC0) for the shed, pump room and dormitory: shelf, cabinet, drums, boxes, crates, ladder.
// Same recipe as props.js (Lambert, murk, no shadows, one InstancedMesh per mesh); placed from a list [piece, x, z, yaw, {y, s, tilt, nc}].
// Colliders are pushed at once (sizes are known); the models arrive a moment later, and the area plays without them if a file is missing.
import * as THREE from 'three';
import { loadParts } from '../assets.js';
import { murk } from '../look.js';

// file, its named meshes, half size on the floor [x, z] (Y-up, origin at the centre of the base).
// ajar = extra offset of a mesh inside the piece: drawers pulled out, a crate lid pushed aside.
const P = {
  shelf: { file: 'shelf', meshes: ['shelf'], half: [0.5, 0.13] },
  cabinet: { file: 'cabinet', meshes: ['cabinet_body', 'cabinet_door', 'cabinet_drawer1', 'cabinet_drawer2', 'cabinet_drawer3', 'cabinet_drawer4'], half: [0.66, 0.28],
    ajar: { cabinet_drawer2: [0, 0, 0.16], cabinet_drawer4: [0, 0, 0.1] } },
  drum_steel: { file: 'drum_steel', meshes: ['drum_steel'], half: [0.32, 0.32] },
  drum_plastic: { file: 'drum_plastic', meshes: ['drum_plastic'], half: [0.24, 0.24] },
  cardboard_box: { file: 'cardboard_box', meshes: ['cardboard_box'], half: [0.19, 0.26] },
  ladder: { file: 'ladder', meshes: ['ladder'], half: [0.33, 0.09] },
  military_crate_a: { file: 'military_crates', meshes: ['military_crate_a'], half: [0.41, 0.27] },
  military_crate_b: { file: 'military_crates', meshes: ['military_crate_b'], half: [0.41, 0.49] },
  crate_long: { file: 'crate_long', meshes: ['crate_long', 'crate_long_lid'], half: [0.26, 0.58], ajar: { crate_long_lid: [0.03, 0.01, 0.16] } },
};
// The scans are bright; in the dark they would glow under the flashlight (see props.js).
const TUNE = { default: { color: [0.22, 0.22, 0.25], sat: 0.3 }, shelf: { color: [0.014, 0.015, 0.016], sat: 0.3 }, cabinet: { color: [0.17, 0.17, 0.18], sat: 0.3 }, cardboard_box: { color: [0.3, 0.28, 0.27], sat: 0.3 }, crate_long: { color: [0.2, 0.18, 0.17], sat: 0.25 } };
const mats = new Map();   // one copy per source material, shared by every area
const tune = (m, file) => {
  if (!mats.has(m)) {
    const t = TUNE[file] || TUNE.default;
    const c = new THREE.MeshLambertMaterial({ name: m.name, map: m.map, normalMap: m.normalMap, normalScale: m.normalScale, side: m.side });
    c.color.setRGB(...t.color);
    mats.set(m, murk(c, t.sat));
  }
  return mats.get(m);
};

export function placeIndoor(group, colliders, list) {
  const up = new THREE.Vector3(0, 1, 0), right = new THREE.Vector3(1, 0, 0), one = new THREE.Vector3(1, 1, 1);
  const jobs = new Map();   // mesh name -> {piece, matrices}
  for (const [name, x, z, yaw = 0, o = {}] of list) {
    const p = P[name], s = o.s || 1;
    const q = new THREE.Quaternion().setFromAxisAngle(up, yaw).multiply(new THREE.Quaternion().setFromAxisAngle(right, o.tilt || 0));
    const m = new THREE.Matrix4().compose(new THREE.Vector3(x, o.y || 0, z), q, one.clone().multiplyScalar(s));
    for (const mesh of p.meshes) (jobs.get(mesh) || jobs.set(mesh, { p, list: [] }).get(mesh)).list.push(
      p.ajar?.[mesh] ? m.clone().multiply(new THREE.Matrix4().makeTranslation(...p.ajar[mesh])) : m);
    if (o.nc) continue;
    const c = Math.abs(Math.cos(yaw)), n = Math.abs(Math.sin(yaw)), [hx, hz] = p.half;
    const ex = (hx * c + hz * n) * s, ez = (hx * n + hz * c) * s;
    colliders.push(new THREE.Box3(new THREE.Vector3(x - ex, 0, z - ez), new THREE.Vector3(x + ex, 2, z + ez)));
  }
  const files = [...new Set([...jobs.values()].map(j => j.p.file))];
  Promise.all(files.map(f => loadParts(f))).then(maps => {
    if (maps.some(m => !m)) return;   // a file is missing: the colliders stay, the room plays without the models
    const mesh = new Map(maps.flatMap(m => [...m]));
    for (const [name, { p, list: ms }] of jobs) {
      mesh.get(name).traverse(o => {
        if (!o.isMesh) return;
        const inst = new THREE.InstancedMesh(o.geometry, tune(o.material, p.file), ms.length);
        ms.forEach((m, i) => inst.setMatrixAt(i, m.clone().multiply(o.matrixWorld)));
        inst.receiveShadow = true;   // the flashlight's shadow falls on them; they cast none (cost)
        group.add(inst);
      });
    }
  });
}
