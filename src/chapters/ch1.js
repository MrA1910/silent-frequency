// Chapter 1 "Rain on Concrete": every area of the prologue and Act I, registered with the core (main.js loadChapter).
// Built to dist/ch1.js; its pictures and models (tools/build.js CHAPTERS) come in with it.
import { images, models } from 'virtual:assets';
import { buildFlashback } from '../world/flashback.js';
import { buildPrologue } from '../world/prologue.js';
import { buildSublevel1 } from '../world/sublevel1.js';
import { buildPumproom } from '../world/pumproom.js';
import { buildDorm } from '../world/dorm.js';
import { buildSecurity } from '../world/security.js';
import { buildWorkroom } from '../world/workroom.js';
import { buildHospital } from '../world/hospital.js';
import { buildExit } from '../world/exit.js';
import { buildVent } from '../world/vent.js';
import { buildTestroom } from '../world/testroom.js';

window.SF.chapters.ch1 = {
  id: 1, images, models,
  builders: { flashback: buildFlashback, prologue: buildPrologue, sl1: buildSublevel1, pump: buildPumproom, dorm: buildDorm, workroom: buildWorkroom,
    hospital: buildHospital, security: buildSecurity, exit: buildExit, vent: buildVent, testroom: buildTestroom },
  start: 'prologue',      // the area a new game begins in (it has intro() and introLength)
  backdrop: 'prologue',   // shown behind the title screen
  // Entering the key frees the areas listed (geometry, materials, textures): the player cannot go back to them.
  // A checkpoint or a journal item rebuilds an area when it is needed again.
  gone: { sl1: ['prologue', 'flashback'], pump: ['sl1'], dorm: ['pump'], workroom: ['dorm'], security: ['workroom', 'hospital'], exit: ['security'] },
};
