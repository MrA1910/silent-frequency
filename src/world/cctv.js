// CCTV in the Security Wing: four wall cameras film the room into 160x120 targets (one per frame, round-robin),
// and the monitor bank on the west wall shows them. A blast kills one feed (see cctvLogic.js).
// Silent cue: a pale rim on the Wailer in the feeds and a MOTION tag while a camera has it in frame.
import * as THREE from 'three';
import { COLORS } from '../fx.js';
import { settings } from '../settings.js';
import { t } from '../i18n.js';
import { surface, rbox, Batch, FONT } from '../look.js';
import { TEX } from '../textures.js';
import { CHEST, FURNITURE, DOOR_FRONT } from '../entities/wailerBrain.js';
import { makeShade } from '../systems/dread.js';
import { CAMS, BANK, FEEDS, monitorPos, sees, pickKill } from './cctvLogic.js';

const BURST = 0.7;   // seconds of static when a feed dies
const FRAG = `
uniform sampler2D tCam, tLabel, tCrack;
uniform float uTime, uCalm, uPower, uDead, uKind, uGain, uBoxOn;
uniform vec4 uBox;
varying vec2 vUv;
float hash(vec2 p){ return fract(sin(dot(p, vec2(12.9898, 78.233))) * 43758.5453); }
void main(){
  vec2 c = vUv - 0.5;
  vec2 f = 0.5 + c * (1.0 + 0.3 * dot(c, c));   // a wide lens bulges the picture
  float tick = floor(uTime * 12.0);
  float y = 0.0;
  if (f.x > 0.0 && f.x < 1.0 && f.y > 0.0 && f.y < 1.0)
    y = pow(clamp(dot(texture2D(tCam, f).rgb, vec3(0.3, 0.59, 0.11)) * uGain, 0.0, 1.0), 0.4545);
  y = smoothstep(0.02, 0.95, y);
  float k = uDead >= 0.0 ? clamp(uDead / ${BURST.toFixed(2)}, 0.0, 1.0) : 0.0;
  // the red motion-detection box lives in the picture, so it bends with the lens and dies with the feed
  float bm = 0.0;
  if (uBoxOn > 0.5) {
    vec2 t = vec2(0.010, 0.0135);
    bool o = f.x > uBox.x - t.x && f.x < uBox.z + t.x && f.y > uBox.y - t.y && f.y < uBox.w + t.y;
    bool n = f.x > uBox.x + t.x && f.x < uBox.z - t.x && f.y > uBox.y + t.y && f.y < uBox.w - t.y;
    bm = o && !n ? 1.0 : 0.0;
    if (uDead >= 0.0) bm *= uKind > 0.5 ? mix(1.0, 0.5, k) : 1.0 - k;
  }
  float img = y, grain = hash(vUv * vec2(160.0, 120.0) + tick);
  if (uDead >= 0.0) {
    float rest = uKind > 0.5 ? y * 0.45 + clamp(texture2D(tCrack, vUv).r * 3.5, 0.0, 1.0) * 0.9 : 0.0;   // a cracked frozen frame, or nothing
    img = mix(y, rest, k);
    img = mix(img, grain * 0.9, (1.0 - k) * (1.0 - 0.65 * uCalm));
  }
  img += (grain - 0.5) * mix(0.16, 0.06, uCalm) * (uDead >= ${BURST.toFixed(2)} && uKind < 0.5 ? 0.25 : 1.0);
  img *= (0.82 + 0.18 * sin(vUv.y * 120.0 * 6.2832)) * (1.0 - 1.1 * dot(c, c));
  vec3 col = clamp(img, 0.0, 1.0) * vec3(0.78, 1.0, 0.84);
  col = mix(col, vec3(1.0, 0.1, 0.12), bm);
  vec4 o = texture2D(tLabel, vUv);
  col = mix(col, o.rgb, o.a) * uPower;
  gl_FragColor = vec4(pow(col, vec3(2.2)), 1.0);
}`;
const VERT = 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }';

export function makeCctv(ctx, { group, box, brain, wailer, hunting, hide = [], decoyOk = () => false }) {
  const { renderer, scene } = ctx;
  const dark = surface('metal', { color: 0x1a1d20, roughness: 0.85 }), olive = surface('metal', { color: 0x62684f, metalness: 0.45, roughness: 0.55 });
  const plain = new THREE.MeshStandardMaterial({ color: 0x24282b, roughness: 0.6, metalness: 0.5 });
  const glass = new THREE.MeshStandardMaterial({ color: 0x05070a, roughness: 0.1, metalness: 0.6 });

  /* ---------- the bank: housings, a cabinet under it, four screens ---------- */
  const b = new Batch();
  b.add(rbox(0.56, 1.24, 2.9, 0.03), olive, -8.72, 0.62, BANK.z, { ao: 0 });
  box(-9, BANK.z - 1.45, -8.44, BANK.z + 1.45, 4);
  const screenGeo = new THREE.PlaneGeometry(0.92, 0.69);
  const feeds = Array.from({ length: FEEDS }, (_, i) => {
    const [x, y, z] = monitorPos(i);
    b.add(rbox(0.34, 0.82, 1.06, 0.03), dark, x - 0.17, y, z, { ao: 0 });
    const cv = document.createElement('canvas'); cv.width = 256; cv.height = 192;
    const label = new THREE.CanvasTexture(cv);
    const rt = new THREE.WebGLRenderTarget(160, 120, { minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter });
    const uniforms = {
      tCam: { value: rt.texture }, tLabel: { value: label }, tCrack: { value: TEX.cracked }, uTime: { value: 0 }, uCalm: { value: 1 },
      uPower: { value: 0 }, uDead: { value: -1 }, uKind: { value: 0 }, uGain: { value: 5 }, uBoxOn: { value: 0 }, uBox: { value: new THREE.Vector4() },
    };
    const mesh = new THREE.Mesh(screenGeo, new THREE.ShaderMaterial({ uniforms, vertexShader: VERT, fragmentShader: FRAG }));
    mesh.position.set(x + 0.012, y, z); mesh.rotation.y = Math.PI / 2; mesh.userData.noAO = true; group.add(mesh);
    const cam = new THREE.PerspectiveCamera(CAMS[i].fov, 4 / 3, 0.1, 40);
    cam.position.set(...CAMS[i].pos); cam.lookAt(...CAMS[i].aim); cam.updateMatrixWorld();
    // the camera sits just beyond its own lens
    const fwd = cam.getWorldDirection(new THREE.Vector3()); cam.position.addScaledVector(fwd, 0.4); cam.updateMatrixWorld();
    return { i, mesh, uniforms, cv, g: cv.getContext('2d'), label, rt, cam, dead: -1, kind: 0, seen: -9, dist: 0, vis: false, motion: false, key: '', time: 0, led: null, tilt: null };
  });
  b.build(group);

  /* ---------- the cameras on the walls ---------- */
  feeds.forEach(f => {
    const [x, y, z] = CAMS[f.i].pos, side = Math.abs(x) > 7;
    const rig = new THREE.Group(); rig.position.set(x, y, z); rig.lookAt(...CAMS[f.i].aim); group.add(rig);
    f.tilt = new THREE.Group(); rig.add(f.tilt);
    const part = (geo, mat, px, py, pz) => { const m = new THREE.Mesh(geo, mat); m.position.set(px, py, pz); f.tilt.add(m); return m; };
    part(rbox(0.2, 0.18, 0.4, 0.03), plain, 0, 0, 0);
    part(new THREE.CylinderGeometry(0.058, 0.07, 0.1, 14), plain, 0, 0, 0.24).rotation.x = Math.PI / 2;
    part(new THREE.CircleGeometry(0.05, 14), glass, 0, 0, 0.292);
    f.led = new THREE.MeshBasicMaterial({ color: COLORS.crimson });
    part(new THREE.SphereGeometry(0.014, 8, 6), f.led, 0.06, 0.098, 0.14);
    // arm and plate to the nearest wall
    const wall = side ? [Math.sign(x) * 8.98, y, z] : [x, y, -7.98];
    const mid = [(x + wall[0]) / 2, y, (z + wall[2]) / 2], len = Math.hypot(x - wall[0], z - wall[2]);
    const arm = new THREE.Mesh(new THREE.BoxGeometry(side ? len : 0.06, 0.06, side ? 0.06 : len), plain); arm.position.set(...mid); group.add(arm);
    const plate = new THREE.Mesh(new THREE.BoxGeometry(side ? 0.03 : 0.2, 0.22, side ? 0.2 : 0.03), plain); plate.position.set(...wall); group.add(plate);
  });

  /* ---------- state ---------- */
  const bankBox = new THREE.Box3(new THREE.Vector3(-9, 1.2, BANK.z - 1.4), new THREE.Vector3(-8.5, 3.1, BANK.z + 1.4));
  const frustum = new THREE.Frustum(), m4 = new THREE.Matrix4(), wp = { x: 0, y: CHEST, z: 0 };
  const tmpTo = new THREE.Vector3(), tmpDir = new THREE.Vector3();
  let power = false, high = false, killed = 0, acc = 0, next = 0, eyeIn = 0, fresh = false;
  // the scripted scare (once per run): after a while at the bank, one feed shows him standing right outside the camera room door,
  // a pale shape drawn only into the feeds (never in the room), while he is really far off. 1.7 s, then it is gone.
  const decoy = makeShade(); decoy.mesh.material.color.set(0xdcdcdc); group.add(decoy.mesh);
  let dec = null, lookT = 0, inView = false;
  const DOOR_SPOT = { x: DOOR_FRONT.x - 0.5, y: CHEST, z: DOOR_FRONT.z };
  const clockText = f => { const s = 11640 + Math.floor(f.time); return [s / 3600 | 0, s / 60 % 60 | 0, s % 60].map(n => String(n).padStart(2, '0')).join(':'); };   // 03:14, Julian's last message

  function paint(f) {
    const { g } = f, gone = f.dead >= BURST && f.kind === 0, tag = f.motion && (settings.reduceFlashing || Math.floor(ctx.time * 2.5) % 2 === 0);
    const key = [settings.lang, gone, tag, Math.floor(f.time), f.dead >= 0].join();
    if (key === f.key) return;
    f.key = key; g.clearRect(0, 0, 256, 192);
    const text = (s, x, y, align, size = 15, col = '#d6f2dc') => {
      g.font = `700 ${size}px ${FONT}`; g.textAlign = align; g.lineJoin = 'round'; g.lineWidth = 4; g.strokeStyle = 'rgba(0,0,0,.85)';
      g.strokeText(s, x, y, 140); g.fillStyle = col; g.fillText(s, x, y, 140);
    };
    text(`${t('cctv_cam')} ${f.i + 1}`, 10, 22, 'left');
    if (gone) text(t('cctv_nosig'), 128, 104, 'center', 19, '#9fc7a8');
    else text(clockText(f), 246, 182, 'right', 13);
    if (tag && !gone) {
      g.font = `700 14px ${FONT}`;
      const w = Math.min(130, g.measureText(t('cctv_motion')).width + 14);
      g.fillStyle = '#d4151f'; g.fillRect(246 - w, 8, w, 22);
      g.fillStyle = '#ffffff'; g.textAlign = 'center'; g.fillText(t('cctv_motion'), 246 - w / 2, 24, w - 8);
    }
    f.label.needsUpdate = true;
  }

  function updateDecoy(dt, now) {
    if (dec) {
      dec.t += dt;
      if (dec.t > 1.7) { dec.f.motion = false; dec = null; decoy.hide(); }
      else { dec.f.vis = true; dec.f.seen = now; dec.f.dist = 0.2; }
      return;
    }
    if (!inView || ctx.inspect.isOpen || !decoyOk() || Math.hypot(brain.x - DOOR_SPOT.x, brain.z - DOOR_SPOT.z) < 5) { lookT = 0; return; }
    if ((lookT += dt) < 2.5) return;
    const f = [2, 0, 3, 1].map(i => feeds[i]).find(x => x.dead < 0 && sees(CAMS[x.i], DOOR_SPOT, FURNITURE));
    if (!f || !ctx.once('cctvdecoy')) return;
    decoy.show(new THREE.Vector3(DOOR_SPOT.x, 0, DOOR_SPOT.z), 1.95, 0.95); decoy.mesh.visible = false;
    dec = { t: 0, f };
  }

  const corner = new THREE.Vector3();
  // the Wailer's bounds on this camera's picture (0..1, y up), or off
  function bounds(f) {
    const u = f.uniforms.uBox.value;
    let x0 = 9, y0 = 9, x1 = -9, y1 = -9, ok = f.vis && f.dead < 0;
    const at = dec && dec.f === f ? DOOR_SPOT : brain;
    for (let i = 0; ok && i < 8; i++) {
      corner.set(at.x + (i & 1 ? 0.5 : -0.5), i & 2 ? 2 : 0, at.z + (i & 4 ? 0.5 : -0.5)).project(f.cam);
      if (corner.z > 1) ok = false;
      x0 = Math.min(x0, corner.x); x1 = Math.max(x1, corner.x); y0 = Math.min(y0, corner.y); y1 = Math.max(y1, corner.y);
    }
    ok = ok && x1 > -1 && x0 < 1 && y1 > -1 && y0 < 1;
    f.uniforms.uBoxOn.value = ok ? 1 : 0;
    if (ok) u.set(Math.max(0.01, x0 / 2 + 0.5), Math.max(0.01, y0 / 2 + 0.5), Math.min(0.99, x1 / 2 + 0.5), Math.min(0.99, y1 / 2 + 0.5));
  }

  function renderFeed(f) {
    bounds(f);
    const prev = renderer.getRenderTarget(), au = renderer.shadowMap.autoUpdate;
    renderer.shadowMap.autoUpdate = false;   // the flashlight's shadow map is already right; do not redraw it for a 160x120 picture
    wailer.ghost(true, 0.3); f.mesh.visible = false; for (const o of hide) o.visible = false;   // its own screen would read the target it is drawing into
    decoy.mesh.visible = !!dec && dec.f === f;
    renderer.setRenderTarget(f.rt); renderer.render(scene, f.cam);
    wailer.ghost(false); f.mesh.visible = true; for (const o of hide) o.visible = true; decoy.mesh.visible = false;
    renderer.setRenderTarget(prev); renderer.shadowMap.autoUpdate = au;
  }

  return {
    feeds,   // for tests and the debug console
    get power() { return power; },
    setPower(on) { power = on; fresh = on; for (const f of feeds) f.uniforms.uPower.value = on ? 1 : 0; },
    reset() {
      killed = 0; acc = 0; dec = null; lookT = 0; decoy.hide();
      for (const f of feeds) {
        f.dead = -1; f.motion = false; f.seen = -9; f.key = ''; f.time = 0; f.led.color.set(COLORS.crimson); f.tilt.rotation.x = 0;
        f.uniforms.uDead.value = -1; f.g.clearRect(0, 0, 256, 192); f.label.needsUpdate = true;
      }
      fresh = power;
    },
    // blast number n at (x, z): returns where the dead monitor is (for sparks), or null
    blast(x, z, n) {
      if (!power) return null;
      const i = pickKill(feeds.map(f => f.dead < 0), { x, z });
      if (i < 0) return null;
      const f = feeds[i];
      f.dead = 0; f.kind = killed++ % 2 ? 0 : 1; f.motion = false; f.uniforms.uKind.value = f.kind;
      f.led.color.set(0x230606); f.tilt.rotation.x = 0.5;
      return f.mesh.getWorldPosition(new THREE.Vector3());
    },
    setQuality(h) { high = h; },
    fear(sec = 1.7) { const f = [2, 0, 3, 1].map(i => feeds[i]).find(x => x.dead < 0 && sees(CAMS[x.i], DOOR_SPOT, FURNITURE)); if (!f) return false; decoy.show(new THREE.Vector3(DOOR_SPOT.x, 0, DOOR_SPOT.z), 1.95, 0.95); decoy.mesh.visible = false; dec = { t: 1.7 - sec, f }; return true; },   // testing
    // looking toward the bank (within about 20 degrees): where to turn so the whole bank is centred, and how far a zoom may close
    // in while all four monitors still fit (fit 0..1 of the extra zoom; the bank is about 2.3 m wide and 1.7 m high)
    aim() {
      if (!power) return null;
      const cam = ctx.player.camera;
      tmpTo.set(BANK.x, BANK.y, BANK.z).sub(cam.position);
      const d = tmpTo.length();
      if (d < 2.5 || cam.getWorldDirection(tmpDir).angleTo(tmpTo) > 0.35) return null;
      const need = 2 * Math.atan(1.15 * Math.max(0.86, 1.13 / cam.aspect) / d) * 57.3;   // degrees of view that just fit it
      return { fit: Math.max(0, Math.min(1, (24 - need) / 11)), yaw: Math.atan2(-tmpTo.x, -tmpTo.z), pitch: Math.atan2(tmpTo.y, Math.hypot(tmpTo.x, tmpTo.z)) };
    },
    update(dt) {
      if (!power) return;
      m4.multiplyMatrices(ctx.player.camera.projectionMatrix, ctx.player.camera.matrixWorldInverse);
      inView = frustum.setFromProjectionMatrix(m4).intersectsBox(bankBox);
      const now = ctx.time, calm = settings.reduceFlashing ? 1 : 0;
      // who has it in frame (about ten times a second)
      if ((eyeIn -= dt) <= 0) {
        eyeIn = 0.1;
        const on = hunting() && wailer.object.visible && brain.z < 7.9;   // still behind the door: no camera sees it
        if (on) { wp.x = brain.x; wp.z = brain.z; }
        for (const f of feeds) {
          if (f.dead >= 0) { f.motion = false; continue; }
          f.vis = on && sees(CAMS[f.i], wp, FURNITURE);
          if (f.vis) { f.seen = now; f.dist = Math.hypot(CAMS[f.i].pos[0] - wp.x, CAMS[f.i].pos[2] - wp.z); }
        }
        // MOTION only on the feed with him closest to its camera: that is the one to look at
        let best = null;
        for (const f of feeds) if (f.dead < 0 && now - f.seen < 0.5 && (!best || f.dist < best.dist)) best = f;
        for (const f of feeds) f.motion = f === best;
      }
      updateDecoy(dt, now);
      for (const f of feeds) {
        const u = f.uniforms;
        if (f.dead >= 0) u.uDead.value = f.dead += dt;
        else f.time += dt;
        u.uTime.value = now; u.uCalm.value = calm;
        paint(f);
        f.led.color.set(f.dead >= 0 ? 0x230606 : COLORS.crimson);
        if (f.dead < 0 && !calm && Math.floor(now * 0.8) % 2) f.led.color.multiplyScalar(0.25);   // blinks slowly, steady with Reduce flashing
      }
      // draw: only while the bank is in view. High: a feed every 25 ms, Low: every 50 ms (at most two per 100 ms), dead feeds stay frozen
      if (ctx.inspect.isOpen || ctx.journal.isOpen) return;
      if (!inView) return;
      if (fresh) { fresh = false; for (const f of feeds) if (f.dead < 0) renderFeed(f); return; }
      if ((acc += dt) < (high ? 0.025 : 0.05)) return;
      acc = 0;
      for (let k = 0; k < FEEDS; k++) {
        const f = feeds[(next + k) % FEEDS];
        if (f.dead < 0) { next = f.i + 1; renderFeed(f); break; }
      }
    },
    dispose() { for (const f of feeds) { f.rt.dispose(); f.label.dispose(); f.mesh.material.dispose(); } },
  };
}
