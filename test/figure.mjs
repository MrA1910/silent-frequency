// node test/figure.mjs — what the Shadow Figure hears, how it walks, and what a checkpoint restores
import assert from 'node:assert';
import { makeBrain } from '../src/entities/figureBrain.js';
import { makeCheckpoints } from '../src/systems/checkpoint.js';

const player = { x: 0, z: -12 };
const near = () => { const f = makeBrain(); f.start(0); f.update(0.01, player, false); f.x = 0; f.z = -20; return f; };
const heard = e => { const f = near(); f.hear(e, player); return f.state; };
const at = (z, strength, source) => ({ pos: { x: 0, z }, strength, source });
assert.equal(heard(at(-12, 1, 'world')), 'walk', 'drips are ignored');
assert.equal(heard(at(-12, 2, 'player')), 'walk', 'crouching in water is safe');
assert.equal(heard(at(-12, 6, 'player')), 'lunge', 'walking kills');
assert.equal(heard(at(-22, 9, 'throw')), 'check', 'a throw lures it');
assert.equal(heard(at(-13, 9, 'throw')), 'lunge', 'a throw at her feet kills');
assert.equal(heard(at(-40, 9, 'throw')), 'walk', 'out of range');

const events = (f, who, hidden, sec = 150) => {
  const got = [];
  for (let i = 0; i < sec * 60; i++) { const e = f.update(1 / 60, who, hidden); if (e) got.push(e); }
  return got;
};
const alcove = { x: 3.7, z: -15 };
const hide = makeBrain(); hide.start(4);
assert.deepStrictEqual(events(hide, alcove, true), ['gone'], 'hiding still: it listens and leaves');
const inPath = makeBrain(); inPath.start(4);
assert.deepStrictEqual(events(inPath, { x: 0, z: -18 }, false), ['caught'], 'standing still in its way');
const lured = near(); lured.hear({ pos: { x: 1, z: -26 }, strength: 9, source: 'throw' }, player);
assert.deepStrictEqual(events(lured, alcove, true), ['gone'], 'after a lure it carries on and leaves');

const inventory = new Set(), found = new Set(['photo']), cp = makeCheckpoints(inventory, found);
cp.save('sl1'); found.add('okafor'); found.add('memo'); inventory.add('memo');
assert.equal(cp.load(), 'sl1');
assert.deepStrictEqual([...found].sort(), ['memo', 'photo'], 'only kept items survive a death');
console.log('figure ok');

// the save survives closing the browser: a second makeCheckpoints is the reopened page
{
  const store = new Map();
  Object.defineProperty(globalThis, 'localStorage', { configurable: true, value: {
    getItem: k => store.get(k) ?? null, setItem: (k, v) => store.set(k, v), removeItem: k => store.delete(k) } });
  const first = makeCheckpoints(new Set(['crowbar']), new Set(['photo']));
  first.save('car'); assert.equal(first.canContinue, false);
  first.save('sl1');
  const kept = new Set(), found = new Set(), again = makeCheckpoints(kept, found);
  assert.ok(again.canContinue);
  kept.clear();   // the game empties it behind the title screen
  assert.equal(again.load(), 'sl1');
  assert.deepEqual([...kept], ['crowbar']);
  assert.deepEqual([...found].sort(), ['crowbar', 'photo']);
  again.clear(); assert.equal(makeCheckpoints(new Set(), new Set()).canContinue, false);
  for (const k of store.keys()) store.delete(k);
  store.set('silent_frequency_save_v1', '{broken'); assert.equal(makeCheckpoints(new Set(), new Set()).canContinue, false);
  delete globalThis.localStorage;
  assert.doesNotThrow(() => makeCheckpoints(new Set(), new Set()).save('sl1'));   // no storage at all
  console.log('save ok');
}
