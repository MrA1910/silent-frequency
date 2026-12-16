import en from '../lang/en.json';
import th from '../lang/th.json';
import lo from '../lang/lo.json';
import { settings } from './settings.js';

const packs = { en, th, lo };

export function t(key, vars) {
  const p = packs[settings.lang] || en;
  let s = p[key] ?? en[key] ?? key;
  if (vars) for (const k in vars) s = s.split('{' + k + '}').join(vars[k]);
  return s;
}

export function applyLangToDOM() {
  document.querySelectorAll('[data-t]').forEach(el => { el.textContent = t(el.dataset.t); });
  document.documentElement.lang = settings.lang;
  document.body.dataset.lang = settings.lang;
  document.querySelectorAll('.lang-row button').forEach(b => b.classList.toggle('active', b.dataset.lang === settings.lang));
}
