import test from 'node:test';
import assert from 'node:assert/strict';
import { effectiveness } from '../js/data/types.js';
import { MOVES } from '../js/data/moves.js';
import { makeMon, calcStats, healMon, addXp, levelUp, evolutionFor, evolve, teach, xpFor } from '../js/core/mon.js';
import {
  calcDamage, useMove, enterBattle, endOfTurn, onEntry, firstMover, effStat, chooseMove,
  catchChance, rollCatch, statusBlock, xpYield,
} from '../js/core/battle.js';
import { seeded } from '../js/core/rng.js';

const mon = (sp, lvl, moves, genes = 0) => { const m = makeMon(sp, lvl, seeded(1), { genes, moves }); enterBattle(m); return m; };
const always = () => 0;            // rng that makes every chance roll succeed and every range pick its minimum
const never = () => 0.999999;      // rng that makes every chance roll fail
const seq = (...vals) => { let i = 0; return () => vals[Math.min(i++, vals.length - 1)]; };

test('type chart: single and dual types', () => {
  assert.equal(effectiveness('Water', ['Fire']), 2);
  assert.equal(effectiveness('Grass', ['Water', 'Rock']), 4);
  assert.equal(effectiveness('Fire', ['Water', 'Rock']), 0.25);
  assert.equal(effectiveness('Electric', ['Rock']), 0.5);
  assert.equal(effectiveness('Brawl', ['Normal', 'Air']), 1);
  assert.equal(effectiveness('Normal', ['Normal']), 1);
});

test('stats follow the formula, genes add up to 15 at level 100', () => {
  const m = makeMon('cindercub', 10, seeded(1), { genes: 0 });
  assert.equal(m.maxhp, Math.floor(90 * 10 / 100) + 10 + 10);
  assert.equal(m.atk, Math.floor(112 * 10 / 100) + 5);
  const g = makeMon('cindercub', 100, seeded(1), { genes: 15 });
  assert.equal(g.atk, 112 + 15 + 5);
});

test('damage: hand-checked value with STAB and a weakness', () => {
  const a = mon('cindercub', 10, ['ember']);
  const d = mon('sproutle', 10, ['tackle']);
  // atk 16, def 15: floor((6*40*16/15)/50 + 2) = 7; x2 weakness x1.5 STAB = 21
  assert.equal(a.atk, 16); assert.equal(d.def, 15);
  assert.deepEqual(calcDamage(a, d, 'ember', { roll: 1 }), { dmg: 21, eff: 2 });
  assert.equal(calcDamage(a, d, 'ember', { roll: 0.85 }).dmg, Math.floor(7 * 3 * 0.85));
  // a non-Fire user gets no STAB
  const b = mon('nibbly', 10, ['ember']);
  const noStab = calcDamage(b, d, 'ember', { roll: 1 });
  assert.equal(noStab.eff, 2);
  assert.ok(noStab.dmg < 21);
});

test('critical hits are 1.5x and ignore the defender\'s raised Defense', () => {
  const a = mon('nibbly', 20, ['tackle']), d = mon('nibbly', 20, ['tackle']);
  const plain = calcDamage(a, d, 'tackle', { roll: 1 }).dmg;
  d.b.stages.def = 6;
  assert.ok(calcDamage(a, d, 'tackle', { roll: 1 }).dmg < plain);
  assert.equal(calcDamage(a, d, 'tackle', { roll: 1, crit: true }).dmg, calcDamage(a, { ...d, b: { stages: { atk: 0, def: 0, spd: 0 } } }, 'tackle', { roll: 1, crit: true }).dmg);
});

test('burn halves Attack, but Grit turns a status into a boost', () => {
  const a = mon('nibbly', 20, ['tackle']);
  const atk = effStat(a, 'atk');
  a.status = 'brn';
  assert.equal(effStat(a, 'atk'), atk / 2);
  const g = mon('scrapkit', 20, ['scratch']);
  const gatk = effStat(g, 'atk');
  g.status = 'brn';
  assert.equal(effStat(g, 'atk'), gatk * 1.5);
});

test('priority beats speed; paralysis halves speed', () => {
  const fast = mon('sparkit', 20, ['tackle']), slow = mon('pebblor', 20, ['tackle', 'quickjab']);
  const field = { p: slow, e: fast };
  assert.equal(firstMover(field, 'tackle', 'tackle', always), 'e');
  assert.equal(firstMover(field, 'quickjab', 'tackle', always), 'p');
  const s = effStat(fast, 'spd');
  fast.status = 'par';
  assert.equal(effStat(fast, 'spd'), s / 2);
});

test('types and traits block status', () => {
  assert.equal(statusBlock(mon('cindercub', 5, ['scratch']), 'brn'), 'immune');
  assert.equal(statusBlock(mon('sparkit', 5, ['tackle']), 'par'), 'immune');
  assert.equal(statusBlock(mon('sludgeling', 5, ['tackle']), 'psn'), 'immune');
  assert.equal(statusBlock(mon('frostkit', 5, ['scratch']), 'frz'), 'immune');
  assert.equal(statusBlock(mon('lumisprite', 5, ['tackle']), 'slp'), 'wakeful');
  const m = mon('nibbly', 5, ['tackle']); m.status = 'psn';
  assert.equal(statusBlock(m, 'brn'), 'already');
  const field = { p: mon('cinderwisp', 20, ['scorchhaze']), e: mon('blazebear', 20, ['scratch']) };
  const ev = useMove(field, 'p', 'scorchhaze', always);
  assert.ok(ev.some(e => e.t === 'statusFail' && e.why === 'immune'));
  assert.equal(field.e.status, null);
});

test('sleep lasts one to three turns; Doze sleeps exactly two', () => {
  for (let s = 1; s < 60; s++) {
    const rng = seeded(s);
    const field = { p: mon('sproutle', 20, ['sleepspore']), e: mon('nibbly', 20, ['tackle']) };
    field.p.moves[0].pp = 99;
    useMove(field, 'p', 'sleepspore', () => 0); // always hits, picks the shortest sleep
    assert.equal(field.e.status, 'slp');
    let skipped = 0;
    while (field.e.status === 'slp') {
      const ev = useMove(field, 'e', 'tackle', rng);
      if (ev[0].t === 'cant') skipped++;
    }
    assert.equal(skipped, 1);
  }
  const field = { p: mon('nibbly', 20, ['rest']), e: mon('nibbly', 20, ['tackle']) };
  field.p.hp = 5;
  const ev = useMove(field, 'p', 'rest', always);
  assert.ok(ev.some(e => e.t === 'rest'));
  assert.equal(field.p.hp, field.p.maxhp);
  let turns = 0;
  while (useMove(field, 'p', 'rest', never)[0].t === 'cant') turns++;
  assert.equal(turns, 2);
});

test('flinch only works when the user moves first', () => {
  // rolls: accuracy hits, no crit, top damage roll, flinch roll succeeds
  const field = { p: mon('gloomoth', 30, ['gloombite']), e: mon('craggon', 30, ['tackle']) };
  useMove(field, 'p', 'gloombite', seq(0, .99, .99, 0), { foeMoved: true });
  assert.equal(field.e.b.flinch, false);
  useMove(field, 'p', 'gloombite', seq(0, .99, .99, 0), { foeMoved: false });
  assert.equal(field.e.b.flinch, true);
  const ev = useMove(field, 'e', 'tackle', always);
  assert.deepEqual(ev[0], { t: 'cant', who: 'e', why: 'flinch' });
});

test('drain heals half the damage; recoil hurts the user', () => {
  const field = { p: mon('sproutle', 30, ['deepsap']), e: mon('nibbly', 30, ['tackle']) };
  field.p.hp = 10;
  const ev = useMove(field, 'p', 'deepsap', never);
  const hit = ev.find(e => e.t === 'hit'), drain = ev.find(e => e.t === 'drain');
  assert.equal(drain.amount, Math.max(1, Math.floor(hit.dmg / 2)));
  const f2 = { p: mon('craggon', 40, ['headcharge']), e: mon('mossaur', 40, ['tackle']) };
  const ev2 = useMove(f2, 'p', 'headcharge', seq(0, .99, .99));
  const h2 = ev2.find(e => e.t === 'hit'), r2 = ev2.find(e => e.t === 'recoil');
  assert.equal(r2.dmg, Math.floor(h2.dmg / 3));
  assert.equal(f2.p.hp, f2.p.maxhp - r2.dmg);
});

test('Bedrock survives a knockout blow from full HP, once', () => {
  const field = { p: mon('glaciath', 60, ['tidalcrash']), e: mon('pebblor', 5, ['tackle']) };
  let ev = useMove(field, 'p', 'tidalcrash', seq(0, .99, .99));
  assert.equal(field.e.hp, 1);
  assert.ok(ev.some(e => e.t === 'trait' && e.trait === 'bedrock'));
  ev = useMove(field, 'p', 'tidalcrash', seq(0, .99, .99));
  assert.equal(field.e.hp, 0);
  assert.ok(ev.some(e => e.t === 'faint' && e.who === 'e'));
});

test('Heat Sink turns Fire damage into healing', () => {
  const field = { p: mon('cindercub', 20, ['ember']), e: mon('cinderwisp', 20, ['tackle']) };
  field.e.hp = 10;
  const ev = useMove(field, 'p', 'ember', never);
  assert.ok(ev.some(e => e.t === 'trait' && e.trait === 'heatsink'));
  assert.equal(field.e.hp, 10 + Math.floor(field.e.maxhp / 4));
});

test('multi-hit moves strike two to five times', () => {
  const counts = new Set();
  for (let s = 0; s < 200; s++) {
    const field = { p: mon('nibbly', 50, ['furyswipes']), e: mon('craggon', 50, ['tackle']) };
    field.p.moves[0].pp = 99;
    const ev = useMove(field, 'p', 'furyswipes', seeded(s));
    const h = ev.find(e => e.t === 'hits');
    if (h) counts.add(h.n);
  }
  assert.deepEqual([...counts].sort(), [2, 3, 4, 5]);
});

test('stat stages stop at +6 and -6', () => {
  const field = { p: mon('sparkit', 30, ['agility']), e: mon('nibbly', 30, ['tackle']) };
  field.p.moves[0].pp = 99;
  for (let i = 0; i < 3; i++) useMove(field, 'p', 'agility', always);
  assert.equal(field.p.b.stages.spd, 6);
  const ev = useMove(field, 'p', 'agility', always);
  assert.ok(ev.some(e => e.t === 'stat' && !e.ok));
});

test('moves use PP; struggle has recoil', () => {
  const field = { p: mon('nibbly', 10, ['tackle']), e: mon('nibbly', 10, ['tackle']) };
  const pp = field.p.moves[0].pp;
  useMove(field, 'p', 'tackle', never);
  assert.equal(field.p.moves[0].pp, pp - 1);
  field.p.moves[0].pp = 0;
  assert.equal(chooseMove(field, 'p', always), 'struggle');
  const ev = useMove(field, 'p', 'struggle', never);
  assert.ok(ev.some(e => e.t === 'recoil'));
});

test('Menace lowers the foe\'s Attack on entry; Regrowth heals at end of turn', () => {
  const field = { p: mon('grumbull', 30, ['tackle']), e: mon('nibbly', 30, ['tackle']) };
  const ev = onEntry(field, 'p');
  assert.equal(field.e.b.stages.atk, -1);
  assert.ok(ev.some(e => e.t === 'trait' && e.trait === 'menace'));
  const f2 = { p: mon('mosslug', 30, ['tackle']), e: mon('nibbly', 30, ['tackle']) };
  f2.p.hp = 1;
  endOfTurn(f2, never);
  assert.equal(f2.p.hp, 1 + Math.floor(f2.p.maxhp / 16));
});

test('burn and poison hurt at the end of the turn', () => {
  const field = { p: mon('nibbly', 30, ['tackle']), e: mon('nibbly', 30, ['tackle']) };
  field.p.status = 'brn'; field.e.status = 'psn';
  endOfTurn(field, never);
  assert.equal(field.p.hp, field.p.maxhp - Math.floor(field.p.maxhp / 16));
  assert.equal(field.e.hp, field.e.maxhp - Math.floor(field.e.maxhp / 8));
});

test('catch chance rises as HP falls, with better orbs and with status', () => {
  const m = mon('galeon', 30, ['tackle']);
  const full = catchChance(m, 1);
  m.hp = Math.floor(m.maxhp / 2);
  const low = catchChance(m, 1);
  assert.ok(low > full);
  assert.ok(catchChance(m, 1.5) > low);
  m.status = 'slp';
  assert.ok(catchChance(m, 1) > low);
  const leg = mon('aetherion', 50, ['skyrend']);
  assert.ok(catchChance(leg, 1) < 0.1);
});

test('rollCatch succeeds with the stated probability', () => {
  const m = mon('breezel', 10, ['tackle']);
  m.hp = Math.floor(m.maxhp / 2);
  const p = catchChance(m, 1), rng = seeded(42);
  let caught = 0; const N = 20000;
  for (let i = 0; i < N; i++) if (rollCatch(m, 1, rng).caught) caught++;
  assert.ok(Math.abs(caught / N - p) < 4 * Math.sqrt(p * (1 - p) / N), `${caught / N} vs ${p}`);
});

test('experience, levels, new moves and evolution', () => {
  const m = makeMon('cindercub', 5, seeded(3), { genes: 8 });
  assert.equal(m.xp, xpFor(5));
  const due = addXp(m, xpFor(16) - m.xp);
  assert.equal(due, 11);
  const learned = [];
  for (let i = 0; i < due; i++) learned.push(...levelUp(m));
  assert.equal(m.level, 16);
  assert.deepEqual(learned, ['focus', 'quickjab', 'cinderspin']);
  assert.equal(evolutionFor(m), 'blazebear');
  m.hp = m.maxhp - 7;
  evolve(m, 'blazebear');
  assert.equal(m.sp, 'blazebear');
  assert.equal(m.hp, m.maxhp - 7);
  assert.equal(teach(m, 'ember'), 'known');
});

test('xp yield is 1.5x for trainers', () => {
  const m = makeMon('nibbly', 10, seeded(1));
  assert.equal(xpYield(m, true), Math.floor(46 * 10 / 5 * 1.5));
  assert.equal(xpYield(m, false), Math.floor(46 * 10 / 5));
});

test('AI prefers a super-effective move and finishes a weak foe', () => {
  const field = { p: mon('sproutle', 20, ['tackle', 'vinelash', 'growl']), e: mon('pebblor', 20, ['tackle']) };
  const picks = new Map();
  const rng = seeded(9);
  for (let i = 0; i < 200; i++) { const id = chooseMove(field, 'p', rng, 2); picks.set(id, (picks.get(id) || 0) + 1); }
  assert.ok((picks.get('vinelash') || 0) > 180, JSON.stringify([...picks]));
  // a status move is worthless against a foe that already has a status
  const f2 = { p: mon('sparkit', 20, ['staticwave', 'spark']), e: mon('nibbly', 20, ['tackle']) };
  f2.e.status = 'par';
  assert.equal(chooseMove(f2, 'p', seeded(1), 2), 'spark');
});

test('healing fully restores HP, status and PP', () => {
  const m = makeMon('sparkit', 20, seeded(2));
  m.hp = 1; m.status = 'psn'; m.moves[0].pp = 0;
  healMon(m);
  assert.equal(m.hp, m.maxhp); assert.equal(m.status, null);
  assert.equal(m.moves[0].pp, MOVES[m.moves[0].id].pp);
  calcStats(m);
});
