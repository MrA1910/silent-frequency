// Journal (Q): tab "Kept" (what Maya carries) and tab "Found" (everything looked at, with a short note). A / D switch tabs.
import { t } from '../i18n.js';
import { url } from '../assets.js';
import { CARDS } from './cards.js';

const TABS = ['kept', 'found', 'howto'];

const PORTRAIT = { badge: 'julian_badge', photo: 'mom_portrait' };

export class Journal {
  constructor(el, ctx) { this.el = el; this.ctx = ctx; this.tab = 'kept'; this.sel = 0; this.selK = 0; this.el.querySelectorAll('.tabs span').forEach(s => { s.onclick = () => { this.tab = s.dataset.tab; this.render(); }; }); }
  keptList() { const l = [...this.ctx.inventory]; l.sort((a, b) => (b === 'code') - (a === 'code')); return l; }   // the door code first: it is what gets looked up in a hurry
  get viewable() { return this.keptList().filter(id => this.ctx.viewers[id]); }
  view(id) {   // the same inspect view; closing it brings the journal back
    const open = this.ctx.viewers[id];
    if (!open) return;
    this.toggle(false);
    open(() => { this.tab = 'kept'; this.toggle(true); });
  }
  get seenCards() { return CARDS.filter(c => this.ctx.cardsSeen.has(c.id)); }
  get isOpen() { return !this.el.classList.contains('hidden'); }
  toggle(open = !this.isOpen) { this.el.classList.toggle('hidden', !open); if (open) this.render(); }
  key(code) {
    if (code === 'KeyQ') return this.toggle(false);
    if (this.tab === 'howto') {   // W / S choose a card, E or Enter reads it again
      const n = this.seenCards.length;
      if (code === 'KeyE' || code === 'Enter') { if (n) this.ctx.cards.show(this.seenCards[this.sel].id, true); return; }
      if (n && (code === 'KeyW' || code === 'ArrowUp' || code === 'KeyS' || code === 'ArrowDown')) { this.sel = (this.sel + (code === 'KeyW' || code === 'ArrowUp' ? n - 1 : 1)) % n; return this.render(); }
    } else if (this.tab === 'kept' && this.viewable.length) {   // W / S choose an item, E or Enter looks at it again
      const v = this.viewable, n = v.length;
      if (code === 'KeyE' || code === 'Enter') return this.view(v[this.selK % n]);
      if (code === 'KeyW' || code === 'ArrowUp' || code === 'KeyS' || code === 'ArrowDown') { this.selK = (this.selK + (code === 'KeyW' || code === 'ArrowUp' ? n - 1 : 1)) % n; return this.render(); }
    } else if (code === 'KeyE') return this.toggle(false);
    const body = this.el.querySelector('.body');
    if (code === 'KeyW' || code === 'ArrowUp') body.scrollTop -= 60;
    if (code === 'KeyS' || code === 'ArrowDown') body.scrollTop += 60;
    const dir = { KeyA: -1, ArrowLeft: -1, KeyD: 1, ArrowRight: 1 }[code];
    if (dir) { this.tab = TABS[(TABS.indexOf(this.tab) + dir + TABS.length) % TABS.length]; this.render(); }
  }
  render() {
    this.el.querySelectorAll('.tabs span').forEach(s => s.classList.toggle('on', s.dataset.tab === this.tab));
    const body = this.el.querySelector('.body');
    body.textContent = '';
    const help = this.el.querySelector('.c'); help.dataset.t = this.tab === 'howto' ? 'journal_help_howto' : this.tab === 'kept' && this.viewable.length ? 'journal_help_kept' : 'journal_help'; help.textContent = t(help.dataset.t);
    const row = (tag, text) => { const d = document.createElement(tag); d.textContent = text; body.append(d); };
    if (this.ctx.objectiveKey) { row('b', t('obj_label')); row('div', t(this.ctx.objectiveKey)); }
    if (this.tab === 'howto') {
      const seen = this.seenCards; this.sel = Math.min(this.sel, Math.max(0, seen.length - 1));
      if (!seen.length) row('div', t('journal_empty'));
      seen.forEach((c, i) => {
        const d = document.createElement('div'); d.className = 'pick' + (i === this.sel ? ' sel' : ''); d.textContent = t(`card_${c.id}_title`);
        d.onclick = () => { this.sel = i; this.ctx.cards.show(c.id, true); }; body.append(d);
      });
      return;
    }
    const list = this.tab === 'kept' ? this.keptList() : [...this.ctx.found].sort((a, b) => (b === 'code') - (a === 'code'));
    const view = this.viewable; this.selK = Math.min(this.selK, Math.max(0, view.length - 1));
    if (!list.length) row('div', t('journal_empty'));
    for (const id of list) {
      row('b', '• ' + t('item_' + id));
      if (this.tab === 'kept' && this.ctx.viewers[id]) {   // can be looked at again
        const b = body.lastChild; b.className = 'pick' + (view[this.selK] === id ? ' sel' : ''); b.onclick = () => { this.selK = view.indexOf(id); this.view(id); };
      }
      if (PORTRAIT[id]) {
        const face = new Image(); face.src = url(PORTRAIT[id]); face.className = 'portrait'; face.alt = '';
        body.append(face);
      }
      if (this.tab === 'found') row('div', t('found_' + id));
    }
  }
}
