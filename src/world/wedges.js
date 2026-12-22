// Foam wedges (Chapter 2): one small pyramid, drawn thousands of times with InstancedMesh (one draw call per chunk).
import * as THREE from 'three';

export const PITCH = 0.5, HEIGHT = 0.35;   // a wall of 0.5 m pyramids, each 0.35 m deep
let geo, mat;
const UP = new THREE.Vector3(0, 1, 0);

export function wedgeGeo() {
  if (geo) return geo;
  const s = PITCH / 2, top = [0, HEIGHT, 0], pts = [[-s, 0, -s], [s, 0, -s], [s, 0, s], [-s, 0, s]], v = [];
  for (let i = 0; i < 4; i++) {
    const p = pts[i], q = pts[(i + 1) % 4];
    const n = new THREE.Vector3(...q).sub(new THREE.Vector3(...p)).cross(new THREE.Vector3(...top).sub(new THREE.Vector3(...p)));
    const mid = new THREE.Vector3((p[0] + q[0]) / 2, 0, (p[2] + q[2]) / 2);
    v.push(...(n.dot(mid) >= 0 ? [...p, ...q, ...top] : [...q, ...p, ...top]));   // wind each face outward
  }
  geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(v, 3));
  geo.computeVertexNormals();   // flat faces: one normal per triangle
  return geo;
}
export function wedgeMaterial() { return mat ||= new THREE.MeshStandardMaterial({ color: 0x7d8088, roughness: 1, metalness: 0 }); }

// A flat panel of pyramids: centre c, outward normal n (the way the points face), tangent t, size w x h metres.
// skip(col, row) true leaves a place empty. Pushes {p, n} (base centre and axis) into out.
export function panel(out, c, n, t, w, h, skip) {
  const u = new THREE.Vector3().crossVectors(n, t).normalize();   // "up" in the panel plane
  const cols = Math.round(w / PITCH), rows = Math.round(h / PITCH);
  for (let r = 0; r < rows; r++) for (let k = 0; k < cols; k++) {
    if (skip?.(k, r)) continue;
    out.push({ p: c.clone().addScaledVector(t, (k - (cols - 1) / 2) * PITCH).addScaledVector(u, (r - (rows - 1) / 2) * PITCH), n, k, r });
  }
}

// list of {p, n} -> InstancedMesh (not a shadow caster: the walls behind it already are). Each pyramid gets its own shade.
export function wedgeMesh(list, rnd = Math.random) {
  const m = new THREE.InstancedMesh(wedgeGeo(), wedgeMaterial(), list.length), M = new THREE.Matrix4(), q = new THREE.Quaternion(), s = new THREE.Vector3(1, 1, 1), col = new THREE.Color();
  list.forEach((e, i) => {
    q.setFromUnitVectors(UP, e.n);
    M.compose(e.p, q, s); m.setMatrixAt(i, M);
    const g = 0.5 + rnd() * 0.5 - (rnd() < 0.08 ? 0.25 : 0);   // a few dirty ones
    m.setColorAt(i, col.setRGB(g, g * 0.98, g * 1.02));
  });
  m.instanceMatrix.needsUpdate = true; if (m.instanceColor) m.instanceColor.needsUpdate = true;
  m.computeBoundingSphere();
  m.castShadow = false; m.receiveShadow = false;
  return m;
}
