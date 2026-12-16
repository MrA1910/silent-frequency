// node test/systems.mjs — checks the drag and vibration logic
import assert from 'node:assert';
import { readdirSync, readFileSync } from 'node:fs';
import { makeSlider, makeJerk, makeWheel } from '../src/systems/drag.js';
import { VibrationBus } from '../src/systems/vibration.js';
const run = (d, sec, held) => { for (let i = 0; i < sec * 60; i++) d.update(1 / 60, held); };

let opened = 0;
const lid = makeSlider({ pixels: 350, falls: 0.35, onDone: () => opened++ });
lid.move(0, -70); run(lid, 0.3, true); assert(lid.value > 0.15);
run(lid, 0.6, false); assert(lid.value > 0.15, 'a touchpad lift does not drop the lid');
run(lid, 2, false); assert(lid.value < 0.01, 'barely opened lid falls shut');
lid.move(0, -9999); run(lid, 0.1, true); assert(lid.value < 0.3, 'weight limits speed');
run(lid, 2, true); assert(lid.value === 1 && opened === 1);

let pried = 0;
const bar = makeJerk({ count: 3, onDone: () => pried++ });
for (let i = 0; i < 300; i++) { if (i % 30 === 0) bar.move(0, 6); bar.update(1 / 60); }
assert(bar.count === 0, 'a twitch now and then never counts');
for (let i = 0; i < 120; i++) { if (i % 3 === 0) bar.move(0, 4); bar.update(1 / 60); }
assert(bar.count >= 1, 'a slow touchpad pull counts');
bar.reset();
for (let i = 0; i < 3; i++) { bar.move(0, 120); run(bar, 1); }
assert(bar.done && pried === 1, `count ${bar.count} pried ${pried} done ${bar.done}`);
bar.reset(); for (let i = 0; i < 200; i++) { bar.auto(1 / 60); bar.update(1 / 60); }
assert(bar.done, 'hold-E option finishes');

// Every drag action at touchpad speed: 50-60 px/s strokes with a finger lift between them. In Hold mode the lift releases
// the button (clickpad). Settings are read from the game source, so a new makeSlider / makeJerk is checked automatically.
// axis: [dx, dy] of every stroke, or a function of time (circles, up-and-down).
const circle = t => [Math.cos(t * 4), Math.sin(t * 4)], upDown = t => [0, t % 1.7 < 0.85 ? 1 : -1];
function stroke(d, axis, speed, pull, release) {
  let t = 0, px = 0;
  for (; !d.done && t < 60; t += 1 / 60) {
    const on = t % (pull + 0.4) < pull, [ax, ay] = typeof axis === 'function' ? axis(t) : axis;
    if (on && (px += speed / 60) >= 2) { px -= 2; d.move(ax * 2, ay * 2); }
    d.update(1 / 60, on || !release);
  }
  return d.done ? t : Infinity;
}
const drags = [['makeSlider defaults', makeSlider, {}], ['makeJerk defaults', makeJerk, {}], ['makeWheel defaults', makeWheel, {}]];
const factory = { Slider: makeSlider, Jerk: makeJerk, Wheel: makeWheel };
const world = new URL('../src/world/', import.meta.url);
for (const file of readdirSync(world)) {
  for (const m of readFileSync(new URL(file, world), 'utf8').matchAll(/make(Slider|Jerk|Wheel)\(\{(.*?)(?:onChange|onJerk|onDone)/gs)) {
    drags.push([file + ' ' + m[2].replace(/\s+/g, ' ').trim(), factory[m[1]], Function('return {' + m[2] + '}')()]);
  }
}
assert(drags.length >= 9, 'found the drag actions in src/world');
const slow = [];
for (const [name, make, cfg] of drags) {
  for (const release of [false, true]) for (const speed of [50, 60]) for (const pull of [0.45, 0.75]) {
    for (const axis of make === makeWheel ? [circle, upDown] : [make === makeJerk ? [0, 1] : cfg.axis ?? [0, -1]]) {
      const t = stroke(make(cfg), axis, speed, pull, release);
      if (!(t < 25)) slow.push(`${name} | ${axis.name || 'straight'} ${release ? 'hold' : 'click'} ${speed} px/s, ${pull} s strokes: ${t === Infinity ? 'never' : t.toFixed(0) + ' s'}`);
    }
  }
}
assert(!slow.length, 'drags a touchpad player cannot finish:\n' + slow.join('\n'));
const door = drags.find(d => d[0].startsWith('shed.js') && d[1] === makeJerk);
for (const speed of [50, 60]) {
  const t = stroke(makeJerk(door[2]), [0, 1], speed, 0.75, false);
  assert(t > 2.5 && t < 4.5, `shed door at ${speed} px/s took ${t.toFixed(1)} s`);
}

const stuck = makeWheel(); stuck.limit = 0.4;
stuck.move(0, 9999); run(stuck, 5, true); assert(Math.abs(stuck.value - 0.4) < 0.01 && !stuck.done, 'a stuck valve stops at its limit');
stuck.limit = 1; stuck.move(0, 9999); run(stuck, 0.5, true); assert(!stuck.done, 'weight limits how fast a valve turns');
run(stuck, 3, true); assert(stuck.done, 'after the kick it opens');
const bus = new VibrationBus(); const got = [];
const off = bus.subscribe(e => got.push(e.strength)); bus.emit({ strength: 3 }); off(); bus.emit({ strength: 8 });
assert.deepStrictEqual(got, [3]);
const van = makeSlider({ pixels: 160, onDone: () => opened++ });
for (let i = 0; i < 90; i++) { van.move(0, -2); van.update(1 / 60, true); } run(van, 1, true);
assert(van.done, 'small slow steps open it');
const skipped = makeSlider({ onDone: () => opened++ }); skipped.finish(); skipped.finish();
assert(skipped.done && opened === 3, 'finish() completes once');
console.log('systems ok');
