import { test } from 'node:test';
import assert from 'node:assert/strict';
import { newState, migrate, loadGame, saveGame, SAVE_KEY } from '../js/save.js';
import { makeMon } from '../js/core/mon.js';
import { seeded } from '../js/core/rng.js';
import { MAPS } from '../js/data/maps.js';
import { MOVES } from '../js/data/moves.js';
import { walkable, tileAt } from '../js/core/world.js';

const memory = () => { const d = {}; return { getItem: k => d[k] ?? null, setItem: (k, v) => { d[k] = String(v); }, d }; };

// what the first version of the game stored
const V1 = {
  map: 'peak', x: 9, y: 3, dir: 'up', money: 1234, dex: ['cindercub', 'nibbly', 'pebblor'],
  bag: { orb: 3, potion: 2, super: 1 }, flags: { vesta: true, champion: true },
  party: [
    { sp: 'blazebear', level: 22, xp: 9000, moves: ['ember', 'scratch', 'notamove'], maxhp: 70, hp: 35, atk: 50, def: 40, spd: 45, stages: { atk: 0, def: 0, spd: 0 }, dispHp: 35 },
    { sp: 'nibbly', level: 7, xp: 280, moves: ['tackle'], maxhp: 24, hp: 0, atk: 12, def: 10, spd: 14 },
  ],
  box: [{ sp: 'pebblor', level: 12, xp: 1400, moves: [], maxhp: 38, hp: 38 }, { sp: 'missingno', level: 5 }],
};

test('a new game starts at home with an empty team', () => {
  const S = newState();
  assert.equal(S.map, 'home');
  assert.ok(walkable(tileAt(MAPS[S.map], S.x, S.y)));
  assert.deepEqual(S.party, []);
});

test('version 1 saves keep their team, bag and money', () => {
  const S = migrate(structuredClone(V1));
  assert.equal(S.v, 2);
  assert.deepEqual(S.party.map(m => m.sp), ['blazebear', 'nibbly']);
  assert.deepEqual(S.box.map(m => m.sp), ['pebblor'], 'unknown species are dropped');
  const [bb, nb] = S.party;
  assert.deepEqual(bb.moves.map(m => m.id), ['ember', 'scratch'], 'unknown moves are dropped');
  for (const m of [...S.party, ...S.box]) {
    for (const mv of m.moves) assert.ok(MOVES[mv.id] && mv.pp === MOVES[mv.id].pp);
    assert.ok(m.genes && m.maxhp > 0 && m.atk > 0, 'stats recomputed');
    assert.ok(!('stages' in m) && !('dispHp' in m), 'old display fields are gone');
  }
  assert.equal(bb.hp, Math.round(bb.maxhp / 2), 'HP keeps its proportion');
  assert.equal(nb.hp, 0, 'fainted stays fainted');
  assert.ok(S.box[0].moves.length > 0, 'a creature with no moves gets its learnset');
  assert.equal(S.starter, 'cindercub');
  assert.equal(S.bag.super, 1);
  assert.equal(S.money, 1234 + 3000);
  assert.ok(S.seen.pebblor && S.caught.blazebear);
  assert.equal(S.flags.champion, undefined, 'the old title does not skip the new League');
  assert.equal(S.map, 'home', 'v1 maps no longer exist, so the journey restarts from home');
});

test('version 2 saves round-trip and get repaired', () => {
  const st = memory();
  const S = newState();
  S.party.push(makeMon('sproutle', 9, seeded(1)));
  S.flags.starter = true;
  S.bag = { orb: 4, bogus: 3, potion: 0 };
  S.party[0].b = { stages: { atk: 2, def: 0, spd: 0 } };
  assert.ok(saveGame(st, S));
  assert.ok(!st.d[SAVE_KEY].includes('"stages"'), 'battle-only state is not saved');
  const L = loadGame(st);
  assert.deepEqual(L.party[0].moves, S.party[0].moves);
  assert.equal(L.party[0].maxhp, S.party[0].maxhp);
  assert.deepEqual(L.bag, { orb: 4 });
  L.map = 'route1'; L.x = 0; L.y = 0; // inside a tree
  assert.equal(migrate(L).map, 'home');
});

test('garbage in storage is ignored', () => {
  const st = memory();
  st.setItem(SAVE_KEY, '{not json');
  assert.equal(loadGame(st), null);
  assert.equal(migrate(null), null);
  assert.equal(migrate({ party: 'nope' }), null);
  assert.equal(loadGame(memory()), null);
});
