// Shared game state and small helpers used by every part of the game.
import { SPECIES } from '../data/species.js';
import { ITEMS } from '../data/items.js';
import { healMon } from '../core/mon.js';
import { hideDlg } from '../ui.js';

export const G = {
  S: null,          // the saved game (see save.js)
  mode: 'title',    // title | intro | world | battle | evolve | hof
  busy: false,      // a script (dialog, battle, menu...) is running
  fade: { a: 0, c: '#000' },
  banner: null,     // { text, t } map name plate
  screen: null,     // extra canvas drawing above the scene while a menu is open: { draw(c, t) }
  rng: Math.random,
  debug: false,
};

export const nm = m => m.nick || SPECIES[m.sp].name;
export const spName = id => SPECIES[id].name;
export const firstAlive = () => G.S.party.find(m => m.hp > 0) || null;
export const anyAlive = () => G.S.party.some(m => m.hp > 0);
export const healParty = () => G.S.party.forEach(healMon);
export const seenCount = () => Object.keys(G.S.seen).length;
export const caughtCount = () => Object.keys(G.S.caught).length;
export const hasBadge = id => !!G.S.flags[id];

export function markSeen(sp) { G.S.seen[sp] = true; }
export function markCaught(sp) {
  const fresh = !G.S.caught[sp];
  G.S.seen[sp] = G.S.caught[sp] = true;
  return fresh;
}

export const itemCount = id => G.S.bag[id] || 0;
export function addItem(id, n = 1) { G.S.bag[id] = (G.S.bag[id] || 0) + n; }
export function takeItem(id, n = 1) {
  if ((G.S.bag[id] || 0) < n) return false;
  G.S.bag[id] -= n;
  if (G.S.bag[id] <= 0) delete G.S.bag[id];
  return true;
}
export const itemName = (id, n = 1) => {
  const name = ITEMS[id].name;
  if (n === 1) return name;
  return /[^aeiou]y$/.test(name) ? name.slice(0, -1) + 'ies' : name + 's';
};

/** Put a new creature in the party, or the box if the party is full. Returns where it went. */
export function addMon(m) {
  if (G.S.party.length < 6) { G.S.party.push(m); return 'party'; }
  G.S.box.push(m);
  return 'box';
}

/** Run a script: block world input until it finishes. Errors are logged, not fatal. */
export async function run(fn) {
  if (G.busy) return;
  G.busy = true;
  try { await fn(); } catch (e) { console.error(e); }
  hideDlg();
  G.busy = false;
}
