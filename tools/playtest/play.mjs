// node play.mjs careful|careless|lost  : Chapter 2 from the title screen to the end card, real input only.
import fs from 'node:fs';
import { playDeep } from './deep.mjs';
import { launch, makeBot, sleep, look, state, hold, tap, click, mouseBy, walk, use, interrupts, report, SHOTS } from './lib.mjs';
const style = process.argv[2] || 'careful';
const br = await launch(), bot = await makeBot(br, style), page = bot.page;
const press = async (sel, wait = 700, opts) => { await page.click(sel, opts); await sleep(wait); };
const shot = async n => { await page.evaluate(() => window.__bot.shooting = true); await page.screenshot({ path: `${SHOTS}${style}_${n}.png` }); await sleep(300); await page.evaluate(() => window.__bot.shooting = false); };   // a screenshot stalls frames: not a game freeze
const rnd = (a, b) => a + Math.random() * (b - a);

// title, options through the real menu
await press('#btn-warn-ok'); await press('#btn-check-ok');
await press('#btn-opt', 400);
const lang = { careful: 'en', careless: 'th', lost: 'lo' }[style];
await press(`#scr-options .lang-row button[data-lang="${lang}"]`, 300);
if (style === 'careless') await press('#o-gore', 300);
if (style === 'lost') await press('#o-flash', 300);
await press('#btn-opt-back', 400);
await press('#btn-ch2', 2500, { modifiers: ['Shift'] });
await press('#btn-new', 700);
await press(process.env.HARD ? '#btn-hard' : '#btn-normal', 4000);

let s = await look(bot);
const K = { careful: [], careless: ['ShiftLeft'], lost: [] }[style];
const snap = new Set();
const once = async n => { if (!snap.has(n)) { snap.add(n); await shot(n); } };
// walk somewhere pointless (lost): a random spot within d metres that has a path
async function wander(n, d = 7) {
  for (let i = 0; i < n; i++) { const q = await look(bot); await walk(bot, { x: q.x + rnd(-d, d), z: q.z + rnd(-d, d) }, { keys: K, style, reach: 0.6, limit: 25, avoid: true }); }
  bot.stuck = bot.stuck.filter(x => !/^(gave up|no path)/.test(x.what));   // random spots may be inside walls: not a finding
}

const stageOf = z => z > -23 ? 'A' : z > -47 ? 'B' : 'C';
const throws = [];
async function throwCan(stage) {
  for (let q = await look(bot); q.card; q = await look(bot)) await interrupts(bot, q, style);   // picking one up can open a how-to card
  await mouseBy(bot, rnd(-450, 450), rnd(-120, 80)); await sleep(250);
  const before = (await state(bot)).brains.map(b => b.state);
  await hold(bot, ['KeyG']); await sleep(600); await hold(bot, []);
  const seen = new Set();
  for (let i = 0; i < 8; i++) { await sleep(350); const q = await look(bot); if (q.dead) break; q.brains.forEach((b, n) => b.state !== before[n] && seen.add(b.state)); }
  throws.push({ stage, stillInHand: (await state(bot)).carried, listenerChangedTo: [...seen] });
}
const began = Date.now();
let deep = null;
let lastArea = '';
while (Date.now() - began < 60 * 60000) {
  s = await look(bot);
  if (s.end) break;
  if (await interrupts(bot, s, style)) continue;
  const fresh = s.area !== lastArea; lastArea = s.area;
  if (fresh) { await sleep(1500); await once('in_' + s.area); continue; }
  const has = k => s.items.some(i => i.key === k);

  if (s.area === 'lift') {
    if (style === 'lost') await wander(2, 2);
    s = await look(bot);
    if (has('p_torch')) await use(bot, 'p_torch', { style, ok: q => !q.items.some(i => i.key === 'p_torch') });
    else if (has('p_lift')) await use(bot, 'p_lift', { style, ok: q => !q.items.some(i => i.key === 'p_lift') });
    else { const r = await walk(bot, { x: 0, z: -4.3 }, { style, limit: 8, keys: K }); if (r === 'fail') { bot.stuck.pop(); await sleep(2000); } }   // waits for the doors
  } else if (s.area === 'maze') {
    if (s.mode !== 'uv') { await tap(bot, 'KeyF'); continue; }
    if (style === 'lost') { await wander(6, 9); await tap(bot, 'KeyQ', 800); await tap(bot, 'KeyQ', 400); }
    await use(bot, 'p_maze_door', { keys: K, style }) || await (async () => {
      // the door stays shut until the way has been walked: go to it on foot
      const d = await page.evaluate(() => { const i = window.__bot.areas.maze.interactables[0]; return { x: i.pos.x, z: i.pos.z }; });
      await walk(bot, d, { keys: K, style, reach: 1 });
    })();
    await sleep(1500);
  } else if (s.area === 'camp') {
    if (style === 'lost') { await use(bot, 'p_camp_leave', { style }); await once('camp_leave_early'); await wander(2, 2); await use(bot, 'p_camp_sketch', { style }); await sleep(1500); }
    s = await look(bot);
    if (!s.flags.includes('diary_seen')) {
      await use(bot, 'p_camp_phone', { style, ok: q => q.diary });
      let n = 0;
      while ((await state(bot)).diary && n++ < 40) {
        if (style === 'careless') { for (let i = 0; i < 5; i++) await tap(bot, 'Space', 90); await click(bot); await sleep(400); }
        else if (style === 'lost' && n === 2 && !bot.closedEarly) { bot.closedEarly = true; await tap(bot, 'KeyQ', 800); break; }   // closes it early, has to start again
        else { await once('diary' + n); await sleep(2200); await tap(bot, 'Space', 400); }
      }
    } else await use(bot, 'p_camp_leave', { style, keys: K });
    await sleep(1500);
  } else if (s.area === 'listeners') {
    const stage = stageOf(s.z), died = bot.deaths.filter(d => d.area === 'listeners' && stageOf(d.z) === stage).length;
    // the careless player keeps running until this stage has killed them 4 times (the extra help starts after 3)
    const learned = style !== 'careless' || died >= 4;
    const keys = style === 'lost' ? ['KeyC'] : learned ? ['KeyC'] : ['ShiftLeft'];
    if (!learned && !bot.threw?.[stage + '-' + died]) {
      // goes for the nearest can of this stage, then throws it anywhere at once
      if (!s.carried) {
        const cans = s.items.map((i, n) => ({ ...i, n })).filter(i => i.key === 'p_pick_can');
        const near = cans.map((c, nth) => ({ nth, z: c.z, d: Math.hypot(c.x - s.x, c.z - s.z) })).filter(c => stageOf(c.z) === stage).sort((a, b) => a.d - b.d)[0];
        if (near) await use(bot, 'p_pick_can', { nth: near.nth, keys, style, tries: 2, ok: q => q.carried });
      }
      s = await look(bot);
      if (s.carried) { await throwCan(stage); (bot.threw ||= {})[stage + '-' + died] = true; }
    }
    if (style === 'lost') { await wander(3, 6); if (Math.random() < 0.5) { s = await look(bot); if (s.items.some(i => i.key === 'p_pick_can')) { await use(bot, 'p_pick_can', { keys, style, tries: 2 }); if ((await state(bot)).carried) { await mouseBy(bot, rnd(-600, 600), 0); await hold(bot, ['KeyG']); await sleep(600); await hold(bot, []); } } } }
    await once('hall');
    await use(bot, 'p_maze_door', { keys, style, avoid: learned, stopAlert: learned, tries: 3 });
    await sleep(1200);
  } else if (s.area === 'deep') {
    if (s.mode !== 'uv') { await tap(bot, 'KeyF'); continue; }
    await once('deep_start');
    deep = await playDeep(bot, { style, keys: K, known: process.env.ROUTE === 'known', frame: once });
  } else if (s.area === 'forks') {
    await once('forks_start');
    if (s.locks.open >= 3) { await sleep(500); continue; }
    if (style === 'lost') { await use(bot, 'p_vault_door', { style }); await wander(2, 2); }
    s = await look(bot);
    // careful: looks at each fork once and compares; careless: hammers at random; lost: wrong ones several times first
    let pick;
    if (style === 'careful') pick = ['big', 'mid', 'small'].indexOf(s.locks.want);
    else if (style === 'careless') pick = Math.floor(rnd(0, 3));
    else { bot.wrong = (bot.wrong || 0) + 1; pick = bot.wrong % 4 ? (['big', 'mid', 'small'].indexOf(s.locks.want) + 1 + (bot.wrong % 2)) % 3 : ['big', 'mid', 'small'].indexOf(s.locks.want); }
    await use(bot, 'p_strike_fork', { nth: pick, style, tries: 2 });
    if (style === 'careful') { await once('strike' + s.locks.open); await sleep(1500); }
    if ((await state(bot)).locks?.hint) await once('hint');
  } else await sleep(500);
}
s = await look(bot);
if (s.end) { await sleep(2500); await shot('end'); } else { bot.stuck.push({ area: s.area, x: s.x, z: s.z, what: 'run did not finish in 60 minutes' }); await shot('unfinished'); }
const rep = await report(bot);
rep.finished = s.end;
rep.deep = deep;
rep.freezes = await bot.page.evaluate(() => window.__bot.freezes);
rep.throws = throws;
rep.deathsByStage = bot.deaths.filter(d => d.area === 'listeners').reduce((o, d) => (o[stageOf(d.z)] = (o[stageOf(d.z)] || 0) + 1, o), {});
if (s.end) { await click(bot); await press('#btn-end', 2000); await shot('title_after'); rep.titleNote = await page.textContent('#ch-note'); rep.continueAfterEnd = await page.isVisible('#btn-continue'); }
fs.writeFileSync(`${SHOTS}${style}.json`, JSON.stringify({ ...rep, saves: bot.saves }, null, 1));
console.log(JSON.stringify(rep));
await br.close();
