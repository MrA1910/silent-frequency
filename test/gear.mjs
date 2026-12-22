// node test/gear.mjs : the BCT and the UV torch per area (systems/gear.js). Two cases the project owner asked for:
//  1. RESET: after Chapter 2 (BCT dead, torch in hand), starting or continuing Chapter 1, New Game or the title backdrop gives back
//     ripples, compass, the normal BCT and a plain on/off torch.
//  2. RESTORE: loading the 'chamber' or 'maze_mid' checkpoint gives the torch and the dead BCT, though the torch was picked up in the lift.
import assert from 'node:assert/strict';
import { makeGear, nextMode, AREA_GEAR } from '../src/systems/gear.js';
import { AREA_OF, AREA_OF_2, areaOf } from '../src/systems/checkpoint.js';

function rig() {
  const log = { status: [], timers: [] };
  const player = { hasUV: false, uv: false }, ripples = { enabled: true }, compass = { locked: false, target: 'x', set(t) { this.target = this.locked ? null : t; } };
  const gear = makeGear({ player, ripples, compass, status: k => log.status.push(k), later: (s, fn) => log.timers.push(fn) });
  return { player, ripples, compass, gear, log, normal: () => assert.deepEqual([player.hasUV, player.uv, ripples.enabled, compass.locked], [false, false, true, false]) };
}

// F: Chapter 1 is on/off; with the torch it is off -> white -> UV -> off
assert.equal(nextMode('white', false), 'off'); assert.equal(nextMode('off', false), 'white');
assert.deepEqual(['off', 'white', 'uv'].map(m => nextMode(m, true)), ['white', 'uv', 'off']);

{ // the lift: the torch is picked up, the BCT dies when the doors open, the maze keeps both
  const r = rig();
  r.gear.enter('lift'); r.normal();
  r.gear.set({ uv: true }); assert.equal(r.player.hasUV, true); assert.equal(r.ripples.enabled, true, 'the BCT still works in the lift');
  r.gear.set({ bctOff: true });
  assert.equal(r.ripples.enabled, false); assert.equal(r.compass.locked, true); assert.equal(r.log.status.at(-1), 'bct_nores', 'the red message first');
  r.log.timers.forEach(f => f()); assert.equal(r.log.status.at(-1), 'bct_offline', 'then dead');
  r.compass.set('somewhere'); assert.equal(r.compass.target, null, 'the compass stays off');
  r.gear.enter('maze'); assert.equal(r.player.hasUV && r.ripples.enabled === false, true);
  assert.equal(r.log.status.at(-1), 'bct_offline');
}

{ // 1. RESET: every other area, after the maze
  for (const next of ['prologue', 'sl1', 'security', 'vent', 'exit', 'blank', 'lift', 'testroom']) {
    const r = rig(); r.gear.enter('maze'); r.player.uv = true;   // the torch was on UV when she quit
    r.gear.enter(next); r.normal();
    assert.equal(r.compass.target === null, true);
    r.compass.set('door'); assert.equal(r.compass.target, 'door', next + ': the compass works again');
    assert.equal(r.log.status.at(-1), 'bct_listening', next + ': the normal BCT is back');
    assert.equal(nextMode(r.player.uv ? 'uv' : 'white', r.player.hasUV), 'off', next + ': F is plain on/off');
  }
}

{ // 2. RESTORE: a checkpoint of Chapter 2 starts in the right area, and that area gives the gear (no pickup needed)
  for (const id of ['chamber', 'maze_mid']) {
    const area = areaOf(2)[id];
    assert.equal(area, 'maze', id + ' loads the maze');
    const r = rig(); r.gear.enter('prologue');   // a fresh page: nothing picked up
    r.gear.enter(area);
    assert.equal(r.player.hasUV, true, id + ': the UV torch'); assert.equal(r.ripples.enabled, false, id + ': no ripples'); assert.equal(r.compass.locked, true, id + ': no compass');
    assert.equal(r.log.status.at(-1), 'bct_offline', id + ': dead BCT, no red message again');
  }
  // the lift checkpoint is saved right after the torch pickup; it does not hand the torch out
  const r = rig(); r.gear.enter(areaOf(2).lift); assert.equal(r.player.hasUV, false, 'the lift gives the torch only when it is taken');
}

assert.ok(Object.keys(AREA_GEAR).every(a => Object.values(AREA_OF_2).includes(a) || a === 'maze'), 'gear areas are Chapter 2 areas');
assert.ok(Object.values(AREA_OF).every(a => !AREA_GEAR[a]), 'no Chapter 1 area gives the torch or kills the BCT');
console.log('gear ok');
