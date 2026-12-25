// Entry point. Boots the renderer, menus, area manager and main loop.
import * as THREE from 'three';
import { EffectComposer } from 'three/examples/jsm/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/examples/jsm/postprocessing/RenderPass.js';
import { ShaderPass } from 'three/examples/jsm/postprocessing/ShaderPass.js';
import { OutputPass } from 'three/examples/jsm/postprocessing/OutputPass.js';
import { UnrealBloomPass } from 'three/examples/jsm/postprocessing/UnrealBloomPass.js';
import { GTAOPass } from 'three/examples/jsm/postprocessing/GTAOPass.js';
import { ACT1 } from './look.js';
import { Phone } from './ui/phone.js';
import { initNotebook, paintNotebook, updateBrightSymbol } from './ui/notebook.js';
import { settings, loadSettings, saveSettings, SUB_SIZES } from './settings.js';
import { t, applyLangToDOM } from './i18n.js';
import { Ripples, Shake, PostShader, COLORS, waterMaterials } from './fx.js';
import { buildTextures } from './textures.js';
import { ready, url, addAssets, modelsReady } from './assets.js';
import { showDeath, isDead } from './ui/death.js';
import { Player } from './player/player.js';
import { Interact } from './systems/interact.js';
import { VibrationBus } from './systems/vibration.js';
import { Thrower } from './systems/throw.js';
import { Hands } from './player/hands.js';
import { Inspect } from './ui/inspect.js';
import { Icons } from './ui/icons.js';
import { Compass } from './ui/compass.js';
import { Journal } from './ui/journal.js';
import { drawCaptionHands } from './ui/signHands.js';
import { makeKeypad } from './ui/keypad.js';
import { makeCheckpoints, areaOf, ITEM_AREA } from './systems/checkpoint.js';
import { disposeTree } from './systems/dispose.js';
import { noteOpen, closeNote } from './ui/notes.js';
import { makeCards } from './ui/cards.js';
import { Diary } from './ui/diary.js';
import { makeDread } from './systems/dread.js';
import { keepLines } from './ui/tips.js';
import { makeGear } from './systems/gear.js';

loadSettings();
const $ = id => document.getElementById(id);

/* ---------- renderer ---------- */
const renderer = new THREE.WebGLRenderer({ canvas: $('game'), antialias: false, powerPreference: 'high-performance' });
renderer.setPixelRatio(Math.min(devicePixelRatio, 1.25));
renderer.setSize(innerWidth, innerHeight);
renderer.shadowMap.enabled = true;
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.7;   // overall 3D brightness (the Options slider is applied on top)

const scene = new THREE.Scene();
scene.background = new THREE.Color(0x050607);
scene.fog = new THREE.FogExp2(0x050607, 0.07);
const camera = new THREE.PerspectiveCamera(70, innerWidth / innerHeight, 0.05, 200);

const composer = new EffectComposer(renderer);
composer.addPass(new RenderPass(scene, camera));
// High graphics only: ambient occlusion at half resolution, then bloom (which already works at half resolution).
const gtao = new GTAOPass(scene, camera, innerWidth >> 1, innerHeight >> 1, {}, { radius: 0.5, thickness: 1 });
gtao.setSize = (w, h) => GTAOPass.prototype.setSize.call(gtao, w >> 1, h >> 1);
gtao.render = (...args) => {   // beams, puddles, glass and decals must not cast ambient occlusion
  const hidden = [];
  scene.traverseVisible(o => { if (o.userData.noAO || o.material?.transparent) { hidden.push(o); o.visible = false; } });
  GTAOPass.prototype.render.apply(gtao, args);
  for (const o of hidden) o.visible = true;
};
const bloom = new UnrealBloomPass(new THREE.Vector2(innerWidth, innerHeight), 0.06, 0.2, 1.15);
// One invalid (NaN / infinite) pixel would be blurred over the whole screen by bloom: black flashes.
// This pass replaces bad values before bloom sees them.
const safe = new ShaderPass({
  uniforms: { tDiffuse: { value: null } },
  vertexShader: PostShader.vertexShader,
  fragmentShader: `uniform sampler2D tDiffuse; varying vec2 vUv;
    float ok(float v){ return (v > 0.0 && v < 1e6) ? min(v, 1.25) : 0.0; }   // low ceiling: no glare off the wet road
    void main(){ vec3 c = texture2D(tDiffuse, vUv).rgb; gl_FragColor = vec4(ok(c.r), ok(c.g), ok(c.b), 1.0); }`,
});
// Inspect mode: the world behind the held item is darkened and blurred.
const dimPass = new ShaderPass({
  uniforms: { tDiffuse: { value: null }, uPx: { value: new THREE.Vector2(4 / innerWidth, 4 / innerHeight) } },
  vertexShader: PostShader.vertexShader,
  fragmentShader: `uniform sampler2D tDiffuse; uniform vec2 uPx; varying vec2 vUv;
    void main(){ vec3 c = vec3(0.0);
      for (int x = -2; x <= 2; x++) for (int y = -2; y <= 2; y++) c += texture2D(tDiffuse, vUv + vec2(float(x), float(y)) * uPx).rgb;
      gl_FragColor = vec4(c / 25.0 * 0.25, 1.0); }`,
});
dimPass.enabled = false;
// Hands and the inspected item: their own scene, drawn over the world.
buildTextures();
const hands = new Hands();
const handsPass = new RenderPass(hands.scene, hands.camera);
handsPass.clear = false; handsPass.clearDepth = true;
composer.addPass(gtao);
composer.addPass(dimPass);
composer.addPass(handsPass);
composer.addPass(safe);
composer.addPass(bloom);
composer.addPass(new OutputPass());
const post = new ShaderPass(PostShader);
composer.addPass(post);

// The one switch for every testing tool: F8 (skip a step), F9 (test room, with its B and K keys) and window.dbg.
// Keep it false for students. For development set it to true, then `npm run build`.
const DEBUG = false;

const ripples = new Ripples($('ripples'));
const shake = new Shake();

// Dim night-sky reflections so wet and metal surfaces are not pure black.
{
  const env = new THREE.Scene(); env.background = new THREE.Color(0x1a222d);
  const lamp = new THREE.Mesh(new THREE.PlaneGeometry(6, 2), new THREE.MeshBasicMaterial({ color: 0x8fa3bd }));
  lamp.position.set(0, 5, -6); lamp.lookAt(0, 0, 0); env.add(lamp);
  scene.environment = hands.scene.environment = new THREE.PMREMGenerator(renderer).fromScene(env, 0.04).texture;
  hands.scene.environmentIntensity = 0.5;
}

/* ---------- area manager ---------- */
// An area: {group, colliders, fog, background?, interactables, onEnter(), update(dt)}. Built once, cached.
const player = new Player(camera, scene);
const interact = new Interact(camera, $('prompt'));
const builders = {};   // area name -> build function, filled when a chapter bundle is loaded (loadChapter)
// a plain empty room: behind the title screen while a chapter has no backdrop (or is still loading)
const blank = { group: new THREE.Group(), colliders: [], fog: new THREE.FogExp2(0x050607, 0.07), interactables: [], update() {}, onEnter() {}, danger: () => false };
const areas = {};
const fx = { fish: 0, chroma: 0, red: 0, haze: new THREE.Vector3() };   // haze: screen x, y, radius
let area = null, timers = [], busy = false, visiting = null, signed = null;
const captionHands = $('hands').getContext('2d');

// Timers run on game time, so they freeze while paused.
function after(sec, fn) { timers.push({ left: sec, fn }); }
// Text set from code keeps data-t, so a language change in the pause menu re-translates it.
function setText(el, key) { el.dataset.t = key; el.textContent = t(key); }
const seq = { tutorial: 0, objective: 0, location: 0, caption: 0 };
let tipDone = null, lastTip = null, heldSay = null;   // set while a must-act tip is up: returns true once the player has done it
// a tip never repeats the prompt tag beside the crosshair: lines it already says are hidden, and a tip with nothing left is hidden (ui/tips.js)
function dedupeTip() {
  const el = $('tutorial');
  if (el.classList.contains('hidden')) return;
  const p = interact.el.classList.contains('hidden') ? '' : interact.text.textContent;
  const spans = [...el.querySelectorAll(':scope > span')];
  if (spans.length) {
    const kept = keepLines(spans.map(s => s.textContent), p);
    spans.forEach(s => { s.style.display = kept.includes(s.textContent) ? '' : 'none'; });
    el.classList.toggle('dup', !kept.length);
  } else el.classList.toggle('dup', !keepLines([el.textContent], p).length);
}

const phone = new Phone($('phone'));
const diary = new Diary($('diary'));
const vibes = new VibrationBus();
const inspect = new Inspect(hands, dimPass, $('inspect'));
const icons = new Icons($('icons'), camera);
const compass = new Compass($('compass'), ripples);
player.bus = vibes;
const ctx = {
  phone, hands, vibes, inspect, interact, compass, renderer,
  cardsSeen: new Set(),   // how-to-play cards already shown (saved with the checkpoint)
  inventory: new Set(),   // kept items
  found: new Set(),       // everything looked at (journal tab "Found")
  // signed = {name, shake?, ily?, hands?} adds the "[name signs]" label and, unless hands is false, the drawn hands
  caption(key, sign) {
    seq.caption++;
    signed = key && sign || null;
    $('subs').classList.toggle('hidden', !key);
    $('hands').classList.toggle('hidden', !signed || signed.hands === false);
    $('subs').querySelector('.speaker').textContent = '';
    if (key) setText($('subs').querySelector('.line'), key);
  },
  say(key, sec, sign) {
    if (inspect.isOpen) { heldSay = [key, sec, sign]; return; }   // an item's own thought shows alone; this one waits
    ctx.caption(key, sign);
    const n = seq.caption;
    after(sec, () => { if (n === seq.caption) ctx.caption(null); });
  },
  scene, player, ripples, shake, fx, after, time: 0, pressed: new Set(), diary,
  status: key => {
    hands.bct = key;
    setText($('bct').querySelector('.status'), key);
    $('bct').classList.toggle('overload', key === 'bct_warning' || key === 'overload' || key === 'bct_nores');
  },
  // shown only when it changes, then it fades; the journal (Q) shows it any time
  objective(key) {
    if (key === ctx.objectiveKey) return;
    ctx.objectiveKey = key;
    const n = ++seq.objective, el = $('objective');
    el.classList.toggle('hidden', !key);
    el.classList.remove('faded');
    if (!key) return;
    setText(el.querySelector('span'), key);
    after(5, () => { if (n === seq.objective) el.classList.add('faded'); });
  },
  // key may be a list: one line each, two at most. A general tip fades after 5 s; a danger warning stays for sec (0 = until replaced).
  // With done() it is a must-act tip: it stays until done() is true or 12 s, and stuck-hints wait until it has gone.
  tutorial(key, sec = 0, danger = false, done = null) {
    const same = JSON.stringify(key), el = $('tutorial');
    if (key && same === lastTip && !el.classList.contains('hidden') && !el.classList.contains('faded')) { if (done) tipDone = done; return; }   // not the same text twice in a row
    lastTip = same;
    tipDone = key && done;
    const n = ++seq.tutorial;
    if (!danger) sec = done ? 12 : Math.min(sec || 5, 5);
    el.classList.toggle('hidden', !key);
    el.classList.toggle('danger', danger);
    el.classList.remove('faded', 'pulse');
    if (Array.isArray(key)) {
      delete el.dataset.t;
      el.replaceChildren(...key.map(k => { const line = document.createElement('span'); setText(line, k); return line; }));
    } else if (key) setText(el, key);
    if (key && sec) after(sec, () => { if (n === seq.tutorial) { tipDone = null; el.classList.add('faded'); } });
  },
  get tipUp() { return !!tipDone; },
  location(key, sec) {
    const n = ++seq.location;
    $('location').style.opacity = key ? 1 : 0;
    if (key) setText($('location'), key);
    if (sec) after(sec, () => { if (n === seq.location) $('location').style.opacity = 0; });
  },
  transition(fn) {
    if (busy) return;
    busy = true; $('fade').style.opacity = 1;
    after(0.9, () => { fn(); $('fade').style.opacity = 0; busy = false; });
  },
  goto: name => ctx.transition(() => enter(name)),
  // the end card: the pointer is given back, the game stops
  end() {
    state = 'menu';   // first, or losing the pointer would open the pause menu
    checkpoints.clear();   // the chapter is finished
    if (chapter === 1) store.set(OPEN_KEY, '1');   // and Chapter 2 opens on the title screen
    else store.set(DONE_KEY, '1');                  // marked complete there
    document.exitPointerLock?.();
    setText($('scr-end').querySelector('.subtitle-line'), chapter === 2 ? 'end2_sub' : 'end_sub');
    setText($('scr-end').querySelector('p'), chapter === 2 ? 'end2_thanks' : 'end_thanks');
    $('hud').classList.add('hidden'); quiet(); setFade(1); show('scr-end');
  },
  checkpoint(id) {
    checkpoints.save(id);
    ctx.toast('checkpoint'); cards.queue('checkpoint');
  },
  toast(key) {
    setText($('toast'), key);
    $('toast').style.opacity = 1;
    clearTimeout(toastTimer); toastTimer = setTimeout(() => { $('toast').style.opacity = 0; }, 3500);   // real time: survives a reload
  },
  // tip for a drag action; the first one also says how to get easy mode
  dragTip(lines, done) {
    ctx.tutorial(ctx.touchTipShown ? lines : [...lines, 'tip_touchpad'], 0, false, done);
    ctx.touchTipShown = true;
  },
  // while a jump scare is filmed: no HUD or hands, the flashlight on and straight ahead, `light` 0..1 (close up it washes out)
  scare(on, light = 1) {
    ctx.scaring = on;
    document.body.classList.toggle('scare', on);
    player.flash.position.set(on ? 0 : 0.25, on ? 0 : -0.2, on ? 0.5 : 0.1); player.flash.target.position.y = on ? 0 : -0.2;
    player.flashMul = on ? light : 1;
    if (on) { player.flashOn = true; player.frozen = true; inspect.close(); closeNote(false); journal.toggle(false); ctx.tutorial(null); ctx.location(null); ctx.caption(null); }
  },
  // cut to black and "Signal lost", then the last checkpoint
  death() { ctx.scare(false); showDeath(respawn); },
  // Look into another scene (a memory) and come back: the current area is not rebuilt or reset.
  visit(name) {
    if (!areas[name]) { areas[name] = builders[name](ctx); scene.add(areas[name].group); }
    const { pos, yaw, pitch, eye, seated, frozen, lookLimit, flashOn, onStep } = player;
    visiting = { area, pos: pos.clone(), state: { yaw, pitch, eye, seated, frozen, lookLimit, flashOn, onStep } };
    inspect.close(); quiet();
    Object.assign(player, { onStep: null, inWater: false, frozen: false, lookLimit: null, seated: false, flashOn: false });
    activate(areas[name]);
    player.flash.intensity = 0;
    area.onEnter();
  },
  leave() {
    if (!visiting) return;
    const back = visiting; visiting = null;
    area.onLeave?.(); quiet();
    activate(back.area);
    Object.assign(player, back.state, { height: null });
    player.pos.copy(back.pos);
    area.onReturn?.();
  },
};

// Kept items can be looked at again from the journal (Kept tab). Each area registers a viewer for its items when it is built;
// an item whose area is not built yet (after a reload + Continue) builds it, hidden, on demand (ITEM_AREA says which one).
// thought: a caption key, or a function returning one. before() repaints the art, after() runs when the viewer closes.
ctx.viewers = {};
ctx.flags = new Set();   // small saved facts (checkpoint): 'photo2' = the team photo has been looked at once; 'fear_<id>' = a scripted scare has played
ctx.debug = DEBUG;   // test hooks (area.fear) exist only when this is on
ctx.once = id => { const k = 'fear_' + id; if (ctx.flags.has(k)) return false; ctx.flags.add(k); return true; };   // true the first time only
ctx.addViewer = (id, make, thought, before, after) => {
  ctx.viewers[id] = done => {
    before?.();
    inspect.open(make(), { titleKey: 'item_' + id, keepable: false, onBack() { after?.(); done?.(); },
      details: [{ normal: new THREE.Vector3(0, 0, 1), captionKey: typeof thought === 'function' ? thought() : thought }] });
  };
};
ctx.canView = id => !!ctx.viewers[id] || id in ITEM_AREA;
ctx.viewer = id => {
  const name = ITEM_AREA[id];
  if (!ctx.viewers[id] && name && !areas[name]) { areas[name] = builders[name](ctx); scene.add(areas[name].group); areas[name].group.visible = false; areas[name].temp = true; }   // temp: freed at the next area change
  return ctx.viewers[id];
};
interact.onDragTip = it => { ctx.dragTip([interact.key(it)], () => it.drag.done); cards.queue('drag'); };

function quiet() { diary.cancel(); heldSay = null; ripples.clear(); interact.reset(); ctx.tutorial(null); ctx.location(null); ctx.caption(null); }

// Make an area the visible one: its fog, sky, colour grade and colliders.
function activate(a) {
  area = a;
  for (const x of Object.values(areas)) x.group.visible = x === area;
  player.colliders = area.colliders;
  scene.fog = area.fog;
  scene.background = area.background || area.fog.color;
  // the facility is a little darker than the grounds: the torch matters more (the Security Wing scales its own hemisphere light)
  if (!a.dimmed && ['sl1', 'pump', 'dorm', 'workroom', 'vent', 'exit'].some(n => areas[n] === a)) {
    a.dimmed = true; a.envIntensity = (a.envIntensity ?? 0.5) * 0.8;
    a.group.traverse(o => { if (o.isHemisphereLight) o.intensity *= 0.82; });
  }
  scene.environmentIntensity = area.envIntensity ?? 0.5;
  const g = area.grade || ACT1, u = post.uniforms;
  u.uShadow.value.fromArray(g.shadow); u.uHigh.value.fromArray(g.high); u.uCrush.value = g.crush;
  u.uDream.value = area.memory ? 1 : 0;
  u.uDreamTint.value.fromArray(area.dreamTint || [0.09, 0.05, 0.01]);
  document.body.classList.toggle('memory', !!area.memory);
  area.setQuality?.(settings.graphics === 'high');
}

// The BCT and the torch per area (systems/gear.js): the core resets it on every area change, Chapter 2's areas switch it on.
const gear = ctx.gear = makeGear({ player, ripples, compass, status: ctx.status, later: after,
  view: g => { $('bct').classList.toggle('dead', g.bctOff); $('flashmode').classList.toggle('hidden', !g.uv); } });
ctx.thrower = new Thrower(ctx, scene, camera);
/* ---------- chapters: dist/ch1.js, dist/ch2.js are loaded with a <script> tag when needed (works from file://) ---------- */
const DONE_KEY = 'silent_frequency_ch2_done_v1', CH_KEY = 'silent_frequency_chapter_v1', OPEN_KEY = 'silent_frequency_ch2_open_v1';   // chosen chapter; Chapter 2 opened (Chapter 1 finished, or a teacher's Shift+click)
const store = {
  get: k => { try { return localStorage.getItem(k); } catch (e) { return null; } },
  set: (k, v) => { try { localStorage.setItem(k, v); } catch (e) { /* no storage: nothing is remembered */ } },
};
const chapter2Open = () => store.get(OPEN_KEY) === '1';
let chapter = store.get(CH_KEY) === '2' && chapter2Open() ? 2 : 1;
const chapters = {}, loading = {}, gone = {};   // loaded manifests (src/chapters/chN.js), load promises, area -> areas freed when it is entered
let checkpoints = makeCheckpoints(ctx.inventory, ctx.found, ctx.cardsSeen, ctx.flags, chapter);   // one save per chapter
function loadChapter(n) {
  return loading[n] ||= new Promise((resolve, reject) => {
    const el = document.createElement('script');
    el.src = `dist/ch${n}.js`;
    el.onload = () => {
      try {
        const c = chapters[n] = window.SF.chapters['ch' + n];
        Object.assign(builders, c.builders); Object.assign(gone, c.gone);
        addAssets(c.images, c.models).then(() => resolve(c), reject);
      } catch (e) { reject(e); }
    };
    el.onerror = () => reject(new Error(`dist/ch${n}.js could not be loaded`));
    document.head.appendChild(el);
  }).catch(e => { delete loading[n]; window.sfFail?.(e); throw e; });
}
// Free an area the player has left for good. Safe if something shared is still used: three.js uploads it again when drawn.
function disposeArea(name) {
  const a = areas[name];
  if (!a || a === area || visiting?.area === a) return;
  scene.remove(a.group); disposeTree(a.group);
  a.group.traverse(o => { for (const m of [].concat(o.material || [])) { const i = waterMaterials.indexOf(m); if (i >= 0) waterMaterials.splice(i, 1); } });
  delete areas[name];
  for (const id in ITEM_AREA) if (ITEM_AREA[id] === name) delete ctx.viewers[id];   // the journal rebuilds the area when one is looked at again
}
// The scene behind the title screen: the chapter's backdrop area (or an empty room). Everything else is freed.
function showBackdrop(force) {
  if (state !== 'menu') return;
  const name = chapters[chapter]?.backdrop || 'blank';
  if (curName === name && !force) return;
  enter(name); setFade(0.6);
  for (const n of Object.keys(areas)) if (n !== name && n !== 'blank') disposeArea(n);
}
// How-to-play cards: queued by cardWatch() or by name, shown at the next safe moment (never near an enemy), and the game waits while one is open.
const cards = ctx.cards = makeCards($('card'), { t, seen: ctx.cardsSeen, enabled: () => settings.howto, safe: () =>
  state === 'playing' && !busy && !isDead() && !ctx.scaring && !area.memory && !phone.isOpen && !diary.isOpen && !noteOpen() && !ctx.enemyOn && !area.brain?.active && !area.danger?.() });
let curName = '';
const dread = makeDread(ctx, { name: () => curName, area: () => area, busy: () => busy || cards.isOpen || isDead() || state !== 'playing' });
let enemyDist = 99, vigBase = 0, beatT = 0;   // how near the closest creature is; the vignette and the heartbeat at the screen edge
const TRIGGER = {
  move: () => !player.seated && !player.frozen,
  use: () => !!interact.current,
  inspect: () => inspect.isOpen,
  noise: () => curName === 'sl1',
  flashlight: () => curName === 'sl1',
  throw: () => !!ctx.thrower.carried,
  hide: () => curName === 'sl1' && player.pos.z < -5 && area.brain.state === 'off',   // before the Shadow Figure comes
  vibes: () => curName === 'sl1' && player.pos.z < -5 && area.brain.state === 'off',
  journal: () => ctx.found.size > 0,
  keypad: () => curName === 'security',   // in the Security Wing, before the chase
  crawl: () => curName === 'vent',
  listeners: () => curName === 'listeners',   // stage one: the Listener is behind a fence
  dark: () => curName === 'maze' && gear.state.bctOff,   // the BCT is dead: what to watch instead
  cameras: () => curName === 'security' && !!area.cardReady?.(),   // power is back, the Wailer has not come
  forks: () => curName === 'forks',
  deep: () => curName === 'deep',
  lure: () => curName === 'security' && !!area.lureReady?.(),   // in the camera room, nothing can reach her
};
function cardWatch() { for (const id in TRIGGER) if (!ctx.cardsSeen.has(id) && TRIGGER[id]()) cards.queue(id); }
let toastTimer;
function respawn() {
  if (area === areas.testroom) return enter('testroom');
  const id = checkpoints.load(), name = id && areaOf(chapter)[id];
  if (!name || id === 'car') return newGame(ctx.flags.has('hard'));
  setFade(1);
  enter(name, id);
  $('fade').style.opacity = 0;
}
const journal = ctx.journal = new Journal($('journal'), ctx);
const keypad = ctx.keypad = makeKeypad(ctx);

// One render of the whole area, hidden and off-screen things included, so shaders are compiled and textures uploaded while the screen
// is still black, not the first time something is seen. A hidden group that holds a light is left alone (the light count picks the shader).
let warmUp = false;
function warm() {
  const hidden = [], culled = [];
  const hasLight = o => o.isLight || o.children.some(hasLight);
  const walk = o => {
    if (Object.values(areas).some(a => a !== area && a.group === o)) return;
    if (!o.visible && !hasLight(o)) { hidden.push(o); o.visible = true; }
    if (o.frustumCulled) { culled.push(o); o.frustumCulled = false; }
    o.children.forEach(walk);
  };
  walk(scene);
  composer.render();
  for (const o of hidden) o.visible = false;
  for (const o of culled) o.frustumCulled = true;
}

function enter(name, at) {
  if (!areas[name]) { areas[name] = builders[name](ctx); scene.add(areas[name].group); }
  area?.onLeave?.(); visiting = null; curName = name;
  activate(areas[name]);
  areas[name].temp = false;
  for (const n of [...(gone[name] || []), ...Object.keys(areas).filter(k => areas[k].temp)]) disposeArea(n);   // areas behind the player, and viewer areas built hidden
  timers = []; busy = false; zLatch = false;
  ctx.objective(null);   // so a reload of the same objective shows it again
  ctx.scare(false);
  shake.trauma = 0; fx.fish = fx.chroma = fx.red = 0; fx.haze.set(0, 0, 0);
  vibes.clear(); inspect.close(); closeNote(false); journal.toggle(false); keypad.close(); hands.reset(); compass.set(null);
  quiet(); phone.close(); dread.reset();
  Object.assign(player, { onStep: null, inWater: false, frozen: false, lookLimit: null, seated: false, flashOn: true, uv: false, height: null, roll: 0, crawl: false, radius: 0.32 });
  gear.enter(name);
  ctx.thrower.reset();
  area.onEnter(at);
  warmUp = true;
  modelsReady().then(() => { if (curName === name) warmUp = true; });   // models arrive a moment after the area is built
}

function setFade(opacity) {   // instant, no CSS transition
  const f = $('fade');
  f.style.transition = 'none'; f.style.opacity = opacity; f.offsetHeight; f.style.transition = '';
}

function newGame(hard = false) {
  if (!chapters[chapter]?.start) return;   // a chapter with no first area
  ctx.touchTipShown = false; interact.tipped.clear();   // a new player gets the tips again
  ctx.inventory.clear(); ctx.found.clear(); ctx.flags.clear(); cards.reset();
  if (hard) ctx.flags.add('hard');   // Chapter 2 on Hard: kept in every save
  enter(chapters[chapter].start); setFade(1);
  if (chapter === 1) checkpoints.save('car'); else checkpoints.clear();   // Chapter 2 starts in the lift: nothing to continue yet
  busy = true;
  area.intro();
  after(area.introLength, () => { $('fade').style.opacity = 0; busy = false; });
}

/* ---------- input ---------- */
const keys = {};
ctx.keys = keys;
// an area calls this each frame for a creature; while one is in front of the camera the tip is lowered to the side
ctx.enemyOn = false;
ctx.enemyAt = p => { const dx = p.x - camera.position.x, dz = p.z - camera.position.z, d = Math.hypot(dx, dz), f = camera.getWorldDirection(new THREE.Vector3()); enemyDist = Math.min(enemyDist, d); if (d < 40 && (dx * f.x + dz * f.z) / (d || 1) > 0.5) ctx.enemyOn = true; };
let state = 'menu'; // menu | playing | paused
let zMore = 0;
let zLatch = false, zDown = 0;   // Z zoom for touchpads: a tap switches it, holding zooms while held
addEventListener('keydown', e => {
  keys[e.code] = true;
  if (e.code === 'F9' && DEBUG) e.preventDefault();
  if (state !== 'playing') return;
  if (cards.isOpen) { if (!e.repeat && (e.code === 'KeyE' || e.code === 'Enter')) cards.close(); return; }
  if (diary.isOpen) { if (e.code === 'Space') e.preventDefault(); if (!e.repeat) { if (e.code === 'Space' || e.code === 'KeyE' || e.code === 'Enter') diary.next(); else if (e.code === 'KeyQ') diary.close(); } return; }
  if (e.code === 'KeyH' && !e.repeat) { toggleHoldE(); return; }
  if (e.code === 'F8' && DEBUG) { e.preventDefault(); if (!e.repeat) debugSkip(); return; }
  if (ctx.scaring) return;
  if (phone.isOpen && e.code === 'KeyE') { if (!e.repeat) phone.next(); return; }
  if (inspect.isOpen) {   // E and Q belong to the item in hand, not to the world
    if (!e.repeat && e.code === 'KeyE') inspect.keep();
    if (!e.repeat && e.code === 'KeyQ') inspect.back();
    if (!e.repeat && e.code === 'KeyR') inspect.flip();
    return;
  }
  if (noteOpen()) { if (!e.repeat && (e.code === 'KeyE' || e.code === 'KeyQ')) closeNote(); return; }
  if (area.memory) return;   // a memory: only looking, walking and hold E to skip
  if (journal.isOpen) { if (!e.repeat) journal.key(e.code); return; }
  if (keypad.isOpen) {   // Q looks the code up; everything else types
    if (e.code === 'KeyQ') { if (!e.repeat) { keypad.close(); journal.tab = 'found'; journal.toggle(true); } }
    else if (!e.repeat && keypad.key(e.code)) e.preventDefault();
    return;
  }
  if (e.code === 'KeyQ' && !e.repeat) journal.toggle(true);
  if (!e.repeat) ctx.pressed.add(e.code);
  if (e.code === 'KeyZ' && !e.repeat) { zLatch = !zLatch; zDown = performance.now(); }
  if (e.code === 'KeyF' && !player.seated) player.toggleFlash();
  if (e.code === 'F9' && DEBUG) { enter('testroom'); $('fade').style.opacity = 0; }   // debug room
});
addEventListener('keyup', e => {
  keys[e.code] = false;
  if (e.code === 'KeyZ' && performance.now() - zDown > 350) zLatch = false;
});
function toggleHoldE() {
  settings.holdE = !settings.holdE; saveSettings(); refreshOptions();
  interact.release();
  ctx.toast(settings.holdE ? 'h_on' : 'h_off');
  area.onModeChange?.();
}
// F8: finish the puzzle being aimed at, else the next open one, else whatever the area can skip
function debugSkip() {
  const cur = interact.current;
  const it = cur?.drag || cur?.hold ? cur : area.interactables.find(i => i.drag && !i.drag.done && (!i.enabled || i.enabled()));
  if (it?.drag) it.drag.finish();
  else if (it) { interact.reset(); it.use(); }
  else area.debugSkip?.();
}
addEventListener('mousemove', e => {
  if (state !== 'playing') return;
  if (noteOpen() || cards.isOpen || diary.isOpen) return;
  if (inspect.isOpen) inspect.mouse(e.movementX, e.movementY);
  else if (keypad.isOpen) keypad.move(e.movementX, e.movementY);
  else if (interact.dragging) interact.mouse(e.movementX, e.movementY);
  else player.onMouse(e.movementX, e.movementY);
});
addEventListener('mousedown', e => {
  if (e.button === 2) keys.RMB = true;
  if (e.button === 0) keys.LMB = interact.lmb = true;   // at once, so the first movement already drags
  if (e.button === 0 && state === 'playing') {
    if (cards.isOpen) cards.close();
    else if (diary.isOpen) diary.next();
    else if (phone.isOpen) phone.next();
    else if (keypad.isOpen) keypad.click();
    else if (!inspect.isOpen && !noteOpen()) interact.click();
  }
});
addEventListener('mouseup', e => { if (e.button === 2) keys.RMB = false; if (e.button === 0) keys.LMB = interact.lmb = false; });
addEventListener('contextmenu', e => e.preventDefault());
addEventListener('wheel', e => { if (journal.isOpen) $('journal').querySelector('.body').scrollTop += e.deltaY; });

function lock() { const p = $('game').requestPointerLock(); if (p && p.catch) p.catch(() => show('scr-pause')); }
document.addEventListener('pointerlockchange', () => {
  if (document.pointerLockElement) { state = 'playing'; hideScreens(); $('hud').classList.remove('hidden'); }
  else if (state === 'playing') { state = 'paused'; interact.release(); zLatch = false; for (const k in keys) keys[k] = false; show('scr-pause'); }
});

/* ---------- menus ---------- */
const screens = ['scr-warning', 'scr-bright', 'scr-title', 'scr-diff', 'scr-pause', 'scr-options', 'scr-end'];
let optionsReturn = 'scr-title';
function hideScreens() { screens.forEach(s => $(s).classList.add('hidden')); }
function show(id) {
  if (id === 'scr-title') refreshTitle();
  hideScreens(); $(id).classList.remove('hidden');
}

function refreshOptions() {
  $('o-flash').textContent = t(settings.reduceFlashing ? 'on' : 'off');
  document.body.classList.toggle('calm', settings.reduceFlashing);   // calms the danger-tip shake (CSS)
  $('o-gore').textContent = t(settings.reduceGore ? 'on' : 'off');
  $('o-sub').textContent = settings.subSize;
  $('o-howto').textContent = t(settings.howto ? 'on' : 'off');
  $('o-invy').textContent = t(settings.invertY ? 'on' : 'off');
  $('o-hold').textContent = t(settings.holdE ? 'on' : 'off');
  $('o-drag').textContent = t('drag_' + settings.dragMode);
  $('o-bright').value = settings.brightness; $('o-ripple').value = settings.ripple; $('o-sens').value = settings.sens;
  document.documentElement.style.setProperty('--sub-size', SUB_SIZES[settings.subSize]);
  $('o-gfx').textContent = t('gfx_' + settings.graphics);
  $('o-check').value = settings.brightness;
  gtao.enabled = safe.enabled = bloom.enabled = settings.graphics === 'high';
  area?.setQuality?.(settings.graphics === 'high');
  applyLangToDOM();
  paintNotebook(settings.reduceGore);
  updateBrightSymbol(settings.brightness);
}
document.querySelectorAll('.lang-row button').forEach(b => b.onclick = () => { settings.lang = b.dataset.lang; saveSettings(); refreshOptions(); });
$('btn-warn-ok').onclick = () => show('scr-bright');
$('btn-check-ok').onclick = () => show('scr-title');
$('o-gfx').onclick = () => { settings.graphics = settings.graphics === 'high' ? 'low' : 'high'; saveSettings(); refreshOptions(); };
$('o-check').oninput = e => { settings.brightness = parseFloat(e.target.value); saveSettings(); refreshOptions(); };
// the chosen chapter's bundle is loaded first, then the game starts (a chapter with no first area yet only shows its note)
const begin = go => ready.then(() => loadChapter(chapter)).then(c => { if (c.start) { go(); lock(); } else refreshTitle(); });
// Chapter 2 asks Normal or Hard first
$('btn-new').onclick = () => chapter === 2 ? show('scr-diff') : begin(() => newGame());
$('btn-normal').onclick = () => begin(() => newGame(false));
$('btn-hard').onclick = () => begin(() => newGame(true));
$('btn-diff-back').onclick = () => show('scr-title');
$('btn-continue').onclick = () => begin(respawn);
let titleNote = null;
function refreshTitle() {
  const soon = chapter === 2 && chapters[2] && !chapters[2].start, finished = store.get(DONE_KEY) === '1', note = titleNote || (soon ? 'ch2_soon' : chapter === 2 && finished ? 'ch2_done' : null);
  $('btn-ch2').classList.toggle('done', finished);
  $('btn-ch1').classList.toggle('sel', chapter === 1); $('btn-ch2').classList.toggle('sel', chapter === 2);
  $('btn-ch2').classList.toggle('locked', !chapter2Open());
  $('btn-continue').classList.toggle('hidden', !checkpoints.canContinue || soon);
  $('btn-new').classList.toggle('hidden', !!soon);
  $('ch-note').classList.toggle('hidden', !note);
  if (note) setText($('ch-note'), note);
}
function selectChapter(n) {
  chapter = n; store.set(CH_KEY, String(n)); titleNote = null;
  checkpoints = makeCheckpoints(ctx.inventory, ctx.found, ctx.cardsSeen, ctx.flags, n);
  refreshTitle();
  loadChapter(n).then(() => { refreshTitle(); showBackdrop(); });
}
for (const n of [1, 2]) $('btn-ch' + n).onclick = e => {
  if (n === 2 && !chapter2Open()) {
    if (!e.shiftKey) { titleNote = 'ch_locked'; return refreshTitle(); }   // a teacher can open it: Shift + click
    store.set(OPEN_KEY, '1');
  }
  selectChapter(n);
};
$('btn-opt').onclick = () => { optionsReturn = 'scr-title'; show('scr-options'); };
$('btn-opt2').onclick = () => { optionsReturn = 'scr-pause'; show('scr-options'); };
$('btn-opt-back').onclick = () => show(optionsReturn);
$('btn-resume').onclick = lock;
$('btn-quit').onclick = () => { state = 'menu'; $('hud').classList.add('hidden'); showBackdrop(true); show('scr-title'); };
$('btn-end').onclick = $('btn-quit').onclick;
$('o-flash').onclick = () => { settings.reduceFlashing = !settings.reduceFlashing; saveSettings(); refreshOptions(); };
$('o-gore').onclick = () => { settings.reduceGore = !settings.reduceGore; saveSettings(); refreshOptions(); };
$('o-invy').onclick = () => { settings.invertY = !settings.invertY; saveSettings(); refreshOptions(); };
$('o-hold').onclick = () => { settings.holdE = !settings.holdE; saveSettings(); refreshOptions(); area?.onModeChange?.(); };
$('o-drag').onclick = () => { settings.dragMode = settings.dragMode === 'toggle' ? 'hold' : 'toggle'; saveSettings(); refreshOptions(); interact.release(); area?.onModeChange?.(); };
$('o-howto').onclick = () => { settings.howto = !settings.howto; saveSettings(); refreshOptions(); };
$('o-sub').onclick = () => { const o = ['S', 'M', 'L', 'XL']; settings.subSize = o[(o.indexOf(settings.subSize) + 1) % 4]; saveSettings(); refreshOptions(); };
for (const [id, k] of [['o-bright', 'brightness'], ['o-ripple', 'ripple'], ['o-sens', 'sens']])
  $(id).oninput = e => { settings[k] = parseFloat(e.target.value); saveSettings(); refreshOptions(); };
initNotebook();
refreshOptions();
show('scr-warning');
document.documentElement.style.setProperty('--title-mask', `url(${url('porcelain_mask')})`);

/* ---------- BCT wrist scope ---------- */
const scope = $('scope').getContext('2d');
function drawScope(time) {
  const W = 210, H = 56; scope.fillStyle = 'rgba(3,16,18,0.5)'; scope.fillRect(0, 0, W, H);
  if (gear.state.bctOff) { scope.strokeStyle = '#3a4a4d'; scope.lineWidth = 2; scope.beginPath(); scope.moveTo(0, H / 2); scope.lineTo(W, H / 2); scope.stroke(); return; }   // a flat line
  const tw = Math.min(1, dread.twitch), amp = 2 + player.noise * 2.6 + tw * 15;   // tw: the needle twitches by itself
  scope.strokeStyle = hands.red || tw > 0.3 ? COLORS.crimson : COLORS.cyan; scope.lineWidth = 2.5; scope.beginPath();
  for (let x = 0; x < W; x++) {
    const y = H / 2 + Math.sin(x * 0.12 + time * 9) * amp * (0.6 + 0.4 * Math.sin(x * 0.031 + time * 2)) + (Math.random() - 0.5) * player.noise;
    x ? scope.lineTo(x, y) : scope.moveTo(x, y);
  }
  scope.stroke();
}
/* ---------- stuck hints: each area says what is next; the same step for a while brings the tip ---------- */
const STUCK = 12;
let hintId = null, hintFor = 0;
function stuckHint(dt) {
  const h = ctx.flags.has('hard') || busy || inspect.isOpen || phone.isOpen || diary.isOpen || journal.isOpen || noteOpen() ? null : area.hint?.();
  if (!h || h[0] !== hintId) { hintId = h && h[0]; hintFor = 0; return; }
  if (ctx.tipUp || (hintFor += dt) < (h[2] ?? STUCK)) return;
  hintFor = 0;
  const first = k => [].concat(k ?? [])[0], key = first(h[1]);
  ctx.tutorial(h[1], 0, false, () => first(area.hint?.()?.[1]) !== key);
}

/* ---------- loop ---------- */
let last = performance.now();
function frame(now) {
  requestAnimationFrame(frame);
  const dt = Math.min(0.05, (now - last) / 1000); last = now;
  if (state === 'playing' && diary.isOpen) diary.update(dt);
  if (state === 'playing' && !isDead() && !cards.isOpen && !diary.isOpen) {   // an open how-to-play card or the diary pauses everything
    ctx.time += dt;
    const due = timers.filter(x => (x.left -= dt) <= 0);
    timers = timers.filter(x => x.left > 0);
    due.forEach(x => x.fn());
    const free = !inspect.isOpen && !phone.isOpen && !noteOpen();
    player.update(dt, inspect.isOpen || journal.isOpen || noteOpen() ? {} : keys, ctx.time);
    ctx.enemyOn = false; enemyDist = 99; ctx.scareView = false;
    area.update(dt);
    dread.update(dt);
    $('tutorial').classList.toggle('lowered', ctx.enemyOn);
    document.body.classList.toggle('scare', ctx.scareView);   // no icons, tags or tips over a scripted scare (areas set ctx.scareView while theirs shows)
    if (tipDone?.()) { tipDone = null; $('tutorial').classList.add('faded'); }
    dedupeTip();
    stuckHint(dt);
    ctx.thrower.update(dt, area, free && !player.seated && !area.memory && !!(keys.KeyG || keys.RMB));
    phone.update(dt);
    if (signed) {
      $('subs').querySelector('.speaker').textContent = t('signs', { name: t(signed.name) });
      drawCaptionHands(captionHands, ctx.time, signed);
    }
    inspect.update(dt, keys);
    if (heldSay && !inspect.isOpen) { const h = heldSay; heldSay = null; ctx.say(...h); }
    hands.update(dt, ctx.time, { moving: Math.min(1, player.moveAmount / 3), zoom: player.zoom, lit: !player.seated && player.flashOn });
    compass.update(player);
    const zoomOn = !inspect.isOpen && !journal.isOpen && !keypad.isOpen && !noteOpen() && ((keys.RMB && !ctx.thrower.carried) || keys.KeyZ || zLatch);   // right mouse zooms only with empty hands; Z always
    player.zoom += ((zoomOn ? 1 : 0) - player.zoom) * Math.min(1, dt * 8);
    zMore += ((area.zoomMore?.() || 0) - zMore) * Math.min(1, dt * 5);   // the camera bank: closer still, as far as all four monitors fit
    const aim = player.zoom > 0.6 && area.zoomAim?.();   // and the zoom drifts the view onto it, so none is cut off
    if (aim) {
      const k = Math.min(1, dt * 2.5);
      player.yaw += Math.atan2(Math.sin(aim.yaw - player.yaw), Math.cos(aim.yaw - player.yaw)) * k;
      player.pitch += (aim.pitch - player.pitch) * k;
    }
    camera.fov = 70 - player.zoom * (46 + 11 * zMore); camera.updateProjectionMatrix();
    drawScope(ctx.time);
    if (player.hasUV) { const m = player.mode, el = $('flashmode'); if (el.dataset.m !== m) { el.dataset.m = m; setText(el.querySelector('.m'), 'fm_' + m); } }
    cardWatch(); cards.update();
  }
  shake.update(dt);
  fx.fish *= Math.exp(-dt * 2.5); fx.chroma *= Math.exp(-dt * 3); fx.red *= Math.exp(-dt * 3);
  player.applyCamera(shake.offsets());
  handsPass.enabled = state !== 'menu' && (!area.memory || area.hands) && !ctx.scaring;   // no hands (or stale icons) behind the menus
  if (state !== 'playing') icons.update([], null);
  if (state === 'playing') {
    const blocked = busy || ctx.scaring || cards.isOpen || inspect.isOpen || journal.isOpen || noteOpen() || area.memory || player.frozen && !player.seated;
    // walking lets go of a click-grab, or the mouse would never turn the view again
    if (!player.seated && (keys.KeyW || keys.KeyA || keys.KeyS || keys.KeyD)) interact.grab = false;
    if (blocked) interact.reset();
    else interact.update(dt, area.interactables, keys.KeyE, ctx.pressed.has('KeyE'), keys.LMB);
    icons.update(blocked || phone.isOpen || area.hideIcons?.() ? [] : area.interactables, interact.current);
    ctx.pressed.clear();
  }
  ripples.update(state === 'playing' ? dt : 0, player);
  for (const m of waterMaterials) m.uniforms.uTime.value = ctx.time;
  const u = post.uniforms;
  u.uTime.value = ctx.time; u.uFish.value = fx.fish; u.uChroma.value = fx.chroma; u.uRed.value = fx.red; u.uHaze.value.copy(fx.haze);
  // BCT in WARNING / OVERLOAD: the edges close in. A creature very near: a heartbeat pulses there (two beats, visual only)
  vigBase += ((state === 'playing' && $('bct').classList.contains('overload') ? 0.32 : 0) - vigBase) * Math.min(1, dt * 3);
  const near = state === 'playing' && !ctx.scaring && !isDead() ? Math.max(0, Math.min(1, 1 - (enemyDist - 2) / 4.5)) : 0, softer = settings.reduceFlashing;
  beatT += dt * (1.1 + 1.3 * near) * (softer ? 0.7 : 1);
  const bp = beatT % 1, pulse = bp < 0.12 ? Math.sin(bp / 0.12 * Math.PI) : bp > 0.24 && bp < 0.38 ? 0.6 * Math.sin((bp - 0.24) / 0.14 * Math.PI) : 0;
  u.uVig.value = vigBase + near * (0.1 + pulse * 0.4 * (softer ? 0.5 : 1));
  u.uGamma.value = settings.brightness / (1 + 1.6 * dread.dim); u.uZoomBlur.value = player.zoom * 0.3;
  player.flash.shadow.autoUpdate = player.flash.intensity > 0.05;   // no shadow pass for a torch that is off
  if (warmUp) { warmUp = false; warm(); }
  composer.render();
}
// Testing only: lets a test script start areas and read the state from the console.
if (DEBUG) window.dbg = { dread, ctx, areas, chapters, loadChapter, composer, scene, camera, enter, newGame, renderer, settings, refreshOptions, play: () => { state = 'playing'; hideScreens(); $('hud').classList.remove('hidden'); } };

ready.then(() => {   // pictures must be decoded before any area paints them onto a canvas
  builders.blank = () => blank;
  enter('blank'); setFade(0.6);   // until the chosen chapter's backdrop has loaded
  requestAnimationFrame(frame);
  window.sfStarted = true;   // the start check in index.html stops watching for errors
  loadChapter(chapter).then(() => { refreshTitle(); showBackdrop(); }, () => {});
});

addEventListener('resize', () => {
  camera.aspect = innerWidth / innerHeight; camera.updateProjectionMatrix();
  renderer.setSize(innerWidth, innerHeight); composer.setSize(innerWidth, innerHeight); ripples.resize(); icons.resize();
  hands.camera.aspect = camera.aspect; hands.camera.updateProjectionMatrix();
  dimPass.uniforms.uPx.value.set(4 / innerWidth, 4 / innerHeight);
});
