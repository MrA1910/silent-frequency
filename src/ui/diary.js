// Julian's video diary (step 18): a few still pictures through the bad-webcam look of videoCall.js, each with a large caption.
// It never moves on by itself. Space, E, Enter or a click shows the next entry, but not before LOCK seconds (so mashing cannot skip a caption).
// The last entry ends in static (drawTear). Q closes it early. entries: [{ picture, picture2?, text }], picture2 is used with "Reduce gore".
import { t } from '../i18n.js';
import { settings } from '../settings.js';
import { drawCall, drawTear } from './videoCall.js';

export const LOCK = 1.5, TEAR = 0.9;   // seconds before next() works; the closing static

export class Diary {
  constructor(el) {
    this.el = el; this.cap = el.querySelector('.cap'); this.count = el.querySelector('.count'); this.hint = el.querySelector('.hint'); this.head = el.querySelector('.head');
    this.g = el.querySelector('canvas').getContext('2d'); this.entries = null; this.state = 'idle'; this.i = 0; this.t = 0; this.time = 0; this.done = null;
  }
  get isOpen() { return !this.el.classList.contains('hidden'); }
  get ready() { return this.state === 'run' && this.t >= LOCK; }
  play(entries, done) {
    this.entries = entries; this.done = done; this.time = 0;
    this.el.classList.remove('hidden'); this.head.textContent = t('diary_head');
    this.show(0);
  }
  show(i) {
    this.i = i; this.t = 0; this.state = 'run'; this.g.shown = 0;
    const e = this.entries[i];
    this.cap.dataset.t = e.text; this.cap.textContent = t(e.text);
    this.count.textContent = (i + 1) + ' / ' + this.entries.length;
    this.hint.dataset.t = i + 1 < this.entries.length ? 'diary_next' : 'diary_last'; this.hint.textContent = t(this.hint.dataset.t);
    this.el.classList.remove('ready');
  }
  next() {
    if (!this.ready) return false;
    if (this.i + 1 < this.entries.length) this.show(this.i + 1);
    else { this.state = 'tear'; this.t = 0; this.frozen = document.createElement('canvas'); this.frozen.width = this.g.canvas.width; this.frozen.height = this.g.canvas.height; this.frozen.getContext('2d').drawImage(this.g.canvas, 0, 0); this.el.classList.remove('ready'); }
    return true;
  }
  update(dt) {
    if (!this.isOpen) return;
    this.time += dt; this.t += dt;
    if (this.state === 'run') {
      const e = this.entries[this.i];
      drawCall(this.g, this.time, 1, settings.reduceGore && e.picture2 ? e.picture2 : e.picture);
      this.el.classList.toggle('ready', this.t >= LOCK);
    } else if (this.state === 'tear') {
      drawTear(this.g, this.frozen, Math.min(1, this.t / TEAR), this.time);
      if (this.t >= TEAR) this.finish(true);
    }
  }
  close() { this.finish(false); }   // Q: leave early
  cancel() { this.state = 'idle'; this.done = null; this.el.classList.add('hidden'); }   // the game moved on (title, new area): no callback
  finish(completed) {
    const d = this.done; this.cancel();
    d?.(completed);
  }
}
