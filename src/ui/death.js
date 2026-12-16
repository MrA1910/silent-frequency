// "Signal lost": a hard cut to black, then the text and a click to retry. main.js loads the checkpoint in onRetry.
// The jump scare itself is 3D and plays before this, in the area that owns the creature (ctx.scare).
import { settings } from '../settings.js';

const el = document.getElementById('death'), txt = el.querySelector('.txt');
let retry = null, timer = 0;

export const isDead = () => !el.classList.contains('hidden');

export function showDeath(onRetry) {
  if (isDead()) return;
  retry = onRetry;
  el.classList.toggle('no-gore', settings.reduceGore);
  txt.classList.remove('show'); el.classList.remove('hidden');
  timer = setTimeout(() => txt.classList.add('show'), 900);
}

el.addEventListener('mousedown', () => close());
addEventListener('mousedown', () => close());   // with the pointer locked, clicks do not reach #death
function close() {
  if (!isDead() || !txt.classList.contains('show')) return;
  clearTimeout(timer);
  el.classList.add('hidden');
  const fn = retry; retry = null; fn?.();
}
