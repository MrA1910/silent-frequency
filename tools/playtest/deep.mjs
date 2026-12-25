// The deep maze for the bot. Default: it EXPLORES like a player who knows neither the map nor the fork rooms (follows a J arrow in the
// cell it stands in, else any untried way, and remembers where it has been). known = true: straight along the shortest route.
// It reads which arrows are in the cell and which links are blocked only when it is next to them.
import fs from 'node:fs';
import { makeDeep, key, centre, DIRS, CELL, random } from '../../src/world/deepData.js';
import { sleep, look, hold, turn, use, interrupts } from './lib.mjs';
const D = makeDeep(fs.readFileSync(new URL('../../docs/maze_E2.txt', import.meta.url), 'utf8'));
const cellAt = s => [Math.floor(s.x / CELL), Math.floor(s.z / CELL)];

async function go(bot, cell, keys, style) {   // one step to a neighbouring cell
  const to = centre(...cell); let mark = null, since = Date.now();
  for (let n = 0; n < 200; n++) {
    const s = await look(bot);
    if (s.area !== 'deep' || s.end) return 'out';
    if (await interrupts(bot, s, style)) { if (s.dead) return 'dead'; since = Date.now(); continue; }
    if (Math.hypot(s.x - to.x, s.z - to.z) < 0.75) return 'ok';
    const yaw = Math.atan2(s.x - to.x, s.z - to.z), off = Math.abs(Math.atan2(Math.sin(yaw - s.yaw), Math.cos(yaw - s.yaw)));
    await turn(bot, s, yaw, -0.1); await hold(bot, off < 0.5 ? ['KeyW', ...keys] : []);
    if (!mark || Math.hypot(s.x - mark.x, s.z - mark.z) > 0.3) { mark = { x: s.x, z: s.z }; since = Date.now(); }
    else if (Date.now() - since > 3000) { bot.stuck.push({ area: 'deep', x: +s.x.toFixed(1), z: +s.z.toFixed(1), what: 'not moving' }); for (const k of ['KeyS', Math.random() < 0.5 ? 'KeyA' : 'KeyD']) { await hold(bot, [k]); await sleep(400); } since = Date.now(); }
    await sleep(30);
  }
  return 'ok';
}

export async function playDeep(bot, { style, keys = [], known = false, frame }) {
  const visited = new Set(), blocked = new Set(), rnd = random(7);
  const run = await bot.page.evaluate(() => { const r = window.__bot.areas.deep.run; return { seed: r.seed, blocked: [...r.blocked], marks: r.marks }; });
  let cells = 0;
  const began = Date.now(), forkTimes = [];
  for (;;) {
    let s = await look(bot);
    if (s.area !== 'deep' || s.end) break;
    if (await interrupts(bot, s, style)) continue;
    const c = cellAt(s), have = s.flags.filter(f => f.startsWith('fork_')).length;
    if (style === 'careful') keys = have ? ['KeyC'] : [];   // she was told: with a fork in her hand, crouch
    visited.add(key(c));
    for (const n of D.neighbours(c)) if (run.blocked.includes(key(n.cell))) blocked.add(key(n.cell));   // she sees the fallen foam
    const rooms = D.rooms.filter((_, i) => s.items.length && !bot.taken?.has(i));
    // a fork stand in this room: go and take it
    const room = D.rooms.findIndex((r, i) => !bot.taken?.has(i) && Math.abs(r[0] - c[0]) <= 1 && Math.abs(r[1] - c[1]) <= 1);
    if (room >= 0) {
      const nth = D.rooms.slice(0, room).filter((_, i) => !bot.taken?.has(i)).length;
      await use(bot, 'p_take_fork', { nth, keys, style, ok: q => q.flags.filter(f => f.startsWith('fork_')).length > have });
      if ((await look(bot)).flags.filter(f => f.startsWith('fork_')).length > have) { (bot.taken ||= new Set()).add(room); forkTimes.push(Math.round((Date.now() - began) / 1000)); console.log(`[${bot.name}] fork ${have + 1} at ${forkTimes.at(-1)} s`); await frame?.('fork' + (have + 1)); }
      continue;
    }
    if (have >= 3 && Math.abs(D.exit[0] - c[0]) + Math.abs(D.exit[1] - c[1]) <= 1) { await use(bot, 'p_maze_door', { keys, style }); await sleep(1500); continue; }
    let path = null;
    if (known) {   // the shortest way to the nearest thing still wanted
      const wanted = have >= 3 ? [D.exit] : D.rooms.filter((_, i) => !bot.taken?.has(i));
      path = wanted.map(t => D.route(c, t, new Set(run.blocked))).filter(Boolean).sort((a, b) => a.length - b.length)[0];
    } else {
      const fresh = D.neighbours(c, blocked).filter(n => !visited.has(key(n.cell)));
      const arrow = run.marks.find(m => m.kind === 'jarrow' && key(m.cell) === key(c));
      const pick = fresh.find(n => arrow && n.dir === arrow.dir) || fresh[Math.floor(rnd() * fresh.length)];
      if (pick) path = [c, pick.cell];
      else {   // back to the nearest way not tried yet (or the vault door, seen before)
        const f = D.flood(c, new Set([...blocked]));
        const open = [...f.values()].filter(v => !visited.has(key(v.cell))).sort((a, b) => a.d - b.d)[0];
        const goal = have >= 3 && visited.has(key(D.exit)) ? D.exit : open?.cell;
        if (!goal) { visited.clear(); continue; }
        path = D.route(c, goal, blocked);
      }
    }
    if (!path || path.length < 2) { await sleep(300); continue; }
    if (await go(bot, path[1], keys, style) === 'ok') cells++;
  }
  return { seed: run.seed, cells, forkTimes, secs: Math.round((Date.now() - began) / 1000) };
}
