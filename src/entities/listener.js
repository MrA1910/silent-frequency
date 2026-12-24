// A Listener's look (the brain is listenerBrain.js). assets/models/listener.glb: clips Idle, Crawl, Listen, Alert (once), Lunge (once);
// nodes ListenerBandage / ListenerStitches (Reduce gore shows the bandage and hides the stitches, otherwise the reverse); faces +Z.
// The BCT is dead down here, so what a Listener does must be readable by eye: dust where it steps, an ear icon and a growing ring when it has heard her.
import * as THREE from 'three';
import { loadModel } from '../assets.js';
import { settings } from '../settings.js';
import { L } from './listenerBrain.js';

const CRAWL_SEC = 1.4;   // length of the Crawl clip
const WHITE = 0xdfe7ef;
const NOD = new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(1, 0, 0), 0.3);

// the ear sign: a paper-white ear in a ring that fills while the alert runs out
function earIcon() {
  const c = document.createElement('canvas'); c.width = c.height = 96;
  const tex = new THREE.CanvasTexture(c); tex.colorSpace = THREE.SRGBColorSpace;
  const mat = new THREE.SpriteMaterial({ map: tex, transparent: true, depthWrite: false, fog: false, toneMapped: false, sizeAttenuation: false });
  const sprite = new THREE.Sprite(mat); sprite.scale.setScalar(0.13); sprite.visible = false;
  let last = -1;
  sprite.userData.draw = k => {
    if (Math.abs(k - last) < 0.03) return; last = k;
    const g = c.getContext('2d'); g.clearRect(0, 0, 96, 96);
    g.fillStyle = 'rgba(8,10,12,.85)'; g.beginPath(); g.arc(48, 48, 44, 0, Math.PI * 2); g.fill();
    g.strokeStyle = '#ffffff'; g.lineCap = g.lineJoin = 'round'; g.lineWidth = 8;
    g.beginPath(); g.arc(48, 48, 41, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * k); g.stroke();   // fills clockwise
    g.lineWidth = 9; g.beginPath(); g.moveTo(40, 68); g.bezierCurveTo(30, 56, 28, 34, 44, 27); g.bezierCurveTo(62, 20, 72, 36, 64, 50); g.bezierCurveTo(60, 58, 52, 60, 52, 70); g.stroke();   // the ear
    g.lineWidth = 6; g.beginPath(); g.moveTo(44, 56); g.bezierCurveTo(40, 46, 46, 38, 54, 42); g.stroke();
    tex.needsUpdate = true;
  };
  return sprite;
}

// a faint glow of its own plus a cold rim, so it reads on a dim school monitor. Materials are shared by all clones: patched once.
function rimLight(m, puff = 0) {   // puff: push the surface out (the ear stitches sit half inside the ears)
  if (!m.isMeshStandardMaterial || m.userData.rim) return;
  m.userData.rim = true;
  m.emissive.set(m.map ? 0xffffff : m.color); m.emissiveMap = m.map; m.emissiveIntensity = 0.14;
  m.onBeforeCompile = s => {
    if (puff) s.vertexShader = s.vertexShader.replace('#include <begin_vertex>', `#include <begin_vertex>\n transformed += normalize(objectNormal) * ${puff.toFixed(4)};`);
    s.fragmentShader = s.fragmentShader.replace('#include <opaque_fragment>',
      'outgoingLight += vec3(0.11, 0.14, 0.22) * pow(1.0 - abs(dot(normal, normalize(vViewPosition))), 2.5);\n#include <opaque_fragment>');
  };
  m.customProgramCacheKey = () => 'rim' + puff;
  m.needsUpdate = true;
}

// dust: a Particles object of the area; each hand or knee that lands leaves a small pale puff
export function createListener({ dust }) {
  const object = new THREE.Group();
  // the code-built stand-in (the file is missing): a pale low crawler, enough to play with
  const fallback = new THREE.Group();
  { const pale = new THREE.MeshStandardMaterial({ color: 0xb9b3a8, roughness: 0.9 });
    const body = new THREE.Mesh(new THREE.CapsuleGeometry(0.22, 0.8, 4, 8), pale); body.rotation.x = Math.PI / 2; body.position.set(0, 0.5, 0);
    const head = new THREE.Mesh(new THREE.SphereGeometry(0.2, 12, 10), pale); head.position.set(0, 0.62, 0.7); fallback.add(body, head); }
  object.add(fallback);
  fallback.traverse(o => o.isMesh && rimLight(o.material));
  const icon = earIcon(); icon.position.y = 1.5; object.add(icon);
  const ring = new THREE.Mesh(new THREE.RingGeometry(0.93, 1, 48), new THREE.MeshBasicMaterial({ color: WHITE, transparent: true, opacity: 0.55, depthWrite: false, fog: false, side: THREE.DoubleSide }));
  ring.rotation.x = -Math.PI / 2; ring.position.y = 0.03; ring.visible = false; object.add(ring);

  let model = null, head = null, hands = [], natural = 0.4, gore = null, clip = '', ph = 0, side = 0;
  const v = new THREE.Vector3(), base = new THREE.Quaternion(), set = new THREE.Quaternion();
  loadModel('listener').then(m => {
    if (!m) return;
    model = m; fallback.visible = false; object.add(m.object);
    m.object.traverse(o => { if (o.isMesh) { o.frustumCulled = false; o.castShadow = false; const stitch = o.name === 'ListenerStitches'; rimLight(o.material, stitch ? 0.01 : 0); if (stitch) { o.material.emissive.set(0xff8a3c); o.material.emissiveIntensity = 1.6; } } });   // the copper wire must show
    head = m.object.getObjectByName('head');
    hands = ['handL', 'handR'].map(n => m.object.getObjectByName(n)).filter(Boolean);
    // the Crawl clip has no forward motion. A planted hand moves backwards under the body, and that speed is how fast the body must move
    // (measured in the Listener's own frame, so its heading does not matter).
    const a = m.play('Crawl', 0), N = 56, back = [];
    if (a && hands.length) {
      const prev = [];
      for (let k = 0; k <= N; k++) {
        a.time = (k % N) / N * CRAWL_SEC; m.update(0); object.updateMatrixWorld(true);
        hands.forEach((h, i) => { object.worldToLocal(h.getWorldPosition(v)); if (k && v.z < prev[i]) back.push((prev[i] - v.z) / (CRAWL_SEC / N)); prev[i] = v.z; });
      }
      const mean = back.reduce((sum, x) => sum + x, 0) / (back.length || 1);
      if (mean > 0.1 && mean < 2) natural = mean;
      a.time = 0;
    }
    object.userData.natural = natural;
  });

  // shortcut: the clip's stride is short (hands move about 0.16 m/s at speed 1), so investigating is capped at 4x and slides a little; a longer-stride clip would fix it
  const rate = brain => Math.min(4, (brain.fast ? L.investigate : L.patrol) / natural);
  function play(name, once, scale = 1) {
    if (!model) return;
    const key = name + scale.toFixed(2);
    if (key === clip) return; clip = key;
    const a = model.play(name, 0.2); if (!a) return;
    a.setLoop(once ? THREE.LoopOnce : THREE.LoopRepeat, once ? 1 : Infinity); a.clampWhenFinished = once; a.timeScale = scale;
  }

  return {
    object,
    get natural() { return natural; },
    // brain: a listenerBrain; dt in seconds
    update(dt, brain, time) {
      object.position.set(brain.x, 0, brain.z);
      let turn = brain.heading - object.rotation.y; turn = Math.atan2(Math.sin(turn), Math.cos(turn));
      object.rotation.y += turn * Math.min(1, dt * (brain.state === 'alert' ? 14 : 5));
      if (gore !== settings.reduceGore && model) {
        gore = settings.reduceGore;
        const band = model.object.getObjectByName('ListenerBandage'), stitch = model.object.getObjectByName('ListenerStitches');
        if (band) band.visible = gore; if (stitch) stitch.visible = !gore;
      }
      // which clip, and how fast it must run so the feet match the ground speed
      const s = brain.state;
      if (s === 'lunge' || s === 'dead') play('Lunge', true);
      else if (s === 'alert') play('Alert', true);
      else if (s === 'listen' || s === 'hear2') play('Listen', false);
      else if (brain.moving) play('Crawl', false, rate(brain));
      else play('Idle', false);
      model?.update(dt);
      // dust where a hand lands: twice per cycle
      if (brain.moving && s !== 'alert') {
        const cyc = rate(brain) / CRAWL_SEC;   // cycles per second
        ph += dt * (s === 'lunge' ? 5 : cyc);
        if (ph >= 0.5) {
          ph -= 0.5; side ^= 1;
          const h = hands[side];
          if (h) { object.updateMatrixWorld(true); h.getWorldPosition(v); } else v.set(brain.x, 0, brain.z);
          dust.burst({ x: v.x, y: 0.08, z: v.z }, s === 'lunge' ? 18 : 14, 0.3, 2.2, 0.3);
        }
      } else ph = 0;
      // "it heard me": the ear icon fills, a ring grows towards the distance it hears a step from
      const al = brain.alertFrac, on = s === 'alert';
      icon.visible = on; ring.visible = on;
      if (on) { icon.userData.draw(al); ring.scale.setScalar(0.6 + (L.near - 0.6) * Math.min(1, al * 1.4)); ring.material.opacity = 0.35 + 0.3 * (1 - al); }
    },
    // jump scare: after update(), shift the whole model so its head bone sits exactly at `at`, facing back along yaw
    pin(at, yaw) {
      object.rotation.y = yaw; icon.visible = ring.visible = false;
      if (head) {   // the Lunge clip throws the head back: nod it so the face, sockets and ears meet hers. The mixer stops writing once
        if (!head.quaternion.equals(set)) base.copy(head.quaternion);   // the clip is clamped, so nod from the clip's pose, never twice
        set.copy(head.quaternion.copy(base).multiply(NOD));
      }
      object.updateMatrixWorld(true);
      if (head) head.getWorldPosition(v); else v.set(0, 0.62, 0.7).applyMatrix4(object.matrixWorld);
      object.position.add(v.subVectors(at, v));
    },
  };
}
