// The Shadow Figure, after sleep-paralysis "shadow man" pictures: a camera-facing sprite of black smoke (art/concepts/shadow_*),
// with edges that breathe and flicker and two tiny dim eyes. It never walks: what is drawn lags behind the brain's position
// and catches up in stuttering jumps or a short slide. Its stretched shadow is projected on the corridor wall, so it is seen first.
// Behaviour is in figureBrain.js; nothing here changes where it hears or catches.
import * as THREE from 'three';
import { img } from '../assets.js';
import { settings } from '../settings.js';

// size in metres; eyes as [u, v] on the picture (v from the bottom)
const POSES = {
  stand: { w: 0.7, h: 2.4, eyes: [[0.375, 0.902], [0.468, 0.91]] },
  walk: { w: 1.6, h: 2.14, eyes: [[0.563, 0.886], [0.603, 0.88]] },   // faces right
};

const VERT = `varying vec2 vUv;
void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }`;
// premultiplied: the body darkens what is behind it, the eyes add a little light on top
const FRAG = `varying vec2 vUv;
uniform sampler2D uMap; uniform float uFade, uFlick, uTime, uFlip, uEye, uCalm;
uniform vec2 uE0, uE1, uSize;
float hash(vec2 p){ return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
float noise(vec2 p){ vec2 i = floor(p), f = fract(p); f = f * f * (3. - 2. * f);
  return mix(mix(hash(i), hash(i + vec2(1, 0)), f.x), mix(hash(i + vec2(0, 1)), hash(i + vec2(1, 1)), f.x), f.y); }
void main(){
  vec2 uv = vec2(uFlip > 0. ? vUv.x : 1. - vUv.x, vUv.y);
  vec2 q = uv * uSize * 4.;
  float breathe = .5 + .5 * sin(uTime * 1.3);
  vec2 d = (vec2(noise(q + vec2(0, -uTime * .9)), noise(q + vec2(7, -uTime * .7))) - .5) * (.05 + .035 * breathe) / uSize;
  float a = mix(texture2D(uMap, uv + d).a, texture2D(uMap, uv + d * 1.7, 2.5).a, .38);
  float edge = 1. - smoothstep(.35, .95, a);
  float flicker = noise(q * 1.7 + vec2(uTime * (uCalm > 0. ? .8 : 3.5), -uTime));
  a *= (1. - edge * (.2 + .55 * flicker)) * .97;
  float show = uFade * (1. - uFlick);
  vec2 p0 = (uv - uE0) * uSize, p1 = (uv - uE1) * uSize;
  float eyes = exp(-dot(p0, p0) / .00022) + exp(-dot(p1, p1) / .00022);
  gl_FragColor = vec4(vec3(.62, .74, .69) * eyes * uEye * show, a * show);
}`;

const tex = {};
const texture = name => {
  if (!tex[name]) { tex[name] = new THREE.Texture(img(name)); tex[name].needsUpdate = true; }
  return tex[name];
};
const rand = (a, b) => a + (b - a) * Math.random();
const cam = new THREE.Vector3();

// bulbZ: where the light that throws the wall shadow hangs
export function createShadowFigure({ bulbZ = -22 } = {}) {
  const uniforms = {
    uMap: { value: texture('shadow_stand') }, uFade: { value: 1 }, uFlick: { value: 0 }, uTime: { value: 0 }, uFlip: { value: 1 }, uEye: { value: 0.17 }, uCalm: { value: 1 },
    uE0: { value: new THREE.Vector2() }, uE1: { value: new THREE.Vector2() }, uSize: { value: new THREE.Vector2() },
  };
  const material = new THREE.ShaderMaterial({ uniforms, vertexShader: VERT, fragmentShader: FRAG, transparent: true, depthWrite: false,
    blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor });
  const object = new THREE.Group();
  const body = new THREE.Mesh(new THREE.PlaneGeometry(1, 1).translate(0, 0.5, 0), material);
  body.renderOrder = 1; body.frustumCulled = false; object.add(body);
  // turned to the camera around its own upright axis only, so it never tips over when she looks down or it rushes her
  body.onBeforeRender = (r, s, camera) => {
    cam.setFromMatrixPosition(camera.matrixWorld);
    body.rotation.y = Math.atan2(cam.x - object.position.x - body.position.x, cam.z - object.position.z - body.position.z);
    body.updateMatrixWorld();
  };
  let pose;
  const setPose = name => {
    pose = POSES[name];
    uniforms.uMap.value = texture('shadow_' + name);
    uniforms.uE0.value.set(...pose.eyes[0]); uniforms.uE1.value.set(...pose.eyes[1]); uniforms.uSize.value.set(pose.w, pose.h);
    body.scale.set(pose.w, pose.h, 1);
  };
  setPose('stand');

  const shadowMat = new THREE.MeshBasicMaterial({ map: texture('shadow_wall'), color: 0x000000, transparent: true, depthWrite: false, opacity: 0, fog: false,
    side: THREE.DoubleSide, polygonOffset: true, polygonOffsetFactor: -3 });
  const shadow = new THREE.Mesh(new THREE.PlaneGeometry(1, 1).translate(0, 0.5, 0), shadowMat);
  shadow.renderOrder = 0; shadow.frustumCulled = false; shadow.visible = false; shadow.userData.noAO = true;

  // where it is drawn, against where the brain has it
  let sx = 0, sz = 0, gap = 0.5, slide = false, flick = 0, wasStill = false, side = 1, dir = 1;
  const jump = (x, z) => {
    sx = x; sz = z; flick = 0.16; gap = rand(0.3, 0.8); slide = Math.random() < 0.25;
  };
  return {
    object, shadow, fade: uniforms.uFade,
    // where its eyes are, for the jump scare; `glow` brightens them as they come close
    eyes(out, glow) {
      uniforms.uEye.value = 0.17 + 1.1 * glow;
      const [a, b] = pose.eyes, u = (a[0] + b[0]) / 2;
      return body.localToWorld(out.set((uniforms.uFlip.value > 0 ? u : 1 - u) - 0.5, (a[1] + b[1]) / 2, 0));
    },
    animate(dt, time, brain, playerZ = -9) {
      object.position.set(brain.x, 0, brain.z);
      const lunging = brain.state === 'lunge', still = !brain.moving || brain.resting;
      const far = Math.hypot(brain.x - sx, brain.z - sz);
      if (lunging || far > 2.5 || !object.visible) { sx = brain.x; sz = brain.z; }   // the rush is smooth; a new appearance starts in place
      else if (still) { if (!wasStill && far > 0.05) jump(brain.x, brain.z); }
      else if (slide) {
        const k = Math.min(1, dt * 3.5);
        sx += (brain.x - sx) * k; sz += (brain.z - sz) * k;
        if ((gap -= dt * 0.6) <= 0) jump(brain.x, brain.z);
      } else if (far > gap) jump(brain.x, brain.z);
      wasStill = still;
      body.position.set(sx - brain.x, 0, sz - brain.z);
      const name = still || lunging ? 'stand' : 'walk';
      if (POSES[name] !== pose) setPose(name);
      if (!still && !lunging) {   // the picture faces right: mirror it when it moves to the left of the screen
        const right = Math.sin(brain.heading) * Math.cos(body.rotation.y) - Math.cos(brain.heading) * Math.sin(body.rotation.y);
        if (Math.abs(right) > 0.15) uniforms.uFlip.value = Math.sign(right);
      } else uniforms.uFlip.value = 1;
      const calm = settings.reduceFlashing;
      flick = Math.max(0, flick - dt);
      // a jump: it is nearly gone for a moment (Reduce flashing: it only thins softly)
      uniforms.uFlick.value = !flick ? 0 : calm ? 0.45 * Math.sin(flick / 0.16 * Math.PI) : Math.sin(time * 90) > -0.2 ? 0.9 : 0.2;
      uniforms.uTime.value = time; uniforms.uCalm.value = calm ? 1 : 0;
      // the body only shows once it is in the corridor: the shadow comes first
      uniforms.uFade.value += ((brain.x > -2.3 ? 1 : 0) - uniforms.uFade.value) * Math.min(1, dt * 1.5);

      // the wall shadow leads it, on the wall it is nearest to, and stretches as the angle from the bulb gets flatter
      side = brain.x < -0.2 ? -1 : brain.x > 0.2 ? 1 : side;
      if (brain.moving && Math.abs(Math.cos(brain.heading)) > 0.3) dir = Math.sign(Math.cos(brain.heading));
      const z = Math.max(-33, Math.min(-6, brain.z + 5)), off = z - bulbZ;
      const near = Math.min(1, Math.max(0, 1 - Math.abs(brain.z - playerZ) / 26));
      const h = 2.55 + near * 0.45;
      shadow.scale.set(h * 0.735 * (1 + Math.min(1.3, Math.abs(off) / 7)) * dir * side, h, 1);
      shadow.position.set(side * 2.22, 0, z);
      shadow.rotation.set(0, side < 0 ? Math.PI / 2 : -Math.PI / 2, 0);
      const inCorridor = Math.abs(brain.x) < 5.2;
      shadowMat.opacity += ((inCorridor || brain.x < -4.2 ? 0.93 : 0) - shadowMat.opacity) * Math.min(1, dt * 2.5);
      shadow.visible = shadowMat.opacity > 0.01 && brain.state !== 'off';
    },
  };
}
