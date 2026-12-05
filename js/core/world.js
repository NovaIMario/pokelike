// Map rules shared by the game and the tests: which tiles you can walk on, edges, doors, NPC visibility.
import { MAPS } from '../data/maps.js';

// walk: can stand on it. grass: wild encounters. ledge: hop down over it.
export const TILES = {
  g: { walk: true, name: 'grass' }, f: { walk: true, name: 'flowers' }, '.': { walk: true, name: 'path' },
  ',': { walk: true, grass: true, name: 'tall grass' }, '*': { walk: true, grass: true, name: 'snowy grass' },
  '=': { walk: true, name: 'boardwalk' }, s: { walk: true, name: 'sand' }, m: { walk: true, name: 'rock floor' },
  n: { walk: true, name: 'snow' }, v: { walk: true, name: 'cave floor' }, k: { walk: true, name: 'carpet' },
  I: { walk: true, name: 'wood floor' }, J: { walk: true, name: 'tile floor' }, A: { walk: true, name: 'hall floor' },
  M: { walk: true, exit: true, name: 'mat' }, D: { walk: true, door: true, name: 'door' },
  L: { ledge: true, name: 'ledge' },
  T: { name: 'tree' }, '~': { water: true, name: 'water' },
  R: { name: 'red roof' }, B: { name: 'blue roof' }, G: { name: 'green roof' }, O: { name: 'orange roof' }, U: { name: 'purple roof' },
  '#': { name: 'wall' }, w: { name: 'window' }, S: { name: 'sign' }, r: { name: 'boulder' }, c: { name: 'cliff' },
  h: { name: 'hedge' }, V: { name: 'cave wall' }, x: { name: 'league wall' }, p: { name: 'pillar' },
  W: { name: 'wall' }, C: { name: 'counter' }, '@': { name: 'storage terminal' }, Q: { name: 'bookshelf' },
  t: { name: 'table' }, Y: { name: 'plant' }, $: { name: 'shelf' }, H: { name: 'healing machine' },
};

export const DIRS = { up: [0, -1], down: [0, 1], left: [-1, 0], right: [1, 0] };
export const OPP = { up: 'down', down: 'up', left: 'right', right: 'left' };

export const mapSize = m => ({ w: m.rows[0].length, h: m.rows.length });
export const inBounds = (m, x, y) => x >= 0 && y >= 0 && y < m.rows.length && x < m.rows[0].length;
export const tileAt = (m, x, y) => (inBounds(m, x, y) ? m.rows[y][x] : null);
export const walkable = ch => !!(ch && TILES[ch] && TILES[ch].walk);

/** Is this NPC present given the story flags? */
export function npcVisible(n, flags) {
  if (n.hideIf && flags[n.hideIf]) return false;
  if (n.showIf && !flags[n.showIf]) return false;
  if ((n.vanish || n.legend) && flags[n.id]) return false;
  if (n.requires && !flags[n.requires]) return false;
  return true;
}

/** The link used when walking off the map from (x, y) in direction dir. */
export function linkFor(m, dir) {
  return (m.links || []).find(l => l.dir === dir) || null;
}

/** Where a link puts you. */
export function linkTarget(m, link, x, y) {
  const to = MAPS[link.to], { w, h } = mapSize(to);
  if (link.dir === 'up') return { map: link.to, x: x + link.offset, y: h - 1 };
  if (link.dir === 'down') return { map: link.to, x: x + link.offset, y: 0 };
  if (link.dir === 'left') return { map: link.to, x: w - 1, y: y + link.offset };
  return { map: link.to, x: 0, y: y + link.offset };
}

/** Flags a link needs, as an array. */
export const linkNeeds = link => (link.need == null ? [] : Array.isArray(link.need) ? link.need : [link.need]);

export const doorAt = (m, x, y) => (m.doors && m.doors[x + ',' + y]) || null;
