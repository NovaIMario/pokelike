// Scripted events: talking to people, healing, gifts, trades, the starter choice, rival battles,
// badges, losing, legendary encounters, the ferry and becoming Champion.
import { MAPS, rivalTeam, RIVAL_LOOK } from '../data/maps.js';
import { SPECIES, STARTERS, RIVAL_PICK } from '../data/species.js';
import { ITEMS, BADGES } from '../data/items.js';
import { makeMon } from '../core/mon.js';
import { G, nm, spName, addItem, addMon, itemName, itemCount, markCaught, markSeen, healParty, seenCount } from './state.js';
import { say, ask, sleep, tween, hideDlg } from '../ui.js';
import { playMusic, sfx, cry, jingle } from '../audio.js';
import { battle } from './battle.js';
import { shopMenu, pickFromParty } from './menus.js';
import { P, map, goTo, npcState, npcStep, approach, faceEachOther, currentDoor, encounterFlash, battleBg, healFx } from './world.js';
import { saveGame } from '../save.js';
import { drawCreature } from '../render/creatures.js';
import { panel, rr, text, W, H } from '../render/gfx.js';

/** Prefix a line with the speaker's name unless it already has one. */
const SPEAKER = /^(Rowan|Aurelio|Mom|Prof\. Hazel|Nurse|Ranger): /;
const speak = (n, line) => (line.startsWith(n.name + ': ') || SPEAKER.test(line) ? line : `${n.name}: ${line}`);
async function lines(n, ls) { for (const l of ls || []) await say(speak(n, l)); }

function autosave() { if (saveGame(localStorage, G.S)) G.toast = { text: 'Progress saved', t: performance.now() }; }

const STARTER_LINE = { cindercub: ['cindercub', 'blazebear', 'infernox'], sproutle: ['sproutle', 'thornback', 'verdolith'], driplet: ['driplet', 'tidalisk', 'glaciath'] };

// ---------------- talking ----------------
export async function talk(n) {
  const S = G.S;
  faceEachOther(n);
  if (n.legend) return legendEncounter(n);
  if (n.healer) return heal(n);
  if (n.clerk) { const d = currentDoor(); await say(speak(n, 'Welcome!')); return shopMenu((d && d.stock) || ['orb', 'potion']); }
  if (n.ferry) return ferry(n);
  if (n.ferryHome) return ferryHome(n);
  if (n.id === 'hazel') return hazel(n);
  if (n.team && n.rematch) {
    await lines(n, S.flags[n.id + '_met'] ? n.after : n.pre);
    if (!(await ask(`Battle ${n.name} again?`))) return;
    S.flags[n.id + '_met'] = true;
    return trainerBattle(n, true);
  }
  if (n.team && !S.flags[n.id]) return trainerBattle(n);
  if (n.gift && !S.flags[n.id]) return giveGift(n);
  if (n.giftMon && !S.flags[n.id]) return giveMon(n);
  if (n.trade && !S.flags[n.id]) return trade(n);
  const done = (n.team || n.gift || n.giftMon || n.trade) && S.flags[n.id];
  const ls = (S.flags.champion && n.champText) || (done && n.after && n.after.length ? n.after : n.text) || ['...'];
  await lines(n, ls);
}

export async function pickUp(it) {
  G.S.flags[it.id] = true;
  addItem(it.item, it.n);
  jingle('item');
  await say(it.n > 1 ? `You found ${it.n} ${itemName(it.item, it.n)}!` : `You found a ${ITEMS[it.item].name}!`);
}

// ---------------- healing ----------------
async function heal(n) {
  const S = G.S;
  if (n.healer === 'mom') {
    if (!S.flags.starter) return lines(n, n.text);
    if (S.flags.champion && !S.flags.mom_champ) { S.flags.mom_champ = true; await say('Mom: My little Champion! I watched the whole thing on TV!'); }
    await say('Mom: You look tired, sweetie. Take a little rest.');
    await tween(300, p => { G.fade.a = p; });
    healParty();
    await jingle('heal');
    await tween(300, p => { G.fade.a = 1 - p; });
    G.fade.a = 0;
    S.lastHeal = { map: 'home', x: P.x, y: P.y, dir: P.dir, ret: S.ret.map(r => ({ ...r })) };
    await say('Mom: There! Your Wildlings look full of energy. Off you go!');
    return;
  }
  const d = currentDoor(), place = d && d.label ? d.label + ' ' : '';
  if (!S.party.length) return say(speak(n, `Welcome to the ${place}Heal Center! Come back once you have a Wildling of your own.`));
  if (!(await ask(speak(n, `Welcome to the ${place}Heal Center! Shall I restore your Wildlings to full health?`)))) return say(speak(n, 'We hope to see you again!'));
  await say(speak(n, "OK, I'll take your Wildlings for a few seconds."), { auto: 700 });
  for (let i = 1; i <= Math.min(6, S.party.length); i++) { healFx.n = i; sfx('shake'); await sleep(180); }
  healParty();
  await jingle('heal');
  healFx.n = 0;
  S.lastHeal = { map: S.map, x: P.x, y: P.y, dir: P.dir, ret: S.ret.map(r => ({ ...r })) };
  await say(speak(n, 'Thank you for waiting. Your Wildlings are fighting fit! We hope to see you again.'));
}

/** Out of usable Wildlings: lose half your money and wake up at the last place you healed. */
export async function whiteout() {
  const S = G.S;
  const lost = Math.floor(S.money / 2);
  S.money -= lost;
  await say(lost ? `You panicked and dropped ₽${lost}...` : 'You panicked...');
  await say('Everything went dark...');
  G.mode = 'world';
  await tween(500, p => { G.fade.a = p; G.fade.c = '#000'; });
  healParty();
  const h = S.lastHeal || { map: 'home', x: 6, y: 4, dir: 'up', ret: [] };
  S.ret = (h.ret || []).map(r => ({ ...r }));
  await goTo(h.map, h.x, h.y, h.dir, { fade: false, checks: false });
  G.fade.a = 1;
  await tween(600, p => { G.fade.a = 1 - p; });
  G.fade.a = 0;
  if (h.map === 'home') await say('Mom: Oh, you poor thing! Rest up. Your Wildlings are all better now.');
  else await say('Nurse: Your Wildlings have been healed. Please be careful out there!');
}

// ---------------- trainers ----------------
const musicFor = n => (n.champion || n.rematch ? 'champion' : n.rival ? 'rival' : n.leader || n.elite ? 'leader' : 'trainer');

export async function trainerBattle(n, rematch = false) {
  const S = G.S;
  faceEachOther(n);
  if (!rematch) await lines(n, n.pre);
  const strong = n.rival || n.leader || n.elite || n.champion || n.rematch;
  const spec = n.rival ? rivalTeam(n.rival, STARTER_LINE[RIVAL_PICK[S.starter] || 'driplet']) : n.team;
  const team = spec.map(([sp, lv]) => makeMon(sp, lv, G.rng, strong ? { genes: 12 } : {}));
  await encounterFlash(musicFor(n));
  const res = await battle({ team, name: n.name, look: n.look, skill: n.skill ?? 1, potions: n.potions || 0, prize: n.prize || 0, lose: n.lose ? speak(n, n.lose) : '', music: musicFor(n), bg: battleBg() });
  G.blinds = 0;
  G.mode = 'world';
  if (res === 'lose') { await whiteout(); return false; }
  playMusic(map().music);
  S.stats.trainers++;
  if (n.rival) { await rivalLeaves(n); return true; }
  if (!n.rematch) S.flags[n.id] = true;
  if (n.leader) { await earnBadge(n); return true; }
  if (n.champion) { await becomeChampion(n); return true; }
  if (n.elite) { await say(speak(n, 'Go on. The next Warden is waiting.')); return true; }
  await lines(n, n.after);
  return true;
}

async function rivalLeaves(n) {
  const S = G.S, st = npcState(n);
  if (n.rival === 2) await say("Rowan: I'm going to train in the cave up north. Next time, I won't lose!");
  else await say('Rowan: The League is all yours. Beat the Champion for both of us, OK?');
  await tween(500, p => { st.alpha = 1 - p; });
  S.flags[n.id] = true;
  st.alpha = 1;
}

async function earnBadge(n) {
  const S = G.S, b = BADGES.find(x => x.id === n.leader);
  await jingle('badge');
  await say(`You received the ${b.name} from ${n.name}!`);
  const gifts = { juniper: ['greatorb', 3], marlo: ['super', 3], vesta: ['hyper', 2] }[n.leader];
  if (gifts) { addItem(gifts[0], gifts[1]); jingle('item'); await say(speak(n, `And take these ${gifts[1]} ${itemName(gifts[0], gifts[1])} with you.`)); }
  await lines(n, n.after);
  autosave();
  void S;
}

// ---------------- the starter and the first rival battle ----------------
const STARTER_BLURB = {
  cindercub: 'a fiery little cub. Hard-hitting and quick',
  sproutle: 'a sturdy sprout. Patient, tough and full of tricks',
  driplet: 'a cheerful water sprite. Balanced and dependable',
};

/** Which table spots still hold an orb. */
export function starterOrbs() {
  const S = G.S, xs = MAPS.lab.starterTable.xs;
  if (!S.flags.starter) return xs;
  const taken = [S.starter];
  if (S.flags.rivalPicked || S.flags.rival1) taken.push(RIVAL_PICK[S.starter]);
  return xs.filter((x, i) => !taken.includes(STARTERS[i]));
}

function showcase(sp) {
  return {
    draw(c, t) {
      c.fillStyle = 'rgba(0,0,0,.45)'; c.fillRect(0, 0, W, H);
      panel(c, 170, 40, 300, 296, 14);
      c.fillStyle = '#e8f4e0'; rr(c, 190, 60, 260, 210, 10); c.fill();
      drawCreature(c, sp, 320, 250, 70, { t });
      text(c, SPECIES[sp].name, 320, 298, { size: 12, align: 'center' });
      text(c, SPECIES[sp].types.join(' / ') + ' type', 320, 318, { size: 9, align: 'center', color: '#6a5a3a' });
    },
  };
}

export async function starterTable(x) {
  const S = G.S, i = MAPS.lab.starterTable.xs.indexOf(x), sp = STARTERS[i];
  if (!starterOrbs().includes(x)) return;
  if (S.flags.starter) return say(`${spName(sp)} looks up at you from inside its orb. Prof. Hazel will take good care of it.`);
  const prev = G.screen;
  G.screen = showcase(sp);
  cry(sp);
  const yes = await ask(`${spName(sp)}: ${STARTER_BLURB[sp]}. Will you choose ${spName(sp)}?`);
  G.screen = prev;
  if (!yes) return;
  await chooseStarter(sp);
}

async function chooseStarter(sp) {
  const S = G.S, r = G.rng;
  const g = () => 8 + Math.floor(r() * 8);
  const mon = makeMon(sp, 5, r, { genes: { hp: g(), atk: g(), def: g(), spd: g() } });
  S.party.push(mon);
  S.starter = sp;
  S.flags.starter = true;
  markCaught(sp);
  jingle('fanfare');
  await say(`You chose ${spName(sp)}! It hopped happily out of its orb.`);
  await say(`Prof. Hazel: ${spName(sp)} seems to like you already!`);
  // the rival takes the starter that beats yours
  const rp = RIVAL_PICK[sp], rn = MAPS.lab.npcs.find(n => n.id === 'rival_lab');
  const st = npcState(rn);
  await say(`Rowan: Then I'll take this one! ${spName(rp)}, you're with me!`);
  const rx = MAPS.lab.starterTable.xs[STARTERS.indexOf(rp)];
  while (st.x > rx) await npcStep(rn, 'left');
  while (st.x < rx) await npcStep(rn, 'right');
  st.dir = 'up';
  await sleep(250);
  S.flags.rivalPicked = true;
  markSeen(rp);
  await say(`Rowan received ${spName(rp)}!`);
  await approach(rn);
  await say("Rowan: Wait! Let's check out our Wildlings. Come on, I'll take you on!");
  // a fresh starter only knows its first two moves, and Rowan battles on instinct
  const rookie = makeMon(rp, 5, r, { genes: 8, moves: SPECIES[rp].learn.filter(([l]) => l <= 1).map(([, id]) => id) });
  await encounterFlash('rival');
  const res = await battle({ team: [rookie], name: 'Rowan', look: RIVAL_LOOK, skill: 0, prize: 300, lose: 'Rowan: What? I picked the wrong Wildling!', music: 'rival', bg: 'hall' });
  G.blinds = 0;
  G.mode = 'world';
  playMusic('home');
  healParty();
  if (res === 'lose') await say("Rowan: Yeah! Am I great or what? ...Don't worry, Gramps healed your Wildling.");
  await say("Rowan: Gramps! I'll train my Wildling till it's unbeatable. See you later, slowpoke!");
  // Rowan leaves through the mat
  await tween(500, p => { st.alpha = 1 - p; });
  S.flags.rival1 = true;
  st.alpha = 1;
  await say('Prof. Hazel: That boy... Well! Take these with you on your journey.');
  addItem('orb', 5); addItem('potion', 3);
  S.flags.guide = true;
  jingle('item');
  await say('You received 5 Capture Orbs, 3 Potions and the Field Guide!');
  await say('Prof. Hazel: The Field Guide records every Wildling you see and catch. Press X any time to look at it.');
  await say('Prof. Hazel: Route 1 is north of town. Beyond it lies Fernhollow, home of the first Trial Hall.');
  await say('Prof. Hazel: Earn three badges and the Wildling League will open its gates to you. Good luck!');
  autosave();
}

async function hazel(n) {
  const S = G.S;
  if (!S.flags.starter) return say('Prof. Hazel: Ah, there you are! Three Wildlings are waiting on the table. Go on, pick the one you like best!');
  if (S.flags.champion && !S.flags.hazel_gift) {
    await say('Prof. Hazel: The new Champion! I always knew you had it in you.');
    await say('Prof. Hazel: The two Wildlings nobody picked have been waiting for a trainer like you. Please, take them both.');
    for (const sp of STARTERS.filter(s => s !== S.starter)) {
      const where = addMon(makeMon(sp, 30, G.rng, { genes: 12 }));
      markCaught(sp);
      jingle('item');
      await say(`You received ${spName(sp)}!${where === 'box' ? ' It was sent to your storage box.' : ''}`);
    }
    S.flags.hazel_gift = true;
    return;
  }
  const seen = seenCount(), total = Object.keys(SPECIES).length;
  await lines(n, S.flags.champion && n.champText ? n.champText : n.text);
  await say(`Prof. Hazel: Your Field Guide shows ${seen} of ${total} Wildlings seen. ${seen >= total ? 'Incredible! You have seen them all!' : seen > total / 2 ? 'Wonderful progress!' : 'Keep exploring!'}`);
}

// ---------------- gifts and trades ----------------
async function giveGift(n) {
  const S = G.S;
  await lines(n, n.text);
  for (const [id, k] of Object.entries(n.gift)) {
    addItem(id, k);
    jingle('item');
    await say(k > 1 ? `You received ${k} ${itemName(id, k)}!` : `You received the ${ITEMS[id].name}!`);
  }
  S.flags[n.id] = true;
  await lines(n, n.after);
}

async function giveMon(n) {
  const S = G.S, { sp, level, needSeen } = n.giftMon;
  if (seenCount() < needSeen) {
    await lines(n, n.text);
    return say(speak(n, `You've seen ${seenCount()} so far. Just ${needSeen - seenCount()} more!`));
  }
  await say(speak(n, `${seenCount()} kinds of Wildling? You really know your stuff. Please, take care of this ${spName(sp)}!`));
  const where = addMon(makeMon(sp, level, G.rng, { genes: 12 }));
  markCaught(sp);
  S.flags[n.id] = true;
  jingle('caught');
  await say(`You received ${spName(sp)}!${where === 'box' ? ' It was sent to your storage box.' : ''}`);
  await lines(n, n.after);
}

async function trade(n) {
  const S = G.S, { want, give, level } = n.trade;
  await lines(n, n.text);
  if (!S.party.some(m => m.sp === want)) return say(speak(n, `You don't have a ${spName(want)} with you? Come back if you catch one!`));
  if (!(await ask(`Trade your ${spName(want)} for ${spName(give)}?`))) return say(speak(n, 'Oh well. Let me know if you change your mind.'));
  const i = await pickFromParty({ title: `Which ${spName(want)} will you trade?`, action: 'TRADE', check: m => (m.sp !== want ? `That's not a ${spName(want)}!` : null) });
  if (i < 0) return;
  const old = S.party[i];
  for (let k = 0; k < 3; k++) { await tween(120, p => { G.fade.c = '#fff'; G.fade.a = p * 0.8; }); await tween(120, p => { G.fade.a = 0.8 * (1 - p); }); }
  G.fade.c = '#000';
  S.party[i] = makeMon(give, level, G.rng);
  markCaught(give);
  S.flags[n.id] = true;
  cry(give);
  jingle('caught');
  await say(`You sent ${nm(old)} and received ${spName(give)}!`);
  await lines(n, n.after);
}

// ---------------- legendaries and the ferry ----------------
async function legendEncounter(n) {
  const S = G.S, [sp, lv] = n.legend;
  await say(`${spName(sp)} looks at you. The air begins to hum...`);
  cry(sp);
  await encounterFlash('legend');
  const res = await battle({ wild: makeMon(sp, lv, G.rng, { genes: 15 }), legend: true, music: 'legend', bg: battleBg() });
  G.blinds = 0;
  G.mode = 'world';
  if (res === 'lose') return whiteout();
  playMusic(map().music);
  if (res === 'caught') { S.flags[n.id] = true; autosave(); }
  else if (res === 'win') { S.flags[n.id] = true; await say(`${spName(sp)} vanished in a flash of light...`); }
}

async function ferry(n) {
  const S = G.S;
  if (!S.flags.champion && !itemCount('ticket')) return lines(n, n.text);
  if (!(await ask(speak(n, 'All aboard for Starfall Isle! Shall we set sail?')))) return say(speak(n, 'Whenever you are ready.'));
  await sail('starfall', MAPS.starfall.ferryBack.x, MAPS.starfall.ferryBack.y, 'up');
}

async function ferryHome(n) {
  if (!(await ask(speak(n, 'Heading back to Port Seabreeze?')))) return;
  await sail('seabreeze', 14, 14, 'up');
}

async function sail(to, x, y, dir) {
  hideDlg();
  sfx('splash');
  await tween(500, p => { G.fade.a = p; G.fade.c = '#1a3a6a'; });
  G.sailing = performance.now();
  await sleep(1400);
  G.sailing = 0;
  await goTo(to, x, y, dir, { fade: false });
  await tween(500, p => { G.fade.a = 1 - p; });
  G.fade.a = 0; G.fade.c = '#000';
}

// ---------------- Champion ----------------
async function becomeChampion() {
  const S = G.S;
  S.flags.champion = true;
  const { hallOfFame } = await import('./scenes.js');
  await hallOfFame();
  addItem('ticket', 1);
  S.ret = [{ map: 'mapleford', x: 5, y: 5, door: MAPS.mapleford.doors['5,4'] }];
  S.lastHeal = { map: 'home', x: 6, y: 4, dir: 'up', ret: S.ret.map(r => ({ ...r })) };
  healParty();
  G.mode = 'world';
  await goTo('home', 4, 5, 'down', { fade: false, checks: false });
  G.fade.a = 1;
  await tween(800, p => { G.fade.a = 1 - p; });
  G.fade.a = 0;
  await say('A few days later, back home in Mapleford...');
  await say('Mom: Welcome home, Champion! A letter came for you from the League.');
  jingle('item');
  await say('You received a Ferry Ticket! It is good for the ferry from Port Seabreeze to Starfall Isle.');
  await say('Mom: Prof. Hazel wants to see you, too. Something about two Wildlings...');
  autosave();
}

