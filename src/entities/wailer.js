// The Wailer's body: assets/models/wailer.glb when present, else built here after wailer_full.jpg.
// Behaviour is in wailerBrain.js. The model is already hunched: never lean it.
import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { loadModel } from '../assets.js';
import { TEX } from '../textures.js';
import { jitter } from '../look.js';
import { settings } from '../settings.js';
import { W } from './wailerBrain.js';

const UP = new THREE.Vector3(0, 1, 0);
const LEAN = 0.78;   // 45 degrees forward

export function createWailer() {
  const object = new THREE.Group(), body = new THREE.Group();
  object.add(body);
  const mats = [];
  // see-through, with a faint sick rim so it reads in the dark and in the broken screens
  const make = opts => {
    const m = new THREE.MeshStandardMaterial({ transparent: true, roughness: 0.75, envMapIntensity: 0.3, ...opts });
    m.onBeforeCompile = s => {
      s.fragmentShader = s.fragmentShader.replace('#include <opaque_fragment>',
        'outgoingLight += vec3(0.045, 0.06, 0.075) * pow(1.0 - abs(dot(normal, normalize(vViewPosition))), 2.0);\n#include <opaque_fragment>');
    };
    mats.push(m); return m;
  };
  const skin = make({ color: 0x2e2c29, roughness: 0.65 });
  const flesh = make({ color: 0x220807, roughness: 0.5 });
  const bone = make({ color: 0x3d3626 });
  const black = new THREE.MeshBasicMaterial({ color: 0x010000 });
  const coat = make({ color: 0x35352f, roughness: 0.95, side: THREE.DoubleSide, map: TEX.coatBlood });

  const mesh = (geo, mat, parent, x = 0, y = 0, z = 0) => { const m = new THREE.Mesh(geo, mat); m.position.set(x, y, z); parent.add(m); return m; };
  const ball = (parent, r, x, y, z, mat = skin) => mesh(new THREE.SphereGeometry(r, 10, 8), mat, parent, x, y, z);
  function limb(parent, points, mat = skin) {   // [x, y, z, radius] ...
    for (let i = 0; i < points.length - 1; i++) {
      const a = new THREE.Vector3(...points[i].slice(0, 3)), b = new THREE.Vector3(...points[i + 1].slice(0, 3));
      const d = b.clone().sub(a), r0 = points[i][3], r1 = points[i + 1][3];
      const m = mesh(new THREE.CylinderGeometry(r1, r0, d.length(), 9, 1, true), mat, parent);
      m.position.copy(a).addScaledVector(d, 0.5); m.quaternion.setFromUnitVectors(UP, d.normalize());
      ball(parent, r0, a.x, a.y, a.z, mat); ball(parent, r1, b.x, b.y, b.z, mat);
    }
  }
  const joint = (parent, x, y, z) => { const g = new THREE.Group(); g.position.set(x, y, z); parent.add(g); return g; };

  /* legs: long, thin, knobbly, bare */
  const hips = joint(body, 0, 1.22, 0);
  const legs = [-1, 1].map(s => {
    const leg = joint(hips, s * 0.11, 0, 0);
    limb(leg, [[0, 0, 0, 0.07], [s * 0.01, -0.6, 0.07, 0.038]]);
    ball(leg, 0.055, s * 0.01, -0.6, 0.08);
    limb(leg, [[s * 0.01, -0.6, 0.07, 0.04], [s * 0.02, -1.17, -0.02, 0.022]]);
    for (let t = -1.5; t <= 1.5; t++) limb(leg, [[s * 0.02 + t * 0.012, -1.18, -0.01, 0.018], [s * 0.02 + t * 0.028, -1.2, 0.17 - Math.abs(t) * 0.015, 0.008]]);
    return leg;
  });

  /* torn lab coat, open at the front */
  function cloth(parent, top, bottom, h, y, z, gap, seed) {
    const g = new THREE.CylinderGeometry(top, bottom, h, 26, 6, true, gap / 2, Math.PI * 2 - gap);
    const p = g.attributes.position;
    for (let i = 0; i < p.count; i++) if (p.getY(i) < -h / 2 + 0.01) p.setY(i, p.getY(i) + Math.abs(Math.sin(i * 12.9 + seed) * 0.2));   // ragged hem
    return mesh(jitter(g, 0.022), coat, parent, 0, y, z);
  }
  cloth(hips, 0.17, 0.27, 0.62, -0.26, -0.02, 1.5, 1).scale.z = 0.75;

  /* torso, bent 45 degrees forward */
  const spine = joint(hips, 0, 0.02, 0);
  spine.rotation.x = LEAN;
  limb(spine, [[0, 0, -0.04, 0.07], [0, 0.32, -0.07, 0.04], [0, 0.62, -0.04, 0.05]]);
  mesh(new THREE.SphereGeometry(0.11, 14, 10), skin, spine, 0, 0.14, 0.01).scale.set(0.9, 1.2, 0.6);   // sunken belly
  for (let i = 0; i < 8; i++) ball(spine, 0.022, 0, 0.08 + i * 0.075, -0.11 - Math.sin(i / 7 * Math.PI) * 0.03, bone);
  const ribcage = joint(spine, 0, 0.44, 0);
  mesh(new THREE.SphereGeometry(0.14, 16, 12), flesh, ribcage).scale.set(1.05, 1.25, 0.72);
  for (let i = 0; i < 6; i++) for (const s of [-1, 1]) {
    const rib = mesh(new THREE.TorusGeometry(0.15 - Math.abs(i - 3) * 0.008, 0.013, 6, 18, Math.PI * 0.86), skin, ribcage, 0, -0.14 + i * 0.058, -0.015);
    rib.rotation.set(Math.PI / 2 + 0.16, 0, s > 0 ? -Math.PI * 0.42 : Math.PI * 0.56);
  }
  cloth(spine, 0.2, 0.19, 0.62, 0.36, -0.035, 2.1, 4).scale.z = 0.72;
  for (const s of [-1, 1]) {   // collar and shoulders
    ball(spine, 0.085, s * 0.19, 0.6, -0.04, coat);
    limb(spine, [[s * 0.05, 0.66, 0.06, 0.03], [s * 0.12, 0.45, 0.14, 0.012]], coat);
  }

  /* head: held up out of the bent back, so it looks straight at her */
  const neck = joint(spine, 0, 0.66, 0);
  limb(neck, [[0, 0, 0, 0.05], [0, 0.13, 0.09, 0.042]]);
  const head = joint(neck, 0, 0.15, 0.1);
  head.rotation.x = -LEAN;
  const skull = mesh(new THREE.SphereGeometry(0.115, 20, 16), skin, head, 0, 0.1, 0);
  skull.scale.set(0.92, 1.12, 1);
  for (const s of [-1, 1]) {
    ball(head, 0.034, s * 0.043, 0.093, 0.088, black).scale.y = 0.75;
    mesh(new THREE.TorusGeometry(0.033, 0.009, 6, 16), flesh, head, s * 0.043, 0.093, 0.104).scale.y = 0.75;
  }
  mesh(new THREE.ConeGeometry(0.014, 0.034, 3), black, head, 0, 0.052, 0.114);
  // the jaw: stretched far too long, the black throat behind it
  const throat = mesh(new THREE.SphereGeometry(0.052, 14, 12), black, head, 0, -0.07, 0.05);
  throat.scale.set(0.85, 2.1, 0.7);
  const jaw = joint(head, 0, 0.02, 0.02);
  mesh(new THREE.TorusGeometry(0.052, 0.014, 6, 16, Math.PI), skin, jaw, 0, -0.2, 0.06).rotation.set(Math.PI / 2, 0, 0);
  for (const s of [-1, 1]) {
    limb(jaw, [[s * 0.075, 0.02, 0.01, 0.015], [s * 0.05, -0.2, 0.06, 0.012]]);
    limb(head, [[s * 0.07, 0.03, 0.07, 0.008], [s * 0.045, -0.17, 0.08, 0.004]], flesh);   // torn cheek
  }
  for (let i = -3; i <= 3; i++) {
    const x = i * 0.013, z = 0.108 - i * i * 0.0022;
    mesh(new THREE.ConeGeometry(0.0065, 0.03, 5), bone, head, x, 0.012, z - 0.004).rotation.x = Math.PI;
    mesh(new THREE.ConeGeometry(0.0065, 0.028, 5), bone, jaw, x, -0.19, z + 0.004);
  }

  /* hands pressed where the ears were: elbows out, long bloody fingers over the skull */
  object.updateMatrixWorld(true);
  const arms = [-1, 1].map(s => {
    const arm = joint(spine, s * 0.2, 0.6, -0.02);
    const at = (x, y, z) => arm.worldToLocal(head.localToWorld(new THREE.Vector3(x, y, z))).toArray();
    const wrist = at(s * 0.14, 0.04, 0);
    limb(arm, [[0, 0, 0, 0.042], [s * 0.2, -0.16, 0.14, 0.024], [...wrist, 0.018]]);
    const hand = make({ color: 0x2a0e0c, roughness: 0.4 });
    for (let f = 0; f < 4; f++) {
      const z = 0.06 - f * 0.038;
      limb(arm, [[...wrist, 0.014], [...at(s * 0.128, 0.13 + (f % 2) * 0.012, z), 0.01], [...at(s * 0.075, 0.19 - f * 0.008, z * 0.9 + 0.025), 0.004]], hand);
    }
    return { arm, hand };
  });
  // one mesh per joint and material: about 25 draw calls instead of 180
  const joints = []; body.traverse(o => { if (o.isGroup) joints.push(o); });
  for (const g of joints) {
    const byMat = new Map();
    for (const m of g.children) if (m.isMesh && m !== throat) byMat.set(m.material, [...(byMat.get(m.material) || []), m]);
    for (const [mat, list] of byMat) {
      const geo = mergeGeometries(list.map(m => { m.updateMatrix(); return m.geometry.applyMatrix4(m.matrix); }));
      for (const m of list) g.remove(m);
      mesh(geo, mat, g).castShadow = true;
    }
  }

  let model = null, headBone = null;
  const skins = [];
  const noGore = { value: 0 };   // a uniform, so the option never recompiles the shader
  loadModel('wailer').then(m => {
    if (!m) return;
    model = m; body.visible = false; object.add(m.object);
    m.object.traverse(o => {
      if (!o.isMesh) return;
      const src = o.material;   // the file's specular extension gives a costlier material than needed
      const mat = new THREE.MeshStandardMaterial({ map: src.map, normalMap: src.normalMap, normalScale: src.normalScale,
        roughness: src.roughness, side: src.side, transparent: true, envMapIntensity: 0.3 });
      mat.onBeforeCompile = s => {
        s.uniforms.uNoGore = noGore;
        s.fragmentShader = 'uniform float uNoGore;\n' + s.fragmentShader
          // skin and blood share one texture: pull clearly red pixels to dark grey
          .replace('#include <map_fragment>', '#include <map_fragment>\n' +
            'float gb = max(diffuseColor.g, diffuseColor.b);\n' +
            'diffuseColor.rgb = mix(diffuseColor.rgb, vec3(gb * 0.6), uNoGore * smoothstep(1.3, 1.7, diffuseColor.r / max(gb, 0.001)));')
          .replace('#include <opaque_fragment>',
            'outgoingLight += vec3(0.045, 0.06, 0.075) * pow(1.0 - abs(dot(normal, normalize(vViewPosition))), 2.0);\n#include <opaque_fragment>');
      };
      o.material = mat; mats.push(mat); skins.push(mat);
      headBone = m.object.getObjectByName('head');
      o.castShadow = true;
      o.frustumCulled = false;   // skinned bounds come from the rest pose; up close it would vanish
    });
  });

  // which clip the brain's state calls for; Blast (0.6 s) plays through the start of the recharge
  let clip = '', since = 0;
  function playClip(dt, brain, lunging) {
    since += dt;
    const want = lunging ? (lunging === 'scream' ? 'scream' : 'lunge') : brain.state === 'telegraph' ? 'telegraph'
      : brain.state === 'scream' || (brain.state === 'walk' && brain.lureT > 0) ? 'scream'
      : brain.state === 'recharge' ? (clip === 'telegraph' || (clip === 'blast' && since < 0.6) ? 'blast' : 'idle')
      : brain.moving ? 'walk' : 'idle';
    if (want !== clip) {
      clip = want; since = 0;
      const a = model.play(want, 0.2), once = want !== 'walk' && want !== 'idle';
      a.setLoop(once ? THREE.LoopOnce : THREE.LoopRepeat); a.clampWhenFinished = once;
      // stretched or squeezed to fit the game's timing
      a.timeScale = want === 'telegraph' ? a.getClip().duration / W.telegraph : want === 'lunge' ? a.getClip().duration / W.lunge : lunging ? 2.5 : 1;
    }
    model.update(dt);
  }

  let gore = null, open = 0;
  return {
    object,
    lunging: false,   // set by chase.js while it goes for her: true, then 'scream' once it is in her face
    // where to look when it is in her face
    head(out) { return headBone ? headBone.getWorldPosition(out) : out.set(object.position.x, 1.6, object.position.z); },
    // in a broken screen it shows as a pale shape, or nobody could make it out at that size
    ghost(on, k = 0.11) { for (const m of mats) m.emissive?.setScalar(on ? k : 0); },
    animate(dt, time, brain) {
      if (gore !== settings.reduceGore) {
        gore = settings.reduceGore;
        noGore.value = gore ? 1 : 0;
        coat.map = gore ? TEX.coat : TEX.coatBlood;
        flesh.color.set(gore ? 0x121214 : 0x220807);
        for (const a of arms) a.hand.color.set(gore ? 0x24221f : 0x2a0e0c);
      }
      object.position.set(brain.x, 0, brain.z);
      let turn = brain.heading - object.rotation.y;
      turn = Math.atan2(Math.sin(turn), Math.cos(turn));
      object.rotation.y += turn * Math.min(1, dt * 6);
      // it is not all here: a slow waver, or sharp drop-outs when flashing is allowed
      const k = settings.reduceFlashing ? 0.86 + 0.06 * Math.sin(time * 2.1)
        : Math.sin(time * 23) + Math.sin(time * 37) > 1.55 ? 0.35 : 0.88;
      for (const m of mats) m.opacity = k;
      for (const m of skins) m.color.setScalar(this.lunging ? 0.2 : 1);   // or the flashlight washes it white up close
      const warn = brain.state === 'telegraph' || brain.state === 'scream' || (brain.state === 'walk' && brain.lureT > 0);
      open += ((warn ? 1 : 0) - open) * Math.min(1, dt * (warn ? 3 : 7));
      if (model) return playClip(dt, brain, this.lunging);
      // stiff puppet walk: the pose jumps eight times a second
      const step = brain.moving ? Math.floor(brain.clock * 8) / 8 * 3.4 : 0, swing = Math.sin(step);
      legs[0].rotation.x = swing * 0.34; legs[1].rotation.x = -swing * 0.34;
      hips.position.y = 1.22 - (brain.moving ? Math.abs(Math.cos(step)) * 0.035 : 0);
      spine.rotation.set(LEAN - open * 0.22, 0, swing * 0.05);
      ribcage.scale.set(1 + open * 0.5, 1 + open * 0.16, 1 + open * 0.55);
      jaw.position.y = 0.02 - open * 0.09; jaw.rotation.x = open * 0.25;
      throat.scale.set(0.85 + open * 0.3 + Math.sin(time * 60) * 0.08, 2.1 + open * 0.9, 0.7);
      head.rotation.set(-LEAN + open * 0.22, 0, Math.floor(time * 6) % 11 ? Math.sin(time * 0.8) * 0.09 : 0.22);
    },
  };
}
