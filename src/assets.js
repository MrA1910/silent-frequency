// Asset registry: ask for images and models by name (file name without extension).
// The files are inside dist/game.js (tools/build.js), so nothing is loaded from disk at run time.
import { AnimationMixer, Box3, Vector3, Group } from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { clone } from 'three/examples/jsm/utils/SkeletonUtils.js';
import { images as coreImages, models as coreModels } from 'virtual:assets';

// The core's own files; a chapter bundle adds its pictures and models with addAssets() when it is loaded.
const images = { ...coreImages }, models = { ...coreModels };
const loaded = {};
export const url = name => images[name];   // data URL, for CSS and <img>
export const img = name => loaded[name];   // decoded <img>, for canvases (use after `ready`)
const decode = names => Promise.all(names.map(name => {
  const i = loaded[name] = new Image();
  i.src = images[name];
  return i.decode().catch(() => console.warn('image could not be read: ' + name));
}));
export const ready = decode(Object.keys(images));
// Resolves once the chapter's pictures are decoded (models are parsed when first asked for).
export function addAssets(imgs = {}, mods = {}) {
  Object.assign(images, imgs); Object.assign(models, mods);
  return decode(Object.keys(imgs));
}

// Target height in metres (docs/MODELS.md). null = keep the file's own size and origin.
const HEIGHT = { maya_arms: null, julian: 1.8, julian_corrupted: 1.8, wailer: 2.1, listener: 1.8, conductor: 3.5, shadow_figure: 2.4 };
const parsed = {};

function parse(name) {
  const b = models[name];
  if (!b) return Promise.resolve(null);
  return parsed[name] ||= new Promise(resolve => {
    const fail = e => { console.warn(`model ${name} could not be read, using the built-in one`, e); resolve(null); };
    new GLTFLoader().parse(b.buffer.slice(b.byteOffset, b.byteOffset + b.byteLength), '', resolve, fail);
  });
}

// Resolves when every model asked for so far is parsed (and so has been added to its area).
export const modelsReady = () => Promise.all(Object.values(parsed));

// Resolves to a Map of named pieces (scene root's descendants) from assets/models/<name>.glb, or null when missing.
// Pieces are shared, not cloned: use them for InstancedMesh (src/world/props.js), never add them to a scene twice.
export async function loadParts(name) {
  const gltf = await parse(name);
  if (!gltf) return null;
  gltf.scene.updateMatrixWorld(true);
  const parts = new Map();
  gltf.scene.traverse(o => { if (o !== gltf.scene && o.name && !parts.has(o.name)) parts.set(o.name, o); });
  return parts;
}

// Resolves to null when assets/models/<name>.glb is missing or broken: keep the code-built model then.
// Otherwise {object, play(clip, fade), update(dt)}: add object to the scene, call update every frame.
export async function loadModel(name) {
  const gltf = await parse(name);
  if (!gltf) return null;
  const model = clone(gltf.scene), object = new Group();
  object.add(model);
  if (HEIGHT[name]) {   // scale to the target height, feet on the ground, centred
    const box = new Box3().setFromObject(model), size = box.getSize(new Vector3()), mid = box.getCenter(new Vector3());
    const k = HEIGHT[name] / size.y;
    model.scale.multiplyScalar(k);
    model.position.set(-mid.x * k, -box.min.y * k, -mid.z * k);
  }
  const mixer = new AnimationMixer(model);
  let current = null;
  return {
    object, clips: gltf.animations,
    update: dt => mixer.update(dt),
    // Clip names ignore case; a missing clip falls back to Idle, then to the first clip.
    play(clip, fade = 0.25) {
      const find = n => gltf.animations.find(a => a.name.toLowerCase().includes(n.toLowerCase()));
      const found = find(clip) || find('Idle') || gltf.animations[0];
      if (!found) return;
      const next = mixer.clipAction(found);
      if (next === current) return next;
      next.reset().fadeIn(fade).play();
      current?.fadeOut(fade);
      current = next;
      return next;   // so a caller can set speed or loop mode
    },
  };
}
