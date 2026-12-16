// Lip-read captions: revealed letter by letter, only while the player zooms on the speaker.
// Pure logic first (tested by test/subtitles.mjs); showLip() is the only part that touches the page.

// Whole letters, so Thai and Lao marks stay with their consonant.
export const graphemes = (text, lang) => [...new Intl.Segmenter(lang, { granularity: 'grapheme' }).segment(text)].map(s => s.segment);

// One readable line. It can be fully read in 65% of the time the lips move, so a late zoom is still enough.
export function makeLipLine(key, from, to) {
  return {
    key, from, to, progress: 0,
    read(dt) { this.progress = Math.min(1, this.progress + dt / ((this.to - this.from) * 0.65)); },
  };
}

// Revealed start of the text, and the rest as "_" (spaces stay; the zero-width space lets long rows wrap).
export function revealParts(text, lang, progress) {
  const g = graphemes(text, lang), n = Math.floor(g.length * progress + 1e-6);
  return { shown: g.slice(0, n).join(''), hidden: g.slice(n).map(x => (/\s/.test(x) ? ' ' : '_​')).join('') };
}

export function showLip(label, text, lang, progress) {
  const box = document.getElementById('subs');
  const line = box.querySelector('.line'), { shown, hidden } = revealParts(text, lang, progress);
  delete line.dataset.t;   // or a language change would put a whole string back
  box.classList.remove('hidden');
  document.getElementById('hands').classList.add('hidden');
  box.querySelector('.speaker').textContent = label;
  const rest = document.createElement('span'); rest.className = 'hidden-txt'; rest.textContent = hidden;
  line.replaceChildren(shown, rest);
}
