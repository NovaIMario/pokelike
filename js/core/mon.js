// Creating creatures, stats, experience, learning moves and evolving. No DOM.
import { SPECIES } from '../data/species.js';
import { MOVES } from '../data/moves.js';
import { defaultRng, randInt } from './rng.js';

export const MAX_LEVEL = 100;
export const STATS = ['atk', 'def', 'spd'];
export const xpFor = L => (L <= 1 ? 0 : Math.floor(L ** 3 * 0.8));

let uidCounter = 0;
const newUid = rng => Date.now().toString(36) + (uidCounter++).toString(36) + Math.floor(rng() * 1e6).toString(36);

/** Recompute max HP and stats from species, level and genes (0-15 per stat). */
export function calcStats(m) {
  const b = SPECIES[m.sp].base, L = m.level, g = m.genes;
  m.maxhp = Math.floor((2 * b.hp + g.hp) * L / 100) + L + 10;
  for (const s of STATS) m[s] = Math.floor((2 * b[s] + g[s]) * L / 100) + 5;
  return m;
}

/** The (up to) four most recent moves a species knows at a level. */
export function movesAt(sp, level) {
  const out = [];
  for (const [l, id] of SPECIES[sp].learn) if (l <= level && !out.includes(id)) out.push(id);
  return out.slice(-4);
}

export const newMove = id => ({ id, pp: MOVES[id].pp });

/**
 * Make a creature. opts.genes: a number (all stats) or an object; random if omitted.
 * opts.moves overrides the learnset.
 */
export function makeMon(sp, level, rng = defaultRng, opts = {}) {
  if (!SPECIES[sp]) throw new Error('unknown species ' + sp);
  let genes = opts.genes;
  if (genes == null) genes = { hp: randInt(rng, 0, 15), atk: randInt(rng, 0, 15), def: randInt(rng, 0, 15), spd: randInt(rng, 0, 15) };
  else if (typeof genes === 'number') genes = { hp: genes, atk: genes, def: genes, spd: genes };
  const m = {
    uid: newUid(rng), sp, level, xp: xpFor(level), genes,
    moves: (opts.moves || movesAt(sp, level)).map(newMove),
    status: null, slp: 0,
  };
  calcStats(m);
  m.hp = m.maxhp;
  return m;
}

export const types = m => SPECIES[m.sp].types;
export const traitOf = m => SPECIES[m.sp].trait;
export const isFainted = m => m.hp <= 0;

/** Full heal: HP, status and PP. */
export function healMon(m) {
  m.hp = m.maxhp;
  m.status = null; m.slp = 0;
  for (const mv of m.moves) mv.pp = MOVES[mv.id].pp;
}

/**
 * Raise the level by one. Returns the moves the species learns at the new level
 * (the caller decides whether to teach them).
 */
export function levelUp(m) {
  if (m.level >= MAX_LEVEL) return [];
  m.level++;
  const oldMax = m.maxhp;
  calcStats(m);
  if (m.hp > 0) m.hp += m.maxhp - oldMax;
  return SPECIES[m.sp].learn.filter(([l]) => l === m.level).map(([, id]) => id);
}

/** Add experience; returns how many levels are now due (call levelUp that many times). */
export function addXp(m, amount) {
  m.xp += amount;
  let due = 0;
  while (m.level + due < MAX_LEVEL && m.xp >= xpFor(m.level + due + 1)) due++;
  return due;
}

/** Teach a move. Returns 'learned', 'known' or 'full' (caller must choose a move to forget). */
export function teach(m, id) {
  if (m.moves.some(x => x.id === id)) return 'known';
  if (m.moves.length < 4) { m.moves.push(newMove(id)); return 'learned'; }
  return 'full';
}

export function replaceMove(m, slot, id) { m.moves[slot] = newMove(id); }

/** Species this creature should evolve into right now, or null. */
export function evolutionFor(m) {
  const evo = SPECIES[m.sp].evo;
  return evo && m.level >= evo[0] ? evo[1] : null;
}

/** Evolve in place, keeping the damage taken. Returns moves learned at the current level by the new form. */
export function evolve(m, to) {
  const lost = m.maxhp - m.hp;
  m.sp = to;
  calcStats(m);
  m.hp = m.hp > 0 ? Math.max(1, m.maxhp - lost) : 0;
  return SPECIES[to].learn.filter(([l]) => l === m.level).map(([, id]) => id);
}
