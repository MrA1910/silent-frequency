// A steel bulkhead door (Chapter 2): frame, ribbed leaf on two hinges, rivets, wheel lever, window slit, hazard stripe.
// Faces +z before turning by ry. open() swings the leaf away into the dark behind it; call update(dt).
import * as THREE from 'three';
import { surface, rbox, Batch, glow } from '../look.js';

export function makeDoor(parent, x, z, ry = 0) {
  const group = new THREE.Group(); group.position.set(x, 0, z); group.rotation.y = ry; parent.add(group);
  const steel = surface('metal', { color: 0x6a7279 }), dark = surface('metal', { color: 0x2e3338 }), rust = surface('rust', { color: 0x8a5a3a });
  const yellow = new THREE.MeshStandardMaterial({ color: 0xc9a227, roughness: 0.8 }), black = new THREE.MeshBasicMaterial({ color: 0x010102 });

  const f = new Batch();   // the frame stands proud of the wall
  for (const sx of [-0.85, 0.85]) f.add(rbox(0.2, 2.45, 0.22, 0.03), dark, sx, 1.22, 0.11);
  f.add(rbox(1.9, 0.2, 0.22, 0.03), dark, 0, 2.45, 0.11); f.add(rbox(1.9, 0.06, 0.3, 0.02), dark, 0, 0.03, 0.15);
  for (const y of [0.55, 1.85]) f.add(new THREE.CylinderGeometry(0.035, 0.035, 0.24, 10), steel, -0.73, y, 0.2);   // hinge barrels
  f.build(group);
  // a small caged lamp over the door: fake light, so the door reads with the torch off or on UV
  // caged bulkhead lamp: backplate, amber glass dome, hood and wire cage
  const glass = new THREE.Mesh(new THREE.CapsuleGeometry(0.055, 0.1, 6, 14), new THREE.MeshBasicMaterial({ color: 0xc8741c }));
  glass.rotation.z = Math.PI / 2; glass.position.set(0, 2.47, 0.27); group.add(glass);
  const core = new THREE.Mesh(new THREE.CapsuleGeometry(0.018, 0.07, 4, 8), new THREE.MeshBasicMaterial({ color: 0xffe2a8 }));
  core.rotation.z = Math.PI / 2; core.position.set(0, 2.47, 0.32); group.add(core);
  const c = new Batch();
  c.add(rbox(0.42, 0.26, 0.05, 0.02), steel, 0, 2.47, 0.235);   // backplate, pale enough to show in the dark
  c.add(rbox(0.36, 0.05, 0.17, 0.012), steel, 0, 2.6, 0.3);      // hood
  for (const x of [-0.115, 0.115]) c.add(new THREE.CylinderGeometry(0.062, 0.062, 0.035, 14), dark, x, 2.47, 0.29, { rz: Math.PI / 2 });   // end collars
  for (const x of [-0.045, 0.045]) c.add(rbox(0.016, 0.17, 0.016, 0.004), dark, x, 2.47, 0.338, { ao: 0 });   // cage bars in front of the glass
  c.add(rbox(0.24, 0.014, 0.014, 0.004), dark, 0, 2.47, 0.345, { ao: 0 });
  c.build(group);
  const wash = glow(2.7, 3.1, 0xffa24a, 0.2); wash.position.set(0, 1.7, 0.02);   group.add(wash);   // behind the leaf: it outlines the frame
  const hole = new THREE.Mesh(new THREE.PlaneGeometry(1.52, 2.32), black); hole.position.set(0, 1.19, 0.012); group.add(hole);

  const leaf = new THREE.Group(); leaf.position.set(-0.73, 0, 0.12); group.add(leaf);   // pivot at the hinges
  const b = new Batch(), mx = 0.73;
  b.add(rbox(1.46, 2.28, 0.09, 0.02), steel, mx, 1.19, 0);
  for (const y of [0.34, 1.02, 1.55, 2.14]) b.add(rbox(1.34, 0.09, 0.04, 0.012), dark, mx, y, 0.055);   // ribs
  for (const y of [0.55, 1.85]) b.add(rbox(0.44, 0.1, 0.03, 0.008), rust, 0.22, y, 0.085);   // hinge straps
  for (const y of [0.14, 0.7, 1.28, 2.24]) for (const sx of [0.1, 0.5, 0.96, 1.36]) b.add(new THREE.SphereGeometry(0.022, 8, 6), dark, sx, y, 0.05, { ao: 0 });
  b.add(rbox(0.46, 0.2, 0.02, 0.01), dark, mx, 1.8, 0.05); b.add(new THREE.BoxGeometry(0.38, 0.11, 0.02), black, mx, 1.8, 0.062, { ao: 0 });   // window slit
  b.add(new THREE.TorusGeometry(0.15, 0.022, 8, 20), rust, 1.1, 1.16, 0.12);
  for (const a of [0, Math.PI / 3, -Math.PI / 3]) b.add(rbox(0.3, 0.025, 0.025, 0.006), rust, 1.1, 1.16, 0.12, { rz: a });
  b.add(new THREE.CylinderGeometry(0.035, 0.035, 0.09, 10), dark, 1.1, 1.16, 0.08, { rx: Math.PI / 2 });
  for (let i = 0; i < 9; i++) b.add(new THREE.BoxGeometry(0.07, 0.13, 0.008), i % 2 ? dark : yellow, 0.17 + i * 0.14, 0.62, 0.05, { rz: -0.5, ao: 0 });
  b.build(leaf);

  let k = 0, going = false;
  return {
    group,
    open() { going = true; },
    reset() { going = false; k = 0; leaf.rotation.y = 0; },
    update(dt) { if (going && k < 1) { k = Math.min(1, k + dt / 0.9); leaf.rotation.y = k * k * 1.25; } },
  };
}
