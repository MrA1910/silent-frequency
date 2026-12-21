// The Wailer in the Security Wing: arrival, then the loop (lureLoop.js): safe room, watch, lure, run, code, wheel, door.
// Blasts, broken-screen mirrors, the jump scare. security.js owns the room and hands over the parts that break; `room` is what it gives back
// (shut(), turning(), bang(), blare(id, on), smash(id), speakerPos(id)).
import * as THREE from 'three';
import { Reflector } from 'three/examples/jsm/objects/Reflector.js';
import { COLORS, Particles, softDotTexture } from '../fx.js';
import { TEX } from '../textures.js';
import { settings } from '../settings.js';
import { createWailer } from '../entities/wailer.js';
import { CHEST, inRoom, makeWailer } from '../entities/wailerBrain.js';
import { makeLoop } from '../entities/lureLoop.js';

const ARRIVE = 3, H = 3.6;
const rnd = (a, b) => a + (b - a) * Math.random();
const v = new THREE.Vector3();
export const MIRRORS = [[-3.9, -0.14], [3.9, 0.14]];   // [x, yaw] on the north wall, by the blast door
export const MIRROR_Y = 1.3, MIRROR_Z = -7.69;

export function buildChase(ctx, { group, screens, sheets, pane, lamp, deadMat, onBlast, onEscape, room }) {
  const { player, ripples, shake, fx } = ctx;
  const brain = makeWailer(), wailer = createWailer(), loop = makeLoop(brain);
  const bar = document.getElementById('lurebar'), big = document.getElementById('lurebig');   // the countdown: a line on the BCT and a paper strip at the top
  group.add(wailer.object);

  // everything the blast needs is made now, so nothing stutters at the first one
  const cracked = new THREE.MeshBasicMaterial({ map: TEX.cracked, color: 0x9a9a9a });
  const soft = softDotTexture();
  const sparks = new Particles(group, 160, { color: 0xffc070, size: 0.05, map: soft, additive: true, gravity: -7 });
  const snow = new Particles(group, 500, { color: 0xc9c4b6, size: 0.035, map: soft, opacity: 0.75, gravity: -0.45, drag: 0.6 });
  const lift = new Particles(group, 200, { color: 0xbfd0dc, size: 0.045, map: soft, opacity: 0.85, gravity: 0.5 });
  const wave = new THREE.Mesh(new THREE.SphereGeometry(1, 32, 20), new THREE.MeshBasicMaterial({
    color: 0xff5a5a, transparent: true, opacity: 0, side: THREE.DoubleSide, depthWrite: false, blending: THREE.AdditiveBlending }));
  wave.userData.noAO = true;
  group.add(wave);
  const homes = sheets.map(m => ({ m, pos: m.position.clone(), rot: m.rotation.clone(), v: null }));

  let sharp = false;
  const mirrors = MIRRORS.map(([x, yaw], i) => {
    const g = new THREE.Group(); g.position.set(x, MIRROR_Y, MIRROR_Z); g.rotation.y = yaw; group.add(g);
    const geo = new THREE.PlaneGeometry(0.82, 0.6);
    const dead = new THREE.Mesh(geo, deadMat);
    const glass = new Reflector(geo, { textureWidth: 128, textureHeight: 96, clipBias: 0.003, color: 0xc4cccc });
    const reflect = glass.onBeforeRender;
    let skip = i > 0;   // Low: each mirror redraws every other frame, taking turns
    glass.onBeforeRender = (...args) => { if (args[2] !== player.camera || (!sharp && (skip = !skip))) return; wailer.ghost(true); reflect.apply(glass, args); wailer.ghost(false); };
    const cracks = new THREE.Mesh(geo, new THREE.MeshBasicMaterial({ map: TEX.cracked, transparent: true, opacity: 0.2, depthWrite: false, blending: THREE.AdditiveBlending }));
    cracks.position.z = 0.002;
    for (const m of [glass, cracks]) m.userData.noAO = true;
    g.add(dead, glass, cracks);
    return { dead, glass, cracks };
  });
  const showMirrors = on => { for (const m of mirrors) { m.dead.visible = !on; m.glass.visible = m.cracks.visible = on; } };

  let state, clock, ripIn, snowIn, slow, overload, dieIn, waveT, step, dark, taught, toldThrow, lungeDir, blareT, blaring;

  function reset() {
    brain.reset(); loop.clear(); bar.classList.add('hidden'); big.classList.add('hidden'); wailer.object.visible = false; wailer.lunging = false; blareT = 0; blaring = null;
    state = 'idle'; clock = 0; ripIn = snowIn = 0; slow = 0; overload = 0; dieIn = 0; waveT = -1; step = -1; dark = 0; toldThrow = false;
    ctx.keypad.reset();
    wave.visible = false; pane.position.x = 9.02; pane.material.opacity = 0.09;
    lamp.material.color.set(COLORS.crimson);
    for (const s of screens) s.mesh.material = s.mat;
    for (const h of homes) { h.m.position.copy(h.pos); h.m.rotation.copy(h.rot); h.v = null; }
    for (const p of [sparks, snow, lift]) p.clear();
    showMirrors(false);
    fx.fish = fx.chroma = 0; fx.haze.set(0, 0, 0);
  }

  function hunt(grace, arriving) {
    state = 'play'; brain.start(grace, arriving); loop.phase = 'hunt';
    wailer.object.visible = true; wailer.animate(0.001, ctx.time, brain); wailer.object.rotation.y = brain.heading;
    ctx.location('wailer_name', 3);
  }

  // silent, so it has to be seen: a crimson ripple from its mouth and a jolt
  function scream(strength) {
    ripples.emit({ pos: new THREE.Vector3(brain.x, 1.7, brain.z), color: COLORS.crimson, strength, life: 0.8, jag: 1, range: 40 });
    shake.add(strength * 0.22);
  }

  function blast() {
    const { x, z } = brain;
    waveT = 0; wave.visible = true; wave.position.set(x, CHEST, z);
    overload = 2; ctx.status('overload');
    fx.fish = settings.reduceFlashing ? 0.55 : 1; fx.chroma = settings.reduceFlashing ? 0.4 : 1.2;
    shake.add(0.9);
    ripples.emit({ all: true, color: COLORS.crimson, strength: 1, life: 1, jag: 1 });
    for (const s of screens) {
      s.mesh.getWorldPosition(v);
      if (s.mesh.material === cracked || Math.hypot(v.x - x, v.z - z) > 8) continue;
      s.mesh.material = cracked;
      sparks.burst(v, 18, 1.6, 0.7, 0.8);
    }
    const dead = onBlast?.(x, z, brain.blasts);   // the camera feed it takes
    if (dead) sparks.burst(dead, 26, 1.6, 0.8, 0.9);
    for (const h of homes) {
      const dx = h.m.position.x - x, dz = h.m.position.z - z, d = Math.hypot(dx, dz) || 1;
      if (d > 9) continue;
      const k = rnd(1, 3.5) / d;
      h.v = new THREE.Vector3(dx * k, rnd(1.5, 3.5), dz * k);
    }
    if (brain.blasts === 1) {
      showMirrors(true);
      ctx.after(2.2, () => ctx.tutorial('tut_mirror', 8));   // as OVERLOAD clears, while there is still time to use them
    }
    if (brain.hit) dieIn = 0.25;   // long enough to see the wave arrive
  }

  // caught: the jump scare, filmed by the game camera. It lunges, the camera snaps to its face, it screams, cut to black.
  function lunge() {
    state = 'lunge'; clock = 0; brain.stop();
    ctx.keypad.close();   // before freezing her: closing it lets go
    wailer.lunging = true; fx.haze.set(0, 0, 0);
    ctx.scare(true, 0.035);
    const dx = brain.x - player.pos.x, dz = brain.z - player.pos.z, d = Math.hypot(dx, dz) || 1;
    lungeDir = { x: dx / d, z: dz / d, from: Math.min(d, 1.8) };
  }

  function updateLunge(dt) {
    clock += dt;
    const calm = settings.reduceFlashing, { x, z, from } = lungeDir;
    if (clock === dt) shake.add(calm ? 0.2 : 0.5);   // fear pass: sharper. The first jolt at once, then a faster rush, a closer face
    if (clock > 0.18 && wailer.lunging !== 'scream') {
      wailer.lunging = 'scream';
      shake.add(calm ? 0.5 : 1);
      fx.chroma = calm ? 0.35 : 1.6;
      if (!settings.reduceGore) fx.red = calm ? 0.45 : 1.3;
    }
    if (clock > 0.18) shake.add(dt * (calm ? 1 : 5));
    const k = 1 - (1 - Math.min(1, clock / 0.24)) ** 3;
    const d = from + (0.36 - from) * k - 0.1 * Math.max(0, clock - 0.24);   // where its face is, from hers
    brain.heading = wailer.object.rotation.y = Math.atan2(-x, -z);
    wailer.animate(dt, ctx.time, brain);
    wailer.object.updateMatrixWorld(true);
    // place the body so that the head, not the feet, is at d
    const o = wailer.object.position;
    wailer.head(v).sub(o);
    brain.x = o.x = player.pos.x + x * d - v.x; brain.z = o.z = player.pos.z + z * d - v.z;
    player.eye += (v.y + 0.12 - player.eye) * k; player.height = player.eye;
    player.yaw = Math.atan2(-x, -z); player.pitch = 0;
    if (clock >= 0.58) { state = 'dead'; ctx.death(); }
  }

  function escape() {
    ctx.keypad.close();
    if (wailer.lunging) { wailer.lunging = false; player.frozen = false; player.height = null; ctx.scare(false); }
    state = 'escaped'; brain.stop(); wailer.object.visible = false; dieIn = 0;
    ripples.clear(); fx.haze.set(0, 0, 0);
    ctx.status('bct_listening'); ctx.objective(null); ctx.location(null); ctx.tutorial(null);
    onEscape();
  }

  // the facts the loop needs about her this frame
  const env = () => ({ inRoom: inRoom(player.pos.x, player.pos.z), shut: room.shut(), working: ctx.keypad.isOpen || room.turning(), player: { x: player.pos.x, y: player.eye, z: player.pos.z } });
  const calm = () => state === 'play' && inRoom(player.pos.x, player.pos.z) && ['watch', 'roam', 'bang'].includes(loop.phase);   // nothing can reach her

  function save() {   // the checkpoint inside the camera room, with what she has done so far
    for (const f of [...ctx.flags]) if (f.startsWith('lure_') || f.startsWith('wheel_') || f === 'code_in') ctx.flags.delete(f);
    if (loop.wheel > 0.05) ctx.flags.add('wheel_' + Math.floor(loop.wheel * 10));   // kept to the nearest tenth
    for (const id of loop.used) ctx.flags.add('lure_' + id);
    if (loop.code) ctx.flags.add('code_in');
    ctx.checkpoint('chase');
  }

  // what the player is to do now
  function objective() {
    const p = loop.phase;
    ctx.objective(p === 'done' ? null : p === 'lure' ? (loop.code ? 'obj_wheel' : 'obj_door')
      : p === 'hunt' ? (loop.back ? 'obj_back' : 'obj_room')
      : loop.tries || loop.watchT > 6 ? 'obj_lure' : 'obj_watch');
  }

  function press(id) {
    if (state !== 'play' || !loop.press(id)) return;
    blaring = id; blareT = 0; room.blare(id, true);
    ctx.tutorial(null);
  }

  function updateLoop(dt) {
    for (const ev of loop.update(dt, env())) {
      if (ev.type === 'brain') {
        const e = ev.e;
        if (e === 'caught') dieIn = 0.01;
        if (e === 'telegraph') {
          ctx.status('bct_warning'); ripIn = 0;
          if (!taught && brain.mode === 'hunt') { taught = true; slow = 1; ctx.tutorial('tut_telegraph', 4, true); }
        }
        if (e === 'blast') blast();
        if (e === 'scream') ripIn = 0;
      } else if (ev.type === 'smash') {
        if (blaring) room.blare(blaring, false);
        room.smash(ev.id); blaring = null;
        sparks.burst(room.speakerPos(ev.id), 30, 1.6, 0.8, 0.9);
      } else if (ev.type === 'knock' || ev.type === 'bang') {
        room.bang(); shake.add(ev.type === 'knock' ? 0.3 : 0.5);
        ripples.emit({ pos: new THREE.Vector3(-5.05, 1.3, 0.3), color: COLORS.crimson, strength: 1.3, life: 0.6, jag: 1, range: 40 });
        for (let i = 0; i < 40; i++) snow.spawn(-4.9 + rnd(-0.6, 0.6), H - 0.1, 0.3 + rnd(-0.8, 0.8), rnd(-0.1, 0.1), -rnd(0.2, 0.9), rnd(-0.1, 0.1), 3);
      } else if (ev.type === 'back' && !ev.safe) {
        ctx.tutorial('tut_back', 7, true); ctx.status('bct_warning'); ctx.after(1.5, () => ctx.status('bct_listening'));
        shake.add(0.3); ripples.emit({ all: true, color: COLORS.crimson, strength: 0.8, life: 0.9, jag: 1 });
      } else if (ev.type === 'safe') { ctx.tutorial(null); save(); }
      else if (ev.type === 'done') escape();
    }
    objective();
  }

  function updateHunt(dt) {
    updateLoop(dt);
    if (state !== 'play') return;
    if (brain.state === 'scream') {   // the arrival: it shakes the dust off the ceiling
      if ((ripIn -= dt) <= 0) { ripIn = 0.3; scream(1.4); }
      for (let i = 0; i < 5; i++) snow.spawn(brain.x + rnd(-3, 3), H - 0.1, brain.z + rnd(-5, 1), rnd(-0.2, 0.2), -rnd(0.4, 1.2), rnd(-0.2, 0.2), 4);
    }
    // the speaker blares: silver waves from where it hangs (it is silent, so it has to be seen)
    if (blaring) {
      blareT += dt;
      if (blareT > 0.35) { blareT = 0; ripples.emit({ pos: room.speakerPos(blaring), color: COLORS.silver, strength: 1.5, life: 0.9, jag: 0.4, range: 60 }); }
    }
    const d = Math.hypot(brain.x - player.pos.x, brain.z - player.pos.z);
    if (brain.state === 'telegraph') {
      if ((ripIn -= dt) <= 0) {
        ripIn = 0.22;
        ripples.emit({ pos: new THREE.Vector3(brain.x, CHEST, brain.z), color: COLORS.crimson, strength: 1.3, life: 0.5, jag: 1, range: 40 });
        shake.add(0.07);
      }
      for (let i = 0; i < 3; i++) {
        const a = rnd(0, 6.3), r = rnd(0.4, 2.2);
        lift.spawn(brain.x + Math.cos(a) * r, 0.03, brain.z + Math.sin(a) * r, 0, rnd(0.4, 1.3), 0, rnd(0.6, 1.2));
      }
    }
    const now = Math.floor(brain.clock * 1.4);
    if (brain.moving && now !== step) { step = now; shake.add(0.22 * Math.max(0, 1 - d / 10)); }
    // the air shimmers around it
    v.set(brain.x, 1.4, brain.z).project(player.camera);
    if (v.z < 1) fx.haze.set(v.x / 2 + 0.5, v.y / 2 + 0.5, Math.min(0.3, 0.9 / Math.max(1, d)));
    else fx.haze.set(0, 0, 0);
    wailer.animate(dt, ctx.time, brain);
    if (wailer.object.visible) ctx.enemyAt(wailer.object.position);

    lamp.material.color.set(loop.code ? 0x38ff6a : COLORS.crimson);
  }

  const fall = dt => {
    for (const h of homes) {
      if (!h.v) continue;
      h.v.y -= 3.5 * dt; h.v.multiplyScalar(1 - 1.2 * dt);   // paper: slow, draggy
      h.m.position.addScaledVector(h.v, dt);
      h.m.rotation.x += dt * 5; h.m.rotation.z += dt * 3;
      h.m.position.x = Math.max(-8.8, Math.min(8.8, h.m.position.x)); h.m.position.z = Math.max(-7.8, Math.min(7.8, h.m.position.z));
      if (h.m.position.y <= h.pos.y && h.v.y < 0) { h.m.position.y = h.pos.y; h.m.rotation.x = -Math.PI / 2; h.v = null; }
    }
  };

  reset();
  return {
    brain, wailer,
    particles: [sparks.points, snow.points, lift.points],   // the camera feeds leave these out: at 160x120 they are blobs
    get state() { return state; },
    get darkness() { return dark; },   // security.js dims its lights by this
    reset,
    newRun() { taught = false; },
    // a few seconds after the code is learned
    soon() { reset(); state = 'soon'; },
    // checkpoint 'chase': she is inside the camera room, he stands at his post, what she did before (speakers, code) is kept
    resume() {
      reset(); taught = true; state = 'play';
      player.set(-5.8, -1.5, Math.PI / 2);
      dark = 1;
      loop.restore({ used: ['west', 'east', 'store'].filter(id => ctx.flags.has('lure_' + id)), code: ctx.flags.has('code_in') });
      const wk = [...ctx.flags].find(f => f.startsWith('wheel_')); if (wk) loop.wheel = wk.slice(6) / 10;
      wailer.object.visible = true; wailer.animate(0.001, ctx.time, brain);
    },
    loop, press, calm, save,
    // wide cone and long reach: nothing to aim at precisely
    keypadItem: {
      icon: 'hand', radius: 2.4, cone: 60, promptKey: 'p_keypad', pos: new THREE.Vector3(2.05, 1.35, -7.85), enabled: () => state === 'play' && !loop.code,
      use: () => ctx.keypad.open({ dead: () => !!dieIn || state !== 'play', warn: () => brain.state === 'telegraph' && brain.mode === 'hunt', onRight() { loop.code = true; ctx.tutorial(null); } }),
    },
    // the 'safe room' card and the camera card wait for a quiet moment
    lureReady: () => state === 'soon' || state === 'arrive' || calm(),
    skip() { if (state !== 'idle' && state !== 'escaped' && state !== 'dead') escape(); },
    // called every time the room is entered (the bus and the ripple emitters are cleared by then)
    subscribe() {
      ctx.vibes.subscribe(e => { if (e.source === 'throw' && state === 'play' && brain.distract(e.pos) && brain.state === 'walk') scream(0.9); });
      ripples.addEmitter({ getPos: () => brain, color: COLORS.amber, strength: 0.9, range: 30, active: () => state === 'play' && brain.moving,
        pattern: () => Math.max(0, 1 - ((brain.clock * 1.4) % 1) * 3) });
    },
    update(dt) {
      // reading an item or the journal: the chase waits
      if (ctx.inspect.isOpen || ctx.journal.isOpen) return;
      if (ctx.thrower.carried && !toldThrow && state === 'play' && brain.mode === 'hunt' && loop.phase === 'hunt') { toldThrow = true; ctx.tutorial('tut_throw_here', 7); }
      if (dieIn && state === 'play' && (dieIn -= dt) <= 0) { dieIn = 0; lunge(); }
      const real = dt;
      if (slow > 0) { slow -= real; dt *= 0.5; }   // the first warning: everything it does runs at half speed

      if (state === 'soon' && (clock += dt) >= 5) {
        state = 'arrive'; clock = 0; ripIn = 0;
        ctx.status('bct_warning'); ctx.tutorial(null);
        ctx.checkpoint('chase');
      } else if (state === 'arrive') {
        clock += dt;
        if ((ripIn -= dt) <= 0) {   // from behind her, stronger each time
          ripIn = 0.4;
          ripples.emit({ angle: Math.PI, color: COLORS.crimson, strength: 0.35 + clock / ARRIVE, life: 0.7, jag: clock / ARRIVE });
          shake.add(0.06 + clock * 0.03);
        }
        if (clock >= ARRIVE) hunt(0, true);
      } else if (state === 'play') updateHunt(dt);
      else if (state === 'lunge') updateLunge(dt);

      const coming = state !== 'idle' && state !== 'soon' && state !== 'escaped';
      dark += ((coming ? 1 : 0) - dark) * Math.min(1, dt * 1.5);
      const rattle = state === 'arrive' || brain.state === 'scream' ? 1 : state === 'play' && brain.state === 'telegraph' ? 0.6 : 0;
      pane.position.x = 9.02 + Math.sin(ctx.time * 95) * 0.012 * rattle;
      pane.material.opacity = 0.09 + 0.1 * rattle;
      if (coming && (snowIn -= dt) <= 0) {
        snowIn = 0.05;
        for (let i = 0; i < (state === 'arrive' ? 8 : 2); i++) snow.spawn(player.pos.x + rnd(-5, 5), H - 0.3, player.pos.z + rnd(-5, 5), rnd(-0.1, 0.1), -rnd(0.1, 0.5), rnd(-0.1, 0.1), 5);
      }
      if (waveT >= 0) {
        waveT += dt;
        const k = waveT / 0.6;
        wave.scale.setScalar(0.3 + 15 * k);
        wave.material.opacity = Math.max(0, 1 - k) * (settings.reduceFlashing ? 0.07 : 0.2);
        if (k >= 1) { waveT = -1; wave.visible = false; }
      }
      if (overload > 0 && (overload -= dt) <= 0) ctx.status(state === 'play' && brain.state === 'telegraph' ? 'bct_warning' : 'bct_listening');
      sparks.update(dt); snow.update(dt); lift.update(dt); fall(dt);
      ctx.keypad.update(dt);
      const counting = state === 'play' && loop.phase === 'lure';
      bar.classList.toggle('hidden', !counting); big.classList.toggle('hidden', !counting);
      if (counting) {
        bar.querySelector('b').textContent = Math.ceil(loop.count);
        bar.querySelector('u').style.width = (100 * loop.count / loop.total) + '%';
        bar.classList.toggle('low', loop.count < 3);
        big.querySelector('b').textContent = Math.ceil(loop.count);
        big.querySelector('u').style.width = (100 * loop.count / loop.total) + '%';
        big.classList.toggle('low', loop.count < 3);
      }
    },
    // leaving the room: free the mirrors' video memory (they are made again if it is entered again)
    dispose() { bar.classList.add('hidden'); big.classList.add('hidden'); for (const m of mirrors) m.glass.getRenderTarget().dispose(); },
    setQuality(high) {
      sharp = high;
      for (const m of mirrors) m.glass.getRenderTarget().setSize(high ? 256 : 128, high ? 192 : 96);
    },
  };
}
