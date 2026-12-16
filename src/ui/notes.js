// A paper note shown over the world. E or Q closes it (keys are handled in main.js).
import { t } from '../i18n.js';

const el = document.getElementById('note'), body = el.querySelector('.body'), title = el.querySelector('.t');
let done = null;

export const noteOpen = () => !el.classList.contains('hidden');
export function openNote(key, onClose, titleKey = 'note_title') {
  title.dataset.t = titleKey; title.textContent = t(titleKey);
  body.dataset.t = key; body.textContent = t(key);
  done = onClose; el.classList.remove('hidden');
}
export function closeNote(finished = true) {
  const fn = done; done = null; el.classList.add('hidden');
  if (finished) fn?.();
}
