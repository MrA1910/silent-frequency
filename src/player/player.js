// First-person controller: movement, crouch, run, collision, flashlight, noise output.
import * as THREE from 'three';
import { settings } from '../settings.js';
import { ACT1, ACT2, flashCookie, lightCone } from '../look.js';
import { nextMode } from '../systems/gear.js';

const FLASH_POWER = 42;

export class Player {
  constructor(camera, scene) {
    this.camera = camera;
    this.pos = new THREE.Vector3();
    this.yaw = 0; this.pitch = 0; this.roll = 0;
    this.pdx = 0; this.pdy = 0;   // mouse movement waiting to be applied
    this.eye = 1.65; this.crouching = false; this.running = false;
    this.radius = 0.32;
    this.colliders = [];
    this.noise = 0;          // smoothed 0..10
    this.moveAmount = 0;
    this.stepDist = 0; this.bob = 0;
    this.onStep = null;
    this.frozen = false;     // no movement (cutscenes, keypad)
    this.lookLimit = null;   // {yaw0, yaw, pitch} for car seat
    this.seated = false;     // lower eye height
    this.inWater = false;
    this.zoom = 0;
    this.crawl = false;      // in a duct: crouch only, slow, a low swaying camera (world/vent.js)

    // flashlight
    this.flashOn = true;
    this.hasUV = false; this.uv = false;   // Chapter 2: Julian's UV torch (F cycles off, white, UV; systems/gear.js)
    this.flashMul = 1;   // 0..1: an area can make the flashlight die (the Shadow Figure)
    this.flash = new THREE.SpotLight(ACT1.flash, FLASH_POWER, 30, 0.46, 0.35, 1.15);
    this.flash.map = flashCookie();
    this.flash.castShadow = true;
    this.flash.shadow.mapSize.set(1024, 1024);
    this.flash.shadow.camera.near = 0.2; this.flash.shadow.camera.far = 28;
    this.flash.shadow.bias = -0.0008;
    this.flash.position.set(0.25, -0.2, 0.1);
    this.flash.target.position.set(0, -0.2, -5);
    camera.add(this.flash); camera.add(this.flash.target);
    this.cone = lightCone(9, 2.6, ACT1.flash, 0.03, 0.05, true);
    this.cone.position.copy(this.flash.position);
    camera.add(this.cone);
    scene.add(camera);
  }

  set(x, z, yaw = 0, pitch = 0) {
    this.pos.set(x, 0, z); this.yaw = yaw; this.pitch = pitch; this.pdx = this.pdy = 0;
    this.crouching = false; this.eye = 1.65; this.noise = 0; this.height = null;
  }

  // Mouse deltas are collected here and turned into view movement in lookStep (very short smoothing, no deltas lost).
  onMouse(dx, dy) { this.pdx += dx; this.pdy += dy; }

  lookStep(dt) {
    const k = 1 - Math.exp(-dt / 0.022);
    const dx = this.pdx * k, dy = this.pdy * k; this.pdx -= dx; this.pdy -= dy;
    const s = 0.0022 * settings.sens * (1 - this.zoom * 0.65);
    this.yaw -= dx * s; this.pitch -= dy * s * settings.sensY * (settings.invertY ? -1 : 1);
    if (this.lookLimit) {
      const L = this.lookLimit;
      this.yaw = Math.max(L.yaw0 - L.yaw, Math.min(L.yaw0 + L.yaw, this.yaw));
      this.pitch = Math.max(-L.pitch, Math.min(L.pitch, this.pitch));
    }
    this.pitch = Math.max(-1.45, Math.min(1.45, this.pitch));
  }

  get mode() { return !this.flashOn ? 'off' : this.uv ? 'uv' : 'white'; }
  toggleFlash() { const m = nextMode(this.mode, this.hasUV); this.flashOn = m !== 'off'; this.uv = m === 'uv'; }

  update(dt, keys, time) {
    this.lookStep(dt);
    let mx = 0, mz = 0;
    if (!this.frozen) {
      if (keys.KeyW) mz -= 1; if (keys.KeyS) mz += 1;
      if (keys.KeyA) mx -= 1; if (keys.KeyD) mx += 1;
    }
    this.crouching = !this.frozen && (this.crawl || keys.KeyC || keys.ControlLeft || keys.ControlRight);
    this.running = !this.crouching && (keys.ShiftLeft || keys.ShiftRight) && (mx || mz);
    const len = Math.hypot(mx, mz);
    const speed = this.crawl ? 0.8 : this.crouching ? 1.4 : this.running ? 5.4 : 3.0;
    if (len > 0) {
      mx /= len; mz /= len;
      const s = Math.sin(this.yaw), c = Math.cos(this.yaw);
      const vx = (mx * c + mz * s) * speed, vz = (-mx * s + mz * c) * speed;
      const ox = this.pos.x, oz = this.pos.z;
      this.pos.x += vx * dt; this.pos.z += vz * dt;
      this.resolve();
      const moved = Math.hypot(this.pos.x - ox, this.pos.z - oz);
      this.moveAmount = moved / dt;
      this.stepDist += moved;
      this.bob += moved * (this.crawl ? 3.6 : this.running ? 2.4 : 2.9);
      const stride = this.crawl ? 0.5 : this.crouching ? 0.6 : this.running ? 1.1 : 0.8;
      if (this.stepDist > stride) { this.stepDist = 0; this.onStep && this.onStep(this);
        const loud = (this.crouching ? 1 : this.running ? 8 : 3) * (this.inWater ? 2 : 1);
        this.bus?.emit({ pos: this.pos.clone(), strength: loud, source: 'player' });
      }
    } else this.moveAmount = 0;

    // noise target: still 0, crouch 1, walk 3, run 8, water doubles it
    let target = 0;
    if (this.moveAmount > 0.2) target = this.crouching ? 1 : this.running ? 8 : 3;
    if (this.inWater) target *= 2;
    this.noise += (target - this.noise) * Math.min(1, dt * 6);

    const eyeT = this.height ?? (this.seated ? 1.18 : this.crouching ? 0.9 : 1.65);
    this.eye += (eyeT - this.eye) * Math.min(1, dt * 10);

    const uv = this.uv && this.hasUV;
    this.flash.color.setHex(uv ? ACT2.uv : ACT1.flash); this.cone.material.uniforms.uCol.value.setHex(uv ? ACT2.uv : ACT1.flash);
    this.flash.intensity += ((this.flashOn ? FLASH_POWER * this.flashMul * (uv ? 0.75 : 1) : 0) - this.flash.intensity) * Math.min(1, dt * 20);
    this.cone.visible = this.flashOn && this.flashMul > 0.08;
  }

  resolve() {
    const r = this.radius, p = this.pos;
    for (let it = 0; it < 2; it++) for (const b of this.colliders) {
      if (b.max.y < 0.3 || b.min.y > 1.7) continue;
      const cx = Math.max(b.min.x, Math.min(b.max.x, p.x));
      const cz = Math.max(b.min.z, Math.min(b.max.z, p.z));
      const dx = p.x - cx, dz = p.z - cz, d2 = dx * dx + dz * dz;
      if (d2 >= r * r) continue;
      if (d2 > 1e-8) { const d = Math.sqrt(d2); p.x += dx / d * (r - d); p.z += dz / d * (r - d); }
      else {
        const pen = [p.x - b.min.x, b.max.x - p.x, p.z - b.min.z, b.max.z - p.z];
        const m = Math.min(...pen), i = pen.indexOf(m);
        if (i === 0) p.x = b.min.x - r; else if (i === 1) p.x = b.max.x + r; else if (i === 2) p.z = b.min.z - r; else p.z = b.max.z + r;
      }
    }
  }

  applyCamera(sh) {
    const cam = this.camera;
    const bobY = Math.sin(this.bob * Math.PI) * (this.moveAmount > 0.2 ? (this.crawl ? 0.022 : this.crouching ? 0.015 : 0.035) : 0);
    cam.position.set(this.pos.x + sh.x, this.eye + bobY + sh.y, this.pos.z);
    cam.rotation.set(0, 0, 0, 'YXZ');
    cam.rotation.y = this.yaw + sh.yaw;
    cam.rotation.x = this.pitch + sh.pitch;
    cam.rotation.z = sh.roll + this.roll + (this.crawl && this.moveAmount > 0.2 ? Math.sin(this.bob * Math.PI * 0.5) * 0.012 : 0);   // the body rocks from arm to arm
  }

  forward(v = new THREE.Vector3()) { return this.camera.getWorldDirection(v); }
}
