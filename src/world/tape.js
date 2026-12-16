// The 1978 CCTV tape: a small 3D control room, filmed by its own camera into a 160x120 target and then run through a
// "bad old video" shader. security.js owns the clock and the text layer; this only makes the picture.
import * as THREE from 'three';
import { FullScreenQuad } from 'three/examples/jsm/postprocessing/Pass.js';
import { rbox, Batch } from '../look.js';
import { bloodDecal } from '../textures.js';
import { settings } from '../settings.js';
import { createWailer } from '../entities/wailer.js';

const UP = new THREE.Vector3(0, 1, 0);
const UPPER = 0.29, LOWER = 0.27;

function person({ hair = 0x1c1814, skin = 0xc49a84, coat = 0xc9c6bb, glasses = false, long = false }) {
  const root = new THREE.Group();
  const std = color => new THREE.MeshStandardMaterial({ color, roughness: 0.8 });
  const M = { skin: std(skin), hair: std(hair), coat: std(coat), dark: std(0x1d1d20), mouth: std(0x1a0808), eye: std(0x08080a) };
  const add = (geo, mat, parent, x = 0, y = 0, z = 0) => { const m = new THREE.Mesh(geo, mat); m.position.set(x, y, z); parent.add(m); return m; };
  const ball = (mat, parent, x, y, z, sx, sy, sz) => { const m = add(new THREE.SphereGeometry(1, 16, 12), mat, parent, x, y, z); m.scale.set(sx, sy, sz); return m; };
  for (const s of [-1, 1]) {
    add(new THREE.CapsuleGeometry(0.065, 0.72, 4, 8), M.dark, root, s * 0.095, 0.46, 0);
    ball(M.eye, root, s * 0.095, 0.04, 0.06, 0.055, 0.045, 0.13);
  }
  const top = new THREE.Group(); top.position.y = 0.88; root.add(top);   // bends at the waist
  const profile = [[0.21, -0.38], [0.19, -0.05], [0.165, 0.18], [0.19, 0.42], [0.185, 0.52], [0.09, 0.6], [0.05, 0.63]].map(p => new THREE.Vector2(...p));
  add(new THREE.LatheGeometry(profile, 20), M.coat, top).scale.z = 0.62;
  ball(M.dark, top, 0, 0.5, 0.098, 0.045, 0.14, 0.03);   // shirt and tie in the open collar
  add(new THREE.CylinderGeometry(0.048, 0.055, 0.14, 12), M.skin, top, 0, 0.66, 0.01);
  const head = new THREE.Group(); head.position.set(0, 0.8, 0.02); top.add(head);
  ball(M.skin, head, 0, 0, 0, 0.088, 0.118, 0.102);
  const jaw = ball(M.skin, head, 0, -0.07, 0.025, 0.07, 0.06, 0.078);
  ball(M.skin, head, 0, -0.012, 0.104, 0.017, 0.038, 0.026);   // nose
  for (const s of [-1, 1]) {
    ball(M.skin, head, s * 0.089, -0.005, 0, 0.018, 0.034, 0.024);   // ears
    ball(M.eye, head, s * 0.034, 0.022, 0.094, 0.015, 0.009, 0.012);
    ball(M.hair, head, s * 0.035, 0.046, 0.096, 0.024, 0.006, 0.012);   // brows
  }
  const cap = add(new THREE.SphereGeometry(1, 20, 12, 0, Math.PI * 2, 0, Math.PI * (long ? 0.6 : 0.43)), M.hair, head, 0, 0.022, -0.014);
  cap.scale.set(0.097, 0.122, 0.116); cap.rotation.x = long ? -0.75 : -0.42;
  if (long) ball(M.hair, head, 0, -0.075, -0.075, 0.105, 0.13, 0.06);
  if (glasses) {
    for (const s of [-1, 1]) add(new THREE.TorusGeometry(0.027, 0.0045, 6, 20), M.eye, head, s * 0.036, 0.02, 0.109);
    add(rbox(0.022, 0.006, 0.006, 0.002), M.eye, head, 0, 0.026, 0.11);
  }
  const mouth = ball(M.mouth, head, 0, -0.063, 0.096, 0.031, 0.006, 0.016);

  // two-bone arms: give a point for the hand (in `top` space) and the elbow finds its own place
  const arms = [-1, 1].map(s => ({
    s, at: new THREE.Vector3(s * 0.2, 0.49, 0),
    upper: add(new THREE.CapsuleGeometry(0.052, UPPER, 4, 8), M.coat, top),
    lower: add(new THREE.CapsuleGeometry(0.044, LOWER, 4, 8), M.coat, top),
    hand: ball(M.skin, top, 0, 0, 0, 0.04, 0.075, 0.028),
  }));
  const T = new THREE.Vector3(), E = new THREE.Vector3(), P = new THREE.Vector3();
  function reach(i, x, y, z) {
    const a = arms[i];
    T.set(x, y, z).sub(a.at);
    const d = Math.min(UPPER + LOWER - 0.01, Math.max(0.08, T.length()));
    T.setLength(d);
    const along = (UPPER * UPPER - LOWER * LOWER + d * d) / (2 * d), out = Math.sqrt(Math.max(0, UPPER * UPPER - along * along));
    P.set(a.s, -0.6, -0.2); P.addScaledVector(T, -P.dot(T) / (d * d)).normalize();
    E.copy(T).multiplyScalar(along / d).addScaledVector(P, out).add(a.at);
    T.add(a.at);
    for (const [m, p, q] of [[a.upper, a.at, E], [a.lower, E, T]]) {
      m.position.addVectors(p, q).multiplyScalar(0.5);
      m.quaternion.setFromUnitVectors(UP, P.subVectors(q, p).normalize());
    }
    a.hand.position.copy(T).addScaledVector(P, 0.045);
    a.hand.quaternion.copy(a.lower.quaternion);
  }
  return {
    root, top, head, reach,
    say(open) { mouth.scale.y = 0.005 + open * 0.034; mouth.scale.x = 0.031 - open * 0.006; jaw.position.y = -0.07 - open * 0.026; mouth.position.y = -0.063 - open * 0.014; },
    place(x, z, ry) { root.position.set(x, 0, z); root.rotation.y = ry; top.rotation.set(0, 0, 0); head.rotation.set(0, 0, 0); this.say(0); },
  };
}

function buildRoom() {
  const scene = new THREE.Scene();
  scene.background = new THREE.Color(0x020202);
  const mat = (color, extra) => new THREE.MeshStandardMaterial({ color, roughness: 0.9, vertexColors: true, ...extra });
  const wall = mat(0x6e6e68), floor = mat(0x3b3b39), desk = mat(0x55584e), dark = mat(0x222326);
  const b = new Batch();
  const slab = (x, y, z, w, h, d, m = wall) => b.add(rbox(w, h, d, 0.015), m, x, y, z, { ao: 0 });
  slab(0, -0.1, 0, 7.4, 0.2, 7.6, floor); slab(0, 2.9, 0, 7.4, 0.2, 7.6);
  slab(-3.6, 1.4, 0, 0.2, 2.8, 7.6); slab(3.6, 1.4, 0, 0.2, 2.8, 7.6); slab(0, 1.4, 3.7, 7.4, 2.8, 0.2);
  slab(0, 0.5, -3.7, 7.4, 1, 0.2); slab(0, 2.6, -3.7, 7.4, 0.6, 0.2);   // the wall around the observation window
  for (const s of [-1, 1]) slab(s * 3.15, 1.65, -3.7, 1.1, 1.3, 0.2);
  for (const x of [-0.87, 0.87]) slab(x, 1.65, -3.7, 0.07, 1.3, 0.24, dark);
  for (const x of [-2.5, 2.5]) {   // consoles at the sides, the middle left free for the window
    slab(x, 0.4, -2.6, 1.5, 0.8, 0.7, desk); slab(x, 1.0, -2.75, 1.3, 0.4, 0.35, dark);
  }
  slab(-3.2, 1.0, 0.2, 0.6, 2, 2.4, desk);   // cabinets
  slab(3.47, 1.1, -0.6, 0.1, 2.2, 1.1, desk);   // the door
  slab(3.46, 1.4, 0.3, 0.1, 0.34, 0.24, dark);   // its keypad
  for (let i = 0; i < 12; i++) slab(3.4, 1.49 - Math.floor(i / 3) * 0.055, 0.24 + (i % 3) * 0.06, 0.03, 0.035, 0.04, wall);
  b.build(scene);

  const lit = new THREE.MeshBasicMaterial({ color: 0xffffff });
  const lamp = (w, h, d, x, y, z) => { const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), lit); m.position.set(x, y, z); scene.add(m); };
  for (const x of [-1.5, 1.5]) lamp(0.18, 0.04, 1.4, x, 2.78, -0.8);
  for (const x of [-2.5, 2.5]) for (let i = 0; i < 6; i++) lamp(0.06, 0.04, 0.02, x - 0.5 + i * 0.2, 1.05 + (i % 2) * 0.07, -2.565);

  const brass = new THREE.MeshStandardMaterial({ color: 0x9a7a38, roughness: 0.45, metalness: 0.5, emissive: 0x3a2a0a, side: THREE.DoubleSide });
  const horn = new THREE.Mesh(new THREE.LatheGeometry([[0.12, 0], [0.16, 0.7], [0.28, 1.3], [0.55, 1.8], [1.0, 2.15], [1.4, 2.3]].map(([x, y]) => new THREE.Vector2(x, y)), 32), brass);
  horn.rotation.x = Math.PI / 2; horn.position.set(0, 1.75, -7.6); scene.add(horn);

  scene.add(new THREE.HemisphereLight(0xd8d8d0, 0x202020, 0.75));
  for (const [x, y, z, k, color] of [[-1.5, 2.55, -0.8, 5, 0xffffff], [1.5, 2.55, -0.8, 5, 0xffffff], [0, 2.3, -4.6, 3.5, 0xffc870]]) {
    const l = new THREE.PointLight(color, k, 9, 1.4); l.position.set(x, y, z); scene.add(l);
  }
  return scene;
}

const FRAG = `
uniform sampler2D tScene, tPrev, tOver;
uniform float uTime, uPic, uCalm, uSmear;
uniform vec4 uCrop;
varying vec2 vUv;
float hash(vec2 p){ return fract(sin(dot(p, vec2(12.9898, 78.233))) * 43758.5453); }
float cam(vec2 uv){
  vec3 c = texture2D(tScene, uCrop.xy + clamp(uv, 0.0, 1.0) * uCrop.zw).rgb;
  return pow(dot(c, vec3(0.3, 0.59, 0.11)), 0.4545);
}
void main(){
  vec2 uv = vUv;
  float tick = floor(uTime * 12.0);
  // tracking: a band of lines tears sideways now and then
  float bandY = hash(vec2(tick, 3.0));
  float band = step(0.72, hash(vec2(tick, 7.0))) * smoothstep(0.07, 0.0, abs(uv.y - bandY));
  uv.x += band * (hash(vec2(floor(uv.y * 120.0), tick)) - 0.5) * mix(0.16, 0.04, uCalm);
  uv.x += (hash(vec2(floor(uv.y * 120.0), tick)) - 0.5) * 0.004;
  float y = cam(uv) * 0.6 + 0.2 * (cam(uv + vec2(0.004, 0.0)) + cam(uv - vec2(0.004, 0.0)));
  float bloom = 0.0;
  for (int i = 0; i < 8; i++) {
    float a = float(i) * 0.785;
    bloom += max(0.0, cam(uv + vec2(cos(a), sin(a) * 1.33) * 0.022) - 0.72);
  }
  y = smoothstep(0.03, 0.93, y) + bloom * 0.34;
  float prev = pow(texture2D(tPrev, vUv).g, 0.4545);
  y = mix(y, prev, 0.38 * uSmear);
  float roll = fract(vUv.y + uTime * 0.13);
  y *= 1.0 + mix(0.22, 0.07, uCalm) * smoothstep(0.16, 0.0, abs(roll - 0.5));
  y += (hash(uv * 311.0 + fract(uTime)) - 0.5) * 0.24 + band * 0.12;
  y *= 0.84 + 0.16 * sin(vUv.y * 120.0 * 6.2832);
  vec2 v = vUv - 0.5;
  y *= 1.0 - 0.9 * dot(v, v);
  vec3 col = clamp(y, 0.0, 1.0) * vec3(0.9, 1.0, 0.91);
  col = mix(vec3(0.0), col, uPic);
  vec4 o = texture2D(tOver, vUv);
  col = mix(col, pow(o.rgb, vec3(0.4545)), o.a);
  gl_FragColor = vec4(pow(col, vec3(2.2)), 1.0);
}`;

const talk = c => Math.max(0, Math.sin(c * 11)) * 0.7 + Math.max(0, Math.sin(c * 17)) * 0.3;

export function makeTape(renderer, overlay) {
  const scene = buildRoom();
  const cam = new THREE.PerspectiveCamera(50, 4 / 3, 0.05, 30);
  const key = new THREE.PointLight(0xffffff, 2.6, 7, 1.2);   // the camera's own lamp, or faces turned from the ceiling lights go black
  scene.add(key);
  const vance = person({ glasses: true, hair: 0x8d8a84 });
  const woman = person({ long: true, hair: 0x2a1b10, skin: 0xb98b74, coat: 0xbab7ab });
  const man = person({ hair: 0x0e0d0c, skin: 0x80584a });
  const tech = person({ hair: 0x4a3420, coat: 0xa9a69b });
  const cast = [vance, woman, man, tech];
  scene.add(...cast.map(p => p.root));

  // the observation glass: cracks and prints appear as they beat on it
  const hits = [woman, vance, man].map((p, i) => {
    const g = new THREE.Group(); g.position.set((i - 1) * 1.1, 1.55, -3.58);
    const pts = [];
    for (let k = 0; k < 11; k++) {
      let x = 0, y = 0; const a = k * 0.57 + i;
      for (let n = 0; n < 3; n++) { pts.push(new THREE.Vector3(x, y, 0)); const r = 0.1 + ((k * 7 + n * 3) % 5) * 0.035; x += Math.cos(a + Math.sin(k + n) * 0.5) * r; y += Math.sin(a + Math.sin(k + n) * 0.5) * r; pts.push(new THREE.Vector3(x, y, 0)); }
    }
    const cracks = new THREE.LineSegments(new THREE.BufferGeometry().setFromPoints(pts), new THREE.LineBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.42 }));
    const blood = new THREE.Mesh(new THREE.PlaneGeometry(0.75, 0.75), new THREE.MeshBasicMaterial({ map: bloodDecal('hand', i + 1).map, color: 0x221010, transparent: true, depthWrite: false, side: THREE.DoubleSide }));
    g.add(cracks, blood); scene.add(g);
    return { g, blood };
  });

  const wailer = createWailer();
  scene.add(wailer.object);
  const fake = { x: 0, z: 0, heading: 0, state: 'scream', moving: false, clock: 0 }, v = new THREE.Vector3();

  const look = (fov, from, to) => {
    if (cam.fov !== fov) { cam.fov = fov; cam.updateProjectionMatrix(); }
    cam.position.set(...from); cam.lookAt(...to); cam.updateMatrixWorld();
    key.position.copy(cam.position); key.position.y += 0.25;
  };
  // puts everyone and the camera where the tape has them at second c; returns the shot number
  function stage(c) {
    for (const h of hits) h.g.visible = false;
    wailer.object.visible = false;
    const idle = (p, t) => { p.reach(0, -0.25, -0.04, 0.05); p.reach(1, 0.25, -0.04, 0.05); p.head.rotation.y = Math.sin(t) * 0.18; };
    if (c < 3) {   // the room, from the ceiling corner
      vance.place(-0.1, -2.5, Math.PI - 0.3); woman.place(-1.35, -2.2, Math.PI + 0.4); man.place(1.3, -2.35, Math.PI - 0.5); tech.place(2.35, -0.5, 2.4);
      cast.forEach((p, i) => idle(p, c * 0.8 + i * 2));
      look(58, [-2.9, 2.6, 2.9], [0.3, 1.1, -2.2]);
      return 0;
    }
    if (c < 11) {   // close on the lead scientist
      vance.place(0, -1.5, 0); woman.place(-0.85, -2.9, 0.5); man.place(0.95, -2.8, -0.55); tech.place(2.7, -2, -1);
      const hurt = Math.min(1, (c - 3) / 1.2), sh = Math.sin(c * 27) * 0.035 * hurt;
      vance.top.rotation.set(0.2 * hurt, sh * 0.8, sh * 0.5);
      vance.head.rotation.set(-0.12 * hurt, sh * 2, sh);
      for (const [i, s] of [[0, -1], [1, 1]]) vance.reach(i, s * (0.25 - 0.12 * hurt), -0.04 + 0.78 * hurt, 0.05 - 0.06 * hurt);
      vance.say(talk(c));
      for (const p of [woman, man, tech]) idle(p, c);
      look(27, [0.28, 1.78, 0.25], [0, 1.6, -1.45]);
      return 1;
    }
    if (c < 15) {   // from the horn's side of the glass: three of them beating on it
      tech.place(2.9, 1.8, -2);
      [woman, vance, man].forEach((p, i) => {
        const hit = Math.max(0, Math.sin(c * 6 + i * 2.2)), other = Math.max(0, Math.sin(c * 6 + i * 2.2 + Math.PI));
        p.place((i - 1) * 1.05, -3.06, Math.PI);
        p.top.rotation.x = 0.1 + 0.12 * hit;
        p.reach(0, -0.2, 0.7, 0.28 + 0.22 * hit); p.reach(1, 0.2, 0.62, 0.28 + 0.22 * other);
        p.say(0.35 + 0.65 * hit);
        hits[i].g.visible = c > 11.6 + i * 0.5;
        hits[i].blood.visible = !settings.reduceGore;
        hits[i].blood.scale.setScalar(0.8 + (c - 11) * 0.12);
      });
      look(56, [0.5, 2.05, -5.6], [0, 1.45, -3]);
      return 2;
    }
    // the technician at the door keypad, mouthing the code over their shoulder
    vance.place(-1.5, -3, 3); woman.place(-2.3, -1.6, 2); man.place(-2.5, 2.6, 0.5);
    tech.place(3.0, 0.32, -0.62);
    tech.top.rotation.y = -0.12;
    tech.reach(0, -0.24, -0.04, 0.06);
    tech.reach(1, 0.36 + Math.sin(c * 5) * 0.02, 0.5 + Math.cos(c * 7) * 0.05, 0.27);
    tech.head.rotation.set(0.04, -0.08, Math.sin(c * 2) * 0.03);
    tech.say(talk(c));
    look(27, [1.85, 1.79, 1.75], [3.02, 1.6, 0.3]);
    return 3;
  }

  const size = { minFilter: THREE.LinearFilter, magFilter: THREE.NearestFilter };
  const low = new THREE.WebGLRenderTarget(160, 120, size);
  const out = [0, 1].map(() => new THREE.WebGLRenderTarget(320, 240, { depthBuffer: false, type: THREE.HalfFloatType }));
  const uniforms = {
    tScene: { value: low.texture }, tPrev: { value: null }, tOver: { value: overlay },
    uTime: { value: 0 }, uPic: { value: 0 }, uCalm: { value: 1 }, uSmear: { value: 0 }, uCrop: { value: new THREE.Vector4(0, 0, 1, 1) },
  };
  const quad = new FullScreenQuad(new THREE.ShaderMaterial({
    uniforms, fragmentShader: FRAG,
    vertexShader: 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }',
  }));
  let i = 0, shot = -1, zoomed = false;

  return {
    get texture() { return out[i].texture; },
    // picture: film second c (false = only the text layer). zoom: 'lead' | 'tech' | null, the digital zoom on that mouth.
    render(picture, c, flare, zoom, time) {
      uniforms.uPic.value = picture ? 1 : 0;
      uniforms.uTime.value = time; uniforms.uCalm.value = settings.reduceFlashing ? 1 : 0;
      if (picture) {
        const now = stage(c);
        if (flare) {   // something else is on the tape
          for (const p of cast) p.root.position.y = -20;
          fake.clock = c;
          wailer.object.visible = true; wailer.object.rotation.y = fake.heading = -0.62;
          wailer.animate(0.25, time, fake);
          wailer.object.updateMatrixWorld(true);
          wailer.head(v).sub(wailer.object.position);
          fake.x = 2.37 - v.x; fake.z = 1.1 - v.z;
          wailer.object.position.set(fake.x, 1.74 - v.y, fake.z);
        }
        uniforms.uSmear.value = now === shot && !!zoom === zoomed ? 1 : 0;   // no smear across a cut
        shot = now; zoomed = !!zoom;
        const crop = uniforms.uCrop.value;
        if (zoom && !flare) {
          (zoom === 'lead' ? vance : tech).head.getWorldPosition(v);
          v.y -= 0.035; v.project(cam);
          const w = 0.4, clamp = x => Math.max(0, Math.min(1 - w, x - w / 2));
          crop.set(clamp(v.x / 2 + 0.5), clamp(v.y / 2 + 0.5), w, w);
        } else crop.set(0, 0, 1, 1);
        renderer.setRenderTarget(low);
        renderer.render(scene, cam);
        for (const p of cast) p.root.position.y = 0;
      }
      uniforms.tPrev.value = out[i].texture;
      i = 1 - i;
      renderer.setRenderTarget(out[i]);
      quad.render(renderer);
      renderer.setRenderTarget(null);
    },
    dispose() { low.dispose(); for (const t of out) t.dispose(); },
  };
}
