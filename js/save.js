// The saved game: creating it, loading it, and upgrading saves from version 1. No DOM; storage is passed in.
import { SPECIES } from './data/species.js';
import { MOVES } from './data/moves.js';
import { ITEMS } from './data/items.js';
import { MAPS, START } from './data/maps.js';
import { calcStats, movesAt, newMove, xpFor, MAX_LEVEL } from './core/mon.js';
import { walkable, tileAt } from './core/world.js';

export const SAVE_KEY = 'wildling-tales-save';
export const VERSION = 2;

const HOME_HEAL = { map: 'home', x: 6, y: 4, dir: 'up', ret: [] };

export function newState() {
  return {
    v: VERSION, name: 'Nova', look: 0,
    map: START.map, x: START.x, y: START.y, dir: START.dir,
    ret: [], // the doors we came in through, innermost last: { map, x, y, door }
    party: [], box: [],
    bag: {},
    money: 3000,
    flags: {},
    seen: {}, caught: {},
    starter: null,
    repel: 0,
    playMs: 0,
    lastHeal: { ...HOME_HEAL },
    settings: { textSpeed: 1, music: 2, sfx: 2, daynight: true },
    hof: [],
    stats: { steps: 0, battles: 0, trainers: 0, caught: 0 },
  };
}

const STARTER_LINES = [['cindercub', 'blazebear', 'infernox'], ['sproutle', 'thornback', 'verdolith'], ['driplet', 'tidalisk', 'glaciath']];

/** Make a stored creature valid: known species, known moves, sane level, stats recomputed. */
function fixMon(raw) {
  if (!raw || !SPECIES[raw.sp]) return null;
  const level = Math.max(1, Math.min(MAX_LEVEL, Math.floor(+raw.level || 1)));
  const g = raw.genes && typeof raw.genes === 'object' ? raw.genes : null;
  const gene = v => Math.max(0, Math.min(15, Math.floor(Number.isFinite(+v) ? +v : 8)));
  const ids = (raw.moves || []).map(x => (typeof x === 'string' ? x : x && x.id)).filter(id => MOVES[id] && id !== 'struggle');
  const moves = [...new Set(ids)].slice(0, 4);
  const m = {
    uid: typeof raw.uid === 'string' ? raw.uid : 'm' + Math.random().toString(36).slice(2, 10),
    sp: raw.sp, level,
    xp: Math.max(xpFor(level), Math.min(xpFor(level + 1) - 1, Math.floor(+raw.xp || 0))),
    genes: { hp: gene(g?.hp), atk: gene(g?.atk), def: gene(g?.def), spd: gene(g?.spd) },
    moves: (moves.length ? moves : movesAt(raw.sp, level)).map(id => {
      const old = (raw.moves || []).find(x => x && x.id === id);
      const pp = old && Number.isFinite(+old.pp) ? Math.max(0, Math.min(MOVES[id].pp, +old.pp)) : MOVES[id].pp;
      return { ...newMove(id), pp };
    }),
    status: ['brn', 'psn', 'par', 'slp', 'frz'].includes(raw.status) ? raw.status : null,
    slp: Math.max(0, Math.floor(+raw.slp || 0)),
  };
  if (m.status === 'slp' && !m.slp) m.slp = 2;
  calcStats(m);
  const frac = raw.maxhp > 0 && Number.isFinite(+raw.hp) ? Math.max(0, Math.min(1, raw.hp / raw.maxhp)) : 1;
  m.hp = Math.round(m.maxhp * frac);
  if (frac > 0 && m.hp === 0) m.hp = 1;
  if (raw.nick && typeof raw.nick === 'string') m.nick = raw.nick.slice(0, 12);
  return m;
}

function placeIsValid(S) {
  const m = MAPS[S.map];
  return !!m && walkable(tileAt(m, S.x, S.y));
}

/** Upgrade or repair anything that came out of storage. Returns a valid state, or null. */
export function migrate(raw) {
  if (!raw || typeof raw !== 'object' || !Array.isArray(raw.party)) return null;
  const S = newState();
  if (raw.v === VERSION) {
    Object.assign(S, raw);
    S.settings = { ...newState().settings, ...(raw.settings || {}) };
    S.stats = { ...newState().stats, ...(raw.stats || {}) };
    S.flags = { ...(raw.flags || {}) };
    S.seen = { ...(raw.seen || {}) };
    S.caught = { ...(raw.caught || {}) };
    S.ret = Array.isArray(raw.ret) ? raw.ret.filter(r => r && MAPS[r.map]) : [];
    if (!S.lastHeal || !MAPS[S.lastHeal.map]) S.lastHeal = { ...HOME_HEAL };
    S.hof = Array.isArray(raw.hof) ? raw.hof : [];
  } else {
    // version 1: one Trial Hall, no genes, moves stored as plain ids. Keep the team and the bag,
    // and start the (much bigger) new journey from home.
    S.money = Math.max(0, Math.floor(+raw.money || 0)) + 3000;
    for (const m of raw.party.concat(raw.box || [])) if (m && SPECIES[m.sp]) S.seen[m.sp] = S.caught[m.sp] = true;
    for (const sp of raw.dex || []) if (SPECIES[sp]) S.seen[sp] = true;
    const all = raw.party.concat(raw.box || []).map(m => m && m.sp);
    const line = STARTER_LINES.find(l => all.some(sp => l.includes(sp)));
    S.starter = line ? line[0] : 'cindercub';
    S.flags = { starter: true, rival1: true, guide: true, migrated: true };
    S.bag = {};
    for (const [k, v] of Object.entries(raw.bag || {})) if (ITEMS[k] && v > 0) S.bag[k] = Math.floor(v);
    S.bag.orb = (S.bag.orb || 0) + 5;
    S.party = raw.party;
    S.box = raw.box || [];
  }
  S.v = VERSION;
  S.party = (S.party || []).map(fixMon).filter(Boolean);
  S.box = (S.box || []).map(fixMon).filter(Boolean);
  while (S.party.length > 6) S.box.push(S.party.pop());
  if (!S.party.length && S.box.length) S.party.push(S.box.shift());
  if (!S.party.length) { S.flags = {}; S.starter = null; }
  for (const [k, v] of Object.entries(S.bag || {})) if (!ITEMS[k] || !(v > 0)) delete S.bag[k];
  if (!placeIsValid(S)) Object.assign(S, { map: START.map, x: START.x, y: START.y, dir: START.dir, ret: [] });
  if (!['up', 'down', 'left', 'right'].includes(S.dir)) S.dir = 'down';
  return S;
}

export function loadGame(storage) {
  try {
    const txt = storage.getItem(SAVE_KEY);
    return txt ? migrate(JSON.parse(txt)) : null;
  } catch {
    return null;
  }
}

export function saveGame(storage, S) {
  try {
    storage.setItem(SAVE_KEY, JSON.stringify(S, (k, v) => (k === 'b' ? undefined : v)));
    return true;
  } catch {
    return false;
  }
}
