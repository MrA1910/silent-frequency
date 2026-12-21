// What being near the Shadow Figure does to Maya, shared by both encounters: her flashlight dies, and being caught is the eye rush.
import * as THREE from 'three';
import { settings } from '../settings.js';

export function createHaunt(ctx, figure, brain) {
  const { player, shake } = ctx;
  let forcedOff = false, blink = 0, dying = false, dieT = 0, scare = null;
  const eye = new THREE.Vector3();

  function updateScare(dt) {
    scare.t += dt;
    const { x, z } = scare, o = figure.object.position;
    if (scare.from === null) {   // starts from where its eyes already are, so it never jumps back
      figure.object.updateMatrixWorld(true);
      figure.eyes(eye, 0);
      scare.from = Math.max(0.3, (eye.x - player.pos.x) * x + (eye.z - player.pos.z) * z);
      shake.add(settings.reduceFlashing ? 0.25 : 0.6);   // the first jolt, at once
    }
    // a third of a second to reach her (fear pass: faster, closer), then its eyes hold right in front of hers until the cut
    const k = Math.min(1, scare.t / 0.3), d = scare.from + (0.1 - scare.from) * k ** 1.4;
    scare.body.heading = Math.atan2(-x, -z); scare.body.clock += dt;
    figure.animate(dt, ctx.time, scare.body, player.pos.z);
    figure.fade.value = 1; figure.shadow.visible = false;
    figure.object.updateMatrixWorld(true);
    figure.eyes(eye, k).sub(o);
    scare.body.x = o.x = player.pos.x + x * d - eye.x; scare.body.z = o.z = player.pos.z + z * d - eye.z;
    const turn = Math.atan2(-x, -z) - player.yaw, ease = Math.min(1, dt * 16);
    player.yaw += Math.atan2(Math.sin(turn), Math.cos(turn)) * ease;
    player.eye += (eye.y + o.y - player.eye) * k; player.height = player.eye;
    player.pitch += (0 - player.pitch) * ease;
    shake.add(dt * (settings.reduceFlashing ? 0.8 : 4) * k);
    if (scare.t >= 0.55) { scare.done = true; ctx.death(); }
  }

  return {
    get scaring() { return !!scare; },
    blink() { if (blink <= 0) blink = 0.45; },
    get blinkLeft() { return blink; },
    // the flashlight flickers and dies when the figure is within 6 m (switched really off), and comes back once it is further than 9 m
    flash(dt) {
      const d = brain.active ? Math.hypot(brain.x - player.pos.x, brain.z - player.pos.z) : 99;
      if (d < 6) dying = true; else if (d > 9) dying = false;
      const calm = settings.reduceFlashing, top = calm ? 2.5 : 1.6;
      dieT = dying ? Math.min(top, dieT + dt) : Math.max(0, dieT - dt * 1.2);
      let m = 1;
      if (dieT > 0) m = calm ? 1 - dieT / top : dieT < 1.2 ? (Math.sin(dieT * 55) > 0.1 ? 1 : 0.06) : 0;
      if (blink > 0) { blink = Math.max(0, blink - dt); m *= calm ? 1 - 0.9 * Math.sin(Math.PI * (1 - blink / 0.45)) : Math.sin(blink * 70) > 0 ? 1 : 0.05; }
      player.flashMul = m;
      if (dying && dieT >= top) { if (player.flashOn) { player.flashOn = false; forcedOff = true; } }   // dead: F cannot light it either
      else if (!dying && forcedOff) { player.flashOn = true; forcedOff = false; }
    },
    // call after brain.update: true while the jump scare owns the frame. The lunge always ends in a catch.
    caught(dt) {
      if (!scare && brain.state === 'lunge') {
        const dx = brain.x - player.pos.x, dz = brain.z - player.pos.z, d = Math.hypot(dx, dz) || 1;
        scare = { t: 0, x: dx / d, z: dz / d, from: null, done: false, body: { x: brain.x, z: brain.z, heading: 0, state: 'lunge', moving: true, clock: brain.clock } };
        figure.object.visible = true;
        ctx.scare(true, 0.6);
        return true;
      }
      if (scare && !scare.done) updateScare(dt);
      return !!scare;
    },
    leave() { player.flashMul = 1; if (forcedOff) { player.flashOn = true; forcedOff = false; } },
    reset() { scare = null; blink = dieT = 0; dying = forcedOff = false; player.flashMul = 1; figure.eyes(eye, 0); },
  };
}
