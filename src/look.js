// Look toolkit (CLAUDE.md §13): material maps, bevelled batched geometry, fog, sky, light cones and pools.
import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { TEX, rand } from './textures.js';
import { settings } from './settings.js';

export const ACT1 = { fog: 0x0b0e12, flash: 0xfff2dc, shadow: [0.0, 0.009, 0.024], high: [1.06, 1.0, 0.92], crush: 0.0 };

// Act II: near-black with UV purple. The white torch stays the same warm white; the UV torch is purple (player.js).
export const ACT2 = { fog: 0x07060c, flash: 0xfff2dc, uv: 0x8a4dff, shadow: [0.012, 0.0, 0.03], high: [1.0, 0.97, 1.06], crush: 0.02 };

// Ground fog: every built-in material gets thicker fog near y = 0.
THREE.ShaderChunk.fog_pars_vertex += '\n#ifdef USE_FOG\nvarying float vFogY;\n#endif';
THREE.ShaderChunk.fog_vertex += '\n#ifdef USE_FOG\nvFogY = (inverse(viewMatrix) * mvPosition).y;\n#endif';
THREE.ShaderChunk.fog_pars_fragment += '\n#ifdef USE_FOG\nvarying float vFogY;\n#endif';
THREE.ShaderChunk.fog_fragment = THREE.ShaderChunk.fog_fragment.replace('gl_FragColor.rgb =',
  '#ifdef FOG_EXP2\nfogFactor = 1.0 - (1.0 - fogFactor) * exp(-0.035 * vFogDepth * exp(-max(vFogY, 0.0) * 1.8));\n#endif\ngl_FragColor.rgb =');

/* ---------- maps made from the colour canvas ---------- */
// Brightness of the canvas is treated as height: gives a normal map and a roughness map.
function deriveMaps(tex, bump, roughLo, roughHi) {
  const src = tex.image, s = src.width;
  const d = src.getContext('2d').getImageData(0, 0, s, s).data;
  const h = new Float32Array(s * s);
  let min = 1, max = 0;
  for (let i = 0; i < s * s; i++) {
    h[i] = (d[i * 4] * 0.3 + d[i * 4 + 1] * 0.59 + d[i * 4 + 2] * 0.11) / 255;
    min = Math.min(min, h[i]); max = Math.max(max, h[i]);
  }
  const at = (x, y) => h[((y + s) % s) * s + ((x + s) % s)];
  const out = paint => {
    const c = document.createElement('canvas'); c.width = c.height = s;
    const g = c.getContext('2d'), img = g.createImageData(s, s);
    for (let y = 0; y < s; y++) for (let x = 0; x < s; x++) {
      const i = (y * s + x) * 4; paint(img.data, i, x, y); img.data[i + 3] = 255;
    }
    g.putImageData(img, 0, 0);
    const t = new THREE.CanvasTexture(c);   // data texture: stays in linear space
    t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = 4;
    return t;
  };
  const normalMap = out((p, i, x, y) => {
    const nx = (at(x - 1, y) - at(x + 1, y)) * bump, ny = (at(x, y + 1) - at(x, y - 1)) * bump;
    const l = Math.hypot(nx, ny, 1);
    p[i] = (nx / l) * 127 + 128; p[i + 1] = (ny / l) * 127 + 128; p[i + 2] = (1 / l) * 127 + 128;
  });
  const roughnessMap = out((p, i, x, y) => {
    const k = (at(x, y) - min) / (max - min || 1);
    p[i] = p[i + 1] = p[i + 2] = (roughLo + (roughHi - roughLo) * k) * 255;
  });
  return { map: tex, normalMap, roughnessMap };
}

const MAP_KINDS = {   // [bump, roughness in dark spots, roughness in light spots]
  concrete: [2.2, 0.62, 1.0], rust: [2.5, 0.55, 0.95], metal: [1.6, 0.2, 0.7],
  mud: [4.0, 0.2, 0.85], floor: [2.0, 0.08, 0.6],
};
const maps = {};
export function surface(kind, opts = {}) {
  maps[kind] ||= deriveMaps(TEX[kind], ...MAP_KINDS[kind]);
  return new THREE.MeshStandardMaterial({ ...maps[kind], roughness: 1, vertexColors: true, ...opts });
}

/* ---------- geometry ---------- */
export function rbox(w, h, d, r = 0.025) {
  return new RoundedBoxGeometry(w, h, d, 2, Math.min(r, Math.min(w, h, d) * 0.45));
}

// Collects many parts and merges them into one mesh per material (few draw calls).
// UVs are box-projected in metres (no stretched textures); vertex colours darken the bottom and vary each part.
export class Batch {
  constructor() { this.parts = new Map(); }
  add(geo, mat, x = 0, y = 0, z = 0, { rx = 0, ry = 0, rz = 0, ao = 0.8, tint = 0.86 + rand() * 0.28 } = {}) {
    const g = geo.index ? geo.toNonIndexed() : geo.clone();
    g.applyMatrix4(new THREE.Matrix4().compose(new THREE.Vector3(x, y, z),
      new THREE.Quaternion().setFromEuler(new THREE.Euler(rx, ry, rz)), new THREE.Vector3(1, 1, 1)));
    const p = g.attributes.position, uv = new Float32Array(p.count * 2), col = new Float32Array(p.count * 3);
    const a = new THREE.Vector3(), b = new THREE.Vector3(), c = new THREE.Vector3(), n = new THREE.Vector3(), e = new THREE.Vector3();
    for (let i = 0; i < p.count; i += 3) {
      a.fromBufferAttribute(p, i); b.fromBufferAttribute(p, i + 1); c.fromBufferAttribute(p, i + 2);
      n.subVectors(c, b).cross(e.subVectors(a, b));
      const ax = Math.abs(n.x), ay = Math.abs(n.y), az = Math.abs(n.z);
      [a, b, c].forEach((v, k) => {
        const j = i + k;
        uv[j * 2] = (ax >= ay && ax >= az ? v.z : v.x) / 2.5;
        uv[j * 2 + 1] = (ay > ax && ay >= az ? v.z : v.y) / 2.5;
        const s = tint * (ao ? 0.3 + 0.7 * THREE.MathUtils.smoothstep(v.y, 0, ao) : 1);
        col[j * 3] = col[j * 3 + 1] = col[j * 3 + 2] = s;
      });
    }
    g.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
    g.setAttribute('color', new THREE.BufferAttribute(col, 3));
    if (!this.parts.has(mat)) this.parts.set(mat, []);
    this.parts.get(mat).push(g);
  }
  build(parent, cast = true) {
    for (const [mat, list] of this.parts) {
      const m = new THREE.Mesh(mergeGeometries(list), mat);
      m.castShadow = cast; m.receiveShadow = true; parent.add(m);
    }
    this.parts.clear();
  }
}

// Push vertices around so trunks, rocks and branches are not perfect primitives. Same point = same push (no cracks).
export function jitter(geo, amount) {
  const p = geo.attributes.position, seen = new Map();
  for (let i = 0; i < p.count; i++) {
    const key = `${p.getX(i).toFixed(3)},${p.getY(i).toFixed(3)},${p.getZ(i).toFixed(3)}`;
    let o = seen.get(key);
    if (!o) seen.set(key, o = [(rand() - 0.5) * amount, (rand() - 0.5) * amount, (rand() - 0.5) * amount]);
    p.setXYZ(i, p.getX(i) + o[0], p.getY(i) + o[1], p.getZ(i) + o[2]);
  }
  geo.computeVertexNormals();
  const n = geo.attributes.normal;   // flattened triangles give a zero normal, which shades as NaN
  for (let i = 0; i < n.count; i++) if (!n.getX(i) && !n.getY(i) && !n.getZ(i)) n.setY(i, 1);
  return geo;
}

/* ---------- painted cards ---------- */
export const FONT = "'NotoSans', 'NotoThai', 'NotoLao', sans-serif";
// A canvas texture whose text follows the chosen language: call paint() again after a change.
export function card(w, h, draw) {
  const c = document.createElement('canvas'); c.width = w; c.height = h;
  const tex = new THREE.CanvasTexture(c); tex.colorSpace = THREE.SRGBColorSpace;
  return { tex, paint() { draw(c.getContext('2d')); tex.needsUpdate = true; } };
}

// Text in a box on a canvas. Thai and Lao have no spaces, so words come from Intl.Segmenter.
export function wrap(g, text, x, y, width, lineHeight) {
  let line = '';
  for (const { segment } of new Intl.Segmenter(settings.lang, { granularity: 'word' }).segment(text)) {
    if (line && g.measureText(line + segment).width > width) { g.fillText(line.trim(), x, y); y += lineHeight; line = segment.trimStart(); }
    else line += segment;
  }
  g.fillText(line.trim(), x, y);
  return y + lineHeight;
}

/* ---------- sky, reflections, light shapes ---------- */
export function skyDome(horizon, zenith) {
  const mat = new THREE.ShaderMaterial({
    side: THREE.BackSide, depthWrite: false,
    uniforms: { uHor: { value: new THREE.Color(horizon) }, uTop: { value: new THREE.Color(zenith) }, uLow: { value: new THREE.Color(ACT1.fog) } },
    vertexShader: `varying vec3 vD; void main(){ vD = normalize(position); gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.0); }`,
    fragmentShader: `uniform vec3 uHor, uTop, uLow; varying vec3 vD;
      float h(vec2 p){ return fract(sin(dot(p, vec2(12.9898,78.233))) * 43758.5453); }
      float n(vec2 p){ vec2 i = floor(p), f = fract(p); f = f*f*(3.0-2.0*f);
        return mix(mix(h(i), h(i+vec2(1,0)), f.x), mix(h(i+vec2(0,1)), h(i+vec2(1,1)), f.x), f.y); }
      void main(){
        vec2 q = vD.xz / (abs(vD.y) + 0.25);
        float cloud = n(q * 2.2) * 0.6 + n(q * 5.0) * 0.3 + n(q * 11.0) * 0.1;
        vec3 col = mix(uHor, uTop, smoothstep(0.0, 0.55, vD.y)) * (0.6 + cloud * 0.8);
        float behind = pow(max(dot(normalize(vD.xz + 1e-5), vec2(0.0, -1.0)), 0.0), 3.0);   // toward -Z
        col += uHor * behind * (1.0 - smoothstep(0.05, 0.6, vD.y)) * (0.6 + cloud);
        gl_FragColor = vec4(mix(uLow, col, smoothstep(0.015, 0.09, vD.y)), 1.0);
        #include <colorspace_fragment>
      }`,
  });
  const m = new THREE.Mesh(new THREE.SphereGeometry(90, 24, 16), mat);
  m.frustumCulled = false; m.renderOrder = -1;
  return m;
}

// Visible beam: apex at the origin, opening toward -Z. Faint and soft at the silhouette.
export function lightCone(length, radius, color, strength, start = 0, fromInside = false) {
  const geo = new THREE.ConeGeometry(radius, length, 28, 1, true);
  geo.translate(0, -length / 2, 0); geo.rotateX(Math.PI / 2);
  const mat = new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide,
    uniforms: { uCol: { value: new THREE.Color(color) }, uK: { value: strength }, uLen: { value: length }, uStart: { value: start }, uInside: { value: fromInside ? 1 : 0 } },
    vertexShader: `uniform float uLen; varying float vT; varying vec3 vN, vV;
      void main(){ vT = -position.z / uLen; vec4 mv = modelViewMatrix * vec4(position,1.0);
        vN = normalMatrix * normal; vV = -mv.xyz; gl_Position = projectionMatrix * mv; }`,
    fragmentShader: `uniform vec3 uCol; uniform float uK, uStart, uLen, uInside; varying float vT; varying vec3 vN, vV;
      void main(){
        float nv = abs(dot(vN, vV)) / max(length(vN) * length(vV), 1e-5);
        float edge = mix(pow(nv, 2.5), smoothstep(0.0, 0.3, nv), uInside);   // soft silhouette either way
        float fade = pow(max(1.0 - vT, 0.0), 1.6) * smoothstep(uStart, uStart + 0.25, vT) * mix(smoothstep(0.3, 1.8, length(vV)), smoothstep(1.5, 7.0, length(vV)), uInside);   // the torch's own haze stays off near walls: it cut a hard disc on dark props
        gl_FragColor = vec4(uCol * (uK * edge * fade), 1.0);
        #include <colorspace_fragment>
      }`,
  });
  const m = new THREE.Mesh(geo, mat);
  m.userData.noAO = true;
  return m;
}

function radial(stops) {
  const c = document.createElement('canvas'); c.width = c.height = 256;
  const g = c.getContext('2d'), gr = g.createRadialGradient(128, 128, 0, 128, 128, 128);
  for (const [at, col] of stops) gr.addColorStop(at, col);
  g.fillStyle = gr; g.fillRect(0, 0, 256, 256);
  return c;
}

// Flashlight beam pattern: hot centre, one smooth falloff to a soft edge.
// Stored as LINEAR half-float data (the old 8-bit sRGB canvas drew a hard-edged disc on dark Lambert props: the shelf, drums, crates),
// holding the values the sRGB curve used to decode to (f^2.2), so the beam keeps its brightness and size.
export function flashCookie() {
  const N = 512, data = new Uint16Array(N * N * 4);
  const pts = [[0, 1], [0.18, 0.9], [0.3, 0.7], [0.42, 0.6], [0.55, 0.5], [0.72, 0.4], [0.86, 0.22], [1, 0]];
  const f = r => {
    let i = 1; while (i < pts.length - 1 && r > pts[i][0]) i++;
    const [a, va] = pts[i - 1], [b, vb] = pts[i], k = Math.min(1, Math.max(0, (r - a) / (b - a)));
    return va + (vb - va) * k * k * (3 - 2 * k);   // smoothstep per segment: monotone, no kinks
  };
  const one = THREE.DataUtils.toHalfFloat(1);
  for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) {
    const r = Math.hypot(x + 0.5 - N / 2, y + 0.5 - N / 2) / (N / 2), v = THREE.DataUtils.toHalfFloat(r >= 1 ? 0 : Math.pow(f(r), 2.2)), i = (y * N + x) * 4;
    data[i] = data[i + 1] = data[i + 2] = v; data[i + 3] = one;
  }
  const t = new THREE.DataTexture(data, N, N, THREE.RGBAFormat, THREE.HalfFloatType);
  t.minFilter = t.magFilter = THREE.LinearFilter; t.needsUpdate = true;
  return t;
}

let dot;
// Flat soft quad: additive = pool of light on the ground, otherwise a dark contact shadow or stain.
export function glow(w, h, color, opacity, additive = true) {
  dot ||= new THREE.CanvasTexture(radial([[0, 'rgba(255,255,255,1)'], [0.5, 'rgba(255,255,255,.45)'], [1, 'rgba(255,255,255,0)']]));
  const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({
    map: dot, color, opacity, transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2,
    blending: additive ? THREE.AdditiveBlending : THREE.NormalBlending,
  }));
  m.userData.noAO = true;
  return m;
}

// Drains colour from a material (0 = grey, 1 = unchanged), after the map and vertex colours: scans and low-poly trees that are too colourful for the night.
export function murk(material, sat) {
  material.onBeforeCompile = s => {
    s.fragmentShader = s.fragmentShader.replace('#include <color_fragment>',
      `#include <color_fragment>\n diffuseColor.rgb = mix(vec3(dot(diffuseColor.rgb, vec3(0.3, 0.59, 0.11))), diffuseColor.rgb, ${sat.toFixed(2)});`);
  };
  material.customProgramCacheKey = () => 'murk' + sat;
  return material;
}
