// Silent feedback: edge ripples, camera shake, post-processing distortion, particles, water rings, rain.
import * as THREE from 'three';
import { settings } from './settings.js';

export const COLORS = { cyan: '#38e8ff', amber: '#ffb02e', silver: '#dfe7ef', crimson: '#ff2a3a' };

/* ------------------------------------------------------------------ */
/* Edge ripples: show the direction of every vibration on screen edge  */
/* ------------------------------------------------------------------ */
export class Ripples {
  constructor(canvas) {
    this.c = canvas; this.g = canvas.getContext('2d');
    this.events = [];    // one-shot {pos|angle, color, strength, t0, life, jag}
    this.emitters = [];  // persistent {getPos, color, strength, range, pattern(t), active()}
    this.time = 0;
    this.enabled = true;
    this.resize();
  }
  resize() {
    this.c.width = Math.floor(innerWidth * 0.6); this.c.height = Math.floor(innerHeight * 0.6);
    this.c.style.width = innerWidth + 'px'; this.c.style.height = innerHeight + 'px';
  }
  clear() { this.events.length = 0; this.emitters.length = 0; }
  emit(e) { if (!this.enabled) return; this.events.push({ strength: 1, life: 1.2, jag: 0, range: 25, ...e, t0: this.time }); }
  addEmitter(e) { this.emitters.push({ range: 25, jag: 0, active: () => true, ...e }); return e; }
  removeEmitter(e) { this.emitters = this.emitters.filter(x => x !== e); }

  // angle 0 = ahead, PI/2 = right, PI = behind
  angleTo(pos, cam) {
    const dx = pos.x - cam.pos.x, dz = pos.z - cam.pos.z;
    const fx = -Math.sin(cam.yaw), fz = -Math.cos(cam.yaw);
    const rx = Math.cos(cam.yaw), rz = -Math.sin(cam.yaw);
    return Math.atan2(dx * rx + dz * rz, dx * fx + dz * fz);
  }

  update(dt, cam) {
    this.time += dt;
    const g = this.g, W = this.c.width, H = this.c.height;
    g.clearRect(0, 0, W, H);
    if (!this.enabled) return;
    const list = [];
    for (const e of this.emitters) {
      if (!e.active()) continue;
      const p = e.getPos();
      const d = Math.hypot(p.x - cam.pos.x, p.z - cam.pos.z);
      const fall = Math.max(0, 1 - d / e.range);
      const k = e.strength * e.pattern(this.time) * fall;
      if (k > 0.02) list.push({ a: this.angleTo(p, cam), k, color: e.color, jag: e.jag });
    }
    this.events = this.events.filter(e => this.time - e.t0 < e.life);
    for (const e of this.events) {
      const age = (this.time - e.t0) / e.life;
      let k = e.strength * (1 - age) * Math.min(1, age * 8);
      let a = e.angle;
      if (e.pos) {
        const d = Math.hypot(e.pos.x - cam.pos.x, e.pos.z - cam.pos.z);
        k *= Math.max(0, 1 - d / e.range);
        a = this.angleTo(e.pos, cam);
      }
      if (e.all) { for (let i = 0; i < 8; i++) list.push({ a: i * Math.PI / 4, k: k * 0.8, color: e.color, jag: e.jag, age }); continue; }
      if (k > 0.02) list.push({ a, k, color: e.color, jag: e.jag, age });
    }
    const scale = settings.ripple;
    for (const r of list) this.drawRipple(r.a, Math.min(1.2, r.k * scale), r.color, r.jag);
  }

  drawRipple(a, k, color, jag) {
    const g = this.g, W = this.c.width, H = this.c.height;
    const s = Math.sin(a), c = Math.cos(a), m = Math.max(Math.abs(s), Math.abs(c));
    const px = W / 2 + (s / m) * W / 2, py = H / 2 - (c / m) * H / 2;
    const base = Math.min(W, H) * 0.06;
    // glow
    const gr = g.createRadialGradient(px, py, 0, px, py, base * 4);
    gr.addColorStop(0, hexA(color, 0.35 * k)); gr.addColorStop(1, hexA(color, 0));
    g.fillStyle = gr; g.fillRect(px - base * 4, py - base * 4, base * 8, base * 8);
    // rings moving outward
    const ph = (this.time * 1.6) % 1;
    g.lineWidth = Math.max(1.5, 3 * k);
    for (let i = 0; i < 4; i++) {
      const f = (i + ph) / 4;
      const rad = base * (0.6 + f * 3.4);
      g.strokeStyle = hexA(color, k * (1 - f) * 0.95);
      g.beginPath();
      const steps = 48;
      for (let j = 0; j <= steps; j++) {
        const th = (j / steps) * Math.PI * 2;
        const rr = rad + (jag ? Math.sin(th * 14 + this.time * 18 + i) * jag * 6 * k : Math.sin(th * 6 + this.time * 4) * 1.5);
        const x = px + Math.cos(th) * rr, y = py + Math.sin(th) * rr;
        j ? g.lineTo(x, y) : g.moveTo(x, y);
      }
      g.stroke();
    }
  }
}

function hexA(hex, a) {
  const n = parseInt(hex.slice(1), 16);
  return `rgba(${n >> 16},${(n >> 8) & 255},${n & 255},${Math.max(0, Math.min(1, a)).toFixed(3)})`;
}

// rhythm helpers
export const Patterns = {
  steady: () => 1,
  pulse: (period, width = 0.15) => t => { const f = (t % period) / period; return f < width ? 1 - f / width : 0; },
  thudDrag: (period = 1.6) => t => {
    const f = (t % period) / period;
    if (f < 0.12) return 1 - f / 0.12;                       // THUD
    if (f > 0.5 && f < 0.85) return 0.35 * Math.sin((f - 0.5) / 0.35 * Math.PI); // drag
    return 0;
  },
};

/* ------------------------------------------------------------------ */
/* Camera shake (trauma model)                                         */
/* ------------------------------------------------------------------ */
export class Shake {
  constructor() { this.trauma = 0; this.t = 0; }
  add(a) { this.trauma = Math.min(1, this.trauma + a); }
  update(dt) { this.trauma = Math.max(0, this.trauma - dt * 0.8); this.t += dt; }
  offsets() {
    const s = this.trauma * this.trauma, t = this.t;
    const n = k => Math.sin(t * (21 + k * 7.3) + k * 1.7) * 0.6 + Math.sin(t * (43 + k * 3.1) + k) * 0.4;
    return { yaw: s * 0.06 * n(1), pitch: s * 0.06 * n(2), roll: s * 0.08 * n(3), x: s * 0.07 * n(4), y: s * 0.07 * n(5) };
  }
}

/* ------------------------------------------------------------------ */
/* Final pass (display space, after tone mapping): distortion, edge    */
/* blur, colour grade, grain, vignette, flash, brightness (gamma)      */
/* ------------------------------------------------------------------ */
export const PostShader = {
  uniforms: {
    tDiffuse: { value: null }, uTime: { value: 0 }, uFish: { value: 0 }, uChroma: { value: 0 },
    uVig: { value: 0 }, uFlash: { value: 0 }, uGamma: { value: 1 }, uRed: { value: 0 }, uGrain: { value: 0.13 },
    uZoomBlur: { value: 0 }, uHaze: { value: new THREE.Vector3() }, uDream: { value: 0 }, uDreamTint: { value: new THREE.Vector3() }, uShadow: { value: new THREE.Vector3() }, uHigh: { value: new THREE.Vector3(1, 1, 1) }, uCrush: { value: 0 },
  },
  vertexShader: `varying vec2 vUv; void main(){ vUv=uv; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.0); }`,
  fragmentShader: `
    uniform sampler2D tDiffuse; uniform float uTime,uFish,uChroma,uVig,uFlash,uGamma,uRed,uGrain,uZoomBlur,uCrush,uDream;
    uniform vec3 uShadow, uHigh, uHaze, uDreamTint;
    varying vec2 vUv;
    float hash(vec2 p){ return fract(sin(dot(p, vec2(12.9898,78.233))) * 43758.5453); }
    void main(){
      vec2 c = vUv - 0.5; float r = length(c);
      vec2 uv = 0.5 + c * (1.0 - uFish * 0.35 + uFish * r * r * 1.6);
      if (uHaze.z > 0.0) {   // heat haze round the Wailer
        vec2 h = (vUv - uHaze.xy) * vec2(2.2, 0.9);
        float k = smoothstep(uHaze.z, 0.0, length(h));
        uv += vec2(sin(vUv.y * 110.0 + uTime * 7.0), cos(vUv.x * 90.0 - uTime * 5.0)) * 0.0016 * k;
      }
      vec2 dir = c * (0.002 + uChroma * 0.03);
      vec3 col;
      col.r = texture2D(tDiffuse, uv + dir).r;
      col.g = texture2D(tDiffuse, uv).g;
      col.b = texture2D(tDiffuse, uv - dir).b;
      if (uZoomBlur > 0.0) {
        vec3 acc = col;
        for (int i = 1; i < 5; i++) acc += texture2D(tDiffuse, uv - c * float(i) * 0.012 * uZoomBlur).rgb;
        col = acc / 5.0;
      }
      float edge = smoothstep(mix(0.34, 0.14, uDream), mix(0.68, 0.62, uDream), r);   // uDream: soft memory edges
      if (edge > 0.0) {
        float o = mix(0.0032, 0.011, uDream) * edge;
        col = mix(col, 0.25 * (texture2D(tDiffuse, uv + vec2(o, o)).rgb + texture2D(tDiffuse, uv - vec2(o, o)).rgb
          + texture2D(tDiffuse, uv + vec2(o, -o)).rgb + texture2D(tDiffuse, uv - vec2(o, -o)).rgb), edge);
      }
      // grade: crush blacks, tint shadows cold and highlights warm
      col = max(col - uCrush, 0.0) / (1.0 - uCrush);
      float lum = dot(col, vec3(0.299, 0.587, 0.114));
      col += uShadow * (1.0 - smoothstep(0.0, 0.45, lum));
      col *= mix(vec3(1.0), uHigh, smoothstep(0.2, 0.75, lum));
      col = pow(max(col, 0.0), vec3(1.0 / uGamma));   // the player's brightness setting
      float vig = smoothstep(0.95, 0.28, r * (1.0 + uVig));
      col *= mix(0.55, 1.0, vig);
      col += uDreamTint * uDream * smoothstep(0.15, 0.7, r);
      col += (hash(vUv * 900.0 + fract(uTime)) - 0.5) * uGrain * (1.0 - 0.7 * uDream) * (0.4 + 0.6 * sqrt(lum));
      col += vec3(0.35, 0.0, 0.02) * uRed * smoothstep(0.25, 0.75, r);
      col = mix(col, vec3(1.0), clamp(uFlash, 0.0, 1.0));
      gl_FragColor = vec4(max(col, 0.0), 1.0);
    }`,
};

/* ------------------------------------------------------------------ */
/* Particles (sparks, dust, drips, breath)                             */
/* ------------------------------------------------------------------ */
export class Particles {
  constructor(parent, max, { color = 0xffffff, size = 0.05, additive = false, opacity = 1, gravity = 0, drag = 0, map = null, puff = false } = {}) {
    this.max = max; this.gravity = gravity; this.drag = drag;
    this.pos = new Float32Array(max * 3).fill(-9999);
    this.vel = new Float32Array(max * 3);
    this.life = new Float32Array(max);
    this.geo = new THREE.BufferGeometry();
    this.geo.setAttribute('position', new THREE.BufferAttribute(this.pos, 3));
    this.mat = new THREE.PointsMaterial({ color, size, transparent: true, opacity, depthWrite: false, map,
      blending: additive ? THREE.AdditiveBlending : THREE.NormalBlending, sizeAttenuation: true });
    // puff: each particle is a small cloud that swells and thins out over its own life (age 0..1)
    if (puff) { this.age = new Float32Array(max); this.full = new Float32Array(max); this.geo.setAttribute('age', new THREE.BufferAttribute(this.age, 1)); }
    // dots fade out within ~0.5 m of the camera: no big white blobs in front of the lens
    this.mat.onBeforeCompile = sh => {
      sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nvarying float vNear;')
        .replace('#include <fog_vertex>', '#include <fog_vertex>\nvNear = smoothstep(0.15, 0.55, -mvPosition.z);\ngl_PointSize *= mix(0.25, 1.0, vNear);');
      sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\nvarying float vNear;')
        .replace('#include <opaque_fragment>', 'diffuseColor.a *= vNear;\n#include <opaque_fragment>');
      if (!puff) return;
      sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nattribute float age;\nvarying float vAge;')
        .replace('#include <fog_vertex>', '#include <fog_vertex>\nvAge = age;\ngl_PointSize *= mix(0.45, 1.5, age);');
      sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\nvarying float vAge;')
        .replace('#include <opaque_fragment>', 'diffuseColor.a *= smoothstep(0.0, 0.08, vAge) * (1.0 - vAge * vAge);\n#include <opaque_fragment>');
    };
    this.mat.customProgramCacheKey = () => puff ? 'puff' : 'dot';   // the two share one source text, three.js would share one program
    this.points = new THREE.Points(this.geo, this.mat);
    this.points.frustumCulled = false;
    parent.add(this.points);
    this.i = 0;
  }
  spawn(x, y, z, vx, vy, vz, life) {
    const i = this.i; this.i = (this.i + 1) % this.max;
    this.pos[i * 3] = x; this.pos[i * 3 + 1] = y; this.pos[i * 3 + 2] = z;
    this.vel[i * 3] = vx; this.vel[i * 3 + 1] = vy; this.vel[i * 3 + 2] = vz;
    this.life[i] = life;
    if (this.age) { this.full[i] = life; this.age[i] = 0; }
  }
  burst(p, n, speed, life, up = 0) {
    for (let k = 0; k < n; k++) {
      const a = Math.random() * Math.PI * 2, b = Math.random() * 2 - 1;
      const s = speed * (0.3 + Math.random());
      this.spawn(p.x, p.y, p.z, Math.cos(a) * s * Math.sqrt(1 - b * b), b * s + up, Math.sin(a) * s * Math.sqrt(1 - b * b), life * (0.5 + Math.random()));
    }
  }
  clear() { this.pos.fill(-9999); this.life.fill(0); this.geo.attributes.position.needsUpdate = true; }
  update(dt) {
    const p = this.pos, v = this.vel;
    for (let i = 0; i < this.max; i++) {
      if (this.life[i] <= 0) continue;
      this.life[i] -= dt;
      if (this.life[i] <= 0) { p[i * 3 + 1] = -9999; continue; }
      if (this.age) this.age[i] = 1 - this.life[i] / this.full[i];
      v[i * 3 + 1] += this.gravity * dt;
      const d = 1 - this.drag * dt;
      v[i * 3] *= d; v[i * 3 + 1] *= d; v[i * 3 + 2] *= d;
      p[i * 3] += v[i * 3] * dt; p[i * 3 + 1] += v[i * 3 + 1] * dt; p[i * 3 + 2] += v[i * 3 + 2] * dt;
    }
    this.geo.attributes.position.needsUpdate = true;
    if (this.age) this.geo.attributes.age.needsUpdate = true;
  }
}

export function softDotTexture() {
  const c = document.createElement('canvas'); c.width = c.height = 64;
  const g = c.getContext('2d');
  const gr = g.createRadialGradient(32, 32, 0, 32, 32, 32);
  gr.addColorStop(0, 'rgba(255,255,255,1)'); gr.addColorStop(0.4, 'rgba(255,255,255,0.5)'); gr.addColorStop(1, 'rgba(255,255,255,0)');
  g.fillStyle = gr; g.fillRect(0, 0, 64, 64);
  return new THREE.CanvasTexture(c);
}

/* ------------------------------------------------------------------ */
/* Water surface with ripple rings (drips, footsteps, rain)            */
/* ------------------------------------------------------------------ */
export const waterMaterials = [];
export function makeWater(rain = 0) {
  const drops = []; for (let i = 0; i < 24; i++) drops.push(new THREE.Vector4(0, 0, -100, 0));
  const mat = new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, fog: true,
    uniforms: THREE.UniformsUtils.merge([THREE.UniformsLib.fog, {
      uTime: { value: 0 }, uRain: { value: rain }, uWake: { value: new THREE.Vector4(0, 0, 0, 1) }, uWakeA: { value: 0 }, uOpacity: { value: 0.6 }, uTint: { value: new THREE.Color(0x020304) },
      uSky: { value: new THREE.Color(0x1d2733) },
      uLightPos: { value: [new THREE.Vector3(), new THREE.Vector3(), new THREE.Vector3()] },
      uLightCol: { value: [new THREE.Color(0), new THREE.Color(0), new THREE.Color(0)] },
    }]),
    vertexShader: `
      varying vec3 vW; varying float vFogDepth;
      void main(){ vec4 w = modelMatrix * vec4(position,1.0); vW = w.xyz; vec4 mv = viewMatrix * w; vFogDepth = -mv.z; gl_Position = projectionMatrix * mv; }`,
    fragmentShader: `
      uniform float uTime, uRain, uOpacity, uWakeA; uniform vec4 uWake; uniform vec3 uTint, uSky; uniform vec4 uDrops[24];
      uniform vec3 uLightPos[3], uLightCol[3];
      uniform vec3 fogColor; uniform float fogDensity;
      varying vec3 vW; varying float vFogDepth;
      float hash(vec2 p){ return fract(sin(dot(p, vec2(127.1,311.7))) * 43758.5453); }
      float ring(float d, float age, float speed){
        if (age < 0.0 || age > 2.2) return 0.0;
        float r = age * speed; float w = 0.03 + age * 0.03; float f = 1.0 - age / 2.2;
        return smoothstep(w, 0.0, abs(d - r)) * f * f;
      }
      void main(){
        vec2 p = vW.xz; float a = 0.0;
        for (int i = 0; i < 24; i++) { vec4 d = uDrops[i]; a += ring(distance(p, d.xy), uTime - d.z, d.w < 0.0 ? 0.16 : 0.75) * abs(d.w); }   // a negative strength = a small slow ring (a finger dent)
        if (uRain > 0.0) {
          vec2 q = p * 1.4; vec2 c = floor(q);
          for (int x = -1; x <= 1; x++) for (int y = -1; y <= 1; y++) {
            vec2 cc = c + vec2(float(x), float(y)); float h = hash(cc);
            vec2 o = vec2(hash(cc + 1.3), hash(cc + 7.7));
            float tt = fract(uTime * (0.5 + h * 0.8) + h * 10.0);
            a += ring(distance(q, cc + o), tt * 1.4, 0.45) * uRain;
          }
        }
        vec2 wq = p - uWake.xy; float wal = dot(wq, uWake.zw), wla = dot(wq, vec2(-uWake.w, uWake.z));   // a V wake behind something big moving under the surface, and the swell over it
        if (uWakeA > 0.0 && wal < 0.0 && wal > -4.5) a += smoothstep(0.1 - wal * 0.04, 0.0, abs(abs(wla) + wal * 0.38)) * (1.0 + wal / 4.5) * (0.75 + 0.25 * sin(wal * 9.0 + uTime * 2.0)) * uWakeA * 0.6;
        float bulge = exp(-(wal * wal / 2.4 + wla * wla / 0.5)) * uWakeA;
        float shimmer = 0.04 * sin(p.x * 3.0 + uTime) * sin(p.y * 2.7 - uTime * 0.7);
        vec3 V = normalize(cameraPosition - vW);
        vec3 wob = vec3(sin(p.x * 9.0 + uTime * 2.0) + sin(p.y * 13.0 - uTime * 3.0), 0.0, sin(p.y * 8.0 + uTime * 1.7)) * 0.008;
        vec3 N = normalize(vec3(0.0, 1.0, 0.0) + wob);
        float fres = pow(1.0 - max(dot(V, N), 0.0), 3.0);
        vec3 col = uTint + uSky * fres * 1.6 + vec3(0.16, 0.2, 0.24) * a + shimmer * 0.15;
        vec3 R = reflect(-V, N);
        for (int i = 0; i < 3; i++) col += uLightCol[i] * pow(max(dot(R, normalize(uLightPos[i] - vW)), 0.0), 140.0);
        col = mix(col, uTint, bulge * 0.85) + vec3(0.012, 0.018, 0.024) * bulge;
        float alpha = clamp(uOpacity + fres * 0.4 + a * 0.3, 0.0, 1.0);
        float fogF = 1.0 - exp(-fogDensity * fogDensity * vFogDepth * vFogDepth);
        col = mix(col, fogColor, fogF);
        gl_FragColor = vec4(col, alpha);
        #include <colorspace_fragment>
      }`,
  });
  mat.uniforms.uDrops = { value: drops };
  mat.userData.idx = 0;
  mat.userData.addDrop = (x, z, s, time) => {
    const d = drops[mat.userData.idx]; mat.userData.idx = (mat.userData.idx + 1) % drops.length;
    d.set(x, z, time, s);
  };
  waterMaterials.push(mat);
  return mat;
}

/* ------------------------------------------------------------------ */
/* Rain streaks following the camera                                   */
/* ------------------------------------------------------------------ */
export class Rain {
  constructor(parent, n = 2600) {
    this.n = n;
    this.pos = new Float32Array(n * 6);
    for (let i = 0; i < n; i++) this.reset(i, 0, 0, true);
    this.geo = new THREE.BufferGeometry();
    this.geo.setAttribute('position', new THREE.BufferAttribute(this.pos, 3));
    this.mesh = new THREE.LineSegments(this.geo, new THREE.LineBasicMaterial({ color: 0x9aa8b8, transparent: true, opacity: 0.32 }));
    this.mesh.frustumCulled = false;
    parent.add(this.mesh);
  }
  reset(i, cx, cz, anyY) {
    const x = cx + (Math.random() - 0.5) * 50, z = cz + (Math.random() - 0.5) * 50;
    const y = anyY ? Math.random() * 20 : 18 + Math.random() * 4;
    const p = this.pos;
    p[i * 6] = x; p[i * 6 + 1] = y; p[i * 6 + 2] = z;
    p[i * 6 + 3] = x + 0.08; p[i * 6 + 4] = y - 0.55; p[i * 6 + 5] = z + 0.03;
  }
  update(dt, cx, cz) {
    const p = this.pos, fall = 19 * dt;
    for (let i = 0; i < this.n; i++) {
      p[i * 6 + 1] -= fall; p[i * 6 + 4] -= fall;
      if (p[i * 6 + 4] < 0 || Math.abs(p[i * 6] - cx) > 26 || Math.abs(p[i * 6 + 2] - cz) > 26) this.reset(i, cx, cz, false);
    }
    this.geo.attributes.position.needsUpdate = true;
  }
}

/* ------------------------------------------------------------------ */
/* Windshield: droplets that make tiny ring shockwaves                 */
/* ------------------------------------------------------------------ */
export class WindshieldRain {
  constructor() {
    this.c = document.createElement('canvas'); this.c.width = 640; this.c.height = 262;   // same shape as the glass
    this.g = this.c.getContext('2d');
    this.tex = new THREE.CanvasTexture(this.c);
    this.tex.colorSpace = THREE.SRGBColorSpace;
    this.drops = []; this.rings = [];
  }
  update(dt) {
    const g = this.g, W = this.c.width, H = this.c.height;
    if (Math.random() < dt * 45) {
      const x = Math.random() * W, y = Math.random() * H;
      this.drops.push({ x, y, r: 0.8 + Math.random() ** 3 * 3.2, v: 0 });
      this.rings.push({ x, y, r: 1, a: 0.35 });
    }
    if (this.drops.length > 260) this.drops.splice(0, 30);
    g.clearRect(0, 0, W, H);
    g.fillStyle = 'rgba(12,18,26,0.18)'; g.fillRect(0, 0, W, H);
    for (const d of this.drops) {
      if (d.r > 2.8) {
        d.v += dt * 34; d.y += d.v * dt;
        g.strokeStyle = 'rgba(140,165,185,0.14)'; g.lineWidth = d.r * 0.7;
        g.beginPath(); g.moveTo(d.x, d.y - 14); g.lineTo(d.x, d.y); g.stroke();
      }
      g.fillStyle = 'rgba(4,8,12,0.45)'; g.beginPath(); g.arc(d.x, d.y, d.r, 0, 7); g.fill();
      g.strokeStyle = 'rgba(170,195,215,0.5)'; g.lineWidth = 0.7;
      g.beginPath(); g.arc(d.x, d.y, d.r * 0.8, 0.3, 2.8); g.stroke();
    }
    this.drops = this.drops.filter(d => d.y < H + 14);
    for (const r of this.rings) {
      r.r += dt * 22; r.a -= dt * 0.9;
      g.strokeStyle = `rgba(190,210,230,${Math.max(0, r.a)})`; g.lineWidth = 0.6;
      g.beginPath(); g.arc(r.x, r.y, r.r, 0, 7); g.stroke();
    }
    this.rings = this.rings.filter(r => r.a > 0);
    this.tex.needsUpdate = true;
  }
}
