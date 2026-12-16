// Maya's phone: a dark messaging app. E or a click shows the next message, then puts the phone away.
import { t } from '../i18n.js';
import { drawCall, drawTear } from './videoCall.js';

const LINE_SEC = 4.8, LINES = 6;

// [sender, text key, time stamp key]
const CHAT = [
  ['julian', 'msg_1', 'stamp_1'], ['julian', 'msg_2'], ['julian', 'msg_3'], ['julian', 'msg_4', 'stamp_4'],
  ['julian', 'msg_5', 'stamp_5'], ['julian', 'msg_6'], ['maya', 'msg_7'], ['maya', 'msg_8'], ['maya', 'msg_9'],
];

export class Phone {
  constructor(el) {
    this.el = el; this.log = el.querySelector('.ph-log'); this.hint = el.querySelector('.ph-hint');
    this.count = 0; this.done = null;
    this.canvas = el.querySelector('.ph-video'); this.g = this.canvas.getContext('2d');
    this.call = null;
  }
  get isOpen() { return !this.el.classList.contains('hidden'); }
  open(done) {
    this.done = done; this.count = 0; this.log.textContent = '';
    this.el.classList.remove('hidden');
    this.next();
  }
  close() { this.done = null; this.call = null; this.el.classList.add('hidden'); this.el.classList.remove('video'); }

  // Julian's last call. onLine(key|null, shake) shows the signed caption; done() when the picture is gone.
  video(onLine, done) {
    this.call = { line: -1, t: 0, time: 0, frozen: null, onLine, done };
    this.el.classList.remove('hidden'); this.el.classList.add('video');
    this.hint.dataset.t = 'video_hint'; this.hint.textContent = t('video_hint');
    this.nextLine();
  }
  nextLine() {
    const c = this.call;
    c.line++; c.t = 0;
    if (c.line < LINES) c.onLine('video_' + (c.line + 1), 2 + c.line * 0.5);
  }
  update(dt) {
    const c = this.call;
    if (!c) return;
    c.t += dt;
    if (c.line < LINES) {
      c.time += dt;
      drawCall(this.g, c.time, c.line);
      if (c.t >= LINE_SEC) this.nextLine();
      return;
    }
    // after the last line: the picture freezes (1.2 s), tears into static (2 s), then a short silence
    if (!c.frozen) {
      c.frozen = document.createElement('canvas'); c.frozen.width = this.canvas.width; c.frozen.height = this.canvas.height;
      drawCall(this.g, c.time, LINES); c.frozen.getContext('2d').drawImage(this.canvas, 0, 0);
    }
    if (c.t > 1.2) {
      c.onLine(null);
      this.hint.dataset.t = 'video_ended'; this.hint.textContent = t('video_ended');
      drawTear(this.g, c.frozen, Math.min(1, (c.t - 1.2) / 2), c.t);
    }
    if (c.t > 4.5) { const done = c.done; this.close(); done(); }
  }
  next() {
    if (this.call) { if (this.call.line < LINES) this.nextLine(); return; }
    if (this.count >= CHAT.length) { const done = this.done; this.close(); done?.(); return; }
    const [who, key, stamp] = CHAT[this.count++];
    const add = (cls, k) => {   // data-t lets a language change re-translate the chat
      const d = document.createElement('div'); d.className = cls; d.dataset.t = k; d.textContent = t(k); this.log.append(d);
    };
    this.log.querySelector('.ph-status')?.remove();
    if (stamp) add('ph-stamp', stamp);
    add('ph-msg ' + who, key);
    if (who === 'maya') add('ph-status', 'ph_delivered');
    this.hint.dataset.t = this.count < CHAT.length ? 'ph_next' : 'ph_close';
    this.hint.textContent = t(this.hint.dataset.t);
    this.log.scrollTop = this.log.scrollHeight;
  }
}
