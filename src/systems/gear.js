// What Maya carries and what her BCT can do, per area (no DOM, no three.js: test/gear.mjs plays it).
// Chapter 2 takes the BCT away (no ripples, no compass) and gives her Julian's UV torch. enter(name) is called by the core for EVERY area change,
// so any other area (Chapter 1, the title backdrop, a checkpoint restore) starts from the normal state and the torch/BCT can never leak.
export const NONE = Object.freeze({ uv: false, bctOff: false });
// Areas that always start with the torch and the dead BCT, even when entered from a checkpoint (the torch pickup is in the lift).
export const AREA_GEAR = { maze: { uv: true, bctOff: true }, camp: { uv: true, bctOff: true }, listeners: { uv: true, bctOff: true }, deep: { uv: true, bctOff: true }, forks: { uv: true, bctOff: true } };

// F with the UV torch: off -> white -> UV -> off. Without it: on / off (Chapter 1).
export const nextMode = (mode, hasUV) => hasUV ? { off: 'white', white: 'uv', uv: 'off' }[mode] : mode === 'off' ? 'white' : 'off';

// player {hasUV, uv}, ripples {enabled}, compass {locked, set}, status(key), later(sec, fn), view(state) for the DOM.
export function makeGear({ player, ripples, compass, status, later, view = () => {} }) {
  const state = { ...NONE };
  let dead = false;
  function apply(announce) {
    player.hasUV = state.uv; if (!state.uv) player.uv = false;
    ripples.enabled = !state.bctOff;
    compass.locked = state.bctOff; if (state.bctOff) compass.set(null);
    if (state.bctOff) {
      dead = true;
      status(announce ? 'bct_nores' : 'bct_offline');   // the red message first, then dead
      if (announce) later(5, () => state.bctOff && status('bct_offline'));
    } else if (dead) { dead = false; status('bct_listening'); }
    view(state);
  }
  return {
    state,
    enter(name) { Object.assign(state, NONE, AREA_GEAR[name]); apply(false); },
    set(p) { const was = state.bctOff; Object.assign(state, p); apply(!was && state.bctOff); },
  };
}
