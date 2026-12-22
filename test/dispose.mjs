// node test/dispose.mjs : disposeTree frees geometry, material and texture of a whole branch
import assert from 'node:assert';
import * as THREE from 'three';
import { disposeTree } from '../src/systems/dispose.js';

const geo = new THREE.BoxGeometry(), tex = new THREE.Texture(), mat = new THREE.MeshStandardMaterial({ map: tex });
const sh = new THREE.ShaderMaterial({ uniforms: { uTex: { value: new THREE.Texture() } } });
const g = new THREE.Group(); g.add(new THREE.Mesh(geo, mat), new THREE.Mesh(geo, [sh, mat]));
const hits = { geo: 0, tex: 0, mat: 0, uni: 0 };
geo.addEventListener('dispose', () => hits.geo++); tex.addEventListener('dispose', () => hits.tex++);
mat.addEventListener('dispose', () => hits.mat++); sh.uniforms.uTex.value.addEventListener('dispose', () => hits.uni++);
disposeTree(g);
assert.ok(hits.geo >= 1 && hits.tex >= 1 && hits.mat >= 1 && hits.uni === 1, JSON.stringify(hits));
assert.doesNotThrow(() => disposeTree(new THREE.Group()));   // an empty area
console.log('dispose ok', JSON.stringify(hits));
