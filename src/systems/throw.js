// Carry one small object; hold G to aim, release to throw. Landing emits a vibration (bus + ripple + water ring).
import * as THREE from 'three';
import { jitter, surface } from '../look.js';
import { COLORS } from '../fx.js';
import { NEAR } from '../entities/figureBrain.js';   // a landing this close to the player counts as the player

// Aim and flight use the same fixed step, so a throw lands exactly on the marker.
const G = -9.8, POINTS = 24, STEP = 1 / 120, SAFE = 0xf2ead6, DANGER = new THREE.Color(COLORS.crimson);
const v = new THREE.Vector3(), dir = new THREE.Vector3();

export class Thrower {
  constructor(ctx, scene, camera) {
    this.ctx = ctx; this.camera = camera;
    this.carried = null; this.flying = []; this.aiming = false;
    this.rocks = [];
    const geo = new THREE.BufferGeometry(); geo.setAttribute('position', new THREE.BufferAttribute(new Float32Array(POINTS * 3), 3));
    this.arc = new THREE.Points(geo, new THREE.PointsMaterial({ color: SAFE, size: 6, sizeAttenuation: false, fog: false, depthTest: false, transparent: true }));
    this.arc.frustumCulled = false; this.arc.visible = false;
    this.marker = new THREE.Mesh(new THREE.RingGeometry(0.11, 0.17, 32),
      new THREE.MeshBasicMaterial({ color: SAFE, fog: false, depthTest: false, transparent: true }));
    this.marker.visible = false; this.marker.userData.noAO = true;
    scene.add(this.arc, this.marker);
  }

  // Make a pickable rock (or can, or bottle: pass geo, mat and the height it rests at). Returns its interactable.
  rock(group, x, z, { y = 0.07, geo, mat, promptKey = 'p_pick_rock' } = {}) {
    const size = geo ? 0.8 : 0.6;   // how big it looks in the hand
    if (!geo) {
      geo = this.geo ||= jitter(new THREE.IcosahedronGeometry(0.09, 1), 0.035);
      mat = this.mat ||= surface('concrete', { color: 0xc8c4ba, vertexColors: false });
    }
    const mesh = new THREE.Mesh(geo, mat);
    mesh.castShadow = true; group.add(mesh);
    const rock = { mesh, group, home: new THREE.Vector3(x, y, z), pos: new THREE.Vector3(), vel: new THREE.Vector3() };
    this.place(rock, rock.home);
    this.rocks.push(rock);
    return {
      pos: rock.pos, radius: 2.3, icon: 'hand', promptKey,
      enabled: () => !this.carried && mesh.visible && !this.flying.includes(rock),
      use: () => {
        this.carried = rock; mesh.visible = false;
        const held = new THREE.Mesh(geo, mat);
        held.scale.setScalar(size); held.userData.offset = new THREE.Vector3(-0.01, 0.015, -0.075);
        this.ctx.hands.holdTool(held); this.held = held;
      },
    };
  }

  place(rock, p) { rock.mesh.position.copy(p); rock.pos.copy(p); rock.mesh.visible = true; }

  // put every rock back (area entered again)
  reset() {
    this.carried = null; this.flying = []; this.aiming = false; this.arc.visible = this.marker.visible = false;
    for (const r of this.rocks) { this.place(r, r.home); r.mesh.rotation.set(0, 0, 0); }
  }

  // an area may move the start of the throw (leaning out from cover): throwFrom() returns a point or null
  launch(area, pos, vel) {
    this.camera.getWorldDirection(dir);
    pos.copy(area.throwFrom?.() || this.camera.position).addScaledVector(dir, 0.4);
    vel.copy(dir).multiplyScalar(9); vel.y += 2;
  }

  // one physics step; true when it has come to rest
  step(pos, vel, dt, colliders) {
    vel.y += G * dt;
    pos.addScaledVector(vel, dt);
    if (pos.y > 0.07 && (vel.x || vel.z) && colliders.some(b => b.containsPoint(pos))) {
      pos.addScaledVector(vel, -dt); vel.x = vel.z = 0;   // hit a wall: drop straight down
    }
    if (pos.y > 0.07) return false;
    pos.y = 0.07; return true;
  }

  update(dt, area, holdingG) {
    const colliders = area.throwColliders?.() || area.colliders;   // an area may let thrown objects through its fence
    if (this.carried && holdingG) {
      this.aiming = true; this.arc.visible = this.marker.visible = true;
      this.launch(area, v, this.carried.vel);
      const a = this.arc.geometry.attributes.position;
      let done = false;
      for (let i = 0; i < POINTS; i++) {
        for (let k = 0; k < 10 && !done; k++) done = this.step(v, this.carried.vel, STEP, colliders);
        a.setXYZ(i, v.x, v.y, v.z);
      }
      a.needsUpdate = true;
      this.marker.position.set(v.x, v.y + 0.12, v.z);
      this.marker.quaternion.copy(this.camera.quaternion);   // faces her, and stays readable far away
      this.marker.scale.setScalar(Math.max(1, this.marker.position.distanceTo(this.camera.position) / 5));
      const p = this.ctx.player.pos, danger = Math.hypot(v.x - p.x, v.z - p.z) <= NEAR;
      for (const o of [this.arc, this.marker]) o.material.color.set(danger ? DANGER : SAFE);
    } else if (this.aiming && this.carried) {
      const rock = this.carried;
      this.launch(area, rock.pos, rock.vel);
      rock.lag = 0;
      rock.mesh.position.copy(rock.pos); rock.mesh.visible = true;
      this.flying.push(rock);
      this.carried = null; this.aiming = false; this.arc.visible = this.marker.visible = false;
      this.ctx.hands.holdTool(null); this.ctx.hands.play('reach', 0.35);
    }
    this.flying = this.flying.filter(rock => {
      let landed = false;
      for (rock.lag += dt; rock.lag >= STEP && !landed; rock.lag -= STEP) landed = this.step(rock.pos, rock.vel, STEP, colliders);
      rock.mesh.position.copy(rock.pos);
      rock.mesh.rotation.x += dt * 9;
      if (!landed) return true;
      const pos = rock.pos.clone(), wet = area.splash?.(pos);
      this.ctx.vibes.emit({ pos, strength: wet ? 9 : 6, source: 'throw' });
      this.ctx.ripples.emit({ pos, color: COLORS.silver, strength: wet ? 1 : 0.7, life: 1.4 });
      return false;
    });
  }
}
