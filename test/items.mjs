// node test/items.mjs : every keepable item can be looked at again from the journal, also after a reload + Continue.
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { makeCheckpoints, AREA_OF, AREA_OF_2, ITEM_AREA } from '../src/systems/checkpoint.js';

const read = f => readFileSync(new URL(`../src/${f}`, import.meta.url), 'utf8');
const FILES = { prologue: ['world/prologue.js', 'world/shed.js'], sl1: ['world/sublevel1.js'], pump: ['world/pumproom.js'], dorm: ['world/dorm.js'], workroom: ['world/workroom.js'], security: ['world/security.js'], camp: ['world/camp.js'] };
const en = JSON.parse(readFileSync(new URL('../lang/en.json', import.meta.url), 'utf8'));

// every item an area can hand out has an entry, and that area really registers its viewer
const all = Object.values(FILES).flat().map(read).join('\n');
const given = new Set([...all.matchAll(/inventory\.add\('(\w+)'\)/g)].map(m => m[1]));
for (const m of read('world/dorm.js').matchAll(/look\('(\w+)'/g)) given.add(m[1]);
for (const m of read('world/pumproom.js').matchAll(/look\('(\w+)'/g)) given.add(m[1]);
for (const m of read('world/sublevel1.js').matchAll(/look\('(\w+)'/g)) given.add(m[1]);
for (const m of read('world/security.js').matchAll(/\['(\w+)', \w+, [^\]]*'\w+_thought'/g)) given.add(m[1]);
for (const id of given) assert.ok(id in ITEM_AREA, `${id} is kept somewhere but has no entry in ITEM_AREA`);
for (const [id, area] of Object.entries(ITEM_AREA)) {
  assert.ok(FILES[area], `${id}: unknown area ${area}`);
  assert.ok(Object.values(AREA_OF).includes(area) || Object.values(AREA_OF_2).includes(area), `${id}: ${area} is not a checkpoint area`);
  const src = FILES[area].map(read).join('\n');
  assert.ok(new RegExp(`addViewer\\('${id}'|viewers\\.${id}\\b|\\['${id}', \\w+, `).test(src), `${id}: ${area} does not register a viewer`);
  assert.ok(en['item_' + id], `item_${id} string`);
}

// the second-look flag and the kept photo survive a reload + Continue
const store = new Map();
Object.defineProperty(globalThis, 'localStorage', { configurable: true, value: {
  getItem: k => store.get(k) ?? null, setItem: (k, v) => store.set(k, v), removeItem: k => store.delete(k) } });
const inv = new Set(['teamphoto', 'crowbar']), flags = new Set(['photo2']);
makeCheckpoints(inv, new Set(), new Set(), flags).save('workroom');
const inv2 = new Set(), flags2 = new Set();   // a fresh page
const again = makeCheckpoints(inv2, new Set(), new Set(), flags2);
assert.equal(again.load(), 'workroom');
assert.deepEqual([...inv2].sort(), ['crowbar', 'teamphoto']);
assert.ok(flags2.has('photo2'), 'the photo shows the figure after Continue');
for (const id of inv2) assert.ok(id in ITEM_AREA, `${id} can be opened from the journal after Continue`);
again.clear(); assert.equal(flags2.size, 1);   // clear() forgets the save, not the live flags (newGame clears those)
console.log('items ok', Object.keys(ITEM_AREA).length);

// an area built on demand for a journal item stays inert: hidden, never activated, never updated (checked in the browser too: no update, brain, checkpoint, vibration or collider change)
const main = readFileSync(new URL('../src/main.js', import.meta.url), 'utf8');
const onDemand = main.match(/ctx\.viewer = id => \{[\s\S]*?\n\};/)[0];
assert.ok(onDemand.includes('group.visible = false'), 'built hidden');
assert.ok(!/activate\(|onEnter|enter\(|\.update\(/.test(onDemand), 'on-demand build must not activate or run the area');
assert.deepEqual([...main.matchAll(/\b(\w+)\.update\(dt\)/g)].map(m => m[1]).filter(x => x === 'area' || x.startsWith('areas')), ['area'], 'only the current area is updated');
console.log('inert ok');
