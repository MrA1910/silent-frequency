// Builds the game in three kinds of bundle (all classic IIFE scripts, so double-clicking index.html works from file://):
//   dist/game.js  the core: engine, systems, UI, player, Maya's arms, fonts' users, shared pictures. Loaded by index.html.
//   dist/ch1.js   Chapter 1: src/world, its creatures and its own pictures and models. Loaded by the core with a <script> tag.
//   dist/ch2.js   Chapter 2 (empty for now).
// A chapter bundle does not copy the core: any import of three.js or of a shared src file is read from window.SF.mods,
// which the core fills (the virtual module "virtual:shared"). Chapter-private files are bundled into the chapter.
//   npm run build      npm run watch
const fs = require('fs');
const path = require('path');
const esbuild = require('esbuild');

const root = path.join(__dirname, '..');
const KINDS = { images: ['assets/images', /\.(png|jpe?g)$/i], models: ['assets/models', /\.glb$/i] };

// Which chapter owns a file. Everything not listed here belongs to the core (menus, journal, hands, shared pictures).
// Pictures nobody uses yet but made for Chapter 2 are listed there so they are not carried by the core.
const CHAPTERS = {
  ch1: {
    entry: 'src/chapters/ch1.js',
    private: [/^src\/world\//, /^src\/chapters\/ch1\.js$/, /^src\/entities\/(shadowFigure|figureFx|wailer|wailerBrain|lureLoop)\.js$/],
    images: ['family_photo', 'julian_hospital', 'mom_body', 'mom_hand_l', 'mom_hand_r', 'mom_hospital_l', 'mom_hospital_r',
      'shadow_walk', 'shadow_wall', 'team_photo_1978', 'wailer_full', 'webcam_clean', 'webcam_figure'],
    models: f => f === 'wailer.glb' || (f.startsWith('props/') && f !== 'props/ch2_props.glb'),
  },
  ch2: {
    entry: 'src/chapters/ch2.js',
    private: [/^src\/chapters\/ch2\.js$/, /^src\/entities\/(listener|listenerBrain|roamBrain)\.js$/, /^src\/world\/(lift|maze|mazeData|deep|deepData|wedges|ch2Props|camp|forkData|listeners|listenersData|forks|forksLogic|forkArt|door)\.js$/],
    images: ['conductor_full', 'listener_full', 'listener_head', 'julian_corrupted_face'],
    models: f => f === 'listener.glb' || f === 'props/ch2_props.glb',   // made in step 16 (Tripo, rigged in Blender); used from step 19
  },
};
const isPrivate = rel => Object.values(CHAPTERS).some(c => c.private.some(re => re.test(rel)));
const claimed = (kind, f, name) => Object.keys(CHAPTERS).find(id => kind === 'images' ? CHAPTERS[id].images.includes(name) : CHAPTERS[id].models(f));

const listFiles = (dir, sub = '') => fs.readdirSync(path.join(dir, sub), { withFileTypes: true })
  .flatMap(e => e.isDirectory() ? listFiles(dir, sub + e.name + '/') : [sub + e.name]);

// "virtual:assets" = { images: {name: dataurl}, models: {name: bytes} } for ONE bundle (chapter id, or null = the core)
const assets = chapter => ({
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
        const entries = listFiles(abs).filter(f => pattern.test(f)).filter(f => (claimed(kind, f, path.parse(f).name) || null) === chapter).map(f => {   // sub-folders (assets/models/props) count too
          imports.push(`import a${n} from './${dir}/${f}';`);
          return `${JSON.stringify(path.parse(f).name)}: a${n++}`;
        });
        exports.push(`export const ${kind} = {${entries.join(', ')}};`);
      }
      return { contents: [...imports, ...exports].join('\n'), resolveDir: root, watchDirs };
    });
  },
});

// "virtual:shared": puts three.js and every shared src file on window.SF.mods, for the chapter bundles.
const sharedFiles = () => listFiles(path.join(root, 'src')).map(f => 'src/' + f).filter(f => f.endsWith('.js') && f !== 'src/main.js' && !isPrivate(f));
const key = rel => rel.replace(/^src\//, '').replace(/\.js$/, '');
const shared = {
  name: 'shared',
  setup(build) {
    build.onResolve({ filter: /^virtual:shared$/ }, () => ({ path: 'shared', namespace: 'virtual-shared' }));
    build.onLoad({ filter: /.*/, namespace: 'virtual-shared' }, () => {
      const files = sharedFiles();
      const lines = ["import * as three from 'three';", ...files.map((f, i) => `import * as m${i} from './${f}';`),
        `const SF = window.SF = window.SF || {}; SF.chapters = SF.chapters || {};`,
        `SF.mods = { three, ${files.map((f, i) => `${JSON.stringify(key(f))}: m${i}`).join(', ')} };`];
      return { contents: lines.join('\n'), resolveDir: root };
    });
  },
};

// In a chapter bundle: three.js and shared src files come from window.SF.mods (the core), the rest is bundled.
const fromCore = {
  name: 'from-core',
  setup(build) {
    build.onResolve({ filter: /.*/ }, async args => {
      if (args.pluginData?.skip || args.kind === 'entry-point' || args.path === 'virtual:assets') return;
      let id = args.path === 'three' ? 'three' : null;
      if (!id) {
        const r = await build.resolve(args.path, { resolveDir: args.resolveDir, kind: args.kind, pluginData: { skip: true } });
        if (r.errors.length) return { errors: r.errors };
        const rel = path.relative(root, r.path).replace(/\\/g, '/');
        if (rel.startsWith('src/') && !isPrivate(rel)) id = key(rel);
        else return r;
      }
      return { path: id, namespace: 'core' };
    });
    build.onLoad({ filter: /.*/, namespace: 'core' }, a => ({ contents: `module.exports = window.SF.mods[${JSON.stringify(a.path)}];`, loader: 'js' }));
  },
};

const common = {
  absWorkingDir: root, bundle: true, format: 'iife', target: ['chrome100', 'edge100', 'firefox100', 'safari15'],   // old school browsers: no Uint8Array.fromBase64 etc.
  loader: { '.json': 'json', '.jpg': 'dataurl', '.jpeg': 'dataurl', '.png': 'dataurl', '.glb': 'binary', '.txt': 'text' }, logLevel: 'info',
};
const coreOptions = { ...common, stdin: { contents: "import 'virtual:shared';\nimport './src/main.js';", resolveDir: root, sourcefile: 'core-entry.js' },
  outfile: 'dist/game.js', plugins: [shared, assets(null)], metafile: true };
const chapterOptions = id => ({ ...common, entryPoints: [CHAPTERS[id].entry], outfile: `dist/${id}.js`, plugins: [fromCore, assets(id)] });

// the core must not carry chapter files (it would then have two copies of them)
function checkCore(result) {
  const bad = Object.keys(result.metafile.inputs).filter(f => isPrivate(f.replace(/\\/g, '/')));
  if (bad.length) { console.error('core bundle contains chapter-private files (a shared file imports them):\n  ' + bad.join('\n  ')); process.exit(1); }
}

async function main() {
  const watch = process.argv.includes('--watch');
  if (watch) {
    for (const o of [coreOptions, ...Object.keys(CHAPTERS).map(chapterOptions)]) (await esbuild.context(o)).watch();
    return;
  }
  checkCore(await esbuild.build(coreOptions));
  for (const id of Object.keys(CHAPTERS)) await esbuild.build(chapterOptions(id));
}
main().catch(() => process.exit(1));
