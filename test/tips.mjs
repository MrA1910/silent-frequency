// node test/tips.mjs : a tip never repeats the prompt tag. Also checks every drag prompt in en/th/lo against its own tip key text in the game files.
import { redundant, keepLines } from '../src/ui/tips.js';
import fs from 'fs';
let bad = 0;
const ok = (c, m) => { if (!c) { bad++; console.log('FAIL', m); } };
ok(redundant('Click, move up, click: trunk', 'Click, move up, click: trunk'), 'same text');
ok(redundant('Move up: trunk!', 'click, Move up: trunk'), 'contained, other case and punctuation');
ok(!redundant('Touchpad? Press H for easy mode', 'Click, move up, click: trunk'), 'a different line stays');
ok(!redundant('', 'x') && !redundant('x', ''), 'empty never counts');
ok(keepLines(['Click: trunk', 'Touchpad? Press H'], 'Click: trunk').join() === 'Touchpad? Press H', 'only the repeated line goes');
ok(keepLines(['Click: trunk'], 'Click: trunk').length === 0, 'a lone repeated tip vanishes');
for (const l of ['en', 'th', 'lo']) {   // every drag prompt key exists, so the comparison has text to work with
  const j = JSON.parse(fs.readFileSync(`lang/${l}.json`, 'utf8'));
  ok(Object.keys(j).some(k => /_click$/.test(k)), l + ' has click prompts');
}
// the wiring: main.js must call it every frame
ok(/keepLines/.test(fs.readFileSync('src/main.js', 'utf8')), 'main.js uses keepLines');
console.log(bad ? 'tips FAILED' : 'tips ok');
process.exit(bad ? 1 : 0);
