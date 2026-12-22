// Fills release/silent-frequency/ with what a student PC needs. Run after `npm run build`, and zips it (Windows: the built-in bsdtar writes forward slashes, Compress-Archive does not).
const fs = require('fs');
const out = 'release/silent-frequency';
fs.rmSync(out, { recursive: true, force: true });
fs.mkdirSync(out + '/dist', { recursive: true });
fs.cpSync('fonts', out + '/fonts', { recursive: true });
for (const f of ['index.html', 'dist/game.js', 'dist/ch1.js', 'dist/ch2.js']) fs.copyFileSync(f, `${out}/${f}`);
fs.copyFileSync('node_modules/three/LICENSE', out + '/LICENSE-three.js.txt');

// the teacher guide as plain text: BOM and CRLF so that old Notepad shows it properly
const text = fs.readFileSync('docs/TEACHER.md', 'utf8').replace(/\r\n/g, '\n')
  .replace(/^\|[-| ]+\|\n/gm, '')
  .replace(/^\| *(.*?) *\|$/gm, (_, row) => '  ' + row.split(/ *\| */).join('  |  '))
  .replace(/^# (.*)$/gm, (_, h) => h.toUpperCase() + '\n' + '='.repeat(h.length))
  .replace(/^## (.*)$/gm, (_, h) => h + '\n' + '-'.repeat(h.length))
  .replace(/\*\*|`/g, '');
fs.writeFileSync(out + '/TEACHER.txt', '\ufeff' + text.replace(/\n/g, '\r\n'));
const tar = process.platform === 'win32' ? process.env.SystemRoot + '/System32/tar.exe' : 'bsdtar';
fs.rmSync(out + '.zip', { force: true });
require('child_process').execFileSync(tar, ['-a', '-c', '-f', out + '.zip', '-C', 'release', 'silent-frequency'], { stdio: 'inherit' });
console.log('release folder and ' + out + '.zip ready');
