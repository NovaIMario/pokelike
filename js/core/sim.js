// Headless battles between two AI-controlled teams. Used by the balance tests.
import { enterBattle, leaveBattle, chooseMove, firstMover, useMove, endOfTurn, onEntry, pickSwitch, matchup, other } from './battle.js';

/**
 * Fight teamA (side 'p') against teamB (side 'e') until one side has nobody left.
 * The creatures are mutated. Returns { winner: 'p' | 'e' | 'draw', turns }.
 * Side A plays like a sensible human: it sends in the best matchup after a faint.
 */
export function simulate(teamA, teamB, rng, opts = {}) {
  const { skillA = 2, skillB = 1, maxTurns = 400, leaderB = false, potionsB = 0 } = opts;
  let potions = potionsB;
  [...teamA, ...teamB].forEach(enterBattle);
  const alive = t => t.findIndex(m => m.hp > 0);
  const bestIn = (team, foe) => {
    let best = -1, bs = -Infinity;
    team.forEach((m, i) => { if (m.hp > 0) { const s = matchup(m, foe); if (s > bs) { bs = s; best = i; } } });
    return best;
  };
  let bi = alive(teamB), ai = alive(teamA);
  if (ai < 0) return done('e', 0);
  if (bi < 0) return done('p', 0);
  ai = bestIn(teamA, teamB[bi]);
  const field = { p: teamA[ai], e: teamB[bi] };
  onEntry(field, 'p'); onEntry(field, 'e');

  for (let turn = 1; turn <= maxTurns; turn++) {
    const pm = chooseMove(field, 'p', rng, skillA);
    let em = null;
    // the foe may heal or switch instead of attacking
    if (potions > 0 && field.e.hp < field.e.maxhp * 0.3 && rng() < 0.7) {
      potions--; field.e.hp = Math.min(field.e.maxhp, field.e.hp + 60);
    } else if (leaderB && (bi = switchIfBetter(teamB, bi, field.p, rng)) !== teamB.indexOf(field.e)) {
      field.e.b.stages = { atk: 0, def: 0, spd: 0 };
      field.e = teamB[bi];
      onEntry(field, 'e');
    } else em = chooseMove(field, 'e', rng, skillB);

    const first = em ? firstMover(field, pm, em, rng) : 'p';
    const second = other(first);
    const moveOf = k => (k === 'p' ? pm : em);
    if (moveOf(first)) useMove(field, first, moveOf(first), rng, { foeMoved: false });
    if (moveOf(second) && field[second].hp > 0 && field[first].hp > 0) useMove(field, second, moveOf(second), rng, { foeMoved: true });
    endOfTurn(field, rng, [first, second]);

    if (field.e.hp <= 0) {
      bi = alive(teamB);
      if (bi < 0) return done('p', turn);
      field.e = teamB[bi];
      onEntry(field, 'e');
    }
    if (field.p.hp <= 0) {
      ai = bestIn(teamA, field.e);
      if (ai < 0) return done('e', turn);
      field.p = teamA[ai];
      onEntry(field, 'p');
    }
  }
  return done('draw', maxTurns);

  function done(winner, turns) {
    [...teamA, ...teamB].forEach(leaveBattle);
    return { winner, turns };
  }
}

function switchIfBetter(team, idx, foe, rng) {
  const to = pickSwitch(team, idx, foe, rng);
  return to >= 0 ? to : idx;
}
