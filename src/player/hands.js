// Maya's first-person hands. They live in their own overlay scene (camera space), drawn over the world,
// so they never poke through walls. Poses are blended; play() is a short gesture, set() is the resting pose.
import * as THREE from 'three';
import { surface, rbox } from '../look.js';
import { COLORS } from '../fx.js';
import { loadModel } from '../assets.js';
import { settings } from '../settings.js';

// per hand: [x, y, z, pitch, yaw, roll, finger curl, index curl, point (0 = Fist, 1 = Point as the closed pose)]
const P = {
  idle:  { l: [-0.27, -0.27, -0.50, 0.12, -0.3, 0.45, 0.55, 0.45], r: [0.29, -0.31, -0.50, 0.12, 0.3, -0.45, 0.55, 0.45] },
  reach: { r: [0.10, -0.13, -0.60, 0.10, 0.10, -0.2, 0.15, 0.1] },
  hold:  { r: [0.19, -0.19, -0.46, 0.20, 0.30, -0.9, 0.85, 0.8] },
  pull:  { l: [-0.06, -0.20, -0.52, 0.45, -0.55, 1.3, 1, 1], r: [0.11, -0.09, -0.50, 0.55, 0.55, -1.3, 1, 1] },
  wipe:  { l: [-0.07, -0.13, -0.48, 1.25, 0, 0.1, 0.08, 0.05] },
  tap:   { r: [0.33, 0.14, -0.30, 1.25, -0.25, -0.5, 0.9, 0.05] },   // up to the coil behind her right ear, out of view
  check: { l: [-0.24, -0.20, -0.50, 0.12, -0.3, 0.45, 0.55, 0.45] },   // wrist up to read the display
  keypad: { r: [0.21, -0.15, -0.46, 0.45, 0.45, -0.4, 0.9, 0.05] },   // beside the panel, not behind it
  press: { l: [-0.09, -0.09, -0.52, 1.45, 0, 0, 0.02, 0] },
  // crawling: palms down on the metal, fingers spread, one arm reaching while the other pulls back (Hands.set alternates A and B)
  crawlA: { l: [-0.20, -0.30, -0.66, 0.0, -0.1, 0.0, 0, 0], r: [0.20, -0.25, -0.42, 0.0, 0.1, 0.0, 0, 0] },
  crawlB: { l: [-0.20, -0.25, -0.42, 0.0, -0.1, 0.0, 0, 0], r: [0.20, -0.30, -0.66, 0.0, 0.1, 0.0, 0, 0] },
  wall:  { l: [-0.34, -0.17, -0.55, 1.35, 0.45, 0.15, 0.02, 0] },   // palm on a wall beside her, out of the view
};

// With maya_arms.glb (two skinned arms, wrist at the origin, hand toward -Z, elbow at z = +0.311) the poses differ a little:
// the left forearm lies across the view so that the BCT on it faces her eyes.
const MODEL_POSES = {
  idle: { l: [-0.2, -0.2, -0.5, 0.4, -0.4, -1.1, 0.4, 0.35], r: [0.22, -0.22, -0.5, 0.4, 0.3, 0.25, 0.4, 0.35] },
  check: { l: [-0.1, -0.13, -0.45, 0.3, -0.55, -1.25, 0.4, 0.35] },   // wrist up to read the display
  keypad: { r: [0.21, -0.15, -0.46, 0.45, 0.45, -0.4, 1, 1, 1] },   // last value 1: the Point clip (index out, the rest folded)
};
const FINGER_BONES = [...['index', 'middle', 'ring', 'pinky'].flatMap(f => [1, 2, 3, 4].map(i => f + i)), 'thumb1', 'thumb2', 'thumb3'];
const _q = new THREE.Quaternion(), _v = new THREE.Vector3(), _n = new THREE.Vector3();

// One side of maya_arms.glb. Fingers are not played: the clips Open_*, Fist_*, Point_* are single poses whose finger quaternions
// are read here, and every frame each finger bone is set to a blend of them (see Hands.update). The file holds both arms; the other is hidden.
function rigArm(model, side) {
  const n = side < 0 ? 'L' : 'R', obj = model.object;
  const root = obj.getObjectByName('arm' + n), other = obj.getObjectByName('arm' + (side < 0 ? 'R' : 'L'));
  const hand = root?.getObjectByName('hand' + n);
  if (!root || !other || !hand || !model.clips) return null;
  other.visible = false;
  obj.traverse(o => { if (o.isSkinnedMesh) { o.frustumCulled = false; o.material.side = THREE.DoubleSide; } });
  const pose = (kind, bone) => {
    const t = model.clips.find(c => c.name === `${kind}_${n}`)?.tracks.find(t => t.name === `${bone}${n}.quaternion`);
    return t && new THREE.Quaternion().fromArray(t.values);
  };
  const bones = FINGER_BONES.map(name => ({ node: root.getObjectByName(name + n), open: pose('Open', name), fist: pose('Fist', name), point: pose('Point', name), index: name.startsWith('index') }))
    .filter(b => b.node && b.open && b.fist && b.point);
  if (bones.length < FINGER_BONES.length) return null;
  let bct = null;
  const mount = root.getObjectByName('bctL');
  if (side < 0 && mount) {   // bctL: +Y out of the sleeve, +Z toward the hand. makeBct: z out, y toward the elbow.
    const device = makeBct(); device.rotation.x = -Math.PI / 2; device.position.y = 0.0025;
    mount.add(device); bct = device.userData;
  }
  return { obj, hand, rest: hand.quaternion.clone(), bones, bct };
}

function paint(w, h, draw) {
  const c = document.createElement('canvas'); c.width = w; c.height = h;
  draw(c.getContext('2d'));
  const tex = new THREE.CanvasTexture(c); tex.colorSpace = THREE.SRGBColorSpace; tex.anisotropy = 4;
  return tex;
}

// The BCT: 1970s hardware. x = across the arm, y = toward the elbow, z = away from the arm, origin on the sleeve.
// Its glass shows the HUD's own scope canvas, so both waveforms are the same one.
function makeBct() {
  const scratched = base => paint(128, 256, g => {
    g.fillStyle = base; g.fillRect(0, 0, 128, 256);
    for (let i = 0; i < 700; i++) {   // brushing along the case
      g.fillStyle = `rgba(${i & 1 ? '255,245,220' : '0,0,0'},${Math.random() * 0.14})`;
      g.fillRect(Math.random() * 128, Math.random() * 256, 1, 20 + Math.random() * 90);
    }
    for (let i = 0; i < 26; i++) {   // scratches
      const x = Math.random() * 128, y = Math.random() * 256, a = Math.random() * 6.3, l = 8 + Math.random() * 38;
      g.strokeStyle = `rgba(255,250,230,${0.2 + Math.random() * 0.45})`; g.lineWidth = 0.6 + Math.random();
      g.beginPath(); g.moveTo(x, y); g.lineTo(x + Math.cos(a) * l, y + Math.sin(a) * l); g.stroke();
    }
  });
  const metal = (base, roughness) => new THREE.MeshStandardMaterial({ map: scratched(base), metalness: 0.7, roughness });
  const brass = metal('#9a7434', 0.38), steel = metal('#858b8d', 0.45);
  const dark = new THREE.MeshStandardMaterial({ color: 0x17140f, roughness: 0.6, metalness: 0.4 });
  const g = new THREE.Group();
  const add = (geo, mat, x, y, z, parent = g) => { const m = new THREE.Mesh(geo, mat); m.position.set(x, y, z); parent.add(m); return m; };
  const post = (r, h, n = 16) => new THREE.CylinderGeometry(r, r, h, n).rotateX(Math.PI / 2);
  add(rbox(0.046, 0.094, 0.016, 0.005), brass, 0, 0, 0.008);
  add(rbox(0.039, 0.086, 0.005, 0.002), steel, 0, 0, 0.017);
  add(rbox(0.033, 0.058, 0.004, 0.0015), dark, 0, -0.01, 0.0195);   // bezel
  for (const x of [-0.0155, 0.0155]) for (const y of [-0.0395, 0.0395]) {
    add(post(0.0028, 0.003, 12), brass, x, y, 0.0205);
    add(new THREE.BoxGeometry(0.0046, 0.0007, 0.001), dark, x, y, 0.0223).rotation.z = x * 40 + y * 9;
  }
  for (const x of [-0.008, 0.008]) {   // two knobs, at the elbow end
    add(post(0.0058, 0.009, 9), steel, x, 0.031, 0.0235);
    add(new THREE.BoxGeometry(0.0011, 0.005, 0.001), dark, x, 0.033, 0.0286);
  }
  // curved glass: a shallow slice of a cylinder whose axis runs along the arm
  const R = 0.034, half = 0.43;
  const glass = new THREE.CylinderGeometry(R, R, 0.052, 16, 1, true, -half, half * 2);
  const uv = glass.attributes.uv;
  for (let i = 0; i < uv.count; i++) { const u = uv.getX(i); uv.setXY(i, uv.getY(i), 1 - u); }   // the wave runs along the arm
  const tex = new THREE.CanvasTexture(document.getElementById('scope')); tex.colorSpace = THREE.SRGBColorSpace;
  const screen = add(glass, new THREE.MeshBasicMaterial({ map: tex, toneMapped: false }), 0, -0.01, 0.0245 - R);
  const glow = new THREE.MeshBasicMaterial({ transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, toneMapped: false, color: COLORS.cyan, opacity: 0.3,
    map: paint(64, 64, q => { const r = q.createRadialGradient(32, 32, 0, 32, 32, 32); r.addColorStop(0, '#fff'); r.addColorStop(1, '#000'); q.fillStyle = r; q.fillRect(0, 0, 64, 64); }) });
  const glowMesh = add(new THREE.PlaneGeometry(0.046, 0.066), glow, 0, -0.01, 0.027);
  // braided copper wire, from the case up into the sleeve
  const braid = paint(64, 16, q => {
    q.fillStyle = '#4a230c'; q.fillRect(0, 0, 64, 16);
    q.lineWidth = 2.6;
    for (let x = -16; x < 80; x += 8) for (const [d, c] of [[14, '#c9783a'], [-14, '#97511f']]) {
      q.strokeStyle = c; q.beginPath(); q.moveTo(x, 8 - d / 2); q.lineTo(x + 14, 8 + d / 2); q.stroke();
    }
  });
  braid.wrapS = THREE.RepeatWrapping; braid.repeat.x = 14;
  const path = new THREE.CatmullRomCurve3([[0, 0.043, 0.009], [0.004, 0.065, 0.017], [0.011, 0.098, 0.015], [0.009, 0.128, 0.006], [0.004, 0.15, -0.014]].map(p => new THREE.Vector3(...p)));
  add(new THREE.TubeGeometry(path, 40, 0.0032, 7), new THREE.MeshStandardMaterial({ map: braid, metalness: 0.55, roughness: 0.42 }), 0, 0, 0);
  add(post(0.0055, 0.008, 10).rotateX(Math.PI / 2), brass, 0, 0.049, 0.01);   // strain relief
  g.userData = { screen: screen.material, glow, glowMesh };
  return g;
}

function capsule(r, len, mat) {
  const g = new THREE.CapsuleGeometry(r, len, 4, 10); g.rotateX(Math.PI / 2); g.translate(0, 0, -len / 2);
  return new THREE.Mesh(g, mat);
}
// far end (-Z) radius, near end radius, length; pressed flat
function flat(r0, r1, len, mat) {
  const g = new THREE.CylinderGeometry(r1, r0, len, 20, 1); g.rotateX(-Math.PI / 2); g.scale(1.1, 0.48, 1);
  return new THREE.Mesh(g, mat);
}
// a finger is a chain of jointed capsules pointing -Z; curl bends every joint. tip = a fingerless glove's bare joints
function finger(parent, lens, r, mat, tip = mat) {
  const joints = [];
  let node = parent;
  for (const len of lens) {
    const j = new THREE.Group(); j.add(capsule(r, len, joints.length === lens.length - 1 ? tip : mat)); node.add(j); joints.push(j);
    node = new THREE.Group(); node.position.z = -len; j.add(node); r *= 0.93;
  }
  return joints;
}

export function arm(side, mats, strap = side < 0, bct = null) {
  const g = new THREE.Group(); g.rotation.order = 'YXZ';
  // sleeve: a lathed shape with soft folds, running back and down from the wrist
  const pts = [[0.001, 0.035], [0.034, 0.038], [0.037, 0.07], [0.042, 0.075], [0.044, 0.12], [0.05, 0.17], [0.047, 0.2], [0.058, 0.25], [0.056, 0.29], [0.066, 0.36], [0.07, 0.46]]
    .map(([x, y]) => new THREE.Vector2(x, y));
  const sleeve = new THREE.LatheGeometry(pts, 20); sleeve.rotateX(Math.PI / 2);
  const fore = new THREE.Group(); fore.rotation.set(0.12, side * 0.18, 0); g.add(fore);
  fore.add(new THREE.Mesh(sleeve, mats.jacket));
  const cuff = new THREE.Mesh(new THREE.TorusGeometry(0.039, 0.007, 8, 24), mats.jacket); cuff.position.z = 0.074; fore.add(cuff);
  // wrist and palm are one flattened, tapered shape, so there is no joint bulge
  const hand = mats.glove || mats.skin;
  const wrist = flat(0.026, 0.028, 0.09, hand); wrist.position.z = 0.04; fore.add(wrist);

  const palm = flat(0.036, 0.027, 0.08, hand); palm.position.z = -0.038; g.add(palm);
  for (const [z, r, w] of [[-0.076, 0.012, 2.9], [0.002, 0.014, 1.9]]) {   // soft ends: knuckle ridge and heel
    const end = new THREE.Mesh(new THREE.SphereGeometry(r, 16, 10), hand); end.position.z = z; end.scale.x = w; g.add(end);
  }
  const fingers = [-0.027, -0.009, 0.009, 0.027].map((x, i) => {
    const root = new THREE.Group(); root.position.set(x * side, 0.001, -0.076); g.add(root);
    const long = [0.9, 1, 0.95, 0.75][i];   // index, middle, ring, little (index is on the thumb side)
    return finger(root, [0.031 * long, 0.022 * long, 0.017 * long], 0.0095, hand, mats.skin);
  });
  const thumbRoot = new THREE.Group(); thumbRoot.position.set(-side * 0.032, -0.004, -0.022); thumbRoot.rotation.y = side * 0.75; g.add(thumbRoot);
  const thumb = finger(thumbRoot, [0.034, 0.026], 0.012, hand, mats.skin);

  if (strap) {   // BCT strap on the left wrist: brass band, small cyan face
    const band = new THREE.Mesh(new THREE.CylinderGeometry(0.038, 0.04, 0.035, 24, 1, true), mats.brass);
    band.rotation.x = Math.PI / 2; band.position.z = 0.05; fore.add(band);
    const device = bct || makeBct();
    device.rotation.set(-Math.PI / 2, 0, Math.PI); device.position.set(0, 0.04, 0.085); fore.add(device);
  }
  g.userData = { fingers, thumb, side };
  return g;
}

export function handMaterials() {
  return {
      jacket: surface('concrete', { color: 0x99a36a, vertexColors: false, roughness: 0.7, side: THREE.DoubleSide }),
      skin: new THREE.MeshStandardMaterial({ color: 0xa97c66, roughness: 0.6 }),
      brass: new THREE.MeshStandardMaterial({ color: 0xa8813e, metalness: 0.75, roughness: 0.35, side: THREE.DoubleSide }),
  };
}

export class Hands {
  constructor() {
    this.scene = new THREE.Scene();
    this.camera = new THREE.PerspectiveCamera(60, innerWidth / innerHeight, 0.01, 5);
    this.hemi = new THREE.HemisphereLight(0x9fb0c8, 0x2a2018, 1.0);
    this.key = new THREE.DirectionalLight(0xdfe6ee, 0.9); this.key.position.set(0.5, 0.8, 0.4);
    const rim = new THREE.DirectionalLight(0x8fb0e0, 0.9); rim.position.set(-0.6, 0.4, -1);
    this.scene.add(this.hemi, this.key, rim);
    const mats = handMaterials();
    const device = makeBct();
    this.device = device.userData; this.texIn = 0;
    this.l = arm(-1, mats, true, device); this.r = arm(1, mats);
    this.root = new THREE.Group(); this.root.add(this.l, this.r); this.scene.add(this.root);
    this.now = { l: [...P.idle.l, 0], r: [...P.idle.r, 0] };   // ... , blend of Fist toward Point
    this.tool = null; this.offset = [0, 0];
    this.reset();
    this.bct = 'bct_listening';
    this.rigs = null; this.poses = P;
    // her own arms replace the code-built ones; without the file the code-built ones stay
    Promise.all([loadModel('maya_arms'), loadModel('maya_arms')]).then(([a, b]) => {
      const rigs = a && b && { l: rigArm(a, -1), r: rigArm(b, 1) };
      if (rigs && rigs.l && rigs.r) this.useModel(rigs);
      this.l.visible = this.r.visible = true;
    });
    this.l.visible = this.r.visible = false;   // no code-built arms while the model is still loading
  }
  useModel(rigs) {
    for (const side of ['l', 'r']) {
      const h = this[side];
      for (const part of h.children) part.visible = false;   // the code-built arm stays only as the fallback
      h.add(rigs[side].obj);
    }
    this.rigs = rigs;
    this.device = rigs.l.bct || this.device;
    this.poses = { ...P };
    for (const [name, pose] of Object.entries(MODEL_POSES)) this.poses[name] = { ...P[name], ...pose };
  }
  get red() { return this.bct === 'overload' || this.bct === 'bct_warning' || this.bct === 'bct_nores'; }
  reset() { this.base = 'idle'; this.gesture = null; this.left = 0; this.jolt = 0; this.offset = [0, 0]; this.holdTool(null); }
  set(name) { this.base = name; }
  play(name, sec = 0.8) { this.gesture = name; this.left = sec; }
  kick() { this.jolt = 1; }
  // obj is shown at the right fist (obj.userData.offset from it); null puts it away
  holdTool(obj) {
    if (this.tool === obj) return;
    if (this.tool) this.root.remove(this.tool);
    this.tool = obj;
    if (obj) this.root.add(obj);
  }

  update(dt, time, { moving = 0, zoom = 0, lit = true } = {}) {
    this.left -= dt;
    const name = this.left > 0 ? this.gesture : this.base;
    const k = Math.min(1, dt * 9);
    this.jolt *= Math.exp(-dt * 8);
    for (const side of ['l', 'r']) {
      const h = this[side], s = h.userData.side;
      const P2 = this.poses, target = (this.tool && side === 'r' && name === 'idle' ? P2.hold : P2[name])[side] || P2.idle[side];
      const n = this.now[side];
      for (let i = 0; i < 9; i++) n[i] = (n[i] || 0) + ((target[i] || 0) - (n[i] || 0)) * k;
      let x = n[0], y = n[1], z = n[2];
      y += Math.sin(time * 1.6 + s) * 0.004 + Math.abs(Math.sin(time * 5.5 + s)) * moving * 0.012;
      x += Math.sin(time * 0.9 + s * 2) * 0.003;
      if (name === 'wipe' && side === 'l') { x += this.offset[0]; y += this.offset[1]; }
      y -= this.jolt * 0.07; z += this.jolt * 0.03;
      h.position.set(x, y, z);
      h.rotation.set(n[3], n[4], n[5]);
      if (!this.rigs) {
        const [fingers, thumb] = [h.userData.fingers, h.userData.thumb];
        fingers.forEach((joints, i) => joints.forEach(j => { j.rotation.x = -(i ? n[6] : n[7]) * 1.15; }));
        thumb.forEach(j => { j.rotation.x = -n[6] * 0.6; j.rotation.y = h.userData.side * n[6] * 0.25; });
      }
    }
    if (this.rigs) {
      for (const side of ['l', 'r']) {
        const rig = this.rigs[side], n = this.now[side];
        for (const bone of rig.bones) {   // open -> (fist -> point) by the curl of this finger
          _q.slerpQuaternions(bone.fist, bone.point, n[8]);
          bone.node.quaternion.slerpQuaternions(bone.open, _q, bone.index ? n[7] : n[6]);
        }
        rig.hand.quaternion.copy(rig.rest);
        rig.hand.rotateX(this.jolt * 0.35);   // the wrist gives when something jerks
      }
    }
    // the BCT on her wrist follows the one on the HUD; its picture is uploaded about 20 times a second
    const { screen, glow, glowMesh } = this.device;
    // the glow is a flat plane over the glass: it only counts when that glass faces her eyes (seen edge-on it was a cyan strip along the sleeve)
    glowMesh.getWorldPosition(_v); glowMesh.getWorldDirection(_n);
    const face = THREE.MathUtils.smoothstep(_n.dot(_v.sub(this.camera.position).normalize().negate()), 0.2, 0.7);
    if ((this.texIn -= dt) <= 0) { this.texIn = 0.05; screen.map.needsUpdate = true; }
    const off = this.bct === 'bct_offline';
    const k2 = this.bct !== 'overload' ? 1 : settings.reduceFlashing ? 0.8 + 0.2 * Math.sin(time * 3) : Math.sin(time * 31) > 0 ? 1 : 0.25;
    screen.color.setScalar(off ? 0.2 : k2 * (0.4 + 0.6 * face));
    glow.color.set(this.red ? COLORS.crimson : COLORS.cyan);
    glow.opacity = (off ? 0.04 : 0.2 * k2) * face;
    if (this.tool) {   // the tool follows her right hand
      if (this.rigs) { this.root.updateMatrixWorld(true); this.tool.position.copy(this.root.worldToLocal(this.rigs.r.hand.getWorldPosition(_v))); }
      else this.tool.position.copy(this.r.position);
      this.tool.position.add(this.tool.userData.offset);
    }
    this.root.position.y = -zoom * 0.35;   // out of the way while zooming
    const light = lit ? 1 : 0.55;
    this.hemi.intensity = 1.0 * light; this.key.intensity = 0.9 * light;
  }
}
