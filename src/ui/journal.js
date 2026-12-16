// Journal (Q): tab "Kept" (what Maya carries) and tab "Found" (everything looked at, with a short note). A / D switch tabs.
import { t } from '../i18n.js';
import { url } from '../assets.js';

const PORTRAIT = { badge: 'julian_badge', photo: 'mom_portrait' };

export class Journal {
  constructor(el, ctx) { this.el = el; this.ctx = ctx; this.tab = 'kept'; }
  get isOpen() { return !this.el.classList.contains('hidden'); }
  toggle(open = !this.isOpen) { this.el.classList.toggle('hidden', !open); if (open) this.render(); }
  key(code) {
    if (code === 'KeyQ' || code === 'KeyE') return this.toggle(false);
    const body = this.el.querySelector('.body');
    if (code === 'KeyW' || code === 'ArrowUp') body.scrollTop -= 60;
    if (code === 'KeyS' || code === 'ArrowDown') body.scrollTop += 60;
    const tab = { KeyA: 'kept', ArrowLeft: 'kept', KeyD: 'found', ArrowRight: 'found' }[code];
    if (tab) { this.tab = tab; this.render(); }
  }
  render() {
    this.el.querySelectorAll('.tabs span').forEach(s => s.classList.toggle('on', s.dataset.tab === this.tab));
    const body = this.el.querySelector('.body');
    body.textContent = '';
    const list = [...(this.tab === 'kept' ? this.ctx.inventory : this.ctx.found)];
    list.sort((a, b) => (b === 'code') - (a === 'code'));   // the door code first: it is what gets looked up in a hurry
    const row = (tag, text) => { const d = document.createElement(tag); d.textContent = text; body.append(d); };
    if (this.ctx.objectiveKey) { row('b', t('obj_label')); row('div', t(this.ctx.objectiveKey)); }
    if (!list.length) row('div', t('journal_empty'));
    for (const id of list) {
      row('b', '• ' + t('item_' + id));
      if (PORTRAIT[id]) {
        const face = new Image(); face.src = url(PORTRAIT[id]); face.className = 'portrait'; face.alt = '';
        body.append(face);
      }
      if (this.tab === 'found') row('div', t('found_' + id));
    }
  }
}
