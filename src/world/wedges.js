// Foam wedges (Chapter 2): one 0.5 m tile of soft anechoic foam, drawn thousands of times with InstancedMesh (one draw call per chunk).
// A tile is 3 blunt wedges (30 triangles); neighbouring tiles are turned 90 degrees. Far away a tile is one flat textured square.
import * as THREE from 'three';

export const PITCH = 0.5, HEIGHT = 0.35;   // 0.5 m tiles, 0.35 m deep
let geo, flat, mat;
const FAR = 16, CELL = 6;   // metres: beyond FAR a chunk of CELL metres is drawn flat (frame time: the triangles are the cost, not the texture)
const BASE = 0.082, TOP = 0.022, LEN = 0.244;   // half widths of one wedge (foot, blunt crest) and half its length

export function wedgeGeo() {
  if (geo) return geo;
  const pos = [], nor = [], col = [], uv = [], up = new THREE.Vector3(0, 1, 0);
  // one quad a-b-c-d, wound outwards; the crest normals lean to the front so the edge looks rounded, and the valleys are dark (vertex colour)
  const quad = (pts, n, soft, axis) => {
    for (const i of [0, 1, 2, 0, 2, 3]) {
      const p = pts[i], high = p[1] > 0, m = n.clone().lerp(up, high ? soft : 0).normalize(), c = high ? 1 : 0.34;
      pos.push(...p); nor.push(m.x, m.y, m.z); col.push(c, c, c); uv.push(p[axis] * 2.2, (p[1] + p[2]) * 2.2);
    }
  };
  for (const z of [-PITCH / 3, 0, PITCH / 3]) {
    const a = [-LEN, 0, z - BASE], b = [LEN, 0, z - BASE], c = [LEN, 0, z + BASE], d = [-LEN, 0, z + BASE];
    const e = [-LEN, HEIGHT, z - TOP], f = [LEN, HEIGHT, z - TOP], g = [LEN, HEIGHT, z + TOP], h = [-LEN, HEIGHT, z + TOP];
    const side = s => new THREE.Vector3(0, BASE - TOP, s * HEIGHT).normalize();
    quad([b, a, e, f], side(-1), 0.55, 0);
    quad([d, c, g, h], side(1), 0.55, 0);
    quad([h, g, f, e], up, 0, 0);
    quad([a, d, h, e], new THREE.Vector3(-1, 0, 0), 0.3, 2);
    quad([c, b, f, g], new THREE.Vector3(1, 0, 0), 0.3, 2);
  }
  geo = new THREE.BufferGeometry();
  for (const [name, data, size] of [['position', pos, 3], ['normal', nor, 3], ['color', col, 3], ['uv', uv, 2]]) geo.setAttribute(name, new THREE.Float32BufferAttribute(data, size));
  return geo;
}

function flatGeo() {
  if (flat) return flat;
  const g = new THREE.PlaneGeometry(PITCH, PITCH).rotateX(-Math.PI / 2).translate(0, HEIGHT * 0.7, 0);
  g.setAttribute('color', new THREE.Float32BufferAttribute(new Array(12).fill(0.68), 3));   // the same tone the far shader gives a full tile
  return flat = g;
}

// the pores: a soft speckle, mipmapped so it turns into a flat tone far away
function pores() {
  const c = document.createElement('canvas'); c.width = c.height = 128;
  const g = c.getContext('2d'); g.fillStyle = '#d8d8d8'; g.fillRect(0, 0, 128, 128);
  for (let i = 0; i < 1600; i++) {
    g.fillStyle = i % 3 ? 'rgba(70,70,84,.2)' : 'rgba(255,255,255,.2)';
    g.beginPath(); g.arc(Math.random() * 128, Math.random() * 128, 0.4 + Math.random() * 0.7, 0, Math.PI * 2); g.fill();
  }
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = 4;
  return t;
}

export function wedgeMaterial() {
  if (mat) return mat;
  // Lambert, not Standard: foam is fully matte and fills most of the screen, so this is the cheap shader for the same look
  mat = new THREE.MeshLambertMaterial({ color: 0x485a82, map: pores(), vertexColors: true });
  // no shimmer: far tiles lose their light/dark stripes (normals and valley shade flatten out with distance)
  mat.onBeforeCompile = s => {
    s.vertexShader = s.vertexShader
      .replace('#include <color_vertex>', `#include <color_vertex>
  float wFar = 0.0;
  #ifdef USE_INSTANCING
    wFar = smoothstep(4.0, 11.0, distance((modelMatrix * instanceMatrix * vec4(0.0, 0.0, 0.0, 1.0)).xyz, cameraPosition));
    vColor.rgb = mix(vColor.rgb, instanceColor.rgb * 0.68, wFar);
  #endif`)
      .replace('#include <beginnormal_vertex>', '#include <beginnormal_vertex>\n  objectNormal = normalize(mix(objectNormal, vec3(0.0, 1.0, 0.0), wFar));');
  };
  return mat;
}

// a loose foam baffle for the hanging scares: two tiles back to back on a board, standing upright. Lighter than the walls: it is a danger cue.
let loose;
export function baffle(geometry = wedgeGeo()) {
  const material = loose ||= new THREE.MeshStandardMaterial({ color: 0x7d869e, map: wedgeMaterial().map, vertexColors: true, roughness: 1 });
  const g = new THREE.Group(), board = new THREE.Mesh(new THREE.BoxGeometry(PITCH, PITCH, 0.04).toNonIndexed(), material);
  board.geometry.setAttribute('color', new THREE.Float32BufferAttribute(new Array(board.geometry.attributes.position.count * 3).fill(0.6), 3));
  g.add(board);
  for (const side of [1, -1]) { const m = new THREE.Mesh(geometry, material); m.rotation.x = side * Math.PI / 2; g.add(m); }
  return g;
}

// A flat panel of tiles: centre c, outward normal n (the way the wedges point), tangent t, size w x h metres.
// skip(col, row) true leaves a place empty. Pushes {p, n, t} (base centre and axes) into out.
export function panel(out, c, n, t, w, h, skip) {
  const u = new THREE.Vector3().crossVectors(n, t).normalize();   // "up" in the panel plane
  const cols = Math.round(w / PITCH), rows = Math.round(h / PITCH);
  for (let r = 0; r < rows; r++) for (let k = 0; k < cols; k++) {
    if (skip?.(k, r)) continue;
    out.push({ p: c.clone().addScaledVector(t, (k - (cols - 1) / 2) * PITCH).addScaledVector(u, (r - (rows - 1) / 2) * PITCH), n, t, k, r });
  }
}

// list of {p, n, t} -> a group of instanced chunks, each with a full and a flat level (not shadow casters: the walls behind already are).
// Each tile gets its own shade and depth.
export function wedgeMesh(list, rnd = Math.random) {
  const out = new THREE.Group(), chunks = new Map();
  for (const e of list) {
    const key = Math.floor(e.p.x / CELL) + ',' + Math.floor(e.p.y / CELL) + ',' + Math.floor(e.p.z / CELL);
    if (!chunks.has(key)) chunks.set(key, []);
    chunks.get(key).push(e);
  }
  const M = new THREE.Matrix4(), turn = new THREE.Matrix4().makeRotationY(Math.PI / 2), z = new THREE.Vector3(), s = new THREE.Vector3(), col = new THREE.Color();
  for (const part of chunks.values()) {
    const centre = part.reduce((c, e) => c.add(e.p), new THREE.Vector3()).divideScalar(part.length);
    const full = new THREE.InstancedMesh(wedgeGeo(), wedgeMaterial(), part.length), far = new THREE.InstancedMesh(flatGeo(), wedgeMaterial(), part.length);
    part.forEach((e, i) => {
      M.makeBasis(e.t, e.n, z.crossVectors(e.t, e.n));
      if ((e.k + e.r) % 2) M.multiply(turn);
      M.scale(s.set(1, 0.93 + rnd() * 0.12, 1)).setPosition(e.p.x - centre.x, e.p.y - centre.y, e.p.z - centre.z); full.setMatrixAt(i, M);
      const g = 0.84 + rnd() * 0.16 - (rnd() < 0.08 ? 0.12 : 0);   // a few dirty ones
      full.setColorAt(i, col.setRGB(g * 0.98, g, g * 1.02));
    });
    far.instanceMatrix = full.instanceMatrix; far.instanceColor = full.instanceColor;
    const lod = new THREE.LOD(); lod.position.copy(centre);
    for (const [m, d] of [[full, 0], [far, FAR]]) { m.computeBoundingSphere(); m.castShadow = false; m.receiveShadow = false; lod.addLevel(m, d); }
    out.add(lod);
  }
  return out;
}
