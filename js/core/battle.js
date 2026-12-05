// Battle rules. Pure functions over plain objects: no DOM, no timers.
// A "field" is { p: playerMon, e: foeMon }. Functions mutate the creatures and return a list
// of events that the game plays back as text and animation.
import { SPECIES } from '../data/species.js';
import { MOVES } from '../data/moves.js';
import { effectiveness } from '../data/types.js';
import { randInt } from './rng.js';

export const STATUS_NAMES = { brn: 'burned', psn: 'poisoned', par: 'paralysed', slp: 'asleep', frz: 'frozen' };
export const STATUS_TAGS = { brn: 'BRN', psn: 'PSN', par: 'PAR', slp: 'SLP', frz: 'FRZ' };
const IMMUNE_TYPE = { brn: 'Fire', psn: 'Toxic', par: 'Electric', frz: 'Frost' };
const SINKS = { heatsink: 'Fire', conductor: 'Electric', sponge: 'Water' };
const LOW_HP_BOOST = { kindle: 'Fire', wildbloom: 'Grass', riptide: 'Water' };

export const other = k => (k === 'p' ? 'e' : 'p');
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const trait = m => SPECIES[m.sp].trait;
const typesOf = m => SPECIES[m.sp].types;

export const stageMult = st => (st >= 0 ? (2 + st) / 2 : 2 / (2 - st));

/** Battle-only state (stat stages, flinch) lives in m.b and is removed when the battle ends. */
export function enterBattle(m) { m.b = { stages: { atk: 0, def: 0, spd: 0 }, flinch: false }; }
export function leaveBattle(m) { delete m.b; }
const stages = m => (m.b ? m.b.stages : { atk: 0, def: 0, spd: 0 });

/** A stat after stages, status and traits. */
export function effStat(m, s, ignoreStage = false) {
  let v = m[s] * stageMult(ignoreStage ? 0 : stages(m)[s]);
  const tr = trait(m);
  if (s === 'atk') {
    if (tr === 'grit' && m.status) v *= 1.5;
    else if (m.status === 'brn') v *= 0.5;
  }
  if (s === 'spd') {
    if (m.status === 'par') v *= 0.5;
    if (tr === 'adrenaline' && m.hp <= m.maxhp / 2) v *= 1.5;
  }
  return v;
}

export function critChance(att, mv) {
  const stage = (mv.crit ? 1 : 0) + (trait(att) === 'sharpeyes' ? 1 : 0);
  return [1 / 16, 1 / 8, 1 / 4, 1 / 2][Math.min(stage, 3)];
}

/**
 * Damage from one hit. roll is the random factor in [0.85, 1].
 * Critical hits are 1.5x and ignore the attacker's lowered Attack and the defender's raised Defense.
 */
export function calcDamage(att, def, mvOrId, { crit = false, roll = 1 } = {}) {
  const mv = typeof mvOrId === 'string' ? MOVES[mvOrId] : mvOrId;
  const eff = mv.typeless ? 1 : effectiveness(mv.type, typesOf(def));
  if (eff === 0) return { dmg: 0, eff };
  const A = effStat(att, 'atk', crit && stages(att).atk < 0);
  const D = effStat(def, 'def', crit && stages(def).def > 0);
  const base = Math.floor(((2 * att.level / 5 + 2) * mv.pow * A / D) / 50 + 2);
  let mod = eff * roll;
  if (!mv.typeless && typesOf(att).includes(mv.type)) mod *= 1.5;
  if (crit) mod *= 1.5;
  if (LOW_HP_BOOST[trait(att)] === mv.type && att.hp <= att.maxhp / 3) mod *= 1.5;
  const dt = trait(def);
  if (dt === 'thickfur' && (mv.type === 'Fire' || mv.type === 'Frost')) mod *= 0.5;
  if (dt === 'prismveil' && def.hp >= def.maxhp) mod *= 0.5;
  return { dmg: Math.max(1, Math.floor(base * mod)), eff };
}

/** Why a status can't be inflicted, or null if it can. */
export function statusBlock(m, status) {
  if (m.hp <= 0) return 'fainted';
  if (m.status) return 'already';
  if (IMMUNE_TYPE[status] && typesOf(m).includes(IMMUNE_TYPE[status])) return 'immune';
  if (status === 'slp' && trait(m) === 'wakeful') return 'wakeful';
  return null;
}

function inflict(m, status, rng) {
  m.status = status;
  m.slp = status === 'slp' ? randInt(rng, 2, 4) : 0; // asleep for 1-3 of its turns
}

function changeStat(field, key, stat, delta, ev) {
  const m = field[key];
  const cur = m.b.stages[stat], next = clamp(cur + delta, -6, 6);
  if (next !== cur) m.b.stages[stat] = next;
  ev.push({ t: 'stat', who: key, stat, delta, ok: next !== cur });
}

/** Which side acts first this turn. */
export function firstMover(field, pMove, eMove, rng) {
  const pp = (pMove && MOVES[pMove].pri) || 0, ep = (eMove && MOVES[eMove].pri) || 0;
  if (pp !== ep) return pp > ep ? 'p' : 'e';
  const ps = effStat(field.p, 'spd'), es = effStat(field.e, 'spd');
  if (ps !== es) return ps > es ? 'p' : 'e';
  return rng() < 0.5 ? 'p' : 'e';
}

/**
 * One creature uses one move. opts.foeMoved: the target already acted this turn (so it can't flinch).
 * Returns events; mutates both creatures.
 */
export function useMove(field, key, moveId, rng, opts = {}) {
  const ev = [];
  const u = field[key], tk = other(key), t = field[tk];
  if (!u || u.hp <= 0) return ev;

  // can it act at all?
  if (u.b.flinch) { u.b.flinch = false; ev.push({ t: 'cant', who: key, why: 'flinch' }); return ev; }
  if (u.status === 'slp') {
    u.slp--;
    if (u.slp > 0) { ev.push({ t: 'cant', who: key, why: 'slp' }); return ev; }
    u.status = null; u.slp = 0;
    ev.push({ t: 'wake', who: key });
  } else if (u.status === 'frz') {
    if (rng() < 0.2) { u.status = null; ev.push({ t: 'thaw', who: key }); }
    else { ev.push({ t: 'cant', who: key, why: 'frz' }); return ev; }
  } else if (u.status === 'par' && rng() < 0.25) {
    ev.push({ t: 'cant', who: key, why: 'par' }); return ev;
  }

  const mv = MOVES[moveId];
  const slot = u.moves.find(x => x.id === moveId);
  if (slot) slot.pp = Math.max(0, slot.pp - 1);
  ev.push({ t: 'use', who: key, move: moveId });

  const targetsFoe = mv.pow > 0 || !!mv.status || !!mv.foe;
  if (targetsFoe && (!t || t.hp <= 0)) { ev.push({ t: 'fail', who: key }); return ev; }
  if (targetsFoe && mv.acc != null && rng() * 100 >= mv.acc) { ev.push({ t: 'miss', who: key }); return ev; }

  if (!mv.pow) { statusMove(field, key, mv, rng, ev); return ev; }

  // a trait that soaks up this type heals instead of taking damage
  const tt = trait(t);
  if (!mv.typeless && SINKS[tt] === mv.type) {
    ev.push({ t: 'trait', who: tk, trait: tt });
    const before = t.hp;
    t.hp = Math.min(t.maxhp, t.hp + Math.floor(t.maxhp / 4));
    ev.push(t.hp > before ? { t: 'heal', who: tk, amount: t.hp - before, hp: t.hp } : { t: 'noEffect', who: tk });
    return ev;
  }

  const n = mv.hits ? randInt(rng, mv.hits[0], mv.hits[1]) : 1;
  let total = 0, eff = 1, landed = 0;
  for (let i = 0; i < n && t.hp > 0; i++) {
    const crit = rng() < critChance(u, mv);
    const roll = 0.85 + rng() * 0.15;
    const r = calcDamage(u, t, mv, { crit, roll });
    eff = r.eff;
    if (eff === 0) { ev.push({ t: 'noEffect', who: tk }); return ev; }
    let dmg = Math.min(r.dmg, t.hp), endured = false;
    if (tt === 'bedrock' && t.hp === t.maxhp && dmg >= t.hp && t.maxhp > 1) { dmg = t.hp - 1; endured = true; }
    t.hp -= dmg; total += dmg; landed++;
    ev.push({ t: 'hit', who: tk, dmg, hp: t.hp, crit, eff, move: moveId });
    if (endured) ev.push({ t: 'trait', who: tk, trait: 'bedrock' });
    if (t.status === 'frz' && mv.type === 'Fire' && t.hp > 0) { t.status = null; ev.push({ t: 'thaw', who: tk }); }
  }
  if (n > 1) ev.push({ t: 'hits', n: landed });
  if (eff !== 1) ev.push({ t: 'eff', eff });

  if (mv.drain && total > 0 && u.hp > 0 && u.hp < u.maxhp) {
    const before = u.hp;
    u.hp = Math.min(u.maxhp, u.hp + Math.max(1, Math.floor(total * mv.drain)));
    ev.push({ t: 'drain', who: key, amount: u.hp - before, hp: u.hp });
  }
  if (mv.recoil && total > 0) {
    const r = Math.max(1, Math.floor(total * mv.recoil));
    u.hp = Math.max(0, u.hp - r);
    ev.push({ t: 'recoil', who: key, dmg: r, hp: u.hp });
  }

  const luck = trait(u) === 'lucky' ? 2 : 1;
  if (t.hp > 0) {
    if (mv.status && rng() * 100 < (mv.chance ?? 100) * luck && !statusBlock(t, mv.status)) {
      inflict(t, mv.status, rng);
      ev.push({ t: 'status', who: tk, status: mv.status });
    }
    if (mv.foe && rng() * 100 < (mv.statChance ?? 100) * luck) for (const [s, d] of mv.foe) changeStat(field, tk, s, d, ev);
    if (mv.flinch && !opts.foeMoved && rng() * 100 < mv.flinch * luck) t.b.flinch = true;
  }
  if (mv.self && u.hp > 0) for (const [s, d] of mv.self) changeStat(field, key, s, d, ev);

  // traits that punish the attacker
  if (u.hp > 0 && total > 0) {
    const punish = { staticcoat: 'par', spines: 'psn' }[tt];
    if (punish && rng() < 0.25 && !statusBlock(u, punish)) {
      ev.push({ t: 'trait', who: tk, trait: tt });
      inflict(u, punish, rng);
      ev.push({ t: 'status', who: key, status: punish });
    }
  }
  if (t.hp <= 0) ev.push({ t: 'faint', who: tk });
  if (u.hp <= 0) ev.push({ t: 'faint', who: key });
  return ev;
}

function statusMove(field, key, mv, rng, ev) {
  const u = field[key], tk = other(key), t = field[tk];
  if (mv.rest) {
    if ((u.hp >= u.maxhp && !u.status) || trait(u) === 'wakeful') { ev.push({ t: 'fail', who: key }); return; }
    u.hp = u.maxhp; u.status = 'slp'; u.slp = 3;
    ev.push({ t: 'rest', who: key, hp: u.hp });
    return;
  }
  if (mv.heal) {
    if (u.hp >= u.maxhp) { ev.push({ t: 'fail', who: key }); return; }
    const before = u.hp;
    u.hp = Math.min(u.maxhp, u.hp + Math.floor(u.maxhp * mv.heal));
    ev.push({ t: 'heal', who: key, amount: u.hp - before, hp: u.hp });
    return;
  }
  if (mv.status) {
    const why = statusBlock(t, mv.status);
    if (why) ev.push({ t: 'statusFail', who: tk, status: mv.status, why });
    else { inflict(t, mv.status, rng); ev.push({ t: 'status', who: tk, status: mv.status }); }
  }
  if (mv.self) for (const [s, d] of mv.self) changeStat(field, key, s, d, ev);
  if (mv.foe) for (const [s, d] of mv.foe) changeStat(field, tk, s, d, ev);
}

/** Burns, poison and end-of-turn traits. order: which side resolves first. */
export function endOfTurn(field, rng, order = ['p', 'e']) {
  const ev = [];
  for (const k of order) {
    const m = field[k];
    if (!m || m.hp <= 0) continue;
    const tr = trait(m);
    if (m.status === 'brn' || m.status === 'psn') {
      const d = Math.max(1, Math.floor(m.maxhp / (m.status === 'brn' ? 16 : 8)));
      m.hp = Math.max(0, m.hp - d);
      ev.push({ t: 'statusDmg', who: k, status: m.status, dmg: d, hp: m.hp });
      if (m.hp <= 0) { ev.push({ t: 'faint', who: k }); continue; }
    }
    if (tr === 'regrowth' && m.hp < m.maxhp) {
      const before = m.hp;
      m.hp = Math.min(m.maxhp, m.hp + Math.max(1, Math.floor(m.maxhp / 16)));
      ev.push({ t: 'trait', who: k, trait: tr }, { t: 'heal', who: k, amount: m.hp - before, hp: m.hp });
    }
    if (tr === 'molt' && m.status && rng() < 0.3) {
      ev.push({ t: 'trait', who: k, trait: tr }, { t: 'cure', who: k, status: m.status });
      m.status = null; m.slp = 0;
    }
    if (m.b) m.b.flinch = false;
  }
  return ev;
}

/** Traits that trigger when a creature is sent out. */
export function onEntry(field, key) {
  const ev = [];
  const m = field[key], foe = field[other(key)];
  if (!m || m.hp <= 0 || !foe || foe.hp <= 0) return ev;
  if (trait(m) === 'menace') {
    ev.push({ t: 'trait', who: key, trait: 'menace' });
    changeStat(field, other(key), 'atk', -1, ev);
  }
  return ev;
}

// ---------------- AI ----------------

export const usableMoves = m => m.moves.filter(x => x.pp > 0).map(x => x.id);

/** Average damage a move would do right now (accuracy and multi-hit included). */
export function expectedDamage(att, def, id) {
  const mv = MOVES[id];
  if (!mv.pow) return 0;
  if (!mv.typeless && SINKS[trait(def)] === mv.type) return 0;
  const { dmg, eff } = calcDamage(att, def, mv, { roll: 0.925 });
  if (eff === 0) return 0;
  const hits = mv.hits ? (mv.hits[0] + mv.hits[1]) / 2 : 1;
  const acc = mv.acc == null ? 1 : mv.acc / 100;
  const crit = 1 + critChance(att, mv) * 0.5;
  return dmg * hits * acc * crit;
}

function scoreMove(u, t, id) {
  const mv = MOVES[id];
  if (mv.pow) {
    const d = expectedDamage(u, t, id);
    let s = (d / Math.max(1, t.hp)) * 100;
    if (d >= t.hp) s += 60 + (mv.pri ? 40 : 0);
    if (mv.recoil) s *= 0.85;
    if (mv.drain && u.hp < u.maxhp / 2) s *= 1.2;
    return Math.min(s, 220);
  }
  if (mv.rest) return u.hp < u.maxhp * 0.35 && !u.status ? 70 : 1;
  if (mv.heal) return u.hp < u.maxhp * 0.45 ? 75 : 1;
  if (mv.status) {
    if (statusBlock(t, mv.status)) return 0;
    return { slp: 55, par: 45, brn: 40, psn: 35, frz: 40 }[mv.status] * (t.hp > t.maxhp * 0.4 ? 1 : 0.4);
  }
  let s = 0;
  if (mv.self) for (const [st] of mv.self) s += stages(u)[st] < 2 && u.hp > u.maxhp * 0.5 ? 22 : 1;
  if (mv.foe) for (const [st] of mv.foe) s += stages(t)[st] > -2 ? 16 : 1;
  return s;
}

/**
 * Pick a move. skill 0: wild (often random), 1: trainer, 2: leader (little noise).
 */
export function chooseMove(field, key, rng, skill = 1) {
  const u = field[key], t = field[other(key)];
  const ids = usableMoves(u);
  if (!ids.length) return 'struggle';
  if (skill === 0 && rng() < 0.5) return ids[randInt(rng, 0, ids.length - 1)];
  const noise = skill >= 2 ? 0.15 : 0.5;
  let best = ids[0], bestS = -Infinity;
  for (const id of ids) {
    const s = scoreMove(u, t, id) * (1 - noise / 2 + rng() * noise);
    if (s > bestS) { bestS = s; best = id; }
  }
  return best;
}

/** How well `m` would fare against `foe`: its best expected damage share minus the foe's. */
export function matchup(m, foe) {
  const best = (a, d) => Math.max(0, ...usableMoves(a).map(id => expectedDamage(a, d, id) / Math.max(1, d.maxhp)));
  return best(m, foe) - best(foe, m);
}

/** A leader's AI: index of a team member to switch to, or -1 to stay in. */
export function pickSwitch(team, activeIdx, foe, rng) {
  const cur = team[activeIdx];
  const curScore = matchup(cur, foe);
  if (curScore > -0.25 || rng() < 0.5) return -1;
  let best = -1, bestS = curScore + 0.35;
  team.forEach((m, i) => {
    if (i === activeIdx || m.hp <= 0) return;
    const s = matchup(m, foe);
    if (s > bestS) { bestS = s; best = i; }
  });
  return best;
}

// ---------------- catching, experience, running ----------------

export function catchChance(m, orbMult = 1) {
  const sp = SPECIES[m.sp];
  const hpF = 1 - 0.7 * m.hp / m.maxhp;
  const st = m.status === 'slp' || m.status === 'frz' ? 2 : m.status ? 1.5 : 1;
  return clamp(sp.catch * hpF * 1.6 * orbMult * st, sp.legendary ? 0.02 : 0.03, 0.99);
}

/** Three shakes, each passing with chance cbrt(p), so the overall catch chance is p. */
export function rollCatch(m, orbMult, rng) {
  const per = Math.cbrt(catchChance(m, orbMult));
  let shakes = 0;
  while (shakes < 3 && rng() < per) shakes++;
  return { caught: shakes === 3, shakes };
}

export const xpYield = (defeated, trainer) => Math.floor(SPECIES[defeated.sp].yield * defeated.level / 5 * (trainer ? 1.5 : 1));

export const runChance = (me, foe) => clamp(0.55 + (effStat(me, 'spd') - effStat(foe, 'spd')) / (2 * effStat(foe, 'spd')), 0.3, 1);
