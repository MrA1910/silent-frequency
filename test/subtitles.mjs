// node test/subtitles.mjs : lip-read reveal logic, and the three language files have the same keys.
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { graphemes, makeLipLine, revealParts } from '../src/ui/subtitles.js';

assert.deepEqual(graphemes('ที่', 'th'), ['ที่']);   // marks stay on the consonant
assert.equal(revealParts('AB CD', 'en', 0).hidden.replace(/​/g, ''), '__ __');
assert.equal(revealParts('AB CD', 'en', 1).shown, 'AB CD');

const line = makeLipLine('x', 15, 24);
for (let t = 0; t < 9 * 0.62; t += 1 / 60) line.read(1 / 60);
assert.ok(line.progress >= 0.95, 'zooming from a third of the way in must still be enough');
const late = makeLipLine('x', 15, 24);
for (let t = 0; t < 9 * 0.5; t += 1 / 60) late.read(1 / 60);
assert.ok(late.progress < 0.95);

const keys = l => Object.keys(JSON.parse(readFileSync(new URL(`../lang/${l}.json`, import.meta.url)))).filter(k => !k.startsWith('_')).sort();
assert.deepEqual(keys('th'), keys('en'));
assert.deepEqual(keys('lo'), keys('en'));
console.log('subtitles ok');

// every string the code or the page asks for by name exists (names built at run time are not checked)
const { readdirSync, statSync } = await import('node:fs');
const files = dir => readdirSync(dir).flatMap(n => statSync(dir + '/' + n).isDirectory() ? files(dir + '/' + n) : [dir + '/' + n]);
const pack = JSON.parse(readFileSync('lang/en.json', 'utf8'));
for (const file of [...files('src'), 'index.html']) {
  for (const [, key] of readFileSync(file, 'utf8').matchAll(/(?:\bt\(|data-t=|ctx\.(?:tutorial|objective|status|say|caption|location|toast)\()['"]([a-z][a-z0-9_]*[a-z0-9])['"]/g))
    if (!(key in pack)) throw new Error(file + ': missing string ' + key);
}
console.log('all string keys found');
