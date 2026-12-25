// Every Chapter 2 checkpoint (saves snapshotted by the real play runs): Continue after a reload, Quit to Title then
// Continue, New Game over it; each with Reduce gore / Reduce flashing / Thai / Lao through the real Options menu.
import fs from 'node:fs';
import { launch, makeBot, sleep, look, hold, tap, turn, SHOTS } from './lib.mjs';
const saves = {};
for (const s of ['careful', 'careless', 'lost']) { try { Object.assign(saves, JSON.parse(fs.readFileSync(`${SHOTS}${s}.json`)).saves); } catch {} }
const ORDER = ['lift', 'chamber', 'maze_mid', 'camp', 'listeners', 'listeners_b', 'listeners_c', 'vault'];
const AREA = { lift: 'lift', chamber: 'maze', maze_mid: 'maze', camp: 'camp', listeners: 'listeners', listeners_b: 'listeners', listeners_c: 'listeners', vault: 'forks' };
console.log('saves captured:', Object.keys(saves).join(' '), '| missing:', ORDER.filter(k => !saves[k]).join(' ') || 'none');
const OPTS = [{ lang: 'en', gore: false, flash: true }, { lang: 'th', gore: true, flash: true }, { lang: 'lo', gore: false, flash: false }];
const br = await launch(), problems = [];
// strings that look like a missing translation key, and boxes whose text spills out
const scan = page => page.evaluate(() => [...document.querySelectorAll('#hud *, .screen:not(.hidden) *, #card:not(.hidden) *, #prompt:not(.hidden) *')].filter(e => e.offsetParent && !e.children.length).flatMap(e => {
  const t = e.textContent.trim(), out = [];
  if (/^[a-z]+(_[a-z0-9]+)+$/.test(t)) out.push('raw key ' + t);
  if (t && e.scrollWidth > e.clientWidth + 2 && e.clientWidth > 0 && getComputedStyle(e).overflow !== 'visible') out.push('clipped ' + t.slice(0, 30));
  return out;
}));
for (const id of ORDER) {
  if (!saves[id]) continue;
  for (const o of OPTS) {
    const bot = await makeBot(br, `${id}/${o.lang}`, { silent_frequency_save_ch2_v1: saves[id], silent_frequency_chapter_v1: '2', silent_frequency_ch2_open_v1: '1' }), page = bot.page;
    const press = async (sel, wait = 500) => { await page.click(sel); await sleep(wait); };
    const bad = m => problems.push(`${id} ${o.lang}: ${m}`);
    try {
      await press('#btn-warn-ok'); await press('#btn-check-ok');
      await press('#btn-opt');
      await press(`#scr-options .lang-row button[data-lang="${o.lang}"]`, 200);
      if (o.gore) await press('#o-gore', 200);
      if (!o.flash) await press('#o-flash', 200);
      await press('#btn-opt-back');
      const check = async how => {
        await sleep(3500);
        const s = await look(bot);
        if (s.area !== AREA[id]) bad(`${how}: in ${s.area}, expected ${AREA[id]}`);
        if (s.dead) bad(`${how}: death screen`);
        if (s.card) await tap(bot, 'KeyE', 500);
        await turn(bot, await look(bot), 0.3, 0); await sleep(300);   // the first move after a menu click starts from the button
        const a = await look(bot);
        await hold(bot, ['KeyW', 'KeyC']); await sleep(500); await hold(bot, ['KeyS', 'KeyC']); await sleep(500); await hold(bot, []);
        const b = await look(bot);
        await turn(bot, b, b.yaw + 0.8, 0); await sleep(250);
        const c = await look(bot);
        if (Math.abs(c.yaw - b.yaw) < 0.2) bad(`${how}: mouse does not turn`);
        if (!c.objective?.trim()) bad(`${how}: no objective`);
        for (const x of await scan(page)) bad(`${how}: ${x}`);
        return `${a.x.toFixed(1)},${a.z.toFixed(1)}`;
      };
      await press('#btn-continue', 800);
      const p1 = await check('Continue');
      if (o.lang !== 'en' || id === 'vault') await page.screenshot({ path: `${SHOTS}cp_${id}_${o.lang}.png` });
      // Esc leaves pointer lock; headless Chrome has no browser Esc, so release it the way Esc does
      await page.keyboard.press('Escape'); await page.evaluate(() => document.exitPointerLock()); await sleep(600);
      for (const x of await scan(page)) bad(`pause: ${x}`);
      await press('#btn-quit', 1500);
      if (!await page.isVisible('#btn-continue')) bad('no Continue after Quit to Title');
      else { await press('#btn-continue', 800); await check('Quit then Continue'); }
      await page.evaluate(() => document.exitPointerLock()); await sleep(500);
      await press('#btn-quit', 1200);
      await press('#btn-new', 700); await press('#btn-normal', 4000);
      const s = await look(bot);
      if (s.area !== 'lift' || s.hasUV) bad(`New Game: area ${s.area}, torch ${s.hasUV}`);
      for (const e of new Set(bot.errors)) bad('console ' + e);
      console.log('done', id, o.lang, p1);
    } catch (e) { bad('threw ' + e.message.split('\n')[0]); }
    await page.context().close();
  }
}
console.log(problems.length ? [...new Set(problems)].join('\n') : 'no problems');
await br.close();
