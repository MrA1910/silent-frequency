# Julian's video diary: pictures

The diary (`src/world/camp.js`, `ENTRIES`) uses only pictures that already exist. Better pictures can replace them: drop a file in `assets/images/`
(JPG, portrait 3:4, about 540 x 720, max 1024 px), change `picture` in `ENTRIES`, and add it to the `images` list of Chapter 2 in `tools/build.js` if only this chapter uses it.
No hands, no signing and no text in any picture (the captions are drawn by the game). The look of a bad webcam is added in code.

| # | Now used | `picture2` (Reduce gore) | A better picture would show |
|---|---|---|---|
| 1 | `julian_call_3` Julian, blood under his nose, looking into the camera | `julian_call_2` | Julian close to the lens, lit by a lantern from the side, tired and frightened, glasses on. Blood dried under his nose (the Reduce gore version has none). The camp foam wedges behind him. |
| 2 | `julian_call_2` Julian, wide-eyed | none | The same Julian, a little further from the lens, looking up past the camera as if at a sound. Behind him, one dark doorway. |
| 3 | `listener_head` a Listener's head | `julian_call_4` | A Listener standing between foam wedges, seen from the front, half in shadow: pale, bald, empty eye sockets, swollen ears stitched shut with copper wire. The Reduce gore version has bandages over the eyes and ears and no wire. |
| 4 | `julian_call_4` Julian with a figure in a doorway behind him | none | Julian pointing down at the floor with one finger, looking at the camera. Behind him, a Listener far away at the end of a corridor, small, with a faint puff of dust at its feet. |

Notes
- Entries 1 and 2 may use the same face; only the mood changes. Entry 4 must not show Julian's hands signing anything.
- Entry 3 follows `docs/story.txt`: pale, twisted researchers who tore out their own eyes, with swollen ears stitched shut with copper wire.
