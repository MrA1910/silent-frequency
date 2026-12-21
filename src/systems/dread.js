// The fear pass (Chapter 1). Silent, so every cue is seen: a dip in the light, a ripple with nothing behind it, a shape at the edge of the torch.
//  - makeDread(): small random-but-fair events every 30-90 s while exploring (never during a puzzle, a tip that must be acted on, or an enemy).
//  - makeShade(), handTexture(), makeGripHand(): the parts the one scripted scare of each area is built from.
// Reduce flashing turns every dip into one slow swell. Scripted scares run once per run: ctx.once('id') (flag fear_<id>, saved with the checkpoint).
import * as THREE from 'three';
import { img } from '../assets.js';
import { COLORS, Particles, softDotTexture } from '../fx.js';
import { settings } from '../settings.js';
import { noteOpen } from '../ui/notes.js';

const rnd = (a, b) => a + (b - a) * Math.random();

/* ---------- parts for the scripted scares ---------- */

// a black, camera-facing silhouette (the Shadow Figure's picture, with no eyes): show(pos, height, opacity) / hide()
let shadeTex;
export function makeShade() {
  shadeTex ??= Object.assign(new THREE.Texture(img('shadow_stand')), { needsUpdate: true });
  const mat = new THREE.MeshBasicMaterial({ map: shadeTex, color: 0x000000, transparent: true, opacity: 0, depthWrite: false });
  const mesh = new THREE.Mesh(new THREE.PlaneGeometry(0.7, 2.4).translate(0, 1.2, 0), mat);
  mesh.visible = false; mesh.frustumCulled = false; mesh.renderOrder = 3; mesh.userData.noAO = true;
  const cam = new THREE.Vector3();
  mesh.onBeforeRender = (r, s, camera) => {   // turned to the camera around its own upright axis only
    cam.setFromMatrixPosition(camera.matrixWorld);
    mesh.rotation.y = Math.atan2(cam.x - mesh.position.x, cam.z - mesh.position.z);
    mesh.updateMatrixWorld();
  };
  return {
    mesh,
    show(pos, height = 1.9, opacity = 0.92) { mesh.position.copy(pos); mesh.scale.setScalar(height / 2.4); mat.opacity = opacity; mesh.visible = opacity > 0.01; },
    hide() { mesh.visible = false; mat.opacity = 0; },
    get visible() { return mesh.visible; },
  };
}

// a spread hand, fingers up, about 190 px tall around (0, 0)
function handShape(g) {
  const cap = (x, y, a, len, w) => {
    g.save(); g.translate(x, y); g.rotate(a); g.beginPath(); g.moveTo(-w, 0); g.lineTo(-w, -len); g.arc(0, -len, w, Math.PI, 0); g.lineTo(w, 0); g.closePath(); g.fill(); g.restore();
  };
  g.beginPath(); g.ellipse(0, 22, 44, 50, 0, 0, 7); g.fill();
  cap(-34, -14, -0.3, 58, 11); cap(-12, -34, -0.1, 76, 11.5); cap(12, -36, 0.06, 80, 11.5); cap(34, -22, 0.24, 66, 10.5); cap(-44, 28, -1.15, 46, 12);
}
// kind 'glass': a wet palm print on the inside of a window (dark water, a pale rim, drips: no blood).
// kind 'water': the same hand as rings on a water surface (white, tinted by the material).
export function handTexture(kind) {
  const c = document.createElement('canvas'); c.width = c.height = 256;
  const g = c.getContext('2d');
  if (kind === 'glass') {
    g.translate(128, 120);
    g.fillStyle = 'rgba(200,215,225,0.38)'; g.save(); g.scale(1.06, 1.06); handShape(g); g.restore();
    g.fillStyle = 'rgba(12,18,22,0.82)'; handShape(g);
    g.strokeStyle = 'rgba(12,18,22,0.6)'; g.lineWidth = 3.5; g.lineCap = 'round';
    for (const [x, len] of [[-26, 44], [-4, 72], [20, 52], [38, 30]]) { g.beginPath(); g.moveTo(x, 66); g.lineTo(x + rnd(-3, 3), 66 + len); g.stroke(); }
  } else {
    const t = document.createElement('canvas'); t.width = t.height = 256; const h = t.getContext('2d');
    for (let k = 0; k < 3; k++) {
      const s = 1 + k * 0.16;
      h.globalCompositeOperation = 'source-over'; h.clearRect(0, 0, 256, 256); h.fillStyle = '#fff';
      h.save(); h.translate(128, 130); h.scale(s, s); handShape(h); h.restore();
      h.globalCompositeOperation = 'destination-out';
      h.save(); h.translate(128, 130); h.scale(s - 0.07, s - 0.07); handShape(h); h.restore();
      g.globalAlpha = 0.9 - k * 0.27; g.drawImage(t, 0, 0);
    }
    g.globalAlpha = 0.13; g.fillStyle = '#fff'; g.save(); g.translate(128, 130); handShape(g); g.restore();
  }
  const tex = new THREE.CanvasTexture(c); tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}
// a flat print (wet hand on glass or rings on water): mesh.material.opacity is the caller's to fade
export function makeHandPrint(kind, size, color = 0xffffff) {
  const m = new THREE.Mesh(new THREE.PlaneGeometry(size, size), new THREE.MeshBasicMaterial({
    map: handTexture(kind), color, transparent: true, opacity: 0, depthWrite: false, side: THREE.DoubleSide, polygonOffset: true, polygonOffsetFactor: -3 }));
  m.visible = false; m.userData.noAO = true; m.renderOrder = 2;
  return m;
}

// a pale, too-long hand that comes up through a floor grate and holds a bar (the vent). Origin = the bar it grips; the arm hangs below.
export function makeGripHand() {
  const skin = new THREE.MeshStandardMaterial({ color: 0x8c8f86, roughness: 0.85 });
  const g = new THREE.Group(), cyl = (r, h) => new THREE.CylinderGeometry(r, r * 0.85, h, 6);
  const add = (geo, x, y, z, rx = 0, rz = 0) => { const m = new THREE.Mesh(geo, skin); m.position.set(x, y, z); m.rotation.set(rx, 0, rz); g.add(m); return m; };
  add(new THREE.CylinderGeometry(0.03, 0.04, 1.6, 8), 0.05, -0.95, 0, 0, 0.06);   // the arm, going down into the dark
  add(new THREE.BoxGeometry(0.05, 0.1, 0.12), 0.04, -0.12, 0);                      // the palm
  for (let i = 0; i < 4; i++) {   // long fingers up beside the bar and over it
    const z = -0.045 + i * 0.03, up = 0.17 + (i === 1 || i === 2 ? 0.03 : 0);
    add(cyl(0.0095, up), 0.012, -0.12 + up / 2 + 0.03, z);
    add(cyl(0.009, 0.07), -0.012, 0.02, z, 0, Math.PI / 2);
    add(cyl(0.0085, 0.06), -0.045, -0.01, z);
  }
  add(cyl(0.011, 0.13), 0.075, -0.07, 0.06, 0, -0.9);                                // the thumb
  g.visible = false;
  return g;
}

/* ---------- the random events ---------- */

// what may happen where. The two Shadow Figure areas leave out what could be mistaken for it (an amber ripple, a shape in the dark).
const EVENTS = {
  prologue: ['ripple', 'fog', 'twitch', 'shadow'],
  sl1: ['flicker', 'door', 'dust', 'fog', 'twitch'],
  pump: ['flicker', 'door', 'dust', 'fog', 'twitch'],
  dorm: ['flicker', 'door', 'dust', 'ripple', 'fog', 'twitch', 'shadow'],
  workroom: ['flicker', 'door', 'dust', 'ripple', 'fog', 'twitch', 'shadow'],
  security: ['flicker', 'dust', 'fog', 'twitch'],
  vent: ['dust', 'fog', 'twitch'],
};
const FLICKER = [[0.06, 0.9], [0.13, 0], [0.2, 0.7], [0.3, 0], [0.38, 0.85], [0.5, 0]];   // [until, how dark]

// deps: name() = the area's name, area() = the area, busy() = the game is not running free
export function makeDread(ctx, { name, area, busy }) {
  const { player, ripples, shake, scene } = ctx;
  const soft = softDotTexture();
  const dust = new Particles(scene, 60, { color: 0xb8bcc0, size: 0.03, map: soft, opacity: 0.6, gravity: -0.3, drag: 0.4 });
  const mist = new Particles(scene, 60, { color: 0xc8d4e0, size: 0.13, map: soft, opacity: 0.13, drag: 1.6, gravity: 0.12 });
  const shade = makeShade(); scene.add(shade.mesh);
  const recent = {};   // per area: the last two events, so they do not come back at once
  const f = new THREE.Vector3(), to = new THREE.Vector3(), ray = new THREE.Ray(), hit = new THREE.Vector3(), eye = new THREE.Vector3();
  let wait = rnd(20, 45), ev = null, dim = 0, twitch = 0, sh = null;

  const calm = () => !busy() && !ctx.scaring && !ctx.interact.dragging && !ctx.tipUp && !ctx.keypad.isOpen && !ctx.inspect.isOpen && !ctx.phone.isOpen
    && !ctx.journal.isOpen && !noteOpen() && !player.seated && !player.frozen && player.zoom < 0.2 && !ctx.enemyOn && !ctx.thrower.carried
    && !(settings.holdE && ctx.keys.KeyE) && !area().memory && !area().brain?.active && !area().danger?.();

  function ripple(angle, color, strength, life = 1.3) { ripples.emit({ angle, color, strength, life, range: 40, jag: 0.15 }); }
  function breath() {
    const c = player.camera.position; player.forward(f);
    for (let i = 0; i < 18; i++) mist.spawn(c.x + f.x * 0.45, c.y - 0.14 + f.y * 0.45, c.z + f.z * 0.45,
      f.x * 0.35 + rnd(-0.07, 0.07), rnd(-0.04, 0.04), f.z * 0.35 + rnd(-0.07, 0.07), rnd(1.2, 2.2));
  }

  // a figure at the edge of the torch: 6-10 m off to one side, in the open (never inside a wall), and gone as soon as it is looked at or lit
  function startShade() {
    const c = player.camera.position; player.forward(f); f.y = 0;
    if (f.lengthSq() < 0.01) return false;
    f.normalize();
    for (let tries = 0; tries < 8; tries++) {
      const a = (Math.random() < 0.5 ? -1 : 1) * rnd(0.5, 0.95), cs = Math.cos(a), sn = Math.sin(a);
      to.set(f.x * cs - f.z * sn, 0, f.x * sn + f.z * cs);
      ray.set(eye.set(c.x, 1, c.z), to);
      let d = 10;
      for (const b of player.colliders) if (ray.intersectBox(b, hit)) d = Math.min(d, hit.distanceTo(eye) - 0.6);
      if (d < 4.5) continue;
      sh = { t: 0, at: new THREE.Vector3(c.x + to.x * d, 0, c.z + to.z * d), seen: 0, out: -1 };
      return true;
    }
    return false;
  }
  function updateShade(dt) {
    if (!sh) return;
    sh.t += dt;
    const c = player.camera.position;
    to.set(sh.at.x - c.x, 0, sh.at.z - c.z).normalize(); player.forward(f); f.y = 0; f.normalize();
    const look = f.dot(to);
    if (sh.out < 0) {
      if ((player.flashOn && look > 0.985) || sh.t > 2.6) sh.out = 0;   // the torch finds it, or it has stayed long enough
      else if (look > 0.96 && (sh.seen += dt) > 0.45) sh.out = 0;
    }
    let k = Math.min(1, sh.t / 0.4);
    if (sh.out >= 0) { sh.out += dt; k *= Math.max(0, 1 - sh.out / 0.12); }
    if (k <= 0 && sh.out >= 0) { shade.hide(); sh = null; return; }
    shade.show(sh.at, 1.95, 0.92 * k);
  }

  function start(id) {
    const calmer = settings.reduceFlashing;
    if (id === 'flicker') {
      ev = calmer ? { dur: 1.6, run: t => { dim = 0.5 * Math.sin(t / 1.6 * Math.PI); } }
        : { dur: 0.55, run: t => { dim = (FLICKER.find(([u]) => t < u) || [0, 0])[1]; } };
    } else if (id === 'door') {   // a heavy door far off closes by itself: three slow silver pulses, the last one a thud
      const a = Math.PI + rnd(-1.2, 1.2); let k = 0;
      ev = { dur: 2.8, run: t => {
        if (k === 0) { k = 1; ripple(a, COLORS.silver, 0.3, 1.6); }
        if (k === 1 && t > 0.9) { k = 2; ripple(a, COLORS.silver, 0.4, 1.6); }
        if (k === 2 && t > 1.8) { k = 3; ripple(a, COLORS.silver, 0.85, 1.2); shake.add(0.16); }
      } };
    } else if (id === 'dust') {
      let acc = 0, first = true;
      ev = { dur: 3.2, run: (t, dt) => {
        if (first) { first = false; shake.add(0.06); }
        const c = player.camera.position, top = name() === 'vent' ? c.y + 0.3 : c.y + 1.2;
        for (acc += dt * 18; acc >= 1; acc--) dust.spawn(c.x + rnd(-1.4, 1.4), top, c.z + rnd(-1.4, 1.4), rnd(-0.03, 0.03), -rnd(0.1, 0.4), rnd(-0.03, 0.03), 2.4);
      } };
    } else if (id === 'ripple') {   // an amber footstep from behind her, and nothing there
      const a = Math.PI + rnd(-0.5, 0.5); let k = 0;
      ev = { dur: 1.2, run: t => {
        if (k === 0) { k = 1; ripple(a, COLORS.amber, 0.6, 1.1); shake.add(0.06); }
        if (k === 1 && t > 0.55) { k = 2; ripple(a, COLORS.amber, 0.45, 1.1); }
      } };
    } else if (id === 'fog') {
      let k = 0;
      ev = { dur: 5, run: t => { if (t >= k * 0.9) { k++; breath(); } } };
    } else if (id === 'twitch') {
      twitch = 1.4; shake.add(0.02);
    } else if (id === 'shadow') {
      if (!startShade()) return false;
    }
    return true;
  }

  return {
    get dim() { return dim; },        // 0..1: main.js darkens the picture by it
    get twitch() { return twitch; },  // 0..1: the BCT needle jumps by itself
    // the area changed (or a death): nothing may still be going on, and the first event is a little way off
    reset() { ev = null; dim = 0; twitch = 0; sh = null; shade.hide(); dust.clear(); mist.clear(); wait = rnd(20, 45); },
    // force one by hand (tests, screenshots)
    trigger(id) { return start(id); },
    update(dt) {
      twitch = Math.max(0, twitch - dt);
      dust.update(dt); mist.update(dt); updateShade(dt);
      dim = 0;
      if (ev) { ev.t = (ev.t || 0) + dt; ev.run(ev.t, dt); if (ev.t >= ev.dur) ev = null; return; }
      const list = EVENTS[name()];
      if (!list || sh || (wait -= dt) > 0 || !calm()) return;
      const r = recent[name()] ??= [];
      const pool = list.filter(e => !r.includes(e));
      for (let n = 0; n < 3 && pool.length; n++) {   // a shadow that finds no open place is skipped
        const i = Math.floor(Math.random() * pool.length), id = pool.splice(i, 1)[0];
        if (!start(id)) continue;
        r.push(id); if (r.length > 2) r.shift();
        break;
      }
      wait = rnd(30, 90);
    },
  };
}
