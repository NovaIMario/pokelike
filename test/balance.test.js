// Balance checks: simulate thousands of battles between a modelled "sensible player" and every boss.
// The simulations are seeded, so these tests are deterministic.
import test from 'node:test';
import assert from 'node:assert/strict';
import { MAPS, rivalTeam } from '../js/data/maps.js';
import { SPECIES, STARTERS, RIVAL_PICK } from '../js/data/species.js';
import { makeMon } from '../js/core/mon.js';
import { simulate } from '../js/core/sim.js';
import { seeded } from '../js/core/rng.js';
import { winRate, PLANS, STORY, trainer } from '../tools/balance.js';

const BOSSES = ['juniper', 'marlo', 'vesta', 'aurelio'];
const RUNS = 150;
const rates = {};
const rate = (id, s, plan = PLANS[id]) => (rates[`${id}/${s}/${plan.lead}`] ??= winRate(id, s, plan, RUNS));
const under = plan => ({ ...plan, lead: plan.lead - 4, fill: plan.fill - 4 });
const mean = xs => xs.reduce((a, b) => a + b, 0) / xs.length;

test('the first rival battle is winnable with every starter', () => {
  for (const sp of STARTERS) {
    const rp = RIVAL_PICK[sp];
    let wins = 0;
    for (let i = 0; i < 1000; i++) {
      const rng = seeded(i + 1), g = () => 8 + Math.floor(rng() * 8);
      const mine = makeMon(sp, 5, rng, { genes: { hp: g(), atk: g(), def: g(), spd: g() } });
      const rookie = makeMon(rp, 5, rng, { genes: 8, moves: SPECIES[rp].learn.filter(([l]) => l <= 1).map(([, id]) => id) });
      if (simulate([mine], [rookie], rng, { skillA: 2, skillB: 0 }).winner === 'p') wins++;
    }
    assert.ok(wins / 1000 >= 0.4, `${sp} wins only ${wins / 10}% against Rowan's ${rp}`);
  }
});

test('every boss can be beaten by a sensibly trained team, whichever starter you chose', () => {
  for (const id of Object.keys(PLANS)) for (const s of STARTERS) {
    const r = rate(id, s);
    assert.ok(r >= 0.3, `${id} vs ${s}: ${(r * 100).toFixed(0)}%`);
  }
});

test('gym leaders and the Champion are a real challenge', () => {
  for (const id of BOSSES) {
    const avg = mean(STARTERS.map(s => rate(id, s)));
    assert.ok(avg <= 0.9, `${id} is too easy: ${(avg * 100).toFixed(0)}% on average`);
  }
});

test('levels matter: arriving four levels under makes bosses much harder', () => {
  for (const id of BOSSES) {
    const at = mean(STARTERS.map(s => rate(id, s)));
    const low = mean(STARTERS.map(s => rate(id, s, under(PLANS[id]))));
    assert.ok(at - low >= 0.25, `${id}: ${(at * 100).toFixed(0)}% at level, ${(low * 100).toFixed(0)}% under`);
  }
});

test('difficulty climbs through the story', () => {
  const ace = id => Math.max(...(trainer(id).team || []).map(([, lv]) => lv));
  // every trainer and wild Wildling before a leader is below that leader's ace
  const segments = [['juniper', ['route1', 'hall_fern']], ['marlo', ['whisperwood', 'route2', 'hall_sea']], ['vesta', ['embercave', 'cragtop']], ['aurelio', ['victory', 'league']]];
  let prev = 0;
  for (const [boss, maps] of segments) {
    const top = ace(boss);
    assert.ok(top > prev, `${boss}'s ace (${top}) should be above the previous leader's (${prev})`);
    for (const id of maps) {
      const m = MAPS[id];
      for (const n of m.npcs || []) {
        if (n.id === boss) continue;
        const spec = n.team || (n.rival ? rivalTeam(n.rival, ['cindercub', 'blazebear', 'infernox']) : []);
        for (const [sp, lv] of spec) assert.ok(lv <= top, `${n.id} has a level ${lv} ${sp}, above ${boss}'s ace (${top})`);
      }
      for (const table of Object.values(m.wild || {})) for (const [sp, , hi] of table) assert.ok(hi < top, `wild ${sp} on ${id} reaches ${hi}`);
    }
    prev = top;
  }
  assert.deepEqual(STORY.filter(id => !MAPS[id].wild), [], 'every story area has wild Wildlings');
});
