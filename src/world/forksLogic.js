// The vault puzzle (step 20), no three.js, no DOM (test/forks.mjs). Three locks, each wants one fork's pattern, in this order.
// A wrong fork only fails the current lock: opened locks stay open. After HINT_AFTER mistakes on a lock a hint is due.
// Every wrong strike counts: it is what the player sees (an X on the lock).
export const ORDER = ['mid', 'small', 'big'];   // B, C, A
export const HINT_AFTER = 2;

export function makeLocks(order = ORDER) {
  let open = 0, wrong = 0;
  return {
    get open() { return open; },
    get done() { return open >= order.length; },
    get want() { return order[open] || null; },
    get hint() { return open < order.length && wrong >= HINT_AFTER; },
    // -> 'open' (this lock opened) | 'wrong' | 'done' (all open already: just look)
    strike(id) {
      if (open >= order.length) return 'done';
      if (id === order[open]) { open++; wrong = 0; return 'open'; }
      wrong++;
      return 'wrong';
    },
    restore(n) { open = Math.max(0, Math.min(order.length, n)); wrong = 0; },
  };
}
