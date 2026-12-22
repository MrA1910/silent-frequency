// Chapter 2 "The Anechoic Maze" (plan: CLAUDE.md §21). Built to dist/ch2.js. Step 17: the lift and the chamber; the camp, the Listeners and the vault come next.
import { images, models } from 'virtual:assets';
import { buildLift } from '../world/lift.js';
import { buildMaze } from '../world/maze.js';
import { buildCamp } from '../world/camp.js';
import { buildListeners } from '../world/listeners.js';

window.SF.chapters.ch2 = {
  id: 2, images, models,
  builders: { lift: buildLift, maze: buildMaze, camp: buildCamp, listeners: buildListeners },
  start: 'lift',          // the first area of a new game (its intro() runs)
  backdrop: null,         // an empty room behind the title screen
  gone: { maze: ['lift'], camp: ['maze'], listeners: ['camp'] },
};
