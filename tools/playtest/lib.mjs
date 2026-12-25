// Playtest bot library: drives the built game from file:// with real keyboard and mouse input. It READS positions through a
// hook on the chapter builders (never writes), the way a player reads them from the screen.
// Needs Chrome and playwright-core (not a project dependency): set PLAYWRIGHT to its folder if `require` cannot find it.
//   node tools/playtest/play.mjs careful|careless|lost   then   node tools/playtest/checkpoints.mjs
//   node tools/playtest/ch1.mjs   (needs a DEBUG = true build)        Screenshots and logs: tools/playtest/out/
import fs from 'node:fs';
import { createRequire } from 'node:module';
import { fileURLToPath, pathToFileURL } from 'node:url';
const { chromium } = createRequire(import.meta.url)(process.env.PLAYWRIGHT || 'playwright-core');
export const ROOT = process.env.ROOT || fileURLToPath(new URL('../..', import.meta.url)).replace(/\\/g, '/').replace(/\/$/, '');
export const SHOTS = fileURLToPath(new URL('out/', import.meta.url)).replace(/\\/g, '/');
fs.mkdirSync(SHOTS, { recursive: true });
const SAVE2 = 'silent_frequency_save_ch2_v1';

export const launch = () => chromium.launch({ channel: 'chrome', headless: true, args: ['--use-angle=d3d11', '--enable-gpu', '--ignore-gpu-blocklist'] });

export async function makeBot(br, name, storage = null) {
  const ctx = await br.newContext({ viewport: { width: 1280, height: 720 } });
  const page = await ctx.newPage();
  const bot = { page, name, errors: [], deaths: [], stuck: [], saves: {}, sections: [], log: [], mouse: { x: 640, y: 360 }, held: new Set(), sec: null };
  page.on('console', m => { if (m.type() === 'error' || m.type() === 'warning') bot.errors.push(`${bot.sec?.area}: ${m.text()}`); });
  page.on('pageerror', e => bot.errors.push(`${bot.sec?.area}: ${e.message}`));
  await page.addInitScript(storage => {
    if (storage && !sessionStorage.getItem('seeded')) { for (const k in storage) localStorage.setItem(k, storage[k]); sessionStorage.setItem('seeded', '1'); }
    const b = window.__bot = { areas: {}, ctx: null, frames: {}, cur: 'menu' }, chapters = {}, store = {};
    for (const id of ['ch1', 'ch2']) Object.defineProperty(chapters, id, { enumerable: true, get: () => store[id], set(c) {
      for (const [k, f] of Object.entries(c.builders)) c.builders[k] = ctx => { b.ctx = ctx; return b.areas[k] = f(ctx); };
      store[id] = c; } });
    window.SF = { chapters };
    // freezes: every frame over 100 ms, with the time its WebGL calls took and whether the screen was black (read-only wrappers)
    b.freezes = [];
    let acc = {}, wasBlack = false;
    const P = WebGL2RenderingContext.prototype;
    for (const k of ['linkProgram', 'getProgramParameter', 'getProgramInfoLog', 'getUniformLocation', 'getActiveUniform', 'texImage2D', 'texImage3D', 'texSubImage2D', 'texStorage2D', 'generateMipmap', 'bufferData', 'drawElements', 'drawArrays', 'drawElementsInstanced', 'checkFramebufferStatus', 'deleteProgram']) {
      const f = P[k]; P[k] = function (...a) { const t = performance.now(), r = f.apply(this, a), m = acc[k] ||= [0, 0]; m[0]++; m[1] += performance.now() - t; return r; };
    }
    let last = 0;
    const tick = now => {
      const f = document.getElementById('fade'), black = !!f && +getComputedStyle(f).opacity > 0.95, live = Object.keys(b.areas).filter(k => b.areas[k].group.parent && b.areas[k].group.visible && !b.areas[k].temp).pop();
      if (last && live && !b.shooting && now - last > 100) b.freezes.push({ area: live, ms: Math.round(now - last), hidden: black || wasBlack, links: acc.linkProgram?.[0] || 0, gl: Object.fromEntries(Object.entries(acc).filter(([, v]) => v[1] > 5).map(([k, v]) => [k, [v[0], Math.round(v[1])]])) });
      if (last && b.cur !== 'menu' && now - last < 1000) (b.frames[b.cur] ||= []).push(now - last);
      last = now; acc = {}; wasBlack = black; requestAnimationFrame(tick);
    };
    requestAnimationFrame(tick);
  }, storage);
  await page.goto(pathToFileURL(ROOT + '/index.html').href);
  await page.waitForFunction(() => window.sfStarted, null, { timeout: 30000 });
  await sleep(1500);
  page.on('crash', () => { console.log('PAGE CRASH in', bot.sec?.area, JSON.stringify(bot.stuck.slice(-3))); process.exit(3); });
  return bot;
}

export const sleep = ms => new Promise(r => setTimeout(r, ms));
export const t0 = () => Date.now();

/* ---------- reading ---------- */
export const state = async bot => { const t = setTimeout(async () => { console.log('PAGE HUNG at', bot.sec?.area); const c = await bot.page.context().newCDPSession(bot.page); c.on('Debugger.paused', e => { console.log(e.callFrames.slice(0, 8).map(f => `${f.functionName} ${f.url.split('/').pop()}:${f.location.lineNumber + 1}`).join(' | ')); process.exit(4); }); await c.send('Debugger.enable'); await c.send('Debugger.pause'); setTimeout(() => { console.log('debugger did not pause'); process.exit(5); }, 15000); }, 20000); try { return await readState(bot); } finally { clearTimeout(t); } };
const readState = bot => bot.page.evaluate(SAVE => {
  const b = window.__bot, $ = id => document.getElementById(id), shown = id => !!$(id) && !$(id).classList.contains('hidden');
  const live = Object.keys(b.areas).filter(k => b.areas[k].group.parent && b.areas[k].group.visible && !b.areas[k].temp), area = live[live.length - 1] || null;
  const c = b.ctx, p = c?.player, a = area && b.areas[area];
  return {
    area, x: p?.pos.x, y: p?.pos.y, z: p?.pos.z, yaw: p?.yaw, pitch: p?.pitch, eye: p?.eye, frozen: p?.frozen, mode: p?.mode, hasUV: p?.hasUV,
    card: shown('card'), diary: !!c?.diary?.isOpen, dead: shown('death'), deadReady: !!document.querySelector('#death .txt.show'), end: shown('scr-end'), pause: shown('scr-pause'),
    scaring: !!c?.scaring, prompt: shown('prompt') ? $('prompt').querySelector('span').textContent : null, tip: $('tutorial')?.textContent, objective: $('objective')?.textContent,
    hud: shown('hud'), save: localStorage.getItem(SAVE), flags: c ? [...c.flags] : [], carried: !!c?.thrower?.carried,
    brains: (a?.brains || []).map(br => ({ x: br.x, z: br.z, state: br.state, caged: !!br.caged })),
    items: (a?.interactables || []).filter(i => !i.marker && (!i.enabled || i.enabled())).map((i, n) => ({ key: i.promptKey, x: i.pos?.x, y: i.pos?.y, z: i.pos?.z, r: i.radius ?? 2.2 })),
    locks: a?.locks ? { open: a.locks.open, want: a.locks.want, hint: a.locks.hint } : null,
  };
}, SAVE2);

export async function look(bot) {
  const s = await state(bot);
  if (s.save) { const at = JSON.parse(s.save).at; bot.saves[at] ||= s.save; }
  const area = s.end ? 'end' : s.area;
  if (area && bot.sec?.area !== area) {
    if (bot.sec) bot.sec.secs = +((Date.now() - bot.sec.from) / 1000).toFixed(1);
    bot.sec = { area, from: Date.now(), secs: 0 }; bot.sections.push(bot.sec);
    await bot.page.evaluate(a => { window.__bot.cur = a; }, s.end ? 'menu' : area);
    console.log(`[${bot.name}] > ${area}`);
  }
  return s;
}

/* ---------- input ---------- */
export async function hold(bot, codes) {
  for (const c of [...bot.held]) if (!codes.includes(c)) { await bot.page.keyboard.up(c); bot.held.delete(c); }
  for (const c of codes) if (!bot.held.has(c)) { await bot.page.keyboard.down(c); bot.held.add(c); }
}
export const tap = async (bot, key, after = 250) => { await bot.page.keyboard.press(key); await sleep(after); };
export async function mouseBy(bot, dx, dy) { bot.mouse.x += dx; bot.mouse.y += dy; await bot.page.mouse.move(bot.mouse.x, bot.mouse.y); }
export async function click(bot) { await bot.page.mouse.down(); await sleep(60); await bot.page.mouse.up(); await sleep(200); }

const SENS = 0.0022, SENSY = 0.7;
const wrap = a => Math.atan2(Math.sin(a), Math.cos(a));
// turn toward a yaw / pitch with mouse movement; returns the error left
export async function turn(bot, s, yaw, pitch = 0) {
  const ey = wrap(yaw - s.yaw), ep = pitch - s.pitch, cap = v => Math.max(-260, Math.min(260, Math.round(v)));
  await mouseBy(bot, cap(-ey / SENS * 0.8), cap(-ep / (SENS * SENSY) * 0.8));
  return Math.max(Math.abs(ey), Math.abs(ep));
}

/* ---------- things that interrupt: cards, death, diary ---------- */
export async function interrupts(bot, s, style) {
  if (s.card) { await hold(bot, []); await sleep(style === 'careless' ? 200 : 1500); await tap(bot, 'KeyE', 400); return true; }
  if (s.dead) {
    await hold(bot, []);
    if (s.deadReady) { bot.deaths.push({ area: s.area, x: +s.x.toFixed(1), z: +s.z.toFixed(1) }); await click(bot); await sleep(1500); }
    else await sleep(300);
    return true;
  }
  if (s.scaring) { await hold(bot, []); await sleep(200); return true; }
  return false;
}

/* ---------- walking: A* over the area's collision boxes ---------- */
const CELL = 0.2, PAD = 0.36;
const boxes = (bot, area) => bot.page.evaluate(a => window.__bot.areas[a].colliders.filter(b => b.max.y > 0.3 && b.min.y < 1.1).map(b => [b.min.x, b.min.z, b.max.x, b.max.z]), area);
export function findPath(list, from, to, avoid = [], reach = 0.25) { const T = Date.now(); const out = findPath0(list, from, to, avoid, reach); if (Date.now() - T > 800) console.log('SLOW path', Date.now() - T, 'ms boxes', list.length, JSON.stringify([from.x, from.z, to.x, to.z])); return out; }
function findPath0(list, from, to, avoid, reach) {
  const xs = [from.x, to.x, ...list.flatMap(b => [b[0], b[2]])], zs = [from.z, to.z, ...list.flatMap(b => [b[1], b[3]])];
  const x0 = Math.min(...xs) - 0.4, z0 = Math.min(...zs) - 0.4, W = Math.ceil((Math.max(...xs) + 0.4 - x0) / CELL), H = Math.ceil((Math.max(...zs) + 0.4 - z0) / CELL);
  const blocked = new Uint8Array(W * H);
  for (const [ax, az, bx, bz] of list) for (let i = Math.max(0, Math.ceil((ax - PAD - x0) / CELL)); i <= Math.min(W - 1, Math.floor((bx + PAD - x0) / CELL)); i++)
    for (let j = Math.max(0, Math.ceil((az - PAD - z0) / CELL)); j <= Math.min(H - 1, Math.floor((bz + PAD - z0) / CELL)); j++) blocked[j * W + i] = 1;
  const cost = new Float32Array(W * H).fill(0);
  for (const o of avoid) for (let i = Math.max(0, Math.floor((o.x - o.r - x0) / CELL)); i <= Math.min(W - 1, Math.ceil((o.x + o.r - x0) / CELL)); i++)
    for (let j = Math.max(0, Math.floor((o.z - o.r - z0) / CELL)); j <= Math.min(H - 1, Math.ceil((o.z + o.r - z0) / CELL)); j++)
      if (Math.hypot(x0 + i * CELL - o.x, z0 + j * CELL - o.z) < o.r) cost[j * W + i] = 40;
  // a cell near a wall costs more, so the walk keeps to the middle
  for (let j = 1; j < H - 1; j++) for (let i = 1; i < W - 1; i++) if (!blocked[j * W + i] && (blocked[j * W + i - 2] || blocked[j * W + i + 2] || blocked[(j - 2) * W + i] || blocked[(j + 2) * W + i])) cost[j * W + i] += 2;
  const id = p => Math.round((p.z - z0) / CELL) * W + Math.round((p.x - x0) / CELL), start = id(from);
  const g = new Float64Array(W * H).fill(Infinity), prev = new Int32Array(W * H).fill(-1), heap = [[0, start]]; g[start] = 0;
  const push = it => { heap.push(it); let i = heap.length - 1; while (i) { const p = (i - 1) >> 1; if (heap[p][0] <= it[0]) break; heap[i] = heap[p]; i = p; } heap[i] = it; };
  const pop = () => { const top = heap[0], last = heap.pop(); if (heap.length) { let i = 0; for (;;) { let c = 2 * i + 1; if (c >= heap.length) break; if (c + 1 < heap.length && heap[c + 1][0] < heap[c][0]) c++; if (heap[c][0] >= last[0]) break; heap[i] = heap[c]; i = c; } heap[i] = last; } return top; };
  while (heap.length) {
    const [, n] = pop(), i = n % W, j = (n / W) | 0, x = x0 + i * CELL, z = z0 + j * CELL;
    if (Math.hypot(x - to.x, z - to.z) <= reach) { const path = []; for (let k = n; k !== -1; k = prev[k]) path.push({ x: x0 + (k % W) * CELL, z: z0 + ((k / W) | 0) * CELL }); return path.reverse(); }
    for (const [di, dj, d] of [[1, 0, 1], [-1, 0, 1], [0, 1, 1], [0, -1, 1], [1, 1, 1.41], [1, -1, 1.41], [-1, 1, 1.41], [-1, -1, 1.41]]) {
      const a = i + di, b = j + dj, m = b * W + a;
      if (a < 0 || b < 0 || a >= W || b >= H || blocked[m]) continue;
      const v = g[n] + d + cost[m];
      if (v < g[m]) { g[m] = v; prev[m] = n; push([v + Math.hypot(x0 + a * CELL - to.x, z0 + b * CELL - to.z) / CELL, m]); }
    }
  }
  return null;
}

// Walk to (x, z). keys = extra keys held while walking (crouch / run). Returns 'ok', 'area' (left the area), 'dead' or 'fail'.
export async function walk(bot, to, { keys = [], reach = 0.3, limit = 240, style, avoid = false, stopAlert = false, each = null } = {}) {
  let s = await look(bot);
  const area = s.area, deaths = bot.deaths.length, began = Date.now();
  let path = null, planned = 0, mark = { x: s.x, z: s.z, t: Date.now() }, noPath = 0;
  for (;;) {
    s = await look(bot);
    if (s.area !== area || s.end) { await hold(bot, []); return 'area'; }
    if (await interrupts(bot, s, style)) { mark.t = Date.now(); path = null; if (bot.deaths.length > deaths) return 'dead'; continue; }
    if (Math.hypot(s.x - to.x, s.z - to.z) <= reach + 0.15) { await hold(bot, []); return 'ok'; }
    if ((Date.now() - began) / 1000 > limit) { await hold(bot, []); bot.stuck.push({ area, x: +s.x.toFixed(1), z: +s.z.toFixed(1), what: `gave up walking to ${to.x.toFixed(1)},${to.z.toFixed(1)}` }); return 'fail'; }
    if (each && await each(s)) { mark.t = Date.now(); continue; }
    if (stopAlert && s.brains.some(b => !b.caged && b.state === 'alert')) { await hold(bot, []); await sleep(120); mark.t = Date.now(); continue; }
    if (!path || Date.now() - planned > (avoid ? 500 : 3000)) {
      const obstacles = avoid ? s.brains.filter(b => !b.caged).map(b => ({ x: b.x, z: b.z, r: 1.7 })) : [];
      path = findPath(await boxes(bot, area), s, to, obstacles, reach); planned = Date.now();
      // someone stands on the only way: wait for them to move on
      if (avoid && path && path.some(p => Math.hypot(p.x - s.x, p.z - s.z) < 2.5 && obstacles.some(o => Math.hypot(p.x - o.x, p.z - o.z) < 1.1))) { await hold(bot, []); await sleep(400); path = null; mark.t = Date.now(); continue; }
      if (!path) { await hold(bot, []); if (++noPath > 60) { bot.stuck.push({ area, x: +s.x.toFixed(1), z: +s.z.toFixed(1), what: `no path to ${to.x.toFixed(1)},${to.z.toFixed(1)}` }); return 'fail'; } await sleep(500); continue; }
    }
    while (path.length > 1 && Math.hypot(path[0].x - s.x, path[0].z - s.z) < 0.55) path.shift();
    const w = path[0], yaw = Math.atan2(s.x - w.x, s.z - w.z), off = Math.abs(wrap(yaw - s.yaw));
    await turn(bot, s, yaw, -0.12);
    await hold(bot, off < 0.55 ? ['KeyW', ...keys] : keys);
    if (Math.hypot(s.x - mark.x, s.z - mark.z) > 0.25) mark = { x: s.x, z: s.z, t: Date.now() };
    else if (Date.now() - mark.t > 3000) {
      bot.stuck.push({ area, x: +s.x.toFixed(2), z: +s.z.toFixed(2), what: 'not moving while walking' });
      for (const k of ['KeyS', Math.random() < 0.5 ? 'KeyA' : 'KeyD']) { await hold(bot, [k]); await sleep(450); }
      mark.t = Date.now(); path = null;
    }
    await sleep(45);
  }
}

// clear straight line from a standing point to just short of the item
const clear = (list, a, b) => { const d = Math.hypot(b.x - a.x, b.z - a.z), n = Math.ceil((d - 1.05) / 0.15); for (let i = 1; i <= n; i++) { const k = i * 0.15 / d, x = a.x + (b.x - a.x) * k, z = a.z + (b.z - a.z) * k; if (list.some(q => x > q[0] && x < q[2] && z > q[1] && z < q[3])) return false; } return true; };

export async function aim(bot, it) {
  for (let i = 0; i < 40; i++) {
    const s = await look(bot);
    if (s.card || s.dead || s.scaring) return false;
    const dx = it.x - s.x, dz = it.z - s.z, h = Math.hypot(dx, dz);
    const left = await turn(bot, s, Math.atan2(-dx, -dz), Math.atan2(it.y - (s.y + s.eye), h));
    if (left < 0.06) return true;
    await sleep(50);
  }
  return true;
}

// go up to the interactable with this prompt key, aim, press E. ok(state) says whether it worked.
export async function use(bot, key, { nth = 0, keys = [], style, ok = null, tries = 6, avoid = false, stopAlert = false, press = true } = {}) {
  for (let t = 0; t < tries; t++) {
    let s = await look(bot);
    if (await interrupts(bot, s, style)) { t--; continue; }
    const area = s.area, it = s.items.filter(i => i.key === key)[nth];
    if (!it) return false;
    const list = await boxes(bot, area);
    let best = null;
    for (const r of [1.3, 1.7, 1.0, 2.1].filter(r => Math.hypot(r, s.eye - it.y) < it.r - 0.15).concat(0.8)) for (let k = 0; k < 16; k++) {
      const p = { x: it.x + Math.cos(k * Math.PI / 8) * r, z: it.z + Math.sin(k * Math.PI / 8) * r };
      if (list.some(q => p.x > q[0] - PAD - 0.05 && p.x < q[2] + PAD + 0.05 && p.z > q[1] - PAD - 0.05 && p.z < q[3] + PAD + 0.05) || !clear(list, p, it)) continue;
      const path = findPath(list, s, p); if (path && (!best || path.length < best.len)) best = { p, len: path.length };
    }
    if (!best) { bot.stuck.push({ area, x: +s.x.toFixed(1), z: +s.z.toFixed(1), what: 'no standing place for ' + key }); return false; }
    const r = await walk(bot, best.p, { keys, style, reach: 0.25, avoid, stopAlert });
    if (r === 'area') return true;
    if (r !== 'ok') { if (r === 'dead') return false; continue; }
    await hold(bot, keys);
    if (!await aim(bot, it)) continue;
    s = await look(bot);
    if (s.card) continue;
    if (press) await tap(bot, 'KeyE', 500);
    s = await look(bot);
    if (!ok || ok(s)) return true;
  }
  const s = await look(bot);
  bot.stuck.push({ area: s.area, x: +s.x.toFixed(1), z: +s.z.toFixed(1), what: `E did nothing on ${key} (prompt: ${s.prompt})` });
  return false;
}

/* ---------- report ---------- */
export async function report(bot) {
  if (bot.sec) bot.sec.secs = +((Date.now() - bot.sec.from) / 1000).toFixed(1);
  const frames = await bot.page.evaluate(() => Object.fromEntries(Object.entries(window.__bot.frames).map(([k, v]) => { const s = [...v].sort((a, b) => a - b); return [k, { n: s.length, mean: +(v.reduce((a, b) => a + b, 0) / v.length).toFixed(1), p95: +s[Math.floor(s.length * 0.95)].toFixed(1), worst: +s[s.length - 1].toFixed(0), slow: +(100 * v.filter(x => x > 20).length / v.length).toFixed(1) }]; })));
  return { name: bot.name, sections: bot.sections.map(x => [x.area, x.secs]), deaths: bot.deaths, stuck: bot.stuck, errors: [...new Set(bot.errors)].slice(0, 12), frames };
}
