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
| `listener.glb` | 1.80 m (standing; it crawls, so it is lower in play) | Idle, Crawl, Listen, Alert (once), Lunge (once); nodes ListenerMesh, ListenerBandage, ListenerStitches | Act II |
| `conductor.glb` | 3.50 m | Idle, Attack, Scream, Die | Act III |
| `shadow_figure.glb` | 2.40 m | Idle, Walk (with the limp), Listen | step 5 |

`maya_arms.glb` is different (BAMEN's CC BY 4.0 model, see README): two skinned arms, roots `armL` and `armR`, each already in the arm group's frame
(wrist at the origin, hand toward -Z, elbow at z = +0.311), bones `forearm`, `hand`, `index1-4`, `middle1-4`, `ring1-4`, `pinky1-4`, `thumb1-3` with an L or R suffix,
and `bctL` on the left sleeve for the wrist device. The clips `Open_*`, `Fist_*`, `Point_*` are single poses: `rigArm()` (`player/hands.js`) reads their finger
rotations and blends them by curl each frame, so nothing is played. The game loads the file twice and hides the other arm in each copy.

The Listener's height setting (1.8) is its standing size. Its Crawl clip has no forward motion; `entities/listener.js` measures a hand's travel and sets the clip speed so the hands match the 0.38 m/s the brain moves it.

## Mixamo and Blender

Mixamo exports FBX, and every clip is called `mixamo.com`. To make the GLB:

1. Upload the Tripo mesh to Mixamo, auto-rig it, and download each animation as FBX
   (the first "with skin", the others "without skin"; tick **In Place** for walking and crawling).
2. In Blender, import all of them. Rename each action to the clip name in the table.
3. Push every action to an **NLA track** on the one armature, then File → Export → glTF 2.0 (`.glb`),
   with Animation on and compression off.

Clip names are not case sensitive, and a clip only has to *contain* the name (`Wailer_Scream` works for `Scream`).
A missing clip falls back to `Idle`.

## Chapter 2 props

`assets/models/props/ch2_props.glb` (bundled into `ch2.js`, see `tools/build.js`). Root nodes side by side: Phone, Can, SleepingBag, TuningFork, MercuryTray,
Vault (VaultFrame, VaultDoor with its origin on the left hinge, VaultWheel inside the door). `src/world/ch2Props.js` places them.

## Outdoor props (Poly Haven, CC0)

`assets/models/props/` holds eleven CC0 files from Poly Haven (polyhaven.com), bundled like the other models (sub-folders are read by `tools/build.js`).
They are not characters: `world/props.js` loads each file once (`loadParts` in `src/assets.js`) and places every named piece with an `InstancedMesh`
(shared geometry and materials, no extra lights, frustum culling on). All placements are fixed lists at the top of `props.js`; the prologue calls `buildProps`.

| File | Pieces | Used as |
|---|---|---|
| `log_big.glb` | `log_big` (4 m) | lying log, and standing dead tree (rotated about z by ±π/2, 0.25 m sunk, about 3.8 m tall) |
| `log_long.glb` | `log_long` (3 m) | thin fallen log |
| `stump_01.glb`, `stump_02.glb` | `stump_01`, `stump_02` | stumps |
| `branches.glb` | `branch_a`-`branch_c` | branches on the ground (no collision) |
| `rocks_moss.glb` | `rock_07`-`rock_13` | mossy rocks, scale 0.6-0.9 |
| `rock_09.glb` | `rock_09` (pebble scan) | boulders at scale x7-10; registered as `boulder_09` (the mossy set also has a `rock_09`) |
| `weeds.glb`, `shrub_03.glb` | `weed_a`-`weed_e`, `shrub_a`-`shrub_d` | weeds (x3-4.5) and shrubs (x1.6-2); Low graphics draws every other one |
| `fir_cards.glb` (Poly Haven `fir_sapling_medium`, CC0) | `fir_a` (9.7 m), `fir_b` (8 m), `fir_c` (7.9 m) | the forest: 3 crossed alpha-MASK quads each (6 triangles). 144 hand-free spots in `prologue.js`, one InstancedMesh per variant, scale 0.8-1.4, at least 6 m from anywhere she can walk (up close they look flat), so no colliders. Lambert + `murk()`, near-black blue-green, no shadows. Replaced the code-built cone pines |
| `fence.glb` | `fence_post_middle`, `fence_post_end`, `fence_panel_wide`, `fence_panel`, `fence_corner` | chain-link fence; the gate pieces are not used |

Fence snap rules (measured): a post sits at its origin; a panel spans *back* from its post (wide 2 m step, narrow 1 m step); the corner reaches 1 m along +x and -z.
The wire is alphaMode MASK and has thinner-than-pixel lines, so `props.js` lowers its cut-off from 0.5 to 0.12 (otherwise it vanishes at 5 m).
Materials are copied once and darkened with a cold grey cast, rough and non-metallic (the bark was orange and shiny in the dark).
Fence, standing trees, logs, stumps and rocks add `Box3` colliders; weeds, shrubs and branches do not.

## Indoor props (Poly Haven, CC0)

Eight more CC0 files in `assets/models/props/` (Y-up, metres, origin at the centre of the base). `world/indoor.js` `placeIndoor(group, colliders, list)` places them
with `[piece, x, z, yaw, {y, s, tilt, nc}]` lists (same recipe as `props.js`: Lambert + `murk()`, no shadows, one InstancedMesh per mesh; `nc` = no collider). Colliders are pushed at once and are 2 m tall.

| File | Pieces | Used in |
|---|---|---|
| `shelf.glb` | `shelf` (1.0 x 0.26 x 2.08 m) | shed, south wall |
| `cabinet.glb` | `cabinet_body`, `cabinet_door`, `cabinet_drawer1`-`4` (1.33 m) | shed, under the wall shelf; two drawers pulled out (static, no search puzzle yet) |
| `drum_steel.glb`, `drum_plastic.glb` | `drum_steel`, `drum_plastic` | pump room (along the walls, three under the walkway) |
| `cardboard_box.glb` | `cardboard_box` | shed, dormitory |
| `ladder.glb` | `ladder` (2.13 m) | shed, leaning on the east wall beside the door |
| `military_crates.glb` | `military_crate_a` (closed), `military_crate_b` (open) | pump room, dormitory (scaled 0.8 they are the 11 footlockers under the bunks) |
| `crate_long.glb` | `crate_long`, `crate_long_lid` | shed, lid pushed aside |

Screenshots with the flashlight on and off: `docs/screens/indoor/`.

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
