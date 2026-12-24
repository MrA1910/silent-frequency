// Chapter 1 once on the DEBUG build: go to each interaction, then do it directly (use / drag.finish), F8 when stuck.
import { launch, makeBot, sleep, look, tap, click, SHOTS } from './lib.mjs';
const br = await launch(), bot = await makeBot(br, 'ch1'), page = bot.page;
for (const id of ['#btn-warn-ok', '#btn-check-ok']) { await page.click(id); await sleep(600); }
await page.click('#btn-new'); await sleep(5000);
const began = Date.now(); let last = '', changed = Date.now();
const seen = [];
while (Date.now() - began < 8 * 60000) {
  const s = await look(bot);
  if (s.end) break;
  const key = `${s.area}|${s.objective}`;
  if (key !== last) { last = key; changed = Date.now(); seen.push(key.replace('OBJECTIVE', '')); console.log('  ', ((Date.now() - began) / 1000 | 0) + 's', seen.at(-1)); }
  if (s.card) await tap(bot, 'KeyE', 300);
  else if (s.dead) { if (s.deadReady) { bot.deaths.push(s.area); await click(bot); } await sleep(700); }
  else if (s.diary) await tap(bot, 'Space', 1700);
  else {
    const did = await page.evaluate(() => {
      const d = window.dbg, b = window.__bot, area = Object.keys(b.areas).filter(k => b.areas[k].group.parent && b.areas[k].group.visible && !b.areas[k].temp).at(-1), a = d.areas[area] || b.areas[area], p = d.ctx.player;
      if (!a || d.ctx.scaring) return 'wait';
      const list = a.interactables.filter(i => !i.marker && (!i.enabled || i.enabled()) && !(i.drag && i.drag.done));
      b.tries ||= new Map(); const id = i => area + i.promptKey + (i.pos ? i.pos.x.toFixed(1) + i.pos.z.toFixed(1) : '');
      list.sort((x, y) => (b.tries.get(id(x)) || 0) - (b.tries.get(id(y)) || 0));
      const it = list[0];
      if (!it || (b.tries.get(id(it)) || 0) > 2) { b.n = (b.n || 0) + 1; if (b.n % 3 === 0) b.tries.clear(); a.debugSkip?.(); return 'skip'; }
      b.tries.set(id(it), (b.tries.get(id(it)) || 0) + 1);
      if (it.pos && !p.seated) { p.pos.x = it.pos.x; p.pos.z = it.pos.z + 0.7; }
      if (it.drag) it.drag.finish(); else { it.onHold?.(1); it.use(); }
      return it.promptKey;
    });
    // things on top of the world: phone messages, notes, an item in the hand, the keypad
    await sleep(700);
    await tap(bot, 'KeyR', 700);   // turns an inspected item over
    await tap(bot, 'KeyE', 500);
    if (Date.now() - changed > 25000) { await tap(bot, 'F8', 500); }
    if (Date.now() - changed > 90000) { console.log('no progress; last action', did); break; }
  }
}
const s = await look(bot);
await page.screenshot({ path: SHOTS + 'ch1_end.png' });
console.log('end card', s.end, '| area', s.area, '| areas seen', [...new Set(seen.map(k => k.split('|')[0]))].join(' '), '| deaths', bot.deaths.length, '| errors', JSON.stringify([...new Set(bot.errors)].slice(0, 8)));
await br.close();
