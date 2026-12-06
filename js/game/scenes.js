// Full-screen scenes: the title screen, the opening talk with Prof. Hazel, evolution and the Hall of Fame.
import { SPECIES } from '../data/species.js';
import { MAPS, START } from '../data/maps.js';
import { BADGES } from '../data/items.js';
import { evolutionFor, evolve } from '../core/mon.js';
import { G, nm, markCaught } from './state.js';
import { say, ask, choose, waitFor, sleep, tween, hideDlg, nextKey } from '../ui.js';
import { playMusic, sfx, cry, jingle } from '../audio.js';
import { drawCreature } from '../render/creatures.js';
import { drawPerson, PLAYER_LOOKS } from '../render/people.js';
import { aura, drawFx } from '../render/fx.js';
import { text, ell, W, H } from '../render/gfx.js';
import { newState, loadGame } from '../save.js';
import { setupMap } from './world.js';
import { learnMove } from './battle.js';
import { applySettings, fmtTime } from './menus.js';

// ---------------- title ----------------
const PARADE = ['cindercub', 'sproutle', 'driplet', 'sparkit', 'lumisprite', 'frostkit'];

export function renderTitle(c, t) {
  const g = c.createLinearGradient(0, 0, 0, H);
  g.addColorStop(0, '#4a98e8'); g.addColorStop(0.6, '#bfe6ff'); g.addColorStop(1, '#e8f8ff');
  c.fillStyle = g; c.fillRect(0, 0, W, H);
  c.fillStyle = 'rgba(255,240,170,.9)'; ell(c, 530, 92, 38, 38);
  c.fillStyle = 'rgba(255,255,255,.85)';
  for (let i = 0; i < 4; i++) { const x = ((t / 50 + i * 210) % (W + 220)) - 110; ell(c, x, 60 + i * 34, 56, 15); ell(c, x + 34, 50 + i * 34, 34, 13); }
  c.fillStyle = '#9ad87a';
  c.beginPath(); c.moveTo(0, H); for (let x = 0; x <= W; x += 16) c.lineTo(x, 318 - 30 * Math.sin(x / 90 + 1)); c.lineTo(W, H); c.fill();
  c.fillStyle = '#6ab84a';
  c.beginPath(); c.moveTo(0, H); for (let x = 0; x <= W; x += 16) c.lineTo(x, 380 - 16 * Math.sin(x / 60)); c.lineTo(W, H); c.fill();
  PARADE.forEach((sp, i) => {
    const x = ((t / 28 + i * 130) % (W + 200)) - 100;
    drawCreature(c, sp, x, 418 + (i % 2) * 26, 24, { t, phase: i, flip: true });
  });
  const bob = Math.sin(t / 600) * 4;
  text(c, 'WILDLING', W / 2, 150 + bob, { size: 42, align: 'center', color: '#ffd23a', shadow: '#2a3a8a' });
  text(c, 'TALES', W / 2, 205 + bob, { size: 30, align: 'center', color: '#ffffff', shadow: '#2a3a8a' });
  if (G.titlePrompt && Math.floor(t / 550) % 2 === 0) text(c, 'PRESS Z OR TAP A', W / 2, 286, { size: 10, align: 'center', color: '#ffffff', shadow: '#2a5ab0' });
  text(c, 'v2', W - 10, H - 10, { size: 7, align: 'right', color: '#2a5a3a' });
}

export async function titleScreen() {
  G.mode = 'title';
  G.S = null;
  playMusic('title');
  G.titlePrompt = true;
  await waitFor(['a']);
  G.titlePrompt = false;
  sfx('ok');
  for (;;) {
    const saved = loadGame(localStorage);
    const opts = [];
    const nb = saved ? BADGES.filter(b => saved.flags[b.id]).length : 0;
    if (saved) opts.push({ label: 'CONTINUE', sub: `${saved.name} · ${nb} badge${nb === 1 ? '' : 's'} · ${fmtTime(saved.playMs)}` });
    opts.push({ label: 'NEW GAME' });
    const c = await choose(opts, { at: 'title', cancel: false, width: 320 });
    if (saved && c === 0) { G.S = saved; applySettings(saved.settings); return startWorld(); }
    if (saved && !(await ask('Start a new adventure? Your old save will be replaced the next time you save.'))) { hideDlg(); continue; }
    hideDlg();
    return newGame();
  }
}

async function startWorld() {
  const S = G.S;
  await tween(300, p => { G.fade.a = p; });
  G.mode = 'world';
  setupMap();
  playMusic(MAPS[S.map].music);
  if (!MAPS[S.map].inside) G.banner = { text: MAPS[S.map].name, t: performance.now() };
  await tween(300, p => { G.fade.a = 1 - p; });
  G.fade.a = 0;
  if (S.flags.migrated) {
    delete S.flags.migrated;
    await say('Your Wildlings from the first version of Wildling Tales came along with you!');
    await say('The region has grown a lot since then, so your journey starts again from home. Your team, bag and money are all here.');
  }
}

// ---------------- the opening ----------------
let INTRO = null;

export function renderIntro(c, t) {
  const g = c.createLinearGradient(0, 0, 0, H);
  g.addColorStop(0, '#1a2a5a'); g.addColorStop(1, '#4a3a7a');
  c.fillStyle = g; c.fillRect(0, 0, W, H);
  for (let i = 0; i < 40; i++) { c.fillStyle = `rgba(255,255,255,${0.2 + 0.4 * Math.abs(Math.sin(t / 900 + i))})`; c.fillRect((i * 131) % W, (i * 71) % 260, 2, 2); }
  c.fillStyle = 'rgba(255,255,255,.12)'; ell(c, W / 2, 330, 260, 40);
  if (!INTRO) return;
  const a = INTRO.a ?? 1;
  c.save(); c.globalAlpha = a;
  if (INTRO.hazel) { c.save(); c.translate(INTRO.player ? 200 : W / 2, 330); c.scale(5, 5); drawPerson(c, -16, -30, 'down', MAPS.lab.npcs[0].look, 0); c.restore(); }
  if (INTRO.mon) drawCreature(c, INTRO.mon, 450, 334, 48, { t });
  if (INTRO.player) { c.save(); c.translate(INTRO.hazel ? 440 : W / 2, 330); c.scale(5, 5); drawPerson(c, -16, -30, 'down', PLAYER_LOOKS[INTRO.look || 0], 0); c.restore(); }
  c.restore();
}

const NAMES = ['NOVA', 'SKY', 'REN', 'JUNO', 'KAI', 'ROBIN'];

async function pickName() {
  for (;;) {
    const c = await choose([...NAMES, 'TYPE A NAME...'], { at: 'tr', width: 230, cancel: false, title: 'YOUR NAME' });
    if (c < NAMES.length) return NAMES[c][0] + NAMES[c].slice(1).toLowerCase();
    const typed = (window.prompt('Your name (up to 10 letters):') || '').replace(/[^\p{L}\p{N} '-]/gu, '').trim().slice(0, 10);
    if (typed) return typed;
  }
}

export async function newGame() {
  G.S = newState();
  const S = G.S;
  applySettings(S.settings);
  await tween(300, p => { G.fade.a = p; });
  G.mode = 'intro';
  INTRO = { hazel: true };
  playMusic('home');
  await tween(500, p => { G.fade.a = 1 - p; });
  G.fade.a = 0;
  await say('Ah, there you are! Come in, come in.');
  await say("I'm Hazel. I run the field station here in Mapleford.");
  INTRO.mon = 'nibbly';
  cry('nibbly');
  await say('This is Nibbly. Out past the hedgerows live hundreds of creatures like it. We call them Wildlings.');
  await say('Some people train them for the Trial Halls. Some just like the company.');
  await say('Me? I follow them around with a notebook: where they live, what they eat, how they change.');
  INTRO.mon = null;
  INTRO.player = true;
  await say('But enough about me. What should I call you?');
  S.name = await pickName();
  await say(`${S.name}. A good name for an explorer! And what do you wear when you head out?`, { wait: false });
  const looks = ['RED CAP', 'GREEN DRESS', 'BLUE JACKET'];
  S.look = Math.max(0, await choose(looks, { at: 'tr', width: 230, cancel: false, onSel: i => { INTRO.look = i; } }));
  INTRO.look = S.look;
  await say(`Rowan from next door sets out today as well. You two have been racing each other since you could walk.`);
  await say('Come and find me at the lab when you are ready. Somebody there is waiting to meet you.');
  await tween(600, p => { INTRO.a = 1 - p; });
  await tween(300, p => { G.fade.a = p; });
  INTRO = null;
  Object.assign(S, { map: START.map, x: START.x, y: START.y, dir: START.dir });
  S.ret = [{ map: 'mapleford', x: 5, y: 5, door: MAPS.mapleford.doors['5,4'] }];
  S.lastHeal = { map: 'home', x: 6, y: 4, dir: 'up', ret: S.ret.map(r => ({ ...r })) };
  G.mode = 'world';
  setupMap();
  await tween(400, p => { G.fade.a = 1 - p; });
  G.fade.a = 0;
  await say(`Mom: Morning, ${S.name}! Prof. Hazel came by earlier. She's waiting for you at her lab, across the road.`);
  await say('Mom: Press X to open your menu. You can save your game there, too.');
}

// ---------------- evolution ----------------
let EV = null;

export function renderEvolve(c, t) {
  const g = c.createRadialGradient(W / 2, 260, 20, W / 2, 260, 420);
  g.addColorStop(0, '#5a4aa0'); g.addColorStop(1, '#120a2a');
  c.fillStyle = g; c.fillRect(0, 0, W, H);
  c.save(); c.translate(W / 2, 250); c.rotate(t / 3000);
  c.fillStyle = 'rgba(255,255,255,.06)';
  for (let i = 0; i < 12; i++) { c.rotate(Math.PI / 6); c.beginPath(); c.moveTo(0, 0); c.lineTo(-30, -420); c.lineTo(30, -420); c.fill(); }
  c.restore();
  if (!EV) return;
  drawCreature(c, EV.show, W / 2, 320, 80, { t, white: EV.white });
  drawFx(c);
  if (EV.glow) { c.fillStyle = `rgba(255,255,255,${EV.glow})`; c.fillRect(0, 0, W, H); }
}

/** Evolve a creature, with the classic flashing animation. B cancels it. */
export async function evolveScene(m) {
  const to = evolutionFor(m);
  if (!to) return false;
  const from = m.sp;
  G.mode = 'evolve';
  EV = { show: from, white: false, glow: 0 };
  playMusic('isle');
  await say(`${nm(m)} is starting to glow...`);
  hideDlg();
  let cancel = false, live = true;
  (async () => { while (live) { const k = await nextKey(); if (live && k === 'b') cancel = true; } })();
  EV.white = true;
  for (let i = 0; i < 18 && !cancel; i++) { EV.show = i % 2 ? to : from; sfx('xp', i % 4); await sleep(Math.max(60, 420 - i * 22)); }
  live = false;
  if (cancel) {
    EV.white = false; EV.show = from;
    await say(`The glow fades. ${nm(m)} stays just as it is.`);
    EV = null;
    G.mode = 'world';
    return false;
  }
  const oldName = nm(m);
  await tween(300, p => { EV.glow = p; });
  const learned = evolve(m, to);
  markCaught(to);
  EV.show = to; EV.white = false;
  aura(W / 2, 260, 'sparkle');
  await tween(500, p => { EV.glow = 1 - p; });
  cry(to);
  await jingle('evolve');
  await say(`${oldName} has become ${SPECIES[to].name}!`);
  for (const id of learned) await learnMove(m, id);
  EV = null;
  G.mode = 'world';
  return true;
}

// ---------------- Hall of Fame ----------------
let HOF = null;

export function renderHof(c, t) {
  const g = c.createLinearGradient(0, 0, 0, H);
  g.addColorStop(0, '#3a2a0a'); g.addColorStop(1, '#8a6a1a');
  c.fillStyle = g; c.fillRect(0, 0, W, H);
  for (let i = 0; i < 30; i++) { c.fillStyle = `rgba(255,230,140,${0.2 + 0.5 * Math.abs(Math.sin(t / 500 + i * 1.7))})`; c.fillRect((i * 97 + t / 20) % W, (i * 53) % H, 3, 3); }
  text(c, 'HALL OF FAME', W / 2, 52, { size: 20, align: 'center', color: '#ffe680', shadow: '#3a2a0a' });
  if (!HOF) return;
  const party = G.S.party;
  if (!HOF.all && HOF.idx >= 0) {
    const m = party[HOF.idx];
    c.fillStyle = 'rgba(255,240,180,.18)'; ell(c, W / 2, 330, 150, 34);
    drawCreature(c, m.sp, W / 2, 330, 84, { t });
    text(c, nm(m), W / 2, 380, { size: 14, align: 'center', color: '#ffffff', shadow: '#3a2a0a' });
    text(c, 'Lv' + m.level, W / 2, 404, { size: 10, align: 'center', color: '#ffe680' });
  } else if (HOF.all) {
    party.forEach((m, i) => {
      const x = W / (party.length + 1) * (i + 1), y = 250 + (i % 2) * 70;
      drawCreature(c, m.sp, x, y, 34, { t, phase: i });
      text(c, nm(m), x, y + 22, { size: 7, align: 'center', color: '#ffffff' });
    });
    text(c, `${G.S.name} · ${new Date().toISOString().slice(0, 10)}`, W / 2, 90, { size: 10, align: 'center', color: '#ffffff' });
  }
}

export async function hallOfFame() {
  const S = G.S;
  await tween(500, p => { G.fade.a = p; G.fade.c = '#fff'; });
  G.mode = 'hof';
  HOF = { idx: -1, all: false };
  playMusic('hof');
  await tween(600, p => { G.fade.a = 1 - p; });
  G.fade.a = 0; G.fade.c = '#000';
  for (let i = 0; i < S.party.length; i++) {
    HOF.idx = i;
    cry(S.party[i].sp);
    await Promise.race([sleep(1900), waitFor(['a'])]);
  }
  HOF.all = true;
  S.hof.push({ date: new Date().toISOString().slice(0, 10), team: S.party.map(m => ({ sp: m.sp, level: m.level })) });
  await say(`Your team's names are carved into the Hall of Fame, ${S.name}!`);
  await say(`You are the new Champion of the Wildling League!`);
  await tween(600, p => { G.fade.a = p; });
  HOF = null;
}
