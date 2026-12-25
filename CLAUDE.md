# The Silent Frequency — Project Guide for Claude Code

A first-person horror game with **no sound at all**, designed for Deaf players and scary for hearing players too.
Rating: **16+**. Players are high-school students who read English, Thai, or Lao.

The full story script and character bible live in `docs/story.txt` and `docs/characters.txt`.
Read them before writing any scene. Where they disagree with this file, this file wins.

A code knowledge graph made by graphify is in `graphify-out/` (`GRAPH_REPORT.md`, `graph.json`, `graph.html`; not committed). It is a helper only: this file and `docs/MODELS.md` stay the main source.

---

## 1. Hard rules (never break these)

1. **Zero audio.** No `<audio>`, no Web Audio API, no sound files. Every cue that a normal game
   would give with sound must be given visually (see §5).
2. **Fully offline.** The finished game must run by **double-clicking `index.html`** in Chrome or Edge
   with the internet unplugged. No CDNs, no web fonts from Google, no remote assets.
3. Because `file://` blocks ES-module imports, **bundle everything into one classic script**
   (`dist/game.js`, IIFE format) with esbuild. `index.html` loads it with a normal `<script src>`.
   Three.js is installed via npm and bundled in, never loaded from a URL.
4. **Every on-screen string goes through the translation system** (§7). No hard-coded text in game code.
5. Keep it **simple HTML/JS**: no React, no game engine besides Three.js.

---

## 2. Tech setup (already created)

```
silent-frequency/
  index.html              ← open this to play (all menus/HUD/overlay HTML + CSS live here)
  dist/game.js            ← the core bundle (engine, systems, UI, player, arms, shared pictures); index.html loads it, rebuild with `npm run build` after every change
  dist/ch1.js ch2.js      ← one bundle per chapter, loaded by the core with a <script> tag when chosen (§22)
  package.json            ← scripts: build, watch (tools/build.js: esbuild → IIFE, so file:// works)
  art/concepts/           concept sheets (source art, not shipped)
  assets/images/ models/  pictures and .glb models bundled into game.js (§16)
  tools/                  build.js, crop-concepts.js
  src/
    main.js               ✅ boot, renderer, post-processing, menus, options, pause, area manager, loop
    settings.js           ✅ saved options (language, graphics, reduce flashing/gore, brightness, ripple, sensitivity, subtitle size)
    assets.js             ✅ asset registry: url(), img(), ready, loadModel() (§16)
    i18n.js               ✅ t('key') + applyLangToDOM(); reads lang/*.json
    fx.js                 ✅ Ripples (edge waves), Patterns, Shake, PostShader, Particles, makeWater (ring shader), Rain, WindshieldRain
    player/               ✅ player.js (FPS controller: WASD, run, crouch, collision vs Box3, flashlight, noise 0–10, zoom), hands.js (§14: arms from maya_arms.glb, a modelled BCT whose glass shows the HUD scope canvas, open hands code-built with a knit glove, code arms if the file is missing)
    textures.js           ✅ procedural canvas textures (concrete, floor, rust, metal, mud, coat, tiles, cracked screen) + blood/paint decals
    look.js               ✅ §13 toolkit: surface() maps, rbox/Batch, sky, lightCone, glow, ground fog, act grade
    chapters/             ✅ ch1.js, ch2.js: each chapter's entry (builders, backdrop, start area, `gone` map), see §22
    world/                ✅ prologue.js, shed.js (step 9, part of the prologue area), flashback.js, sublevel1.js, pumproom.js (step 10), dorm.js (step 11), workroom.js + hospital.js (step 12), testroom.js (F9 debug), security.js, tape.js (the 1978 CCTV tape: 3D mini-scene → 160×120 target), chase.js (the Wailer chase), exit.js (blast door + ending)
    entities/             ✅ shadowFigure.js (look), figureBrain.js (hearing, path, both encounters; no Three.js), figureFx.js (flashlight failure + catch, shared by both)  ✅ wailer.js (look: wailer.glb clips Idle/Walk/Telegraph/Blast/Lunge, ghost shader, code-built fallback), wailerBrain.js (blast cycle, line of sight, tuning `W`, furniture boxes; no Three.js)
    ui/                   ✅ notebook.js (menu paper art, brightness symbol), phone.js, videoCall.js, signHands.js, journal.js, icons.js, inspect.js, compass.js  ✅ death.js (jump scare visual; checkpoint load in step 7)  ✅ notes.js, subtitles.js (lip reading), keypad.js (blast door)
    systems/              ✅ interact.js, drag.js, throw.js, vibration.js, guide.js (§14), checkpoint.js
  test/systems.mjs        `node test/systems.mjs` checks drag and vibration logic
  test/figure.mjs         `node test/figure.mjs` checks the Shadow Figure's hearing and the checkpoints
  test/wailer.mjs         `node test/wailer.mjs` checks line of sight, the camera room walls, lure and go modes (run it after changing `W`)
  test/lure.mjs           `node test/lure.mjs` plays the lure-and-run loop (keyboard, touchpad, too slow, standing still in the room)
  test/chapters.mjs       `node test/chapters.mjs` checks the split (after `npm run build`)
  test/dispose.mjs        `node test/dispose.mjs` checks that disposeTree frees geometry, materials and textures
  test/cards.mjs          `node test/cards.mjs` checks that every how-to-play card has en/th/lo strings
  test/vent.mjs           `node test/vent.mjs` checks the vent duct path is clear and its beats (`world/ventPath.js`) can fire
  test/items.mjs          `node test/items.mjs` checks every kept item has a journal viewer (ITEM_AREA) and the save keeps flags
  test/listeners.mjs      `node test/listeners.mjs` plays the Listener brain (hearing, warning before a lunge, stopping short, the drip) and checks the halls are passable
  test/diary.mjs          `node test/diary.mjs` checks the diary and camp strings (en/th/lo) and the fork data (§24)
  test/subtitles.mjs      `node test/subtitles.mjs` checks the lip-read reveal and that en/th/lo have the same keys
  lang/ en.json th.json lo.json   ✅ all UI + story strings (Thai/Lao drafted, marked "_review")
  fonts/                  ✅ Noto Sans (Latin, Thai, Lao Looped) woff2, loaded with @font-face in index.html
  docs/ story.txt characters.txt TEACHER.md (guide for teachers)
  release/                student copy and silent-frequency.zip (see §17)
```

- Three.js r187 + `three/examples/jsm/postprocessing` (EffectComposer → RenderPass → ShaderPass(PostShader) → OutputPass).
- JSON language files are bundled by esbuild, so no fetch() is needed offline.
- Target: 60 fps on a mid-range school PC. Keep lights few, use fog, and reuse geometry and materials.
- In the test room (press **F9**, only with `DEBUG = true`): an invisible walker circles the room (amber ripples), the corner puddle shows footstep rings, and **B** fires a test blast and **K** shows the "Signal Lost" screen.
  Kept for debugging.

## 3. Controls (keyboard + mouse)

| Key | Action |
|---|---|
| Mouse | Look (Pointer Lock) |
| W A S D | Move |
| Shift (hold) | Run (makes a lot of noise) |
| C / Ctrl | Crouch-walk (almost silent) |
| E | Interact / pick up / read; keep an inspected item |
| Left mouse click, move, click | Drag lids, doors, drawers; wipe; pry (option "Drag mode: Hold" = keep the button down) |
| R / A / D / W / S | Turn an inspected item (R = flip it over) |
| H | Easy mode on/off: hold E instead of dragging (also in Options) |
| F8 | TESTING ONLY: finish the current puzzle (off unless `DEBUG = true` in `src/main.js`, see §17) |
| G (hold, release) | Aim and throw a carried object |
| Right mouse or Z (tap = on/off, hold) | Zoom / read lips |
| X | Chapter 2 deep maze: chalk a UV mark (a ring on a wall, an arrow on the floor); X on a mark rubs it out |
| F | Flashlight on/off. With Julian's UV torch (Chapter 2): off → white → UV → off, the mode is shown bottom left |
| Q | Journal: tabs Kept / Found (A, D); put back an inspected item |
| Esc | Pause menu (language, brightness, options) |

---

## 4. Scope — Phase 1 (build this first)

**Only the Prologue and Act I.** Polish them fully before starting Act II.

### Prologue: "Rain on Concrete"

**Story facts (keep every later step consistent with these):**
- Maya Vance, 26, Deaf since age seven. Julian Vance is her older brother (29), an RF engineer hired to decommission Blackwood (§15); he built her BCT.
- Their mother got sick and died of heart failure three years before the game.
- Julian took the job to take apart the old Cold War listening station. Under it he found sealed floors from 1978.
- He believed he could make Maya hear Mom again. Four days ago he wrote that it worked and he heard her voice.
- Three days ago at 3:14 AM: "something is wrong with the recordings" and "she knows my name. she keeps saying my name". Then silence.
- Maya sent "Julian?", "Answer me.", "I'm coming." All delivered, never read.
- A faded photo is taped to Maya's dashboard: Mom, Julian and Maya, "the last summer before she got sick".

**Opening order:** black screen with three cards ("Maya Vance. 26. Acoustic engineer." / "Blackwood Acoustic Observatory. Closed since 1978." / "Julian stopped answering three days ago.")
→ car, Maya's phone (dark messaging app, not notebook style; E or click shows the next message)
→ Julian's last video call → pick up the photo, its back starts a playable kitchen flashback (hold E to skip) → wipe the foggy side window → BCT tap → get out → gate sign, Julian's van (badge, coffee, work order), his footprints and work lamp → open the trunk, inspect and keep the crowbar (a tag from Julian on the back) → pry the chained door.
The car is parked at 45° so the driver's side window faces the building.

1. **Opening:** silent black screen with three cards, then the interior of a car, Julian's messages on Maya's phone and the photo on the dashboard. Rain hits the windshield with ripple rings
   in the condensation. Maya taps her BCT, and a cyan waveform shows `CALIBRATED` at the bottom of the screen.
2. **Exterior:** a muddy path to the brutalist Blackwood Observatory, a rusted radar dish, a grey sky, heavy rain particles.
3. **Service door:** pry it open with the crowbar from the car trunk (strong downward mouse drags; hold E with the accessibility option), progress bar under the prompt.
4. **Sub-Level 1:** a flooded corridor. Dripping pipes make silver rings on the puddles.
5. **First scare (stealth tutorial):** an amber edge ripple pulses on the LEFT, timed *THUD… drag… THUD… drag*
   (shown as ripples plus a light camera bump). A tall, thin **Shadow Figure** drags a limp leg through the water.
   A prompt tells the player to hide behind the filing cabinet and **stay still**. If the player moves or runs,
   the figure turns toward them and the game shows a death screen. If they stay still, it leaves.
6. **Breath fog** comes from Maya. She finds Julian's note: *"Sub-Level 4. Anechoic Core. Don't trust what you hear. Trust what you see. — J"*

### Act I: "The 1978 Incident"
1. **Security & Monitoring Wing:** CRT monitors and reel-to-reel decks. A breaker-box puzzle restores power,
   and the fluorescent lights strobe (respect the photosensitivity setting in §8).
2. **Silent tape OCT 14, 1978 — PROJECT SIREN** plays on the central CRT.
   **Lip-reading mechanic:** the player holds right-click to zoom on a mouth, and the subtitle reveals the words
   letter by letter while zoomed: *"SHUT IT DOWN! IT'S INSIDE MY HEAD! IT'S SINGING!"*
   A background technician mouths a 4-digit code. That code is **1978 reversed = 8-7-9-1**, and the player
   must read it from his lips.
3. **The Wailer appears:** the window glass vibrates, dust falls like snow, and a **crimson ripple shows from behind**.
   The Wailer phases through the locked door.
4. **Chase:** before each blast its ribcage expands and dust and water lift off the floor for **1.5 seconds**
   (the telegraph). The blast shatters monitors, causes a fisheye warp, and the HUD flashes `OVERLOAD`.
   The player hides behind cover and uses **reflections in broken monitor screens** to see around corners.
5. **Escape:** enter 8-7-9-1 on the blast-door keypad and seal it. A final shockwave dents the door.
   This is the end of Phase 1, shown with a "To be continued" card.

**Chase rules:** replaced by the lure-and-run loop (§19 [13b]). There is no jam any more; the keypad always works.
With `DEBUG` on, `window.dbg` lets a test script enter areas from the console.

**Checkpoints:** car exit, Sub-Level 1 stairwell, after the Shadow Figure, Security Wing entry, after the tape, and the Wailer chase start.

---

## 5. Silent feedback system (replaces all sound)

The player chose **on-screen edge ripples** and **screen shake & distortion**. There is no gamepad or phone vibration.

### Edge ripples (`fx/ripples.js`)
- A ring of waves around the screen edge, drawn on a full-screen overlay canvas or shader.
- **Direction** = the side of the screen the event comes from, relative to camera yaw (left, right, front, behind).
- **Strength** = closeness and loudness. **Rhythm** = the pattern of the source (footsteps pulse, drips tick).
- **Colors:**
  - Cyan: Maya's BCT status / neutral
  - Amber: footsteps or movement of an entity
  - Silver/white: environment (water drips, debris)
  - Crimson: danger / attack incoming
- Each sound-making thing in the world calls `emitVibration({pos, strength, color, pattern})`.

### Screen shake & distortion (`fx/shake.js`, `fx/distortion.js`)
- Trauma-based camera shake for impacts and footsteps of large creatures.
- Post-process pass with fisheye warp, chromatic aberration, and a short blur for shockwaves.
- Vignette pulse for the player's heartbeat when an entity is close (no audio, visual only).

### Player noise (`systems/noise.js`)
- Maya makes noise based on movement: standing 0, crouch 1, walk 3, run 8, and splashing in water ×2.
- Show it as a small waveform bar on the wrist HUD so the player always knows how loud they are.
- Entities "hear" by checking noise level against distance.

---

## 6. Entities in Phase 1

### Shadow Figure (Prologue)
Tall, impossibly thin silhouette that drags one leg. Patrol path, stop, head-tilt "listening" pose.
Reacts only to player noise above 2 within range.

### The Wailer — spirit of Dr. Arthur Vance (no relation to Maya and Julian)
- Lead scientist of Project Siren in 1978. Infrasound locked at 14.2 Hz and drove him mad.
- Look: tall and emaciated, hunched forward at 45°, a moldy torn 1970s lab coat, a jaw stretched far too wide,
  a black vibrating throat, and skeletal bloody hands pressed over the places where his ears were. Heat-haze around him.
- Build him from Three.js primitives with custom shaders (no external model needed). Stiff, puppet-like animation is fine and adds to the creepiness.
- Behavior: patrols, reacts to water displacement and falling debris, and does not see crouched players behind cover.
  He uses a blast attack with a 1.5-second telegraph and a recharge window.
- On catching Maya: a jump-scare kill (see §8).

*(Note for writing: some other text calls him Dr. Harlan Mercer. Use **Dr. Arthur Vance** everywhere and mark him as "no relation" the first time the name appears in-game.)*

---

## 7. Languages (English / Thai / Lao)

- `systems/i18n.js` loads `lang/en.json`, `lang/th.json`, `lang/lo.json` (bundle them into the build so no fetch is needed offline).
- `t('key')` returns the string in the current language. The language toggle is on the **title screen and the pause menu**.
- Use font stacks per language. Thai and Lao need taller line height (about 1.6) so the diacritics are not cut off.
- Translations are drafted by Claude, then **checked by the teacher** before students play.
  Mark each drafted line in the JSON with a `"_review": true` flag until it is checked.

---

## 8. Horror intensity & settings

The style is **psychological dread plus strong jump scares and visible gore** (blood, injuries, the Wailer's face),
kept within a 16+ rating. No dismemberment shown in detail and no sexual content.

- **Jump scares:** sudden appearance with a fast camera shake and a full-screen face flash on death,
  then fade to the "Signal Lost" death screen, then the checkpoint.
- **Opening screen (required):** 16+ content warning and a **photosensitivity warning** (the game uses strobe and flashes).
- **Options menu:**
  - Graphics: Low (default) / High
  - Reduce flashing (replaces strobes with slow flicker): **on by default for safety; the player can turn it off**
  - Reduce gore (blood decals off, simpler death screen)
  - Brightness / gamma
  - Subtitle size (S / M / L / XL)
  - Ripple intensity

---

## 9. Sign language & lip reading (`ui/signHands.js`, `ui/subtitles.js`)

- **Signed dialogue** (Julian, and Maya's own signing): a large stylized caption box with a pair of
  simple animated hands drawn in 2D canvas beside it (hand shapes that move and tremble; Julian's shake more as he gets worse).
  The caption has a sign-language style label: `[Julian signs]`.
- **Lip reading:** subtitles appear only while the player zooms on the speaker's mouth, letter by letter.
- Captions never cover the center of the screen.

---

## 10. Art direction (all procedural, no downloaded assets)

Colours, menus, lighting and materials: **follow §13**.

- Wet, cold Pacific Northwest autumn. Brutalist concrete, rust, green-grey fog, and the flashlight as the main light.
- Rain and dust particles, ripple-ring decals on water, breath fog when it is cold.
- Maya's wrist HUD: a brass-and-acrylic oscilloscope strap visible at the bottom-right of the first-person view,
  showing the noise waveform and BCT status.
- Textures are generated in code (canvas noise for concrete, rust, and stains) to keep the project offline and asset-free.

---

## 11. Later phases (do NOT build yet)

- **Phase 2 — Act II, Anechoic Maze:** the BCT shuts down (all ripples disappear), the UV flashlight reveals Julian's arrows and signs,
  Julian's video diary, the Listeners (blind, hunt by floor vibration), stealth by watching dust puffs and timing steps with drips,
  and a tuning-fork cymatics puzzle in mercury trays.
- **Phase 3 — Act III + Ending:** the Resonance Core, Julian bound by copper wires, the Conductor wearing their mother's porcelain face,
  fake BCT ripples, ripping off the BCT, frost and swaying chains revealing the boss, three capacitor pylons, the horn implosion,
  and the ending where the siblings sign to each other.
  The final heartbeat pulse becomes **two slow screen-edge pulses** instead of controller vibration.

---

## 12. Build order (one Claude Code session per step)

1. ✅ Project setup, build script, offline double-click test, FPS controller.
2. ✅ i18n, fonts, warning screen, title, options, pause.
3. ✅ Silent feedback system (ripples, shake, distortion, noise meter) — test it in the grey-box room, tune it if needed.
4. ✅ `systems/interact.js` + `world/prologue.js`: car intro (BCT calibrate), rain, exterior, crowbar door. Replace the test room in main.js with an area manager.
4b. ✅ Interaction systems (§14): hands, icons, inspect, drag, throw, vibration bus, compass, guidance; prologue reworked with them.
4c. ✅ Story pass (§15): video call, photo and kitchen flashback, gate sign, Julian's van, journal "Found" tab.
4d. ✅ Art assets (§16): concept-art crops in the 2D scenes, asset registry, GLB loader, credits.
5. ✅ `world/sublevel1.js` + `entities/shadowFigure.js` + `ui/notes.js` + `systems/checkpoint.js`: stealth scene and Julian's note.
6. ✅ `world/security.js` + `ui/subtitles.js`: breaker puzzle, CRT tape drawn on a CanvasTexture, lip-reading zoom.
7. ✅ `entities/wailer.js` + `ui/death.js`: the Wailer chase, line-of-sight blast, monitor explosions, jump scare + checkpoint.
8. ✅ `ui/keypad.js` + `world/exit.js`: keypad escape, door dent, Act II teaser, "To be continued" end card, polish pass, student release.

Chapter 1 expansion (details in §19):

9. ✅ Maintenance shed: padlocked service door, shed pry, bolt cutters, window scare, logbook page. Checkpoint `shed`.
10. ✅ Flooded pump room: 3 valves, draining water, Shadow Figure #2, footstep masking. Checkpoints `pump`, `pump_done`.
11. ✅ 1978 staff dormitory: lockers, diary, photo, roster, radio, Listeners hint, fake scare. Checkpoint `dorm`.
12. ✅ Julian's work room + hospital flashback: laptop voicemail, keycard into the Security Wing. Checkpoint `workroom`.
13. ✅ CCTV tracking in the Wailer chase: live camera feeds that break with the blasts (`world/cctv.js`, `cctvLogic.js`, card `cameras`).
14. ✅ Vent crawl escape (`world/vent.js`, `exit.js` in two modes): collapsed corridor, pry the wall grate, crawl the duct, Wailer under the floor grates, two blasts, collapse behind her, kick out the end grate, stairwell, end card. Checkpoint `vent`. How-to-play card `crawl` (14) is shown at the duct entrance.

**After every step:** run `npm run build`, open `index.html` from disk with Wi-Fi off, and check that there are no console errors and no audio calls (`grep -ri "audio" src/` should find nothing).

After each finished build step, make a git commit with a clear message (e.g. 'Step 9: maintenance shed') and push it.

### Testing
When you test in a browser, always close every browser window/tab and stop any local test server you started
as soon as the test is done, even if the test fails. Never leave browser windows or servers running.

---

## 13. Art direction (style, lighting and material rules — every step follows these)

The game must never look flat or "Roblox-like". Reusable tools are in `src/look.js`; use them for every new area.

### Colour per act
| Part | Look | Key colours |
|---|---|---|
| Prologue + Act I | cold blue-grey | fog `#0b0e12`, warm flashlight `#fff2dc` |
| Act II | near-black with UV purple | `#8a4dff` |
| Act III | frost white with copper | `#dfefff`, `#b8733a` |
| Ending | warm amber | `#ffb060` |

- Ripple colours never change: cyan `#38e8ff`, amber `#ffb02e`, silver `#dfe7ef`, crimson `#ff2a3a`.
- **Darkness:** dark but readable on cheap screens. Each act is a little darker than the last. Never pitch black.
- Each act has a colour grade (`ACT1` in `look.js`: fog, flashlight colour, shadow tint, highlight tint, black crush). Add one entry per act and set `area.grade`.

### Lighting
- LOW ambient (hemisphere + dim moon) and many **local pools of light**: headlights, lamps, lightning, flashlight. Strong contrast.
- "Readable" comes from edges catching light (rim light from behind, wet reflections), **not** from flat fill light.
- At most about 6 real lights per area (only one casts shadows: the flashlight). Fake extra pools with `glow()` and beams with `lightCone()`.
- Turn a light off with `intensity = 0`, never `visible = false` (that recompiles every shader and stutters).

### Materials
- Use `surface(kind)`: colour + **normal map + roughness map** generated from the canvas textures.
- Concrete rough, metal scratched, mud and floors wet (low roughness, darker colour).
- Every surface gets dirt: dark base, water streaks, rust drips. Small colour variation per object.

### Geometry
- **No plain boxes.** Use `rbox()` (bevelled) and add parts through `Batch` (merges draw calls, sets metre-based UVs, darkens the base).
- Break up big shapes: window recesses, ledges, panel seams, pipes, cables, vents, rebar. Ground: rocks, puddles, tyre tracks, branches.
- Real sizes: doors 2.1 m high, car about 4.5 m long.
- **Fake ambient occlusion** where walls meet floors and in corners (vertex colours or `glow(..., false)` dark strips).

### Atmosphere and post-processing
- Visible light cones, floating dust and mist, ground fog thicker low down (built into all materials by `look.js`).
- Final pass: colour grade, film grain, vignette, soft screen edges, then the player's brightness (gamma).
- Options **Graphics: Low / High**. Low (default) must keep 60 fps on an old school PC. High adds bloom, ambient occlusion (GTAO, half resolution) and more particles. Give each area `setQuality(high)`.
- Do not upload a canvas texture every frame (it halved the frame rate once). Update it only when seen, about 20 times a second.

### Menus: "Julian's notebook"
- The notebook style is for menus and the journal only. In-game tips, prompts and the objective are small clean text on a soft dark backing;
  general tips fade after 5 s; a tip the player must act on gets a `done` test (`ctx.tutorial(key, 0, false, () => done)`) and stays until done or 12 s, then returns as a stuck-hint; danger warnings set their own time, the objective fades and is repeated in the journal.
- Old paper, black ink, masking tape, pencil scribbles, with dried-blood red `#7a0a0e` accents (title underline, smudges, fingerprints).
  With **Reduce gore** on, all blood becomes black ink. It changes decoration only, never gameplay colours (ripples, danger borders).
- Title looks hand-inked and shaky. Buttons are taped paper labels; hovering scribbles a red ink circle around them.
- Thai and Lao use clean Noto fonts (no hand-writing font, no shaky filter).
- The BCT wrist display stays brass + cyan. All drawn with CSS and canvas (`src/ui/notebook.js`), no image files.
- A **brightness check** screen follows the content warning (faint symbol, slider until "barely visible").

---

## 14. Interaction (use these in every later step; do not write new ones)

**Interactables** (`systems/interact.js`): each area returns `interactables: [...]`.
`{pos, radius, icon, promptKey, enabled(), use()}`, plus one of:
- `hold: seconds, onHold(p)` for hold-E actions;
- `drag, holdKey` for drag actions. Prompts needed: `promptKey` (hold the button), `promptKey_click` (click to toggle, the default) and
  `holdKey` ("Hold E" option). The first-time tip is automatic (`ownTip: true` if the area shows its own). `cone` widens the aim (degrees);
- `marker: true` for an icon only (path or hint).

`pos: null` means always in reach (seated). `icon`: `hand` use/grab, `eye` inspect, `drag`, `foot` path.
Icons are paper white (`ui/icons.js`), never ripple colours; they fade out 3 m beyond reach.

**Drag** (`systems/drag.js`): `makeSlider({axis, pixels, speed, falls, onChange(v), onDone})` for lids, drawers, doors
(weight, limits, a barely opened lid drops shut); `makeJerk({count, need, onJerk, onDone})` for prying;
`makeWheel({pixels, speed, onChange(v), onDone})` for valve wheels (any stroke turns it: circles or up/down; `wheel.limit` < 1 makes it stick).
A custom one needs `move(dx,dy)`, `auto(dt)` (hold-E option), `update(dt, held)`, `finish()` (F8), `done` and `progress` (0..1, the bar). Always `reset()` it in `onEnter`.
Most players use a touchpad: small slow movements must be enough, and nothing may need near-perfect input.
**The touchpad rule:** every drag (valves, lockers, vent grates too) must finish with 50–60 px/s strokes and a finger lift between them,
in all three modes (in Hold mode the lift releases the button). So: nothing drains while the finger is moving, and nothing undoes itself
during a lift under 1 s. `makeSlider` and `makeJerk` already do this: use their defaults and do not tune `need` / `fade` per object.
`node test/systems.mjs` finds every `make*` call in `src/world/` and checks it; a custom drag object must be tested by hand at that speed.

**Hands** (`player/hands.js`, `ctx.hands`): `set(pose)` resting pose, `play(pose, sec)` gesture, `kick()` jolt,
`holdTool(obj)` (placed at `obj.userData.offset` from the right hand). Poses: idle, reach, hold, pull, wipe, tap, press.
They are drawn in their own overlay scene (camera space), so they never clip into walls.

**Inspect** (`ui/inspect.js`): `ctx.inspect.open(freshModel, {titleKey, details:[{normal, captionKey, onSeen}], onKeep, onBack})`.
A detail fires once when its side is turned to the player. E keeps, Q puts back.
A detail whose `normal` points away (z < 0.3) is hidden: the turn-it-over tip and the 10 s peek are then automatic.
Always give such a model a visible clue on its front (ink showing through, tape, a folded corner).
Kept items: `ctx.inventory` (a Set of ids, listed in the journal as `item_<id>`).

**How-to-play cards** (`ui/cards.js`, strings `card_<id>_title` / `card_<id>_1..n`): a notebook page that pauses the game the first time a mechanic appears.
Add one to `CARDS` (ink drawing in canvas) and a trigger in `TRIGGER` in `main.js` (or `ctx.cards.queue(id)`); it is shown at the next safe moment (never near an enemy: `area.brain.active`, `area.danger()`).
Seen cards (`ctx.cardsSeen`) are saved with the checkpoint, listed in the journal tab "How to play"; Options "How-to-play cards" turns them off.

**Journal viewers:** a kept item is looked at again from the journal (Kept tab, E / click). Each area registers `ctx.addViewer(id, make, thought, before, after)` when it is built; add the item to `ITEM_AREA` (`systems/checkpoint.js`) so the journal can build that area, hidden, after a reload + Continue. Small saved facts (e.g. `photo2`, the team photo was looked at) live in `ctx.flags`, saved with the checkpoint.

**Throw** (`systems/throw.js`): `ctx.thrower.rock(group, x, z)` returns a pickable rock's interactable.
An area may give `splash(pos)` (water ring, returns true if wet). Throwables are reset when the area is entered.
The "G: throw — vibrations attract them" tutorial is shown in step 5, not before.

**Vibration bus** (`systems/vibration.js`, `ctx.vibes`): `emit({pos, strength, source})`, `subscribe(fn)`.
Sources so far: `player` (each footstep: crouch 1, walk 3, run 8, ×2 in water), `throw` (6, or 9 in water), `world`.
Entities subscribe in `onEnter` (subscribers are cleared on every area change). The bus draws nothing:
call `ripples.emit` as well when the player should see it.

**BCT compass** (`ctx.compass.set(pos, strength0to4?)`, `set(null)` = off, for Act II). Without a strength it rises with closeness.

**Guidance** (`systems/guide.js`): `footprints(group, [x,z], [x,z])` (returns a marker interactable),
`chalkArrow(group, x, y, z, ry, onFloor)`, `lamp(group, x, y, z)` (fake light, costs nothing).

---

## 15. Lore (keep all later text consistent with this)

- **1962:** Blackwood is built as a secret seismic/infrasound listening post to detect Soviet nuclear tests through the rock.
  Public cover: "weather and atmospheric observatory". The giant brass horn collects infrasound.
- **1974:** operators detect a repeating 14.2 Hz signal from deep underground, not from any test. Slowed down, its waveform
  looks like many voices singing. The military takes over: **Project SIREN**, to weaponize "the frequency".
- **14 Oct 1978:** first full-power SIREN test. 11 staff dead or missing (Dr. Arthur Vance, lead scientist, among them).
  Lower levels sealed, records classified.
- **2026:** a demolition company hires Julian Vance (29, RF engineer) to decommission it. He finds the sealed levels.
- **Mom** (died 3 years ago of heart failure) taught both kids sign language; Maya has been Deaf since age 7.

Seen in the prologue: Julian's last video call (he tuned the horn to Mom's old voicemails; "I don't think it's her"),
the photo's back ("Mom's 50th — J & M"), the kitchen memory, the gate sign ("Est. 1962"), Julian's van (ID badge,
cold coffee, the demolition work order).

**Also available** (step 4c): `ctx.caption(key, {name, shake, ily})` signed caption with drawn hands, `ctx.say(key, sec)`
thought caption, `ctx.found.add(id)` (needs `item_<id>` and `found_<id>` strings), `ctx.visit(area)` / `ctx.leave()`
for a memory scene (`memory: true` gives warm soft edges and hides hands and HUD), `ctx.phone.video(onLine, done)`.

---

## 16. Assets (pictures and 3D models)

**Where art lives:** concept sheets in `art/concepts/` (source only). The game uses only `assets/images/` (JPG/PNG,
max 1024 px) and `assets/models/` (`.glb`).

**The file:// rule:** Chrome will not load image or model files for WebGL from `file://`, so **never load a file by path**.
`tools/build.js` puts everything in those two folders inside `dist/game.js` (images as data URLs, models as bytes).

**Registry** (`src/assets.js`), by file name without extension:
`url(name)` (CSS, `<img>`), `img(name)` (canvas; decoded once `ready` resolves, and `main.js` waits for it),
`loadModel(name)` (resolves to `null` when the file is missing, so always keep a code-built fallback).

**Add a picture:** drop it in `assets/images/`, use its name, `npm run build`.
**Change concept art:** replace the sheet (same layout), `node tools/crop-concepts.js`, `npm run build`.
Crop boxes (video-call frames `julian_call_1-4`, Shadow Figure sprites `shadow_*`, whose eye positions are in `entities/shadowFigure.js`), cut-out outlines and Mom's hand outlines
(`world/flashback.js`, `world/hospital.js`) are tied to the current layout.
**Add a model:** see `docs/MODELS.md`.

**Checkpoints:** `ctx.checkpoint(id)` saves and shows the toast; add the id to `AREA_OF` in `systems/checkpoint.js`, and make the
area's `onEnter(id)` restore that state. `ctx.death` reloads the last one. Kept items survive; found-only things reset.

**Jump scare:** 3D, filmed by the game camera (no pictures). The area animates its creature for ~0.7 s between `ctx.scare(true, light)` and `ctx.death()` (cut to black, "Signal Lost"); follow Reduce gore and Reduce flashing. See `chase.js` `updateLunge`.
**Credits** (title and end card, key `credits`): keep them while AI-made art, Tripo models are used; the Wailer rig and animations are credited as made in Blender (by Claude), not Mixamo. Maya's arms (`maya_arms.glb`) are BAMEN's CC BY 4.0 model; its full credit line must stay in `credits`, README.md and TEACHER.md.

---

## 17. Release and testing tools

**One switch:** `const DEBUG` in `src/main.js` is `false` for students. For development set it to `true` and run `npm run build`:
F8 (finish a step), F9 (test room with B and K) and `window.dbg` work again. Set it back to `false` before a release.

**Make the student copy** (after `npm run build` with DEBUG false). `tools/release.js` copies the files and
writes `TEACHER.txt` from `docs/TEACHER.md` and makes the zip with forward-slash paths (so it unpacks on Mac and Linux; do not use Compress-Archive):

```powershell
node tools/release.js
```

## 18. Known bugs and limits (end of Chapter 1)

- Thai and Lao text is drafted and not yet checked by a native speaker (`_review` flags).
- Not tried on a real touchpad or by a real student. Play tests used simulated mouse movement.
- High graphics can fall below 30 fps on weak integrated graphics; Low is the default.
- One save per browser (`localStorage`, `systems/checkpoint.js`): "Continue" resumes the last checkpoint; things done after it are lost.
- The objective text shows the door code, but it fades after 5 s; after that the code is in the journal (Q).
- A slow touchpad player relies on `W.atKeypad` (the lure countdown and the Wailer run at half speed while the keypad is open or the wheel turns). 

## 19. Chapter 1 expansion (steps 9–14)

Target: Chapter 1 ≈ **45–50 minutes**. Where this section disagrees with §4, this section wins.

**Flow:** car → outside → **[9] maintenance shed** → service door → Sub-Level 1 corridor (Shadow Figure #1) →
**[10] flooded pump room** (Shadow Figure #2) → **[11] 1978 staff dormitory** → **[12] Julian's work room + hospital flashback** →
Security Wing (power, tape) → **[13] CCTV + [13b] lure and run** → keypad + wheel → **[14] vent crawl escape** →
Sub-Level 4 stairwell → end card.

**New checkpoints:** `shed`, `pump`, `pump_done`, `dorm`, `workroom`, `vent`. Save / Continue must support them.

**Rules for all new parts:** §13 look, §14 systems, touchpad-friendly, clear first-time tips and stuck-hints
(must-act tips stay up to 12 s), F8 skips (DEBUG), en/th/lo text (Thai/Lao `_review`), no audio, offline.

### [9] Maintenance shed (outside, by the tree line, ~4 min)
- The service door now has chains AND a heavy padlock. The crowbar alone can't open it; tip: "The padlock needs cutting."
- Julian's footprints also lead to a small "Grounds Maintenance" shed. Its door is jammed: pry it open with the crowbar (drag).
- Inside, dark: pegboard of 1970s tools, a workbench, a 1978 calendar, **bolt cutters** on the pegboard (pick up, keep).
- Scare: while she is inside, a tall thin silhouette passes the dirty window (lightning-lit), and is gone.
- Found: groundskeeper's logbook page: "Oct 15, 1978. Told to burn the lab coats. Didn't ask why. Didn't sleep."
- At the service door: cut the padlock with the bolt cutters (drag, both hands), then pry the chains as now.

### [10] Flooded pump room (after the Sub-Level 1 end door, ~8 min)
- A large 1978 pump hall, half flooded. Beyond a line the water is too deep (tip "Too deep to cross").
  The way on (stairs down) is under the water at the far end.
- 3 big valve wheels on metal walkways; turn each by dragging (several turns, touchpad-friendly). Each starts a pump.
- Pumps make strong vibration (big silver ripples, shaking pipes). That noise draws the Shadow Figure back:
  second encounter, it stalks the hall. But while a pump runs, Maya's own footsteps are masked
  (show this as a tip): use the noise to move.
- Turning a valve makes noise: the player must pick moments when it is far away.
  Hide spots: behind a pump housing, under a walkway.
- Water level visibly drops in 3 stages. When drained, a drain grate and the stairs down appear.
  The figure sinks into the drain shadow.
- Found: maintenance memo "Pump 2 sticks. Kick it." (pump 2 needs a kick: E after the first turns) and a flooded 1978 hard hat.

### [11] 1978 staff dormitory (quiet room, ~5 min, NO enemy)
- Bunk room for the SIREN staff: 11 bunks, steel lockers (drag open), personal items.
- Found: Okafor's diary (3 pages: excited new job → "the hum follows me to bed" →
  "it sang my mother's lullaby tonight. she died in 1969."); a team photo of the 4 scientists from the tape;
  the staff roster with 11 names, Dr. Arthur Vance's crossed out in pen.
- A transistor radio on a bunk: its dial glows and the needle jumps by itself (visual only).
- Listeners hint (Act II): rhythmic dust puffs rising through the floor grates, ripples coming from UNDER the floor,
  something scratching below.
- One fake scare: a locker door slowly swings open by itself.

### [12] Julian's work room + hospital flashback (~6 min)
- A 1978 technician office Julian took over: his laptop wired into an old patch panel, printouts, empty energy drinks,
  cables everywhere, cassette tapes labelled "Mom VM #1–#6" with dates,
  a whiteboard: "14.2 Hz", "Mom VM #3 → match?", "Maya will FEEL it".
- The laptop shows a waveform player of Mom's voicemail; captions show the transcript:
  "Hi sweetheart, it's Mom. Nothing important. Call me back when you can. Give your sister a hug. Love you both."
- Watching it starts the **hospital flashback** (same memory style as the kitchen, but colder, sadder light):
  a hospital room, Mom in bed, Julian (26) recording her voice on his phone, Maya (23) holding Mom's hand.
  Mom signs to Maya: "Don't let him carry this alone." Hard cut back.
- His **keycard** on the desk opens the Security Wing door (replaces the current way in).
- Found: Julian's notebook page: "If I can make her voice a vibration, Maya can feel it in her bones.
  That's not crazy. That's engineering."

### [13] CCTV tracking (Security Wing, during the Wailer chase)
- **Done (step 13).** `world/cctv.js`: a 2×2 bank on the west wall (x = -8.6, z about -1.5, readable from the console and the pillars; right-click zoom reads it). 4 wall cameras (north wall, NE, SW, SE corners; red LED, droop when dead) render the room into 160×120 targets, one per frame round-robin (High every 25 ms, Low every 50 ms; only while the bank is in view; flashlight shadow map not redrawn; particles hidden). Shader: green B&W, barrel lens, scanlines, grain, `CAM n`, running 03:14 clock. The Wailer gets a pale rim (`ghost(true, 0.3)`) and, drawn in the picture itself (so it bends with the lens and freezes or dies with the feed), a thin red motion-detection box around his projected bounds; a red `MOTION` tag shows only on the one live feed where he is closest to its camera (steady with Reduce flashing). Looking at the bank with zoom held narrows the field of view a little more (`area.zoomMore`, 13°). Each blast kills one feed, nearest camera first (`cctvLogic.pickKill`): static burst, then a cracked frozen frame or `NO SIGNAL`, alternating; the path camera (`cctvLogic.PATH`, CAM 2, aimed along the north wall) never dies, so the way to the blast door is always on a feed. Card `cameras` is shown after power, before the Wailer. `node test/cctv.mjs` checks coverage and the kill order.
- Original plan: after power, the side monitor bank shows 4 live low-res camera feeds (render targets, CCTV look):
  the room from 4 angles + the south door.
- During the chase the player can glance at them to see where the Wailer is. Each blast that breaks monitors
  removes feeds, so tracking gets harder as the chase goes on. Keep the existing reflections too.

### [13b] Lure and run (Security Wing, after the tape; replaces the open-room chase)
- **Done.** Loop: safe room → watch → lure → run → code → wheel → door. `entities/lureLoop.js` (no DOM; `test/lure.mjs` plays it) decides where the Wailer goes; `world/chase.js` draws it; `world/security.js` builds the room.
- **Camera room:** closed room off the west wall (interior x < -5.2, z -4.45..1.0) with the CCTV bank, a control desk with 3 lure buttons (WEST / EAST / STORE, lamps) and a heavy door (E, `shutWant`, collider `doorCol` pushed and spliced live). Shut door: he cannot touch her or see her (`brain.safe`, `brain.doorShut`; the room walls are in `FURNITURE`). He walks to `DOOR_FRONT` and bangs (every `L.beat` s, `L.bang` s: shake, dust, crimson ripple from the door, the door jolts), then walks to `ROAM` and stands. The door cannot be opened while he bangs, and cannot be shut with her in the doorway or him inside.
- **Lure:** a button sends him (`brain.goto(..., 'lure')`, 3.2 m/s) to a PA speaker in the hall (west, east, store; silver ripples from the speaker while it blares); he telegraphs and blasts the speaker (never her), the nearest non-path feed dies, the button lamp dies, he stands there. Each speaker works once. After all three, an ALARM lever appears on the wall above the desk; it works again and again.
- **Run:** a bar on the BCT (`#lurebar`) counts down from the press: `L.first` 14 s the first time, then `L.retry` 11 s; also a big paper strip at the top centre (`#lurebig`: "He comes back in N", shrinking bar, red under 3 s, no blinking so Reduce flashing needs nothing extra). It runs at `W.atKeypad` (half) speed while the keypad is open or the wheel is turning. Keypad code 8-7-9-1, then the wheel on the wall LEFT of the blast door (`makeWheel`, `pixels: 420`, about 3 turns, chest high on a pipe housing with a rod into the frame; it pulls 3 steel bolts back and, when done, the door swings open on its right hinge); code and wheel progress (nearest tenth, flag `wheel_<n>`) are kept between tries and after a death. Wheel done → `escape()` → the old door-lifts sequence → `exit.js`.
- **Too slow:** at 0 he hunts her again (crimson "He's coming back. Get to the camera room!", objective `obj_back`): the old walk, telegraph and blast with cover and LOS. Back in the room with the door shut she is safe. Standing outside the room for `L.away` s while he is idle makes him hunt.
- **Checkpoint `chase`:** saved when he leaves the door (`safe`); she respawns inside the room, door open, he stands at `ROAM`. Flags `lure_<id>` and `code_in` keep the used speakers and the code; partial wheel progress is saved to the nearest tenth.
- Card `lure` (before the first try, shown while nothing can reach her: `area.danger()` is false inside the room). Objectives: `obj_room`, `obj_watch`, `obj_lure`, `obj_door`, `obj_wheel`, `obj_back`. Screens: `docs/screens/security2/`. Tests: `node test/lure.mjs`, `test/wailer.mjs`, `test/cctv.mjs`.

### [14] Vent crawl escape (after the keypad, ~4 min)
- **Done (step 14).** `exit.js` runs twice (`ctx.exitMode` 'door' then 'stairs'): door slams, collapse behind her, pry the low west-wall grate (`makeJerk`), fade to `vent.js`. The duct is 0.55 m cells (2 wide): three high-deck legs (y = 3.2), a scripted slide down a chute, three low-deck legs; `player.crawl` (crouch-only, 0.8 m/s, low swaying camera) and hand poses `crawlA/B` alternate with each stride. Beats are keyed on `s` (metres along the path, `G` in vent.js): Wailer appears under grate 1, stops and rises under grate 2 (`G.look`) and looks up, blast 1 (`G.b1`), drop, blast 2 (`G.b2`) with the ceiling cells at `G.collapse` falling and a blocker collider added. No death; after the collapse, standing still 7 s makes it creak and shows a nudge. End: kick the grate (`makeJerk`), `exitMode = 'stairs'`, stairwell, end card. Zoom on the CCTV bank now drifts onto it and fits all four monitors (`cctv.aim()`).
- Original plan:
- Behind the blast door the corridor has collapsed; the only way is a ventilation duct.
  Crawl: crouch-only movement, low camera, slow.
- Dark metal duct with turns, one vertical drop (slide down), grates in the floor:
  through them she sees the Wailer below, following.
- Its blasts shake the duct: dust, the metal bulges, one section behind her collapses (no way back).
- Exit: kick out a grate into the Sub-Level 4 stairwell (the existing teaser), then the end card.

## 20. What Chapter 2 needs (from `docs/story.txt`)

Reuse what exists: interaction, drag, journal, checkpoints, keypad-style overlays, compass, vibration bus, `exit.js` stairwell.

**Act II, Anechoic Maze:** freight elevator to Sub-Level 4; foam-wedge walls; BCT shuts down (no ripples, compass off);
UV flashlight that reveals Julian's arrows and signs; his camp and video diary (signed, `ui/videoCall.js`);
the Listeners (blind, hunt floor vibration, seen by dust puffs; time steps with ceiling drips);
tuning forks and mercury trays (cymatics puzzle); vault door. Grade: near-black with UV purple.

**Act III, Resonance Core:** brass horn over a shaft; Julian wired to the chair; the Conductor with Mom's porcelain face;
false ripples, then Maya breaks the BCT; frost and swaying chains show the attacks; three capacitor pylons;
implosion. Grade: frost white with copper.

**Ending:** signed conversation, two slow screen-edge pulses, warm amber stairwell.

**New work before starting:** dispose finished areas to free memory,
models for the Listeners and the Conductor, and Chapter 1 fixes from the first class test.

## 21. Chapter 2 plan: Act II, "The Anechoic Maze" (docs/story.txt, about 20 min)

**Not built yet.** Step 15 only prepared the ground (§22). Grade: near-black with UV purple (`ACT2` in `look.js`). Rules of §13 and §14 apply.

**The key design rule.** With the BCT off there are **no ripples and no compass**. Every danger must be visible another way, and the player must learn each cue before it can hurt them:
- dust puffs where a Listener steps (a small powder cloud on the floor, lit by the beam or a faint pale glow);
- ceiling drips (a visible drop and a ring on the floor; steps made on the drip are masked, so the rhythm is the timing tool);
- shaking objects (hanging wedges, a lantern's light, mercury trays shiver) near a Listener or the tuning forks;
- the UV marks: Julian's arrows and signs glow on the walls and floor, and show the safe route and where a Listener has been.
No cue may depend on colour alone (shape and motion carry it too), and **Reduce flashing** slows or steadies every pulse. Tips are small visible text, never audio.

**Areas, in order** (checkpoint ids go into `AREA_OF_2` in `systems/checkpoint.js`; each chapter has its own save):
1. **Freight elevator** (`lift`, ~2 min): the cage descends; concrete turns into foam wedges. Calm. A how-to card for the dark.
2. **Anechoic Chamber, BCT shutdown** (`maze`, ~3 min): the doors open, the BCT flashes red `NO AMBIENT RESONANCE DETECTED`, ripples and compass vanish (`ctx.compass.set(null)`, ripples muted). Checkpoint `chamber`.
3. **UV flashlight and Julian's marks** (same area, ~3 min): the UV torch reveals arrows and ASL signs. Marks lead through the maze; some are warnings.
4. **Julian's camp and signed video diary** (`camp`, ~3 min): sleeping bag, ration cans, cracked phone against a lantern; the diary uses `ui/videoCall.js` and `ctx.caption` with signed hands (text in story.txt). Checkpoint `camp`.
5. **The Listeners** (`maze` far end, ~5 min): blind husks that hunt floor vibration (hearing like `figureBrain`, fed by the vibration bus: crouch 1, walk 3, run 8, water x2). Two or three on patrol; the player times steps to the drips. Stalking, not a chase. Checkpoint `listeners`.
6. **Cymatics puzzle** (`forks`, ~3 min): three steel tuning forks, a rubber mallet, shallow mercury trays; strike a fork, read the pattern on the mercury, match the three frequencies. Visual only. Releases the vault locks. Checkpoint `vault`.
7. **Vault door** (~1 min): the magnetic locks open one by one, the door grinds open (shake, dust).
8. **End card** (`ctx.end()` for Chapter 2; "To be continued", teaser of the Resonance Core).

**Listeners (look and gore).** Pale, twisted researchers; oversized swollen ears stitched shut with copper wire, empty eye sockets. The pictures `listener_full` and `listener_head` are already carried by `dist/ch2.js`. **Reduce gore:** the stitching and sockets become **bandaged** (white wraps over ears and eyes), same silhouette and same behaviour. Jump scare and death follow §8 and §16 (`ctx.scare`, `ctx.death`).

**Checkpoints:** `lift`, `chamber`, `camp`, `listeners`, `vault`.

**Build steps 16 to 21** (set by the project owner):

| Step | Content |
|---|---|
| 16 | Listener model (made by the owner in Tripo, then rigged and animated in Blender; Claude does not build it) |
| 17 | Freight elevator, anechoic maze, BCT shutdown, UV flashlight; checkpoints `lift`, `chamber` |
| 18 | Julian's camp and signed video diary; checkpoint `camp` |
| 19 | The Listeners (stealth, dust puffs, drips); checkpoint `listeners` |
| 20 | Cymatics puzzle, vault door, end card; checkpoint `vault` |
| 21 | Fear pass + class test |

Chapter 2 needs: a `listener` model (docs/MODELS.md), `src/world/*` files for its areas (add them to the `ch2` `private` list in `tools/build.js`), entries in `src/chapters/ch2.js` (`builders`, `start`, `backdrop`, `gone`), strings in en/th/lo (Thai/Lao `_review`), and a test per mechanic. Chapter 2 opens on the title screen once `ctx.end()` of Chapter 1 has run.

## 22. Chapters, bundles and memory (step 15)

- **Bundles** (`tools/build.js`, `npm run build`): `dist/game.js` is the core, `dist/ch1.js` and `dist/ch2.js` are chapters. All are classic IIFE scripts (old-browser target kept). `index.html` loads only the core; `loadChapter(n)` in `main.js` appends `<script src="dist/chN.js">` (no fetch, so file:// works). The start check in `index.html` is unchanged.
- **A chapter's own files:** the `private` regexes in `CHAPTERS` (`tools/build.js`): `src/world/*`, the chapter entry, and the Chapter 1 creatures (`shadowFigure, figureFx, wailer, wailerBrain, lureLoop`). **Everything else in `src/` is shared.** The build stops with an error if a shared file imports a private one.
- **Sharing:** the core puts three.js and every shared file on `window.SF.mods`; a chapter bundle reads them from there (one copy of three.js, one `fx.js`, one set of settings). A new shared file needs nothing; a new chapter-only file must be added to that chapter's `private` list.
- **Pictures and models:** the `images` / `models` lists in `CHAPTERS` say which chapter carries a file; anything not listed is in the core. A picture used by a core file (menus, journal, hands, `dread.js`, `videoCall.js`) must not be in a chapter list. A chapter adds its files with `addAssets()` (`assets.js`) when it loads.
- **Chapter manifest** (`window.SF.chapters.chN`, from `src/chapters/chN.js`): `builders`, `start` (first area, or null), `backdrop` (area behind the title), `gone` (entering the key frees the listed areas), `images`, `models`.
- **Saves:** one per chapter (`silent_frequency_save_v1` for Chapter 1 as before, `silent_frequency_save_ch2_v1`); the chosen chapter is `silent_frequency_chapter_v1`; Chapter 2 is open when `silent_frequency_ch2_open_v1` is `1` (set by `ctx.end()` of Chapter 1, or by Shift + click on the title screen).
- **Warm-up:** after `enter()` (and again when pending models are parsed) `warm()` in `main.js` renders the whole area once, hidden and off-screen parts included, so shaders compile behind the black screen. A hidden group that holds a light is skipped.
- **Memory:** `enter()` calls `disposeArea` for the areas in `gone[name]` and for viewer areas built hidden (`temp`). `systems/dispose.js` frees geometry, materials, textures and shadow maps; three.js uploads a shared one again if it is drawn later. Journal viewers of a freed area are dropped and the journal rebuilds the area on demand (`ITEM_AREA`). Quit to title frees everything but the backdrop.
- **Scripted browser tests:** the Playwright browser blocks file://, so serve the folder with a tiny local http server (same scripts, no fetch); stop it afterwards. The release zip still gets a double-click test.

## 23. Step 17 (done): lift, anechoic maze, BCT shutdown, UV torch

- **Gear** (`systems/gear.js`, `ctx.gear`): the core calls `gear.enter(areaName)` on EVERY area change (`enter()` in main.js), so every area starts from the normal BCT and a plain on/off torch unless `AREA_GEAR` lists it (`maze` = UV torch + dead BCT). `ctx.gear.set({uv, bctOff})` changes it while playing (the lift: torch pickup, then the BCT dies when the doors open: red `bct_nores`, 5 s later `bct_offline`). Dead BCT = `ripples.enabled = false`, `compass.locked`, flat scope, grey panel. Because it is derived from the area, loading `chamber` / `maze_mid` gives both without the pickup, and Chapter 1, New Game and the title backdrop always get everything back. `node test/gear.mjs` plays both cases.
- **Torch:** `player.hasUV`, `player.uv`, `player.mode`; F = `nextMode`. HUD `#flashmode` (only with the torch). New areas of Chapter 2 that keep the torch must be added to `AREA_GEAR`.
- **Lift** (`world/lift.js`, checkpoint `lift` after the torch): torch on a crate, red button, scripted 26 s ride (shaft segments slide past, foam after 38 %), landing; walking out goes to `maze`.
- **Maze** (`world/mazeData.js` = pure data, `world/maze.js` = 3D, `world/wedges.js` = instanced pyramids): 3 m cells, a snake of five corridors (68 cells, about 70 s of pure walking), a 3x3 room, 7 stubs of 1-2 cells. Checkpoints `chamber` (entry) and `maze_mid`. UV marks are plywood boards with paint that glows only in the UV beam (CPU cone test per mark, 3 s afterglow); an arrow on the wall ahead at every turn and one every 3-4 cells (`test/maze.mjs` checks the gaps). Landmarks in white light: lanterns, red cable, broken tube, racks, hazard tape, crates. The end door (`obj_maze_door`) leads to Julian's camp (§24).
- **Scares** (visual only, once per run, saved flags): dust from the ceiling (`fear_dust`), a 2 m panel of wedges that slides out when looked at (`fear_wedge`), a hanging wedge that sways until looked at. Reduce flashing: slower, softer, no flicker.
- Card `dark` (the BCT is dead, torch settings, UV paint). Screens: `docs/screens/ch2/`.

## 24. Step 18 (done): Julian's camp and video diary

- **Camp** (`world/camp.js`, area `camp`, checkpoint `camp`, gear = torch + dead BCT): the maze's end door now goes here (`ctx.goto('camp')`). A safe foam room: sleeping bag, cans, lantern, crate table with the cracked phone, and Julian's drawings of the three tuning forks. The far door shows the Chapter 2 end card ("to be continued", strings `end2_*`) once the diary was watched (flag `diary_seen`).
- **Fork data** (`world/forkData.js`): the three forks and their mercury patterns (`FORKS`, `patternRings`). The sketches and the step 20 puzzle MUST both read it. `test/forks`-style checks are in `test/diary.mjs`.
- **Diary** (`ui/diary.js`, `ctx.diary.play(entries, done(completed))`): stills through `drawCall` (the webcam look), a large caption each (`diary_1..4`), end in static. Never moves on by itself; Space / E / Enter / click go on only `LOCK` = 1.5 s after an entry appears; Q closes early. The game is paused while it is open. Finishing the first time keeps the item `julianphone` (journal Kept tab replays it, `ITEM_AREA`) and saves the checkpoint. Entry 4 teaches what step 19 will have: crouch, move slowly, never run, throw to lure, dust where they step (no drip rhythm).
- **Pictures:** only existing ones (`julian_call_2/3/4`, `listener_head`, `picture2` for Reduce gore). What better pictures must show: `docs/diary_pictures.md`. Players never see placeholder text.
- **Signs in the maze:** only `ily` is a real ASL sign. The two `palm` marks were removed (not a real sign). `x` is a warning and `jarrow` is Julian's J + arrow: neither is called ASL. Screenshots: `docs/screens/ch2/20-24`.

## 25. Step 19 (done): the Listeners

- **Camp props** redone in `world/camp.js`: quilted blue-grey sleeping bag, rusty cans, a real lantern (frame, glass, handle), a black cracked phone. The light sits higher so nothing is blown out.
- **Area `listeners`** (`world/listeners.js`, data in `world/listenersData.js`, look `entities/listener.js`, brain `entities/listenerBrain.js` = pure, `node test/listeners.mjs`). The camp's door goes here; the steel door at the far end goes to the vault room (§26); the Listeners hold still during the fade. Checkpoints `listeners` (stage 1), `listeners_b`, `listeners_c` (saved on crossing, even while hunted: a reload resets the Listeners). Gear = torch + dead BCT.
- **Stages:** A, one Listener caged behind a fence (it lunges at the bars, never catches; cans pass through the fence, `area.throwColliders`); B, one with a rack and a clear route; C, two, passable by crouching alone. Every gap is at least 4 m (test checks it with a 0.9 m radius).
- **Hearing:** standing and crouching are never heard; walking only within 2.5 m; running and throws within 12 m. A thrown can pulls it over. Every threat goes through ALERT first (1.6 s; 2.4 s after 3 deaths at that stage, plus a hint). Noise in the last 0.4 s of the alert is a lunge (so she has 1.2 s, or 2.0 s, to stop); earlier noise is forgiven. A silent alert makes it investigate but stop 2.5 m short, listen 3.2 s, then turn away. Speeds: patrol 0.38, investigate 0.9, lunge 4 m/s.
- **Drip:** a leak with a visible bead, drop, ring and pale pool every 2.4 s; a walking or crouching step within +-0.35 s of the impact and 3.2 m of the puddle is not heard (running still is). A bonus only.
- **Readability:** every Listener has a faint self-glow and a cold rim (`rimLight` in `entities/listener.js`; the ear stitches are pushed out and glow copper), a brighter hemisphere, three lamps over the patrols and fake wall lamps. The jump scare pins the `head` bone 0.7 m before her eyes (`pin`), nods it to face her and lights it with its own light (intensity 0 otherwise). Bones are `head`, `handL`, `handR` (GLTFLoader drops the dots). The crawl clip's stride is short (about 0.16 m/s), so it plays about 2.4x on patrol and is capped at 4x when investigating (it slides a little there).
- **Props** (`world/ch2Props.js`, `assets/models/props/ch2_props.glb`, carried by `ch2.js`): `addProp(parent, name, fallback)` for Phone, Can, SleepingBag, Vault (TuningFork and MercuryTray wait for step 20). The roots sit side by side in the file, so always set the position. The vault is merged per material in three groups that stay separate for step 20: VaultFrame, VaultDoor (pivot = left hinge) and VaultWheel (inside the door, turns by itself).
- **Foam** (`world/wedges.js`): a tile is 3 blunt wedges (30 triangles), neighbours turned 90 degrees. `wedgeMesh` returns chunks with a flat textured level beyond 16 m (triangles are the frame cost). `baffle()` is the loose hanging piece. Dust puffs use `Particles` with `puff: true` (swell and fade over their life).
- **Cues with the BCT off:** dust where hands land, hanging wedges that sway when one is near, a steady tremble, and on notice a freeze with the Alert clip, an ear icon that fills and a ring on the floor (no flashing). Reduce gore shows ListenerBandage, otherwise ListenerStitches.
- **Card `listeners`** (blind: only noise matters, no word about hiding) shown at the start; tips per stage; the throw key stays up while she holds a can; cans that land in the cage or far away return home.


## 26. Step 20 (done): the vault room, Chapter 2 end

- **Area `forks`** (`world/forks.js`, checkpoint `vault`, gear = torch + dead BCT): a sealed foam room after the Listener hall (no Listener exists there). Three tuning forks and mercury trays on a bench, three lock plates above them, Julian's drawing again, the round vault door ahead. Maya holds the mallet; E strikes. The pattern stays 7 s; strike again any time.
- **Rule** (`world/forksLogic.js`, `node test/forks.mjs`): locks want forks in `ORDER` (B, C, A). A wrong fork only fails the current lock (no reset). After 2 wrong strikes: a text hint and a white arrow over the right fork. The current lock has an arrow, a thick border and a brighter plate; open locks have a tick. Locks are saved (flags `lock_1..3`), also when quitting mid-opening.
- **Patterns** differ by ring and bump count (`world/forkData.js`, bumps 20% deep); `world/forkArt.js` draws them for the camp sketch, the vault room and the plates.
- **Ending:** wheel turns, door swings (about 10 s), `ctx.end()`. `silent_frequency_ch2_done_v1` marks Chapter 2 complete on the title screen (tick + line).
- **Doors** (`world/door.js`): one steel bulkhead with a lamp, used at the maze end, both camp doors and the hall end.

## 27. Step 21 part 1: automated playtest

`tools/playtest/` drives the built game with real keys and mouse (see the header of `lib.mjs`): `play.mjs careful|careless|lost` plays Chapter 2 to the end card, `checkpoints.mjs` checks Continue / Quit to Title / New Game at every Chapter 2 checkpoint with each option and language, `ch1.mjs` (DEBUG build) runs Chapter 1 through by calling each interaction directly. The bot knows the map and reads positions, so it says nothing about whether a person can find the way.

## 28. The deep maze (the owner's map)

Order: lift → trail (`maze`) → camp → Listener hall → **deep maze (`deep`)** → vault room. The walls are `docs/maze_E2.txt` **exactly** (bundled as text; never draw a different map, the owner changes it).
- `world/deepData.js` (pure, `node test/deep.mjs` checks thousands of runs): one seed (flag `seed_<n>`) picks which fork is in which F room, 5 blocked links (never cutting anything off) and Julian's arrows (real ones have a J; old flaking ones point into side ways, never dead ends). Flag `hard` = Hard (fewer arrows, no hints), chosen at New Game.
- `world/deep.js`: sectors of 5 cells, drawn only within 32 m. Forks are flags `fork_<id>`; checkpoints `deep`, `fork_r<i>` (respawn beside room i). The door at E needs all three.
- **Roaming Listeners** (`entities/roamBrain.js`, pure, `node test/roam.mjs`): one from the start, two after the second fork. They know only noise they heard and the rough part of the maze she is in. Crouching is never heard; with a fork in her hand walking carries 9 m and running 20 m (sound travels along corridors). Every threat is an alert first. They never step on the foam mats (every dead end). Hard hears 1.35x further, in the hall too. The ear sign goes to the screen when she cannot see the one that heard her.
- **Her chalk** (X, in `world/deep.js`): pale grainy ring or arrow, seen only in the UV beam, at most 60, saved as `chalk:...` flags with the checkpoint (marks drawn since then survive a death). `card()` textures stay blank until `.paint()` is called.
