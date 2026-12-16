// The Shadow Figure, after real "shadow person" sightings: less detail is scarier. A human shape a little too tall and thin,
// pure black, UNLIT, with soft feathered edges (alpha falls off towards the outline) so it melts into the dark, and two tiny dim
// pale eyes. Its HUGE stretched shadow (long arms, long clawed fingers) is painted on the corridor wall beside it, so it is seen first.
// Behaviour is in figureBrain.js.
import * as THREE from 'three';
import { loadModel } from '../assets.js';
import { BEAT } from './figureBrain.js';

const SIDE = new THREE.Vector3(1, 0, 0), T = new THREE.Vector3(), N = new THREE.Vector3(), B = new THREE.Vector3(), P = new THREE.Vector3();

// A smooth tapered tube through points [x,y,z]; radii[i] is a number or [rx, rz] at each point. Ends are closed.
function tube(pts, radii, seg = 22, rad = 10) {
  const curve = new THREE.CatmullRomCurve3(pts.map(p => new THREE.Vector3(...p))), n = pts.length - 1;
  const pos = [], idx = [];
  for (let i = 0; i <= seg; i++) {
    const u = i / seg, f = u * n, k = Math.min(n - 1, Math.floor(f)), w = f - k;
    const a = [].concat(radii[k]), b = [].concat(radii[k + 1]);
    const rx = a[0] + (b[0] - a[0]) * w, rz = (a[1] ?? a[0]) + ((b[1] ?? b[0]) - (a[1] ?? a[0])) * w;
    curve.getPointAt(u, P); curve.getTangentAt(u, T);
    N.copy(SIDE).addScaledVector(T, -SIDE.dot(T)).normalize(); B.crossVectors(T, N);
    for (let j = 0; j < rad; j++) {
      const an = j / rad * Math.PI * 2, c = Math.cos(an) * rx, d = Math.sin(an) * rz;
      pos.push(P.x + N.x * c + B.x * d, P.y + N.y * c + B.y * d, P.z + N.z * c + B.z * d);
    }
  }
  for (let i = 0; i < seg; i++) for (let j = 0; j < rad; j++) {
    const a = i * rad + j, b = i * rad + (j + 1) % rad, c = a + rad, d = b + rad;
    idx.push(a, c, b, b, c, d);
  }
  for (const [u, ring, flip] of [[0, 0, 1], [1, seg * rad, 0]]) {
    curve.getPointAt(u, P); const ci = pos.length / 3; pos.push(P.x, P.y, P.z);
    for (let j = 0; j < rad; j++) { const a = ring + j, b = ring + (j + 1) % rad; idx.push(ci, flip ? b : a, flip ? a : b); }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setIndex(idx); g.computeVertexNormals();
  return g;
}

// black, unlit; opacity falls off where the surface turns away from the eye, so the outline is feathered, never a hard edge
const VERT = `varying vec3 vN; varying vec3 vV;
void main(){ vec4 mv = modelViewMatrix * vec4(position, 1.); vN = normalize(normalMatrix * normal); vV = -mv.xyz; gl_Position = projectionMatrix * mv; }`;
const FRAG = `varying vec3 vN; varying vec3 vV; uniform float uFade; uniform float uFlick;
void main(){
  float nv = abs(dot(normalize(vN), normalize(vV)));
  float a = pow(smoothstep(0., 0.8, nv), 0.8) * 0.97 * uFade * (1. - uFlick * 0.6);
  gl_FragColor = vec4(0., 0., 0., a);
}`;

// the stretched shadow on the wall: a painted dark shape with soft edges
function shadowTexture() {
  const W = 640, H = 640, c = document.createElement('canvas'); c.width = W; c.height = H;
  const raw = document.createElement('canvas'); raw.width = W; raw.height = H;
  const g = raw.getContext('2d'); g.fillStyle = g.strokeStyle = '#000'; g.lineCap = g.lineJoin = 'round';
  const taper = (pts, w0, w1) => {   // a tapered curved stroke
    const n = 24;
    for (let i = 0; i < n; i++) {
      const t0 = i / n, t1 = (i + 1) / n, pt = t => { const u = 1 - t; return [u * u * pts[0][0] + 2 * u * t * pts[1][0] + t * t * pts[2][0], u * u * pts[0][1] + 2 * u * t * pts[1][1] + t * t * pts[2][1]]; };
      const a = pt(t0), b = pt(t1); g.lineWidth = w0 + (w1 - w0) * t0; g.beginPath(); g.moveTo(...a); g.lineTo(...b); g.stroke();
    }
  };
  // head leaning to one side, long thin neck, narrow sloped shoulders, a narrow body and legs
  g.save(); g.translate(300, 120); g.rotate(0.28); g.beginPath(); g.ellipse(0, 0, 32, 52, 0, 0, 7); g.fill(); g.restore();
  taper([[292, 160], [296, 190], [300, 225]], 20, 26);
  taper([[180, 235], [300, 218], [420, 252]], 30, 30);
  taper([[300, 225], [296, 380], [292, 470]], 70, 40);
  taper([[290, 440], [272, 540], [262, 640]], 34, 16); taper([[300, 440], [318, 540], [352, 640]], 30, 14);
  // arms far too long, stretched sideways and down, ending in long clawed fingers
  taper([[190, 240], [90, 300], [46, 430]], 36, 12);
  taper([[410, 256], [520, 340], [585, 470]], 36, 12);
  for (const [x, y, dir, len] of [[46, 430, -1, 190], [585, 470, 1, 160]]) {
    for (let f = 0; f < 5; f++) {
      const a = (f - 2) * 0.22, L = len * (0.7 + 0.3 * ((f * 3) % 5) / 4);
      taper([[x, y], [x + dir * 12 + Math.sin(a) * L * 0.5, y + L * 0.55], [x + Math.sin(a) * L + dir * (f - 2) * 10 - dir * 22, y + L]], 11, 2);
    }
  }
  const o = c.getContext('2d');
  o.filter = 'blur(9px)'; o.globalAlpha = 0.6; o.drawImage(raw, 0, 0);
  o.filter = 'blur(3px)'; o.globalAlpha = 1; o.drawImage(raw, 0, 0);
  const tex = new THREE.CanvasTexture(c); tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}
let shadowTex = null;
const dotTex = () => {
  const c = document.createElement('canvas'); c.width = c.height = 32; const g = c.getContext('2d');
  const r = g.createRadialGradient(16, 16, 0, 16, 16, 16); r.addColorStop(0, 'rgba(255,255,255,1)'); r.addColorStop(0.35, 'rgba(255,255,255,.5)'); r.addColorStop(1, 'rgba(255,255,255,0)');
  g.fillStyle = r; g.fillRect(0, 0, 32, 32); return new THREE.CanvasTexture(c);
};
let eyeTex = null;

export function createShadowFigure() {
  const uniforms = { uFade: { value: 1 }, uFlick: { value: 0 } };
  const bodyMat = new THREE.ShaderMaterial({ uniforms, vertexShader: VERT, fragmentShader: FRAG, transparent: true, depthWrite: true, fog: false });
  const object = new THREE.Group(), body = new THREE.Group();
  object.add(body);
  const part = (parent, geo) => { const m = new THREE.Mesh(geo, bodyMat); m.renderOrder = 1; m.frustumCulled = false; parent.add(m); };
  const joint = (parent, x, y, z) => { const g = new THREE.Group(); g.position.set(x, y, z); parent.add(g); return g; };

  // about 2.2 m: slightly too tall and thin, one shoulder a little lower, crooked
  const hips = joint(body, 0, 1.06, 0);
  part(hips, new THREE.SphereGeometry(1, 12, 9).scale(0.09, 0.07, 0.06));
  const good = joint(hips, 0.06, 0.03, 0), bad = joint(hips, -0.065, 0.03, 0);
  part(good, tube([[0, 0.02, 0], [0.025, -0.52, 0.04], [0.025, -1.0, 0], [0.025, -1.06, 0.1]], [0.055, 0.032, 0.018, 0]));
  part(bad, tube([[0, 0.02, 0], [-0.04, -0.5, -0.08], [-0.15, -0.72, -0.24], [-0.12, -1.0, -0.46], [-0.18, -1.04, -0.58]], [0.05, 0.03, 0.024, 0.014, 0], 26));
  const spine = joint(hips, 0, 0.02, 0);
  part(spine, tube([[0, 0, 0], [0.03, 0.26, -0.02], [0.015, 0.48, 0], [-0.015, 0.66, 0.03], [-0.04, 0.8, 0.09]],
    [[0.075, 0.05], [0.045, 0.04], [0.075, 0.05], [0.07, 0.04], [0.026, 0.026]], 30));
  const head = joint(spine, -0.04, 0.78, 0.09);
  const prof = new THREE.SplineCurve([[0.02, -0.02], [0.05, 0.03], [0.072, 0.11], [0.075, 0.19], [0.062, 0.26], [0.035, 0.305], [0, 0.32]].map(p => new THREE.Vector2(...p))).getPoints(24);
  part(head, new THREE.LatheGeometry(prof, 14).scale(0.78, 1, 0.95));
  const ARMS = [
    { at: [-0.08, 0.7, 0.05], pts: [[0, 0, 0], [-0.06, -0.05, 0], [-0.09, -0.48, 0.02], [-0.06, -0.92, 0.1], [-0.08, -1.3, 0.16]] },
    { at: [0.07, 0.6, 0.04], pts: [[0, 0, 0], [0.05, -0.06, 0], [0.11, -0.52, -0.02], [0.06, -1.0, 0.08], [0.1, -1.48, 0.12]] },
  ];
  const arms = ARMS.map(({ at, pts }) => { const a = joint(spine, ...at); part(a, tube(pts, [0.036, 0.03, 0.02, 0.012, 0], 28)); return a; });

  // two tiny dim pale eyes: additive, so they only show in darkness
  eyeTex ||= dotTex();
  const eyeMat = new THREE.MeshBasicMaterial({ map: eyeTex, color: 0xb8cfc4, transparent: true, opacity: 0.42, depthWrite: false, blending: THREE.AdditiveBlending, fog: false });
  for (const x of [-0.026, 0.03]) { const e = new THREE.Mesh(new THREE.PlaneGeometry(0.05, 0.05), eyeMat); e.position.set(x, 0.17, 0.069); e.renderOrder = 3; head.add(e); }

  // the wall shadow
  shadowTex ||= shadowTexture();
  const shadowMat = new THREE.MeshBasicMaterial({ map: shadowTex, transparent: true, depthWrite: false, opacity: 0, fog: false, polygonOffset: true, polygonOffsetFactor: -3 });
  const shadow = new THREE.Mesh(new THREE.PlaneGeometry(4.6, 4.6), shadowMat);
  shadow.renderOrder = 0; shadow.frustumCulled = false; shadow.visible = false; shadow.userData.noAO = true;

  let model = null;
  loadModel('shadow_figure').then(m => { if (!m) return; model = m; body.visible = false; object.add(m.object); });

  let tilt = 0, jerk = 0, jerkT = 0, flickT = 0, wasStill = false, sx = 1;
  return {
    object, shadow, fade: uniforms.uFade,
    // where its eyes are, for the jump scare; `glow` brightens them as they come close
    eyes(out, glow) { eyeMat.opacity = 0.42 + 0.58 * glow; return head.localToWorld(out.set(0, 0.17, 0.07)); },
    // wall shadow: leads the figure down the corridor, on the wall it is nearest to; grows as it comes closer to the player
    animate(dt, time, brain, playerZ = -9) {
      object.position.set(brain.x, 0, brain.z);
      let turn = brain.heading - object.rotation.y;
      turn = Math.atan2(Math.sin(turn), Math.cos(turn));
      object.rotation.y += turn * Math.min(1, dt * 5);
      const still = !brain.moving, listening = brain.state === 'listen' || brain.state === 'sniff' || still, lunging = brain.state === 'lunge';
      // a flicker the moment it comes to a stop
      if (still && !wasStill) flickT = 0.18;
      wasStill = still; flickT = Math.max(0, flickT - dt);
      uniforms.uFlick.value = flickT > 0 && Math.sin(time * 90) > 0 ? 1 : 0;
      // the shadow
      const side = brain.x < -0.2 ? -1 : brain.x > 0.2 ? 1 : sx; sx = side;
      const inCorridor = Math.abs(brain.x) < 5.2;
      const near = Math.min(1, Math.max(0, 1 - Math.abs(brain.z - playerZ) / 26));
      const sc = 0.9 + near * 0.5;
      shadow.scale.set(sc, sc, 1);
      shadow.position.set(side * 2.22, 2.3 * sc - 0.8, Math.max(-33, Math.min(-6, brain.z + 5)));
      shadow.rotation.set(0, side < 0 ? Math.PI / 2 : -Math.PI / 2, 0.04 * side);
      shadowMat.opacity += ((inCorridor || brain.x < -4.2 ? 0.97 : 0) - shadowMat.opacity) * Math.min(1, dt * 2.5);
      shadow.visible = shadowMat.opacity > 0.01 && brain.state !== 'off';
      if (model) return;
      // the body only shows once it is in the corridor: the shadow comes first
      uniforms.uFade.value += ((brain.x > -2.3 ? 1 : 0) - uniforms.uFade.value) * Math.min(1, dt * 1.5);
      body.visible = uniforms.uFade.value > 0.02;
      tilt += ((listening ? 1 : 0) - tilt) * Math.min(1, dt * 2.2);
      const k = brain.moving ? 1 : 0, f = (brain.clock % BEAT) / BEAT, swing = Math.sin(f * Math.PI * 2);
      good.rotation.x = -swing * 0.3 * k;
      bad.rotation.x = k * (f > 0.5 && f < 0.85 ? -(f - 0.5) * 0.5 : 0.12);
      hips.position.y = 1.06 - k * (f < 0.12 ? 0.05 * (1 - f / 0.12) : 0);
      hips.rotation.z = 0.04;
      spine.rotation.set(0.14 + tilt * 0.06 + (lunging ? 0.55 : 0), 0.04, -0.05 + k * swing * 0.06);
      // standing and listening: the head sits tilted, and moves a little in small jerky steps
      if (listening) { jerkT -= dt; if (jerkT <= 0) { jerkT = 0.4 + Math.random() * 1.2; jerk = Math.max(0, Math.min(0.2, jerk + (Math.random() - 0.4) * 0.1)); } }
      else jerk += (0 - jerk) * Math.min(1, dt * 3);
      head.rotation.set(0.22 - 0.06 * tilt, 0.04, 0.2 + jerk + Math.sin(time * 0.5) * 0.015);
      arms.forEach((a, i) => { a.rotation.x = lunging ? -1.5 : Math.sin(time * 0.9 + i * 2) * 0.02 + swing * k * (i ? 0.1 : -0.07); a.rotation.z = (i ? 0.03 : -0.04); });
    },
  };
}

