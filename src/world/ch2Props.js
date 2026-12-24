// Chapter 2 props from assets/models/props/ch2_props.glb. Root nodes Phone, Can, SleepingBag, TuningFork, MercuryTray, Vault sit side by
// side in the file, so every copy gets its own position. TuningFork and MercuryTray wait for step 20.
import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { loadParts } from '../assets.js';

// one mesh per material inside `node`; the children named in `keep` stay as they are (they move by themselves)
function merge(node, keep = []) {
  const by = new Map(), kept = node.children.filter(c => keep.includes(c.name));
  const walk = (o, M) => {
    for (const c of o.children) {
      if (keep.includes(c.name)) continue;
      c.updateMatrix(); const m = M.clone().multiply(c.matrix);
      if (c.isMesh) { if (!by.has(c.material)) by.set(c.material, []); by.get(c.material).push(c.geometry.clone().applyMatrix4(m)); }
      walk(c, m);
    }
  };
  walk(node, new THREE.Matrix4());
  node.clear();
  for (const [mat, list] of by) node.add(new THREE.Mesh(mergeGeometries(list), mat));
  if (kept.length) node.add(...kept);
}

// Puts a copy of one root into `parent`, at the origin of the copy (set .position on what is returned). `fallback` (code-built, §16) is
// removed when the model arrives. Resolves to nothing when the file is missing.
export function addProp(parent, name, fallback, ready) {
  const holder = new THREE.Group(); parent.add(holder);
  if (fallback) holder.add(fallback);
  loadParts('ch2_props').then(parts => {
    const src = parts?.get(name);
    if (!src) return;
    const o = src.clone(); o.position.set(0, 0, 0);
    o.traverse(c => {
      const m = c.material;
      if (!m) return;
      if (m.name === 'phoneScreen') m.emissiveIntensity = 0.3;   // a cracked screen, not a lamp
      if (m.name.startsWith('vault')) m.metalness = 0.35;        // full metal is black down here: there is nothing to reflect
    });
    if (name === 'Vault') { const door = o.getObjectByName('VaultDoor'); merge(o.getObjectByName('VaultFrame')); merge(door, ['VaultWheel']); merge(door.getObjectByName('VaultWheel')); }
    if (fallback) holder.remove(fallback);
    holder.add(o); ready?.(o);
  });
  return holder;
}
