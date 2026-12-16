// node test/systems.mjs — checks the drag and vibration logic
import assert from 'node:assert';
import { makeSlider, makeJerk } from '../src/systems/drag.js';
import { VibrationBus } from '../src/systems/vibration.js';
const run = (d, sec, held) => { for (let i = 0; i < sec * 60; i++) d.update(1 / 60, held); };

let opened = 0;
const lid = makeSlider({ pixels: 350, falls: 0.35, onDone: () => opened++ });
lid.move(0, -70); run(lid, 0.3, true); assert(lid.value > 0.15);
run(lid, 1, false); assert(lid.value < 0.01, 'barely opened lid falls shut');
lid.move(0, -9999); run(lid, 0.1, true); assert(lid.value < 0.3, 'weight limits speed');
run(lid, 2, true); assert(lid.value === 1 && opened === 1);

let pried = 0;
const bar = makeJerk({ count: 3, onDone: () => pried++ });
for (let i = 0; i < 300; i++) { if (i % 30 === 0) bar.move(0, 6); bar.update(1 / 60); }
assert(bar.count === 0, 'a twitch now and then never counts');
for (let i = 0; i < 120; i++) { if (i % 3 === 0) bar.move(0, 4); bar.update(1 / 60); }
assert(bar.count >= 1, 'a slow touchpad pull counts');
bar.reset();
for (let i = 0; i < 3; i++) { bar.move(0, 120); run(bar, 0.5); }
assert(bar.done && pried === 1, `count ${bar.count} pried ${pried} done ${bar.done}`);
bar.reset(); for (let i = 0; i < 200; i++) { bar.auto(1 / 60); bar.update(1 / 60); }
assert(bar.done, 'hold-E option finishes');

// the shed door: slow touchpad strokes (0.75 s pull, 0.4 s lift) open it in about 3-4 s
for (const speed of [50, 60]) {
  const door = makeJerk({ count: 3, need: 22, fade: 1.5, cooldown: 1 });
  let t = 0;
  for (; !door.done && t < 30; t += 1 / 60) {
    if (t % 1.15 < 0.75 && Math.round(t * 60) % 2 === 0) door.move(0, speed / 30);
    door.update(1 / 60);
  }
  assert(t > 2.5 && t < 4.3, `shed door at ${speed} px/s took ${t.toFixed(1)} s`);
}

const bus = new VibrationBus(); const got = [];
const off = bus.subscribe(e => got.push(e.strength)); bus.emit({ strength: 3 }); off(); bus.emit({ strength: 8 });
assert.deepStrictEqual(got, [3]);
const van = makeSlider({ pixels: 160, onDone: () => opened++ });
for (let i = 0; i < 90; i++) { van.move(0, -2); van.update(1 / 60, true); } run(van, 1, true);
assert(van.done, 'small slow steps open it');
const skipped = makeSlider({ onDone: () => opened++ }); skipped.finish(); skipped.finish();
assert(skipped.done && opened === 3, 'finish() completes once');
console.log('systems ok');
