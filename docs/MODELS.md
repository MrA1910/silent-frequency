# 3D models (Tripo + Mixamo)

The game works with no models at all. When a file is present it replaces the built-in (code-made) model.

## Add a model

1. Save it as `assets/models/<name>.glb` (exact names below).
2. `npm run build`
3. Open `index.html`. If the file cannot be read, the console says so and the built-in model stays.

## Rules for every model

- **GLB** (binary glTF), everything embedded in the one file.
- **No Draco, no Meshopt, no KTX2 compression.** Their decoders cannot be loaded offline.
- At most about **15,000 triangles**.
- Textures at most **1024 × 1024**. Base colour + normal + roughness is enough.
- Character faces **+Z** (glTF forward), stands upright, Y is up.
- The game scales each character to the height below and puts its feet on the floor.
- Keep each file under about **3 MB**. It goes inside `dist/game.js` and grows by about a third.

## The models

| File | Height | Animation clips | Used from |
|---|---|---|---|
| `maya_arms.glb` | real size (not rescaled) | none (posed by `player/hands.js`) | now |
| `julian.glb` | 1.80 m | Idle, Walk, Sign | Act II |
| `julian_corrupted.glb` | 1.80 m | Idle, Struggle, Sign, Scream | Act III |
| `wailer.glb` | 2.10 m (hunched in its pose) | Idle, Walk, Telegraph, Blast, Scream, Lunge | step 7 |
| `listener.glb` | 1.70 m (body length; it crawls) | Idle, Crawl, Climb, Scream | Act II |
| `conductor.glb` | 3.50 m | Idle, Attack, Scream, Die | Act III |
| `shadow_figure.glb` | 2.40 m | Idle, Walk (with the limp), Listen | step 5 |

`maya_arms.glb` is different: both forearms and fists, arms hanging, facing +Z, bones `forearm.L`, `hand.L`,
`forearm.R`, `hand.R`. The game turns and poses them; open hands are code-built. The BCT screen's place on the left
forearm is set in `rigArm()` (`player/hands.js`), so change it there if the model changes.

For the crawling Listener the height setting is used on the model's vertical size. If it is exported on all
fours, change `listener` in `HEIGHT` in `src/assets.js` to its real height (about 0.8).

## Mixamo and Blender

Mixamo exports FBX, and every clip is called `mixamo.com`. To make the GLB:

1. Upload the Tripo mesh to Mixamo, auto-rig it, and download each animation as FBX
   (the first "with skin", the others "without skin"; tick **In Place** for walking and crawling).
2. In Blender, import all of them. Rename each action to the clip name in the table.
3. Push every action to an **NLA track** on the one armature, then File → Export → glTF 2.0 (`.glb`),
   with Animation on and compression off.

Clip names are not case sensitive, and a clip only has to *contain* the name (`Wailer_Scream` works for `Scream`).
A missing clip falls back to `Idle`.

## In code

```js
import { loadModel } from '../assets.js';
loadModel('wailer').then(m => {
  if (!m) return;                 // keep the code-built model
  codeModel.visible = false;
  group.add(m.object);
  m.play('Idle');                 // call m.update(dt) every frame
});
```
