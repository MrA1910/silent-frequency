// A tip must never repeat what the prompt tag next to the crosshair already says (trunk, vent grate, door wheel...).
// redundant(tip, prompt): true when the tip text is the same as, or contained in, the prompt text (ignoring case, spacing and punctuation).
const norm = s => String(s || '').toLowerCase().replace(/[^\p{L}\p{N}]+/gu, ' ').trim();
export function redundant(tip, prompt) {
  const a = norm(tip), b = norm(prompt);
  return !!a && !!b && (a === b || b.includes(a));
}
// which lines of a tip (array of texts) are left once the ones the prompt already says are removed
export const keepLines = (lines, prompt) => lines.filter(l => !redundant(l, prompt));
