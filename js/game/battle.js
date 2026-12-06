// The battle screen. The rules live in core/battle.js and return events; this file turns those
// events into text, sound and animation, and asks the player what to do.
import { SPECIES } from '../data/species.js';
import { MOVES } from '../data/moves.js';
import { ITEMS } from '../data/items.js';
import { TRAITS } from '../data/traits.js';
import { effectiveness } from '../data/types.js';
import * as R from '../core/battle.js';
import { addXp, levelUp, teach, replaceMove, evolutionFor, xpFor } from '../core/mon.js';
import { G, nm, markSeen, markCaught, addMon, takeItem } from './state.js';
import { say, prompt, choose, ask, sleep, tween, easeOut, easeIn, typeTag } from '../ui.js';
import { playMusic, sfx, moveSound, cry, jingle } from '../audio.js';
import { drawCreature } from '../render/creatures.js';
import { drawPerson, drawOrb, ORB_TINT, PLAYER_LOOKS } from '../render/people.js';
import { burst, aura, screenFx, drawFx, clearFx } from '../render/fx.js';
import { ell, rr, text, panel, W, H } from '../render/gfx.js';
import { pickFromParty, battleBag } from './menus.js';

const FOE = { x: 468, y: 214, s: 50 };
const ME = { x: 168, y: 356, s: 64 };
const STAT_NAME = { atk: 'Attack', def: 'Defense', spd: 'Speed' };
const STATUS_COL = { brn: '#e8643a', psn: '#a33ea1', par: '#d8a810', slp: '#7a7a96', frz: '#3fb0c0' };
const INFLICT = { brn: 'caught a burn', psn: 'is poisoned', par: 'is paralysed and may lock up', slp: 'dozed off', frz: 'is frozen in ice' };
const STATUS_WORD = { brn: 'burn', psn: 'poison', par: 'paralysis', slp: 'sleep', frz: 'ice' };

let B = null;
const disp = new WeakMap();   // displayed HP, so bars can drain smoothly
export const inBattle = () => !!B;

const side = k => B.field[k];
const pos = k => (k === 'p' ? ME : FOE);
const who = k => (k === 'p' ? nm(B.field.p) : (B.wild ? 'Wild ' : 'Foe ') + nm(B.field.e));
const Who = k => who(k);
const xpFrac = m => (m.level >= 100 ? 0 : (m.xp - xpFor(m.level)) / (xpFor(m.level + 1) - xpFor(m.level)));

function freshAnim() {
  return {
    e: { dx: 0, dy: 0, alpha: 1, scale: 1, white: false, hide: true, shake: 0 },
    p: { dx: 0, dy: 0, alpha: 1, scale: 1, white: false, hide: true, shake: 0 },
    trainer: { x: 0, show: false }, me: { x: 0, show: false },
    orb: null, boxE: 0, boxP: 0, intro: 1,
  };
}

/**
 * Fight a battle. o: { wild: mon, legend } or { team: [mons], name, look, skill, potions, prize, lose }.
 * Also: bg, music, canRun. Resolves to 'win', 'lose', 'run' or 'caught'.
 */
export async function battle(o) {
  const S = G.S;
  B = {
    wild: !!o.wild, legend: !!o.legend, name: o.name || '', look: o.look || null,
    skill: o.skill ?? (o.wild ? 0 : 1), potions: o.potions || 0, prize: o.prize || 0, loseText: o.lose || '',
    team: o.wild ? [o.wild] : o.team, fi: 0, pi: -1, field: { p: null, e: null },
    part: [], runTries: 0, evolve: new Set(), outcome: null, bg: o.bg || 'grass',
    canRun: o.canRun ?? !!o.wild, a: freshAnim(), xp: 0, statPanel: null, traitPop: null,
    lastAction: 0, lastMove: 0,
  };
  for (const m of [...S.party, ...B.team]) R.enterBattle(m);
  S.stats.battles++;
  G.mode = 'battle';
  if (G.blinds) tween(380, p => { G.blinds = 1 - p; }); // the curtains open as the battle starts
  playMusic(o.music || (o.wild ? 'wild' : 'trainer'));
  try {
    await intro();
    B.outcome = await mainLoop();
    await outro();
  } finally {
    for (const m of [...S.party, ...S.box, ...B.team]) R.leaveBattle(m);
  }
  const out = B.outcome, evo = [...B.evolve];
  B = null;
  clearFx();
  if (out !== 'lose') {
    const { evolveScene } = await import('./scenes.js');
    for (const m of evo) if (S.party.includes(m) && evolutionFor(m)) await evolveScene(m);
  }
  return out;
}

// ---------------- the flow ----------------
async function intro() {
  const a = B.a, S = G.S;
  a.me.show = true; a.me.x = 260;
  if (B.wild) {
    const e = B.team[0];
    B.field.e = e; B.part[0] = new Set(); disp.set(e, e.hp); markSeen(e.sp);
    a.e.hide = false; a.e.dx = -340;
    await tween(700, p => { a.e.dx = -340 * (1 - p); a.me.x = 260 * (1 - p); a.intro = 1 - p; }, easeOut);
    cry(e.sp);
    a.boxE = 1;
    await say(B.legend ? `The legendary ${nm(e)} rises to meet you!` : `A wild ${nm(e)} leaps out!`);
  } else {
    a.trainer.show = true; a.trainer.x = -340;
    await tween(700, p => { a.trainer.x = -340 * (1 - p); a.me.x = 260 * (1 - p); a.intro = 1 - p; }, easeOut);
    await say(`${B.name} challenges you!`);
    await tween(400, p => { a.trainer.x = 300 * p; }, easeIn);
    a.trainer.show = false;
    await sendFoe(0);
  }
  await tween(350, p => { a.me.x = -300 * p; }, easeIn);
  a.me.show = false;
  await sendPlayer(S.party.findIndex(m => m.hp > 0));
  await play(R.onEntry(B.field, 'p'));
  await play(R.onEntry(B.field, 'e'));
}

async function sendFoe(i) {
  const a = B.a, e = B.team[i];
  B.fi = i; B.field.e = e; disp.set(e, e.hp); markSeen(e.sp);
  B.part[i] ||= new Set();
  if (B.field.p && B.field.p.hp > 0) B.part[i].add(B.field.p.uid);
  a.orb = { x: FOE.x + 140, y: FOE.y - 140, r: 9, open: 0 };
  sfx('throw');
  await tween(320, p => { a.orb.x = FOE.x + 140 * (1 - p); a.orb.y = FOE.y - 140 + 110 * p - Math.sin(p * Math.PI) * 30; });
  a.orb.open = 1; sfx('poof'); aura(FOE.x, FOE.y - 30, 'sparkle');
  a.e.hide = false; a.e.white = true; a.e.alpha = 1;
  await tween(260, p => { a.e.scale = p; });
  a.e.white = false; a.orb = null; a.boxE = 1;
  cry(e.sp);
  await say(`${B.name} calls on ${nm(e)}!`, { auto: 800 });
}

async function sendPlayer(i) {
  const a = B.a, p = G.S.party[i];
  B.pi = i; B.field.p = p; disp.set(p, p.hp); B.xp = xpFrac(p);
  B.part[B.fi] ||= new Set();
  B.part[B.fi].add(p.uid);
  await say(`You're up, ${nm(p)}!`, { auto: 500 });
  a.orb = { x: 40, y: 330, r: 10, open: 0 };
  sfx('throw');
  await tween(320, q => { a.orb.x = 40 + (ME.x - 40) * q; a.orb.y = 330 - Math.sin(q * Math.PI) * 70 - 20 * q; });
  a.orb.open = 1; sfx('poof'); aura(ME.x, ME.y - 40, 'sparkle');
  a.p.hide = false; a.p.white = true; a.p.alpha = 1; a.p.dy = 0; a.p.dx = 0;
  await tween(260, q => { a.p.scale = q; });
  a.p.white = false; a.orb = null; a.boxP = 1;
  cry(p.sp);
}

async function withdraw(k) {
  const a = B.a[k], m = side(k);
  if (k === 'p') await say(`${nm(m)}, take a breather!`, { auto: 500 });
  a.white = true;
  await tween(240, q => { a.scale = 1 - q; });
  a.hide = true; a.white = false; a.scale = 1;
  if (k === 'p') B.a.boxP = 0; else B.a.boxE = 0;
  R.enterBattle(m); // a fresh start: stat changes are lost when switching out
}

async function mainLoop() {
  for (;;) {
    const act = await chooseAction();
    const r = await doTurn(act);
    if (r) return r;
  }
}

async function chooseAction() {
  const p = B.field.p;
  for (;;) {
    prompt(`What will ${nm(p)} do?`);
    const c = await choose(['FIGHT', 'BAG', 'TEAM', 'RUN'], { cols: 2, at: 'br', width: 300, cancel: false, start: B.lastAction });
    B.lastAction = c;
    if (c === 0) { const id = await chooseMove(); if (id) return { kind: 'move', id }; }
    else if (c === 1) { const r = await battleBag(B); if (r) return r; }
    else if (c === 2) {
      const i = await pickFromParty({ title: 'Switch to which Wildling?', action: 'SWITCH', battle: true, check: m => (m.hp <= 0 ? `${nm(m)} has no energy left to battle!` : m === p ? `${nm(m)} is already battling!` : null) });
      if (i >= 0) return { kind: 'switch', idx: i };
    } else if (c === 3) {
      if (!B.canRun) { await say("You can't walk away from a trainer battle!"); continue; }
      return { kind: 'run' };
    }
  }
}

async function chooseMove() {
  const p = B.field.p, e = B.field.e;
  if (!p.moves.some(m => m.pp > 0)) { await say(`${nm(p)} has no moves left to use!`); return 'struggle'; }
  const hint = M => {
    if (!M.pow) return 'STATUS';
    const eff = M.typeless ? 1 : effectiveness(M.type, SPECIES[e.sp].types);
    if (eff === 0) return 'no effect';
    const mult = { 4: ' ×4', 2: ' ×2', 0.5: ' ×½', 0.25: ' ×¼' }[eff] || '';
    return 'POW ' + M.pow + mult;
  };
  const opts = p.moves.map(mv => {
    const M = MOVES[mv.id];
    return { label: `${typeTag(M.type)}${M.name}`, sub: `Uses ${mv.pp}/${M.pp} · ${hint(M)}`, disabled: mv.pp <= 0 };
  });
  for (;;) {
    prompt('');
    const c = await choose(opts, { cols: 2, at: 'bottom', start: B.lastMove });
    if (c < 0) return null;
    if (p.moves[c].pp <= 0) { await say('That move has no uses left!'); continue; }
    B.lastMove = c;
    return p.moves[c].id;
  }
}

async function doTurn(act) {
  const f = B.field, rng = G.rng, S = G.S;
  if (act.kind === 'run') {
    B.runTries++;
    const chance = Math.min(1, R.runChance(f.p, f.e) + (B.runTries - 1) * 0.15);
    if (rng() < chance) { sfx('run'); await say('You slipped away!'); return 'run'; }
    await say("It cut you off. There's no escape!");
  } else if (act.kind === 'switch') {
    await withdraw('p');
    await sendPlayer(act.idx);
    await play(R.onEntry(f, 'p'));
  } else if (act.kind === 'item') {
    await useItem(act);
  } else if (act.kind === 'orb') {
    const r = await throwOrb(act.id);
    if (r) return r;
  }

  const pm = act.kind === 'move' ? act.id : null;
  const em = await foeDecide();
  let order = [];
  if (pm && em) order = R.firstMover(f, pm, em, rng) === 'p' ? ['p', 'e'] : ['e', 'p'];
  else if (pm) order = ['p'];
  else if (em) order = ['e'];
  let acted = false;
  for (const k of order) {
    if (f.p.hp <= 0 || f.e.hp <= 0) break;
    const ev = R.useMove(f, k, k === 'p' ? pm : em, rng, { foeMoved: acted });
    acted = true;
    await play(ev);
  }
  await play(R.endOfTurn(f, rng, order.length === 2 ? order : ['p', 'e']));
  void S;
  return afterTurn();
}

/** The foe heals, switches, or picks a move (returned). */
async function foeDecide() {
  const f = B.field, e = f.e, rng = G.rng;
  if (!B.wild && e.hp > 0) {
    if (B.potions > 0 && e.hp < e.maxhp * 0.3 && rng() < 0.7) {
      B.potions--;
      const amt = Math.min(e.maxhp - e.hp, Math.max(60, Math.floor(e.maxhp / 2)));
      await say(`${B.name} used a Tonic!`, { auto: 600 });
      sfx('heal'); aura(FOE.x, FOE.y - 30, 'heal');
      e.hp += amt;
      await hpTo(e);
      await say(`${nm(e)} recovered ${amt} HP!`, { auto: 700 });
      return null;
    }
    if (B.skill >= 2 && f.p.hp > 0) {
      const to = R.pickSwitch(B.team, B.fi, f.p, rng);
      if (to >= 0) {
        await say(`${B.name} calls ${nm(e)} back!`, { auto: 600 });
        await withdraw('e');
        await sendFoe(to);
        await play(R.onEntry(f, 'e'));
        return null;
      }
    }
  }
  if (e.hp <= 0) return null;
  return R.chooseMove(f, 'e', rng, B.wild ? 0 : B.skill);
}

async function afterTurn() {
  const f = B.field, S = G.S;
  let foeNext = -1;
  if (f.e.hp <= 0) {
    const last = B.wild || !B.team.some(m => m.hp > 0);
    if (last) playMusic('win');
    await awardXp();
    if (last) return 'win';
    foeNext = B.team.findIndex(m => m.hp > 0);
  }
  let newP = false;
  if (f.p.hp <= 0) {
    if (!S.party.some(m => m.hp > 0)) return 'lose';
    const i = await pickFromParty({ title: 'Choose your next Wildling.', action: 'SEND OUT', battle: true, cancel: false, check: m => (m.hp <= 0 ? `${nm(m)} has no energy left to battle!` : null) });
    R.enterBattle(f.p);
    await sendPlayer(i);
    newP = true;
  }
  if (foeNext >= 0) {
    await sendFoe(foeNext);
    await play(R.onEntry(f, 'e'));
  }
  if (newP) await play(R.onEntry(f, 'p'));
  return null;
}

// ---------------- experience ----------------
async function awardXp() {
  const S = G.S, e = B.field.e;
  const parts = [...(B.part[B.fi] || [])].map(uid => S.party.find(m => m.uid === uid)).filter(m => m && m.hp > 0 && m.level < 100);
  if (!parts.length) return;
  const each = Math.max(1, Math.floor(R.xpYield(e, !B.wild) / parts.length));
  for (const m of parts) await gainXp(m, each);
}

async function gainXp(m, amt) {
  const active = m === B.field.p;
  const due = addXp(m, amt);
  const fill = active ? tween(600, q => { B.xp = B.xp + (Math.min(1, due ? 1 : xpFrac(m)) - B.xp) * q; }) : null;
  await say(`${nm(m)} gained ${amt} XP!`, { auto: 900 });
  if (fill) await fill;
  for (let i = 0; i < due; i++) {
    const old = { maxhp: m.maxhp, atk: m.atk, def: m.def, spd: m.spd };
    const learned = levelUp(m);
    if (active) { disp.set(m, m.hp); B.xp = 0; }
    jingle('levelup');
    B.statPanel = { m, old };
    await say(`${nm(m)} reached Lv. ${m.level}!`);
    B.statPanel = null;
    for (const id of learned) await learnMove(m, id);
    if (evolutionFor(m)) B.evolve.add(m);
    if (active && i === due - 1) await tween(400, q => { B.xp = xpFrac(m) * q; });
  }
}

/** Teach a move, asking which old move to forget if needed. Used after level-ups and evolutions. */
export async function learnMove(m, id) {
  const mv = MOVES[id];
  const r = teach(m, id);
  if (r === 'known') return;
  if (r === 'learned') { jingle('item'); await say(`${nm(m)} learned ${mv.name}!`); return; }
  for (;;) {
    await say(`${nm(m)} could learn ${mv.name}, but it can only keep four moves.`);
    if (await ask(`Forget a move to make room for ${mv.name}?`)) {
      prompt(`Which move should ${nm(m)} forget?`);
      const c = await choose(m.moves.map(x => { const M = MOVES[x.id]; return { label: typeTag(M.type) + M.name, sub: `${M.pow ? 'POW ' + M.pow : 'STATUS'} · ${M.pp} uses` }; }), { at: 'right' });
      if (c >= 0) {
        const old = MOVES[m.moves[c].id].name;
        replaceMove(m, c, id);
        await say(`${nm(m)} let go of ${old}...`);
        jingle('item');
        await say(`...and learned ${mv.name} in its place!`);
        return;
      }
    }
    if (await ask(`Give up on learning ${mv.name}?`)) { await say(`${nm(m)} did not learn ${mv.name}.`); return; }
  }
}

// ---------------- items and orbs ----------------
async function useItem(act) {
  const S = G.S, it = ITEMS[act.id], m = S.party[act.idx];
  takeItem(act.id);
  await say(`You used ${it.name.startsWith('A') || it.name.startsWith('O') ? 'an' : 'a'} ${it.name}.`, { auto: 500 });
  sfx('heal');
  if (m === B.field.p) aura(ME.x, ME.y - 40, 'heal');
  if (it.kind === 'heal') {
    const amt = Math.min(m.maxhp - m.hp, it.amount);
    m.hp += amt;
    if (m === B.field.p) await hpTo(m); else disp.set(m, m.hp);
    await say(`${nm(m)} recovered ${amt} HP!`);
  } else if (it.kind === 'cure') {
    m.status = null; m.slp = 0;
    await say(`${nm(m)} is feeling much better!`);
  } else if (it.kind === 'revive') {
    m.hp = Math.floor(m.maxhp / 2);
    disp.set(m, m.hp);
    await say(`${nm(m)} was revived!`);
  }
}

async function throwOrb(id) {
  const a = B.a, e = B.field.e, it = ITEMS[id];
  takeItem(id);
  await say(`You threw a ${it.name}!`, { auto: 400 });
  const tint = id === 'primeorb' ? '#f0c030' : id === 'greatorb' ? '#3a7ae0' : ORB_TINT;
  a.orb = { x: 60, y: 360, r: 10, open: 0, tint, rot: 0 };
  sfx('throw');
  await tween(520, q => { a.orb.x = 60 + (FOE.x - 60) * q; a.orb.y = 360 - (360 - (FOE.y - 50)) * q - Math.sin(q * Math.PI) * 120; a.orb.rot = q * 12; });
  a.orb.rot = 0;
  sfx('poof');
  a.orb.open = 1; a.e.white = true;
  await tween(300, q => { a.e.scale = 1 - q; a.e.dy = -30 * q; });
  a.e.hide = true; a.orb.open = 0;
  await tween(300, q => { a.orb.y = FOE.y - 50 + 42 * easeIn(q); });
  const { caught, shakes } = R.rollCatch(e, it.mult, G.rng);
  for (let i = 0; i < Math.min(shakes, 3); i++) {
    await sleep(350);
    sfx('shake');
    await tween(380, q => { a.orb.rot = Math.sin(q * Math.PI * 2) * 0.5; });
  }
  await sleep(300);
  if (caught) {
    aura(a.orb.x, a.orb.y, 'sparkle');
    a.orb.dark = true;
    await jingle('caught');
    await say(`Caught it! ${nm(e)} settles into the orb.`);
    G.S.stats.caught++;
    if (markCaught(e.sp)) await say(`${nm(e)} now has its own page in your Field Guide.`);
    B.part[B.fi] ||= new Set();
    await awardXp();
    a.orb = null;
    R.leaveBattle(e);
    const where = addMon(e);
    if (where === 'box') await say(`Your team is full, so ${nm(e)} was sent to your storage box.`);
    return 'caught';
  }
  sfx('poof');
  a.orb.open = 1;
  a.e.hide = false;
  await tween(250, q => { a.e.scale = q; a.e.dy = 0; });
  a.e.white = false; a.orb = null;
  await say(['It burst straight back out!', 'It wriggled free!', 'It nearly settled... then popped out!', 'It slipped out at the very last moment!'][shakes]);
  return null;
}

// ---------------- the end ----------------
async function outro() {
  const S = G.S, a = B.a;
  if (B.outcome === 'win' && !B.wild) {
    a.trainer.show = true; a.trainer.x = 300;
    await tween(500, p => { a.trainer.x = 300 * (1 - p); }, easeOut);
    if (B.loseText) await say(B.loseText);
    if (B.prize) { S.money += B.prize; sfx('coin'); await say(`You earned $${B.prize} for winning.`); }
  } else if (B.outcome === 'lose') {
    await say('None of your Wildlings can fight on!');
  }
}

// ---------------- playing back events ----------------
async function play(evs) { for (const e of evs) await playEvent(e); }

async function hpTo(m, ms) {
  const from = disp.get(m) ?? m.hp, to = m.hp;
  if (from === to) return;
  const d = ms ?? 250 + 700 * Math.abs(to - from) / m.maxhp;
  await tween(d, q => disp.set(m, from + (to - from) * q));
  disp.set(m, to);
}

async function lunge(k) {
  const a = B.a[k], dir = k === 'p' ? 1 : -1;
  await tween(120, q => { a.dx = dir * 26 * q; a.dy = -8 * dir * q; });
  await tween(160, q => { a.dx = dir * 26 * (1 - q); a.dy = -8 * dir * (1 - q); });
}

async function flashHit(k) {
  const a = B.a[k];
  for (let i = 0; i < 3; i++) { a.alpha = 0.2; await sleep(55); a.alpha = 1; await sleep(55); }
}

function popTrait(k, trait) { B.traitPop = { k, text: `${nm(side(k))}'s ${TRAITS[trait].name}`, t: performance.now() }; }

async function playEvent(e) {
  const k = e.who, m = k ? side(k) : null;
  switch (e.t) {
    case 'use': {
      const M = MOVES[e.move];
      await say(`${Who(k)} used ${M.name}!`, { auto: 450 });
      moveSound(M.type);
      if (M.pow) await lunge(k);
      else if (M.status || M.foe) { const t = pos(R.other(k)); burst(M.type, t.x, t.y - 30, [pos(k).x, pos(k).y]); await sleep(450); }
      else { aura(pos(k).x, pos(k).y - 30, 'sparkle'); await sleep(300); }
      break;
    }
    case 'hit': {
      const M = MOVES[e.move], t = pos(k);
      burst(M.typeless ? 'Normal' : M.type, t.x, t.y - 34, [pos(R.other(k)).x, pos(R.other(k)).y]);
      sfx(e.eff > 1 ? 'superhit' : e.eff < 1 ? 'weakhit' : 'hit');
      if (e.crit) sfx('crit');
      B.a[k].shake = 1;
      const flash = flashHit(k);
      await hpTo(m);
      await flash;
      B.a[k].shake = 0;
      if (e.crit) await say('A critical strike!', { auto: 600 });
      break;
    }
    case 'hits': await say(`It hit ${e.n} time${e.n === 1 ? '' : 's'}!`, { auto: 700 }); break;
    case 'eff':
      if (e.eff > 1) await say('It hits a weak spot!', { auto: 700 });
      else if (e.eff < 1) await say('It barely leaves a mark...', { auto: 700 });
      break;
    case 'miss': await say(`${Who(k)} missed!`, { auto: 700 }); break;
    case 'fail': await say('Nothing happened!', { auto: 700 }); break;
    case 'cant': {
      if (e.why === 'slp') aura(pos(k).x, pos(k).y, 'slp');
      if (e.why === 'par') aura(pos(k).x, pos(k).y, 'par');
      if (e.why === 'frz') aura(pos(k).x, pos(k).y, 'frz');
      const txt = { flinch: `${Who(k)} flinched and couldn't move!`, slp: `${Who(k)} is fast asleep.`, frz: `${Who(k)} is frozen solid!`, par: `${Who(k)} is paralysed! It can't move!` }[e.why];
      await say(txt, { auto: 800 });
      break;
    }
    case 'wake': await say(`${Who(k)} woke up!`, { auto: 700 }); break;
    case 'thaw': await say(`${Who(k)} thawed out!`, { auto: 700 }); break;
    case 'drain': aura(pos(k).x, pos(k).y - 30, 'heal'); await hpTo(m); await say(`${Who(k)} drained some energy!`, { auto: 700 }); break;
    case 'recoil': sfx('weakhit'); B.a[k].shake = 1; await hpTo(m); B.a[k].shake = 0; await say(`${Who(k)} is hit with recoil!`, { auto: 700 }); break;
    case 'heal': sfx('heal'); aura(pos(k).x, pos(k).y - 30, 'heal'); await hpTo(m); await say(`${Who(k)} ${e.amount <= m.maxhp / 8 ? 'restored a little HP.' : 'restored its HP!'}`, { auto: 700 }); break;
    case 'rest': sfx('heal'); aura(pos(k).x, pos(k).y, 'slp'); await hpTo(m); await say(`${Who(k)} took a nap and woke up good as new!`, { auto: 800 }); break;
    case 'stat': {
      if (e.ok) {
        sfx(e.delta > 0 ? 'statup' : 'statdown');
        aura(pos(k).x, pos(k).y - 20, e.delta > 0 ? 'up' : 'down');
        const how = e.delta > 0 ? (e.delta > 1 ? 'shot up' : 'went up') : (e.delta < -1 ? 'plummeted' : 'dropped');
        await say(`${Who(k)}'s ${STAT_NAME[e.stat]} ${how}!`, { auto: 800 });
      } else await say(`${Who(k)}'s ${STAT_NAME[e.stat]} can't go any ${e.delta > 0 ? 'higher' : 'lower'}!`, { auto: 800 });
      break;
    }
    case 'status':
      sfx('status'); aura(pos(k).x, pos(k).y - 20, e.status === 'slp' ? 'slp' : e.status);
      await say(`${Who(k)} ${INFLICT[e.status]}!`, { auto: 900 });
      break;
    case 'statusFail':
      if (e.why === 'immune') await say(`${Who(k)} is completely unaffected!`, { auto: 800 });
      else if (e.why === 'wakeful') { popTrait(k, 'wakeful'); await say(`${Who(k)} stays wide awake!`, { auto: 800 }); }
      else await say('Nothing happened!', { auto: 700 });
      break;
    case 'trait': popTrait(k, e.trait); await sleep(700); break;
    case 'noEffect': await say(`${Who(k)} is completely unaffected!`, { auto: 800 }); break;
    case 'statusDmg':
      aura(pos(k).x, pos(k).y - 20, e.status); sfx('weakhit');
      await hpTo(m);
      await say(`${Who(k)} suffers from its ${STATUS_WORD[e.status]}!`, { auto: 800 });
      break;
    case 'cure': await say(`${Who(k)} shook off its ${STATUS_WORD[e.status]}!`, { auto: 800 }); break;
    case 'faint': {
      cry(m.sp, true);
      const a = B.a[k];
      await tween(450, q => { a.dy = 50 * q; a.alpha = 1 - q; });
      a.hide = true; a.dy = 0; a.alpha = 1;
      if (k === 'p') B.a.boxP = 0; else B.a.boxE = 0;
      sfx('faint');
      await say(`${Who(k)} fainted!`, { auto: 900 });
      break;
    }
    default: break;
  }
}

// ---------------- drawing ----------------
function drawBg(c, t, bg) {
  const sky = {
    grass: ['#9fd8ff', '#e6f7ff'], forest: ['#6fb08a', '#c8e8c0'], cave: ['#2a1f18', '#4a3a2c'], snow: ['#b8d4f0', '#f0f6ff'],
    rock: ['#e8c890', '#f8ecd0'], sea: ['#7ac8ff', '#e0f4ff'], hall: ['#b8aa92', '#d8ccb4'], league: ['#2a1a4a', '#5a3a8a'], isle: ['#1a1a4a', '#5a3a7a'],
  }[bg] || ['#9fd8ff', '#e6f7ff'];
  const g = c.createLinearGradient(0, 0, 0, 300);
  g.addColorStop(0, sky[0]); g.addColorStop(1, sky[1]);
  c.fillStyle = g; c.fillRect(0, 0, W, H);
  if (bg === 'isle' || bg === 'league') {
    for (let i = 0; i < 50; i++) { const x = (i * 97) % W, y = (i * 53) % 220; c.fillStyle = `rgba(255,255,255,${0.3 + 0.5 * Math.abs(Math.sin(t / 700 + i))})`; c.fillRect(x, y, 2, 2); }
  }
  if (bg === 'grass' || bg === 'sea' || bg === 'snow' || bg === 'rock') {
    c.fillStyle = 'rgba(255,255,255,.8)';
    for (let i = 0; i < 3; i++) { const x = ((t / 60 + i * 260) % (W + 200)) - 100; ell(c, x, 50 + i * 30, 50, 14); ell(c, x + 30, 42 + i * 30, 30, 12); }
  }
  if (bg === 'forest') { c.fillStyle = '#3f7a4a'; for (let i = 0; i < 9; i++) ell(c, i * 80 + 20, 230, 60, 90); }
  if (bg === 'rock' || bg === 'snow') {
    c.fillStyle = bg === 'snow' ? '#c8d8ea' : '#c8a878';
    c.beginPath(); c.moveTo(0, 250); for (let i = 0; i <= 8; i++) c.lineTo(i * 80, i % 2 ? 150 : 210); c.lineTo(W, 250); c.fill();
    if (bg === 'snow') { c.fillStyle = '#ffffff'; for (let i = 1; i < 8; i += 2) { c.beginPath(); c.moveTo(i * 80 - 22, 172); c.lineTo(i * 80, 150); c.lineTo(i * 80 + 22, 172); c.fill(); } }
  }
  if (bg === 'sea') { c.fillStyle = '#3b8fd9'; c.fillRect(0, 200, W, 60); c.fillStyle = '#8cc8f6'; for (let i = 0; i < 12; i++) c.fillRect(((i * 70 + t / 30) % (W + 40)) - 20, 215 + (i % 3) * 14, 24, 3); }
  if (bg === 'cave') { c.fillStyle = '#1a140f'; for (let i = 0; i < 12; i++) { c.beginPath(); c.moveTo(i * 60, 0); c.lineTo(i * 60 + 18, 40 + (i * 37) % 60); c.lineTo(i * 60 + 36, 0); c.fill(); } }
  if (bg === 'hall') { c.fillStyle = '#a89a82'; for (let i = 0; i < 8; i++) c.fillRect(i * 90 + 20, 40, 40, 200); c.fillStyle = '#c8bca4'; for (let i = 0; i < 8; i++) c.fillRect(i * 90 + 24, 40, 6, 200); }
  if (bg === 'league') { c.fillStyle = '#e8c04a'; c.fillRect(0, 238, W, 4); }
  // ground
  const ground = { grass: ['#8fd068', '#6fb848'], forest: ['#5a9a48', '#3f7a35'], cave: ['#5a4a3a', '#3a2e24'], snow: ['#f4f8ff', '#d8e4f0'], rock: ['#d6c194', '#b8a070'], sea: ['#f0dca0', '#dcc488'], hall: ['#c2baa8', '#a8a090'], league: ['#4a3a6a', '#3a2a5a'], isle: ['#e8d8a8', '#c8b888'] }[bg] || ['#8fd068', '#6fb848'];
  const gg = c.createLinearGradient(0, 240, 0, H);
  gg.addColorStop(0, ground[0]); gg.addColorStop(1, ground[1]);
  c.fillStyle = gg; c.fillRect(0, 240, W, H - 240);
  // platforms
  c.fillStyle = 'rgba(0,0,0,.12)'; ell(c, FOE.x, FOE.y + 4, 118, 24); ell(c, ME.x, ME.y + 6, 140, 28);
  c.fillStyle = 'rgba(255,255,255,.18)'; ell(c, FOE.x, FOE.y, 108, 20); ell(c, ME.x, ME.y, 128, 24);
}

function drawTrainer(c, x, y, look, dir, scale = 3) {
  c.save(); c.translate(x, y); c.scale(scale, scale);
  drawPerson(c, -16, -30, dir, look, 0);
  c.restore();
}

function drawMon(c, k, t) {
  const a = B.a[k], m = side(k);
  if (!m || a.hide) return;
  const P = pos(k);
  const sx = a.shake ? Math.sin(t / 25) * 5 : 0;
  drawCreature(c, m.sp, P.x + a.dx + sx, P.y + a.dy, P.s, { flip: k === 'p', alpha: a.alpha, scale: a.scale, white: a.white, t, noShadow: a.scale < 0.6 });
  if (m.status === 'slp' && Math.floor(t / 600) % 2) text(c, 'z', P.x + 40, P.y - P.s * 1.8, { size: 12, color: '#4a6ad0' });
}

function bar(c, x, y, w, h, f, col) {
  c.fillStyle = '#444'; rr(c, x - 2, y - 2, w + 4, h + 4, 4); c.fill();
  c.fillStyle = '#e8e8e8'; c.fillRect(x, y, w, h);
  c.fillStyle = col; c.fillRect(x, y, Math.max(0, w * Math.min(1, f)), h);
}
const hpCol = f => (f > 0.5 ? '#3cc75a' : f > 0.2 ? '#f2c12e' : '#e84a3a');

function drawBox(c, k) {
  const m = side(k), sh = k === 'e' ? B.a.boxE : B.a.boxP;
  if (!m || !sh) return;
  const x = k === 'e' ? 20 : 340, y = k === 'e' ? 22 : 262, w = 280, h = k === 'e' ? 66 : 92;
  panel(c, x, y, w, h);
  text(c, nm(m), x + 14, y + 24, { size: 12 });
  text(c, 'Lv' + m.level, x + w - 14, y + 24, { size: 10, align: 'right' });
  if (m.status) {
    c.fillStyle = STATUS_COL[m.status]; rr(c, x + 14, y + 34, 38, 14, 3); c.fill();
    text(c, R.STATUS_TAGS[m.status], x + 33, y + 45, { size: 8, color: '#fff', align: 'center' });
  }
  if (k === 'e' && B.wild && G.S.caught[m.sp]) drawOrb(c, x + w - 72, y + 18, 6);
  const dh = disp.get(m) ?? m.hp, f = dh / m.maxhp;
  text(c, 'HP', x + 62, y + 47, { size: 8, color: '#e8a000' });
  bar(c, x + 86, y + 40, w - 104, 8, f, hpCol(f));
  if (k === 'p') {
    text(c, `${Math.ceil(dh)}/${m.maxhp}`, x + w - 16, y + 68, { size: 10, align: 'right' });
    text(c, 'XP', x + 62, y + 84, { size: 7, color: '#3a7ae0' });
    bar(c, x + 86, y + 79, w - 104, 4, B.xp, '#4a9af0');
  }
  // stat stages
  const st = m.b ? m.b.stages : null;
  if (st) {
    let cx = k === 'e' ? x : x + 10;
    const cy = k === 'e' ? y + h + 8 : y - 22;
    for (const s of ['atk', 'def', 'spd']) {
      const v = st[s];
      if (!v) continue;
      const lab = `${s.toUpperCase()}${v > 0 ? '+' : ''}${v}`;
      c.fillStyle = v > 0 ? '#e85a4a' : '#4a7ae8'; rr(c, cx, cy, 70, 16, 4); c.fill();
      text(c, lab, cx + 35, cy + 12, { size: 7, color: '#fff', align: 'center' });
      cx += 76;
    }
  }
  // team orbs in trainer battles
  if (!B.wild) {
    const team = k === 'e' ? B.team : G.S.party;
    team.forEach((mm, i) => {
      const ox = k === 'e' ? x + w - 14 - i * 16 : x + 20 + i * 16, oy = k === 'e' ? y + h + 16 : y + h + 12;
      if (mm.hp > 0) drawOrb(c, ox, oy, 5); else { c.fillStyle = '#888'; ell(c, ox, oy, 5, 5); }
    });
  }
}

function drawStatPanel(c) {
  const { m, old } = B.statPanel;
  const x = 404, y = 70, w = 216, h = 150;
  panel(c, x, y, w, h);
  const rows = [['Max HP', 'maxhp'], ['Attack', 'atk'], ['Defense', 'def'], ['Speed', 'spd']];
  rows.forEach(([lab, k], i) => {
    text(c, lab, x + 14, y + 32 + i * 30, { size: 9 });
    text(c, String(m[k]), x + w - 60, y + 32 + i * 30, { size: 9, align: 'right' });
    text(c, `+${m[k] - old[k]}`, x + w - 14, y + 32 + i * 30, { size: 9, align: 'right', color: '#2a9a4a' });
  });
}

export function renderBattle(c, t) {
  if (!B) return;
  const a = B.a, shake = screenFx.shake > 0 ? Math.sin(t / 20) * 8 * screenFx.shake : 0;
  c.save();
  c.translate(shake, 0);
  drawBg(c, t, B.bg);
  if (a.trainer.show && B.look) drawTrainer(c, FOE.x + 10 - a.trainer.x * -1, FOE.y + 6, B.look, 'down');
  drawMon(c, 'e', t);
  if (a.me.show) drawTrainer(c, ME.x - 10 - a.me.x * -1, ME.y + 30, PLAYER_LOOKS[G.S.look || 0], 'up', 3.4);
  drawMon(c, 'p', t);
  if (a.orb) {
    c.save(); c.translate(a.orb.x, a.orb.y); c.rotate(a.orb.rot || 0);
    drawOrb(c, 0, 0, a.orb.r, a.orb.open, a.orb.tint);
    if (a.orb.dark) { c.fillStyle = 'rgba(0,0,0,.25)'; ell(c, 0, 0, a.orb.r, a.orb.r); }
    c.restore();
  }
  drawFx(c);
  drawBox(c, 'e');
  drawBox(c, 'p');
  if (B.traitPop && t - B.traitPop.t < 1400) {
    const k = B.traitPop.k, x = k === 'e' ? 20 : 340, y = k === 'e' ? 110 : 214;
    c.font = '9px "Press Start 2P", monospace';
    const w = c.measureText(B.traitPop.text).width + 24;
    c.fillStyle = '#3a2a6a'; rr(c, x, y, w, 24, 12); c.fill();
    text(c, B.traitPop.text, x + 12, y + 16, { size: 9, color: '#ffe680' });
  }
  if (B.statPanel) drawStatPanel(c);
  c.restore();
  if (a.intro > 0) {
    // black bars that open at the start
    c.fillStyle = '#000';
    c.fillRect(0, 0, W, (H / 2) * a.intro);
    c.fillRect(0, H - (H / 2) * a.intro, W, (H / 2) * a.intro);
  }
  if (screenFx.flash > 0) { c.globalAlpha = Math.min(0.6, screenFx.flash); c.fillStyle = screenFx.flashColor; c.fillRect(0, 0, W, H); c.globalAlpha = 1; }
}
