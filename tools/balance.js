// A model of a sensible player's team at each point of the story, used by the balance tests.
// Run it directly (`node tools/balance.js`) to print the win-rate table.
import { pathToFileURL } from 'node:url';
import { MAPS, rivalTeam } from '../js/data/maps.js';
import { SPECIES, STARTERS, RIVAL_PICK } from '../js/data/species.js';
import { makeMon } from '../js/core/mon.js';
import { simulate } from '../js/core/sim.js';
import { matchup, enterBattle, leaveBattle } from '../js/core/battle.js';
import { seeded } from '../js/core/rng.js';

/** What a creature of species `sp` would have grown into by `level`. */
export function grown(sp, level) {
  let s = sp;
  while (SPECIES[s].evo && level >= SPECIES[s].evo[0]) s = SPECIES[s].evo[1];
  return s;
}

/** Where wild Wildlings live, in the order the story visits them. */
export const STORY = ['route1', 'whisperwood', 'route2', 'embercave', 'cragtop', 'victory'];

/** Species a player could have caught on the first `n` areas of the story (land and water). */
export function catchable(n) {
  const out = new Set();
  for (const id of STORY.slice(0, n)) {
    const m = MAPS[id];
    for (const table of Object.values(m.wild || {})) for (const [sp] of table) out.add(sp);
    for (const [sp] of m.fish || []) out.add(sp);
  }
  return [...out];
}

export const STARTER_LINE = sp => [sp, SPECIES[sp].evo[1], SPECIES[SPECIES[sp].evo[1]].evo[1]];

/** Find a trainer by id anywhere on the map. */
export function trainer(id) {
  for (const m of Object.values(MAPS)) for (const n of m.npcs || []) if (n.id === id) return n;
  throw new Error('no trainer ' + id);
}

export function foeSpec(n, starter) {
  return n.rival ? rivalTeam(n.rival, STARTER_LINE(RIVAL_PICK[starter])) : n.team;
}

/**
 * A sensible player: the starter at `lead`, plus the `size - 1` catchable partners at `fill`
 * that match up best against this particular opponent (as a player who scouted them would pick).
 */
export function playerTeam(starter, { lead, fill, size, pool, against }, foes, rng) {
  const team = [makeMon(grown(starter, lead), lead, rng, { genes: 10 })];
  const probes = (against || foes).map(([sp, lv]) => { const m = makeMon(sp, lv, rng, { genes: 12 }); enterBattle(m); return m; });
  const scored = [];
  for (const base of pool) {
    const sp = grown(base, fill);
    if (scored.some(s => s.sp === sp) || STARTERS.includes(base)) continue;
    const m = makeMon(sp, fill, rng, { genes: 8 });
    enterBattle(m);
    const score = probes.reduce((t, f) => t + matchup(m, f), 0) / probes.length;
    leaveBattle(m);
    scored.push({ sp, score });
  }
  scored.sort((a, b) => b.score - a.score);
  for (const { sp } of scored.slice(0, size - 1)) team.push(makeMon(sp, fill, rng, { genes: 8 }));
  return team;
}

/** Win rate of the modelled player against trainer `id` over `runs` seeded battles. */
export function winRate(id, starter, plan, runs = 300) {
  const n = trainer(id);
  const strong = !!(n.rival || n.leader || n.elite || n.champion || n.rematch);
  let wins = 0;
  for (let i = 0; i < runs; i++) {
    const rng = seeded(1000 + i);
    const spec = foeSpec(n, starter);
    const foes = spec.map(([sp, lv]) => makeMon(sp, lv, rng, strong ? { genes: 12 } : {}));
    const mine = playerTeam(starter, plan, spec, rng);
    const r = simulate(mine, foes, rng, { skillA: 2, skillB: n.skill ?? 1, leaderB: (n.skill ?? 1) >= 2, potionsB: n.potions || 0 });
    if (r.winner === 'p') wins++;
  }
  return wins / runs;
}

/** Everyone the player faces at the League, in one list: a player brings one team for all five fights. */
export const LEAGUE = ['kora', 'brann', 'sylva', 'nyx', 'aurelio'];
const leagueFoes = () => LEAGUE.flatMap(id => trainer(id).team);

/** The team a player is expected to bring to each big fight, at the levels the areas before it lead to. */
export const PLANS = {
  juniper: { lead: 13, fill: 10, size: 3, pool: catchable(1) },
  rival2: { lead: 18, fill: 15, size: 3, pool: catchable(3) },
  marlo: { lead: 23, fill: 20, size: 4, pool: catchable(3) },
  vesta: { lead: 28, fill: 25, size: 5, pool: catchable(5) },
  rival3: { lead: 35, fill: 32, size: 6, pool: catchable(6) },
};
for (const id of LEAGUE) PLANS[id] = { lead: 41, fill: 38, size: 6, pool: catchable(6), get against() { return leagueFoes(); } };
// four Elite battles in a row are worth a couple of levels by the time the Champion steps up
Object.assign(PLANS.aurelio, { lead: 43, fill: 40 });

// `node tools/balance.js` prints how often the modelled player beats each boss, per starter.
if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const pct = r => (Math.round(r * 100) + '%').padStart(5);
  console.log('boss      ' + STARTERS.map(s => s.padStart(10)).join('') + '    4 levels under');
  for (const [id, plan] of Object.entries(PLANS)) {
    const at = STARTERS.map(s => winRate(id, s, plan, 200));
    const low = STARTERS.map(s => winRate(id, s, { ...plan, lead: plan.lead - 4, fill: plan.fill - 4 }, 200));
    console.log(id.padEnd(10) + at.map(r => pct(r).padStart(10)).join('') + '    ' + low.map(pct).join(' '));
  }
}
