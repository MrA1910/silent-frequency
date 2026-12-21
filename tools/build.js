// Builds dist/game.js. Everything in assets/images and assets/models is put inside the bundle,
// because Chrome will not load image or model files for WebGL from file://.
//   npm run build      npm run watch
const fs = require('fs');
const path = require('path');
const esbuild = require('esbuild');

const root = path.join(__dirname, '..');
const KINDS = { images: ['assets/images', /\.(png|jpe?g)$/i], models: ['assets/models', /\.glb$/i] };

const listFiles = (dir, sub = '') => fs.readdirSync(path.join(dir, sub), { withFileTypes: true })
  .flatMap(e => e.isDirectory() ? listFiles(dir, sub + e.name + '/') : [sub + e.name]);

// "virtual:assets" = { images: {name: dataurl}, models: {name: bytes} }, listing only files that exist
const assets = {
  name: 'assets',
  setup(build) {
    build.onResolve({ filter: /^virtual:assets$/ }, () => ({ path: 'assets', namespace: 'virtual' }));
    build.onLoad({ filter: /.*/, namespace: 'virtual' }, () => {
      const imports = [], exports = [], watchDirs = [];
      let n = 0;
      for (const [kind, [dir, pattern]] of Object.entries(KINDS)) {
        const abs = path.join(root, dir);
        fs.mkdirSync(abs, { recursive: true });
        watchDirs.push(abs);
        const entries = listFiles(abs).filter(f => pattern.test(f)).map(f => {   // sub-folders (assets/models/props) count too
          imports.push(`import a${n} from './${dir}/${f}';`);
          return `${JSON.stringify(path.parse(f).name)}: a${n++}`;
        });
        exports.push(`export const ${kind} = {${entries.join(', ')}};`);
      }
      return { contents: [...imports, ...exports].join('\n'), resolveDir: root, watchDirs };
    });
  },
};

const options = {
  absWorkingDir: root, entryPoints: ['src/main.js'], bundle: true, format: 'iife', target: ['chrome100', 'edge100', 'firefox100', 'safari15'],   // old school browsers: no Uint8Array.fromBase64 etc.
  outfile: 'dist/game.js',
  loader: { '.json': 'json', '.jpg': 'dataurl', '.jpeg': 'dataurl', '.png': 'dataurl', '.glb': 'binary' },
  plugins: [assets], logLevel: 'info',
};

if (process.argv.includes('--watch')) esbuild.context(options).then(c => c.watch());
else esbuild.build(options).catch(() => process.exit(1));
