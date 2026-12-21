// The Security Wing loop: safe room -> watch -> lure -> run -> code -> wheel -> door. No DOM, no Three.js: test/lure.mjs plays it.
// The Wailer's body is wailerBrain.js; this decides where it goes. chase.js draws the events.
import { W, DOOR_FRONT, DOOR_IN, ROAM } from './wailerBrain.js';

export const L = {
  first: 11,   // seconds after the first button before he comes back (it teaches the loop)
  retry: 9,    // and after every later one
  bang: 5,     // how long he bangs on the shut door before he wanders off
  beat: 1.1,   // seconds between two bangs
  away: 2.5,   // standing outside the room this long while he is idle makes him hunt her again
};
// at = where he stands to smash it (inside the hall, far from the room door and from the keypad). mount = the speaker on the wall.
export const SPEAKERS = [
  { id: 'west', at: { x: -7.3, z: 6.6 }, mount: [-8.93, 2.5, 7.0], ry: Math.PI / 2 },
  { id: 'east', at: { x: 7.6, z: 3.0 }, mount: [8.93, 2.5, 3.0], ry: -Math.PI / 2 },
  { id: 'store', at: { x: 5.3, z: 6.5 }, mount: [5.5, 2.5, 7.93], ry: Math.PI },
];
// the fourth way, once all three are gone: a fire-alarm bell. It can be used again and again.
export const ALARM = { id: 'alarm', at: { x: -3.2, z: 6.2 }, mount: [-3.2, 2.9, 7.93], ry: Math.PI };
export const ALL = [...SPEAKERS, ALARM];

export function makeLoop(brain) {
  const s = {
    phase: 'hunt',   // hunt (he comes for her) | bang | roam | watch | lure | done
    used: new Set(), pressed: null, count: 0, total: 0, tries: 0, code: false, wheel: 0, back: false,
    bangT: 0, beatT: 0, idleOut: 0, watchT: 0,
    get alarmOpen() { return SPEAKERS.every(x => s.used.has(x.id)); },
    available(id) { return !!ALL.find(x => x.id === id) && (id === 'alarm' ? s.alarmOpen : !s.used.has(id)); },
    // a button was pressed: he goes to that speaker, blasts it, and searches there until the countdown ends
    press(id) {
      if (s.phase === 'lure' || s.phase === 'done' || !s.available(id)) return false;
      const sp = ALL.find(x => x.id === id);
      s.phase = 'lure'; s.pressed = sp; s.back = false;
      s.total = s.count = s.tries++ ? L.retry : L.first;
      if (id !== 'alarm') s.used.add(id);
      brain.goto(sp.at.x, sp.at.z, 'lure');
      return true;
    },
    clear() { Object.assign(s, { phase: 'hunt', used: new Set(), pressed: null, count: 0, total: 0, tries: 0, code: false, wheel: 0, back: false, bangT: 0, beatT: 0, idleOut: 0, watchT: 0 }); },
    // after a reload at the checkpoint: he stands at his post, she is in the room
    restore({ used = [], code = false } = {}) {
      s.phase = 'watch'; s.used = new Set(used); s.code = code; s.wheel = 0; s.back = false; s.pressed = null; s.tries = used.length;
      brain.park(ROAM.x, ROAM.z);
    },
    // env = {inRoom, shut, working (keypad open or wheel turning), player: {x, y, z}}. Returns a list of events.
    update(dt, env) {
      const ev = [];
      brain.doorShut = env.shut; brain.safe = env.shut && env.inRoom;
      const sdt = env.working ? dt * W.atKeypad : dt;   // typing and turning give her extra time
      if (s.phase === 'hunt') {
        if (env.inRoom && env.shut) { if (brain.mode !== 'go') brain.goto(DOOR_FRONT.x, DOOR_FRONT.z, 'go'); }   // the door holds: he goes to bang on it
        else {
          if (brain.mode === 'go') brain.hunt();
          // the door is open: he comes in through it, not through the wall
          if (env.inRoom && !brain.aim && brain.x > DOOR_IN.x + 0.35) { brain.aim = { x: DOOR_IN.x, z: DOOR_IN.z }; brain.arrived = false; }
          if (!env.inRoom && brain.aim) brain.aim = null;
        }
      }
      const e = brain.update(sdt, env.player);
      if (e) ev.push({ type: 'brain', e });
      if (e === 'arrived') {
        if (s.phase === 'hunt') { s.phase = 'bang'; s.bangT = 0; s.beatT = 0.2; s.back = false; ev.push({ type: 'knock' }); }
        else if (s.phase === 'roam') { s.phase = 'watch'; s.watchT = 0; s.idleOut = 0; ev.push({ type: 'safe' }); }
      }
      if (s.phase === 'bang') {
        s.bangT += dt;
        if ((s.beatT -= dt) <= 0) { s.beatT = L.beat; ev.push({ type: 'bang' }); }
        if (s.bangT >= L.bang) { s.phase = 'roam'; brain.goto(ROAM.x, ROAM.z, 'go'); ev.push({ type: 'leave' }); }
      } else if (s.phase === 'roam' || s.phase === 'watch') {
        if (s.phase === 'watch') s.watchT += dt;
        s.idleOut = env.inRoom ? 0 : s.idleOut + dt;
        if (s.idleOut > L.away) { s.phase = 'hunt'; s.idleOut = 0; brain.hunt(); ev.push({ type: 'spotted' }); }
      } else if (s.phase === 'lure') {
        if (e === 'blast') ev.push({ type: 'smash', id: s.pressed.id });
        if ((s.count -= sdt) <= 0) {   // the countdown is over: he turns toward her
          s.count = 0; s.phase = 'hunt'; s.back = !(env.inRoom && env.shut); brain.hunt();
          ev.push({ type: 'back', safe: !s.back });
        }
      }
      if (s.code && s.wheel >= 1 && s.phase !== 'done') { s.phase = 'done'; brain.stop(); ev.push({ type: 'done' }); }
      return ev;
    },
  };
  return s;
}
