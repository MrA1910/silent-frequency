// Checkpoints (no DOM). Kept items survive a death; things only looked at go back to what they were at the save.
export const AREA_OF = { car: 'prologue', outside: 'prologue', shed: 'prologue', sl1: 'sl1', afterFigure: 'sl1', pump: 'pump', pump_done: 'pump', dorm: 'dorm', workroom: 'workroom', security: 'security', security_tape: 'security', chase: 'security' };

const KEY = 'silent_frequency_save_v1';

// The last checkpoint also goes to localStorage, so "Continue" works after the browser is closed.
export function makeCheckpoints(inventory, found) {
  let at = null, seen = [], kept = [];
  try {
    const s = JSON.parse(localStorage.getItem(KEY));
    if (s && Object.hasOwn(AREA_OF, s.at)) {
      seen = [...s.found]; kept = [...s.inventory]; at = s.at;
    }
  } catch (e) { /* no storage, or a broken save: start without one */ }
  return {
    save(id) {
      at = id; seen = [...found]; kept = [...inventory];
      try { localStorage.setItem(KEY, JSON.stringify({ at, found: seen, inventory: kept })); } catch (e) { /* ignore */ }
    },
    // restores the journal and returns the checkpoint id
    load() {
      for (const x of kept) inventory.add(x);   // the title backdrop rebuilds the car, which empties her pockets
      found.clear(); for (const x of [...seen, ...inventory]) found.add(x);
      return at;
    },
    // the car is the very start: nothing to continue
    get canContinue() { return !!at && at !== 'car'; },
    clear() {
      at = null; seen = []; kept = [];
      try { localStorage.removeItem(KEY); } catch (e) { /* ignore */ }
    },
  };
}
