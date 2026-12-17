# The Silent Frequency

A first-person horror game with **no sound at all**, made for Deaf players and scary for hearing players too. Maya Vance, Deaf since she was seven, drives to a Cold War listening station that was sealed in 1978 to find her brother Julian, who stopped answering three days ago. Everything another game would tell you with sound, this one tells you with your eyes: ripples at the edge of the screen for footsteps and danger, camera shake, a noise meter on your wrist, sign language, and words you have to read from people's lips.

> **Rated 16+.** Psychological horror, strong jump scares, blood and injuries.
>
> **Photosensitivity warning:** the game uses strobe lights and flashes. "Reduce flashing" is on by default; if you are sensitive to flashing light, leave it on or do not play.

| | |
|---|---|
| ![Title screen drawn as a taped notebook page](docs/screens/readme-title.jpg) | ![Rainy path to the Blackwood Observatory](docs/screens/readme-outside.jpg) |
| ![Flooded corridor in Sub-Level 1](docs/screens/readme-sublevel.jpg) | ![The dark Security and Monitoring Wing](docs/screens/readme-security.jpg) |

## Play offline

1. Download this project (on GitHub: **Code > Download ZIP**) and unzip it.
2. Double-click `index.html` to open it in **Chrome** or **Edge**.

That is all. No installation, no internet, no build step.

**Play online** (coming later): https://mra1910.github.io/silent-frequency/

## Controls

Keyboard with a mouse or touchpad.

| Key | Action |
|---|---|
| Mouse | Look |
| W A S D | Move |
| Shift (hold) | Run (loud) |
| C / Ctrl | Crouch-walk (almost silent) |
| E | Interact, pick up, read; keep an inspected item |
| Left click, move, click | Drag doors, lids and drawers; wipe; pry |
| R / A / D / W / S | Turn an inspected item (R flips it over) |
| G (hold, release) | Aim and throw a carried object |
| Right mouse or Z | Zoom / read lips |
| F | Flashlight |
| Q | Journal; put back an inspected item |
| H | Easy mode: hold E instead of dragging |
| Esc | Pause menu (language, brightness, options) |

## Languages

English, Thai (ไทย) and Lao (ລາວ). Switch on the title screen or in the pause menu. The Thai and Lao text is a draft that has not yet been checked by a native speaker.

## Accessibility

- No audio at all: nothing in the game depends on hearing
- Directional, colour-coded screen-edge ripples for footsteps, drips and danger, with adjustable intensity
- An on-screen meter showing how much noise you are making
- Signed dialogue with captions and animated hands; lip-reading subtitles
- Reduce flashing (on by default) and Reduce gore options
- Brightness setting and four subtitle sizes
- Easy mode (hold E instead of dragging), click or hold drag modes, touchpad-friendly zoom, mouse sensitivity
- Stuck-hints, a journal with your objective and clues, and checkpoints

## For teachers

See [docs/TEACHER.md](docs/TEACHER.md).

## How it was made

Built with [Three.js](https://threejs.org/) and [Claude Code](https://claude.com/claude-code), in plain HTML and JavaScript. 3D models were made with [Tripo AI](https://www.tripo3d.ai/), the Wailer rig and animations were made in Blender (by Claude), Maya's arms are a modified CC BY 4.0 model (see Credits), and the concept art was made with AI.

To change the game you need Node.js:

```sh
npm install
npm run build   # rebuilds dist/game.js, which index.html loads
```

## Credits & licences

Made by **Ahnan Siphaxay**.

| What | Licence |
|---|---|
| Source code | [MIT](LICENSE) |
| Story, characters, text and art | [CC BY-NC 4.0](LICENSE-ASSETS) |
| [Three.js](https://github.com/mrdoob/three.js) | MIT |
| [Noto Sans fonts](https://fonts.google.com/noto) | [SIL Open Font License](fonts/LICENSE-noto-sans.txt) |
| 3D models, made with [Tripo AI](https://www.tripo3d.ai/) | [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/), credit Tripo AI |
| Outdoor props (fence, trees, logs, rocks, plants), `assets/models/props/` | [Poly Haven](https://polyhaven.com) (polyhaven.com), CC0 |
| Wailer rig and animations | Made in Blender (by Claude) |
| Maya's first-person arms | [FREE GameReady [FPS Female Arms]](https://skfb.ly/pM9UI) by BAMEN, licensed under [CC BY 4.0](http://creativecommons.org/licenses/by/4.0/). Modified: cut to forearms, added sleeves, fingerless gloves and a wrist device. |
