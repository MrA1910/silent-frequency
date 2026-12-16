// The blast-door keypad (#keypad). Number keys, or move the mouse to light a key and click: the pointer stays
// locked, so there is no cursor to lose and nothing to aim at precisely. The chase goes on behind it.
import { t } from '../i18n.js';
import { settings } from '../settings.js';

const CODE = '8791';
const ROWS = [['1', '2', '3'], ['4', '5', '6'], ['7', '8', '9'], ['back', '0', 'enter'], ['away']];
const FACE = { back: '⌫', enter: '⏎' };
const STEP = 45;   // mouse movement per key, in pixels
const IDLE = 12;

export function makeKeypad(ctx) {
  const el = document.getElementById('keypad'), display = el.querySelector('.display'), msg = el.querySelector('.msg');
  const lamp = el.querySelector('.jewel'), lampText = el.querySelector('.state'), grid = el.querySelector('.keys');
  let typed = '', wrong = 0, idle = 0, flash = 0, row = 1, col = 1, ax = 0, ay = 0, hooks = null, shown = '';

  const buttons = ROWS.map((keys, r) => keys.map((key, c) => {
    const b = document.createElement('div');
    b.className = 'k' + (key === 'away' ? ' wide' : '');
    if (key === 'away') b.dataset.t = 'keypad_away'; else b.textContent = FACE[key] || key;
    b.onmousemove = () => { if (!document.pointerLockElement) select(r, c); };
    grid.append(b);
    return b;
  }));
  function select(r, c) {
    buttons[row][col].classList.remove('sel');
    row = Math.max(0, Math.min(ROWS.length - 1, r)); col = Math.max(0, Math.min(ROWS[row].length - 1, c));
    buttons[row][col].classList.add('sel');
  }
  const open = () => !el.classList.contains('hidden');

  function paint() {
    const locked = hooks.locked();
    lamp.classList.toggle('green', !locked);
    lampText.textContent = t(locked ? 'keypad_locked' : 'keypad_ready');
    display.textContent = typed.padEnd(4, '_');
    display.classList.toggle('wrong', flash > 0);
    const warn = hooks.warn();
    const key = warn ? 'keypad_warn' : locked ? 'keypad_jammed' : wrong >= 3 ? 'keypad_hint' : idle > IDLE ? 'keypad_idle' : '';
    if (key !== shown) shown = key;
    msg.textContent = key ? t(key) : '';
    msg.classList.toggle('pulse', key === 'keypad_warn' || key === 'keypad_hint' || key === 'keypad_idle');
    msg.classList.toggle('danger', warn);
  }

  function press(key) {
    idle = 0;
    buttons.flat().forEach(b => b.classList.remove('down'));
    const [r, c] = [ROWS.findIndex(x => x.includes(key)), ROWS.find(x => x.includes(key)).indexOf(key)];
    buttons[r][c].classList.add('down'); setTimeout(() => buttons[r][c].classList.remove('down'), 120);
    if (key === 'away') return api.close();
    if (hooks.locked() || hooks.dead()) return;   // jammed: nothing registers, and it costs no attempt
    if (key === 'back') typed = typed.slice(0, -1);
    else if (key === 'enter') {
      if (typed.length < 4) return;
      if (typed === CODE) { const done = hooks.onRight; api.close(); return done(); }
      typed = ''; wrong++; flash = 0.7;
      el.classList.remove('shake'); void el.offsetWidth; el.classList.add('shake');
    } else if (typed.length < 4) { typed += key; flash = 0; }
    paint();
  }

  const api = {
    get isOpen() { return open(); },
    get wrong() { return wrong; },
    // hooks = {locked(), dead(), warn(), onRight()}
    open(h) {
      hooks = h; idle = 0; flash = 0; ax = ay = 0;
      el.classList.remove('hidden', 'shake');
      ctx.player.frozen = true; ctx.tutorial(null);
      select(1, 1); paint();
    },
    close() {
      if (!open()) return;
      el.classList.add('hidden');
      ctx.player.frozen = false;
    },
    reset() { api.close(); typed = ''; wrong = 0; },
    // true when the key was the keypad's
    key(code) {
      const digit = /^(?:Digit|Numpad)([0-9])$/.exec(code);
      if (digit) press(digit[1]);
      else if (code === 'Backspace') press('back');
      else if (code === 'Enter' || code === 'NumpadEnter') press('enter');
      else if (code === 'KeyE') press('away');
      else if (code.startsWith('Arrow')) select(row + (code === 'ArrowDown') - (code === 'ArrowUp'), col + (code === 'ArrowRight') - (code === 'ArrowLeft'));
      else return false;
      return true;
    },
    move(dx, dy) {
      ax += dx * settings.sens; ay += dy * settings.sens;
      const sx = Math.trunc(ax / STEP), sy = Math.trunc(ay / STEP);
      if (!sx && !sy) return;
      if (sx) ax = 0;
      if (sy) ay = 0;
      idle = 0; select(row + sy, col + sx);
    },
    click() { press(ROWS[row][col]); },
    update(dt) {
      if (!open()) return;
      idle += dt; flash = Math.max(0, flash - dt);
      paint();
    },
  };
  return api;
}
