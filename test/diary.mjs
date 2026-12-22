// node test/diary.mjs : the diary captions and the camp strings exist in en/th/lo, and the fork data is sound (sketches and puzzle share it).
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { FORKS, patternRings } from '../src/world/forkData.js';

// (the lock, Q and the closing static are played in the browser: docs/screens/ch2/ and the checks in the step 18 commit; i18n needs the bundler)

// strings: every key the camp uses is in all three languages (Thai/Lao flagged for review)
const L = Object.fromEntries(['en', 'th', 'lo'].map(l => [l, JSON.parse(readFileSync(new URL(`../lang/${l}.json`, import.meta.url), 'utf8'))]));
const camp = readFileSync(new URL('../src/world/camp.js', import.meta.url), 'utf8');
const keys = new Set([...camp.matchAll(/(?:promptKey|text): '(\w+)'/g), ...camp.matchAll(/(?:say|objective)\('(\w+)'/g), ...camp.matchAll(/\['\w+', '(hint_\w+)'\]/g), ...camp.matchAll(/'(obj_camp_\w+)'/g)].map(m => m[1]));
['diary_head', 'diary_next', 'diary_last', 'diary_q', 'item_julianphone', 'found_julianphone', 'item_forksketch', 'found_forksketch', 'end2_sub', 'end2_thanks'].forEach(k => keys.add(k));
for (const k of keys) for (const l of ['en', 'th', 'lo']) { assert.ok(L[l][k], `${l}: ${k}`); if (l !== 'en') assert.ok(L[l]['_review_' + k], `${l}: ${k} flagged for review`); }
// captions: short plain sentences (second-language readers): at most 8 lines of 60 characters each (Thai/Lao have no spaces, so only English is measured by words)
for (let n = 1; n <= 4; n++) { const lines = L.en['diary_' + n].split('\n'); assert.ok(lines.length <= 6, `diary_${n}: lines`); for (const s of lines) assert.ok(s.split(' ').length <= 10, `diary_${n}: "${s}" is too long`); }
// the listeners are described only as the story does (docs/story.txt): eyes torn out, ears stitched shut with copper wire, hunt by the floor. No claim about torn-out ears.
assert.ok(!/tore out (their )?(own )?ears|ears? (were )?torn/i.test(L.en.diary_3));
// step 19 teaches: crouch, slow, no running, throw to lure, dust where they step, the drip.
for (const w of ['crouch', 'slowly', 'run', 'Throw', 'Dust']) assert.ok(L.en.diary_4.includes(w), 'diary_4 teaches: ' + w);
assert.ok(/drop/i.test(L.en.diary_4), 'diary_4 teaches the drip (step 19 has it)');
for (const l of ['th', 'lo']) assert.ok(L[l].diary_4.split('\n').length === L.en.diary_4.split('\n').length, l + ': diary_4 has the same lines');
// mercury forks: three distinct patterns, bigger fork = lower note = fewer bumps; the curves are closed and fit the circle
assert.equal(FORKS.length, 3);
assert.equal(new Set(FORKS.map(f => f.lobes + ':' + f.rings)).size, 3, 'patterns differ');
assert.deepEqual([...FORKS].sort((a, b) => a.hz - b.hz).map(f => f.lobes), FORKS.map(f => f.lobes).sort((a, b) => a - b));
for (const f of FORKS) for (const ring of patternRings(f)) {
  assert.ok(Math.hypot(...ring[0].map((v, i) => v - ring.at(-1)[i])) < 1e-9, 'closed');
  assert.ok(ring.every(([x, y]) => Math.hypot(x, y) <= 1), 'inside the tray');
}
console.log('diary ok');
