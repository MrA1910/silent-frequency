// node test/chapters.mjs (after npm run build): the chapter split is in place and the core does not carry a chapter.
import assert from 'node:assert';
import { readFileSync, statSync } from 'node:fs';
const dist = f => new URL('../dist/' + f, import.meta.url);
const read = f => readFileSync(dist(f), 'utf8');
const [core, ch1, ch2] = ['game.js', 'ch1.js', 'ch2.js'].map(read);
const html = readFileSync(new URL('../index.html', import.meta.url), 'utf8');

assert.ok(html.includes('<script src="dist/game.js"></script>') && !/dist\/ch\d/.test(html), 'index.html loads only the core; the core loads chapters');
assert.ok(core.includes('SF.mods') && core.includes('"fx"') && /dist\/ch/.test(core), 'the core publishes its modules and loads chapters');
assert.ok(/SF\.chapters\.ch1\s*=/.test(ch1) && /SF\.chapters\.ch2\s*=/.test(ch2), 'each chapter registers itself');
assert.ok(ch1.includes('window.SF.mods["three"]') && !/class WebGLRenderer/.test(ch1 + ch2), 'chapters take three.js from the core, they do not copy it');
assert.ok(/class WebGLRenderer|function WebGLRenderer/.test(core) || core.includes('WebGLRenderer'), 'the core has three.js');
assert.ok(!core.includes('buildSublevel1') && !core.includes('createWailer') && !core.includes('buildPumproom'), 'no chapter-1 area code in the core');
assert.ok(ch1.includes('buildSublevel1') && ch1.includes('createWailer'), 'chapter 1 has its areas');
const MB = f => statSync(dist(f)).size / 1048576;
assert.ok(MB('game.js') < 6, `core is small (${MB('game.js').toFixed(1)} MB)`);
assert.ok(MB('ch2.js') < 6 && ch2.includes('buildMaze') && ch2.includes('buildLift') && !core.includes('buildMaze'), 'chapter 2 has the lift and the maze, the core does not');
// the rule from CLAUDE.md §1: no audio, no remote files
for (const [n, s] of [['game', core], ['ch1', ch1], ['ch2', ch2]]) {
  assert.ok(!/new\s+(Audio|AudioContext)\b|<audio/.test(s), n + ': audio call');
  assert.ok(!/(src|href)=["']https?:/.test(s), n + ': remote file');
}
console.log('chapters ok', ['game.js', 'ch1.js', 'ch2.js'].map(f => f + ' ' + MB(f).toFixed(1) + ' MB').join(', '));
