// node test/cards.mjs : every how-to-play card has its title and lines in en, th and lo.
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { CARDS, cardKeys } from '../src/ui/cards.js';

const pack = l => JSON.parse(readFileSync(new URL(`../lang/${l}.json`, import.meta.url), 'utf8'));
const extra = ['card_head', 'card_continue', 'journal_howto', 'journal_help_howto', 'opt_howto'];
assert.equal(new Set(CARDS.map(c => c.id)).size, CARDS.length, 'card ids are unique');
for (const l of ['en', 'th', 'lo']) {
  const p = pack(l);
  for (const k of [...extra, ...CARDS.flatMap(cardKeys)]) {
    assert.ok(typeof p[k] === 'string' && p[k].trim(), `${l}: missing ${k}`);
    if (l !== 'en' && !extra.includes(k)) assert.equal(p['_review_' + k], true, `${l}: ${k} must be marked _review`);
  }
}
for (const c of CARDS) assert.ok(c.lines >= 2 && c.lines <= 3 && typeof c.draw === 'function', c.id);
console.log('cards ok', CARDS.length);
