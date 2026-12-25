// Checkpoints (no DOM). Kept items survive a death; things only looked at go back to what they were at the save.
export const AREA_OF = { car: 'prologue', outside: 'prologue', shed: 'prologue', sl1: 'sl1', afterFigure: 'sl1', pump: 'pump', pump_done: 'pump', dorm: 'dorm', workroom: 'workroom', security: 'security', security_tape: 'security', chase: 'security', vent: 'vent' };

// Which area builds the viewer for each keepable item (the journal looks them up again after a reload). test/figure.mjs checks the list.
export const ITEM_AREA = { badge: 'prologue', crowbar: 'prologue', cutters: 'prologue', okafor: 'sl1', memo: 'sl1', pumpmemo: 'pump', hardhat: 'pump',
  teamphoto: 'dorm', roster: 'dorm', keycard: 'workroom', glasses: 'security', logbook: 'security', wrapper: 'security', printout: 'security',
  julianphone: 'camp' };   // camp: Chapter 2, see AREA_OF_2

// Chapter 2's checkpoints are added here with its areas (CLAUDE.md §21). Each chapter keeps its own save.
export const AREA_OF_2 = { lift: 'lift', chamber: 'maze', maze_mid: 'maze', camp: 'camp', listeners: 'listeners', listeners_b: 'listeners', listeners_c: 'listeners',
  deep: 'deep', fork_r0: 'deep', fork_r1: 'deep', fork_r2: 'deep', vault: 'forks' };   // fork_r<i>: the fork in room i has just been taken
const CHAPTER = { 1: { areaOf: AREA_OF, key: 'silent_frequency_save_v1' }, 2: { areaOf: AREA_OF_2, key: 'silent_frequency_save_ch2_v1' } };
export const areaOf = chapter => CHAPTER[chapter].areaOf;

// The last checkpoint also goes to localStorage, so "Continue" works after the browser is closed.
export function makeCheckpoints(inventory, found, cards = new Set(), flags = new Set(), chapter = 1) {
  const KEY = CHAPTER[chapter].key, AREAS = CHAPTER[chapter].areaOf;
  let at = null, seen = [], kept = [], cardIds = [], flagIds = [];
  try {
    const s = JSON.parse(localStorage.getItem(KEY));
    if (s && Object.hasOwn(AREAS, s.at)) {
      seen = [...s.found]; kept = [...s.inventory]; cardIds = s.cards || []; flagIds = s.flags || []; at = s.at;
    }
  } catch (e) { /* no storage, or a broken save: start without one */ }
  return {
    save(id) {
      at = id; seen = [...found]; kept = [...inventory]; cardIds = [...cards]; flagIds = [...flags];
      try { localStorage.setItem(KEY, JSON.stringify({ at, found: seen, inventory: kept, cards: cardIds, flags: flagIds })); } catch (e) { /* ignore */ }
    },
    // restores the journal and returns the checkpoint id
    load() {
      for (const x of kept) inventory.add(x);   // the title backdrop rebuilds the car, which empties her pockets
      for (const x of cardIds) cards.add(x);
      for (const x of flagIds) flags.add(x);   // cards seen after the save stay seen: no repeat after a death
      found.clear(); for (const x of [...seen, ...inventory]) found.add(x);
      return at;
    },
    // the car is the very start: nothing to continue
    get canContinue() { return !!at && at !== 'car'; },
    clear() {
      at = null; seen = []; kept = []; cardIds = []; flagIds = [];
      try { localStorage.removeItem(KEY); } catch (e) { /* ignore */ }
    },
  };
}
