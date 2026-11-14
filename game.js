'use strict';
/* ================= Wildling Tales — engine ================= */
const TILE = 32, COLS = 20, ROWS = 15, W = 640, H = 480;
const cvs = document.getElementById('game');
const ctx = cvs.getContext('2d');
const $ = id => document.getElementById(id);
const dlg = $('dialog'), dtext = $('dtext'), darrow = $('darrow'), menuEl = $('menu');

const sleep = ms => new Promise(r => setTimeout(r, ms));
const rnd = (a, b) => a + Math.floor(Math.random() * (b - a + 1));
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const lerp = (a, b, p) => a + (b - a) * p;
const DIRS = { up: [0, -1], down: [0, 1], left: [-1, 0], right: [1, 0] };
const OPP = { up: 'down', down: 'up', left: 'right', right: 'left' };
const SAVE_KEY = 'wildling-tales-save';
const FONT = '"Press Start 2P", monospace';
const STATN = { atk: 'Attack', def: 'Defense', spd: 'Speed' };

/* ---------- input ---------- */
const held = {};
let waiters = [];
const KEYMAP = {
  ArrowUp: 'up', KeyW: 'up', ArrowDown: 'down', KeyS: 'down', ArrowLeft: 'left', KeyA: 'left', ArrowRight: 'right', KeyD: 'right',
  KeyZ: 'a', Enter: 'a', Space: 'a', KeyX: 'b', Escape: 'b', Backspace: 'b',
};
function press(k) { held[k] = true; const w = waiters; waiters = []; w.forEach(f => f(k)); onPress(k); }
function release(k) { held[k] = false; }
addEventListener('keydown', e => { const k = KEYMAP[e.code]; if (!k) return; e.preventDefault(); if (!e.repeat) press(k); else held[k] = true; });
addEventListener('keyup', e => { const k = KEYMAP[e.code]; if (k) release(k); });
addEventListener('blur', () => Object.keys(held).forEach(k => held[k] = false));
document.querySelectorAll('.pb').forEach(b => {
  const k = b.dataset.k;
  b.addEventListener('pointerdown', e => { e.preventDefault(); press(k); });
  ['pointerup', 'pointerleave', 'pointercancel'].forEach(ev => b.addEventListener(ev, () => release(k)));
});
const nextKey = () => new Promise(r => waiters.push(r));
async function waitFor(list) { for (;;) { const k = await nextKey(); if (list.includes(k)) return k; } }

/* ---------- scaling ---------- */
function fit() {
  const touch = matchMedia('(pointer: coarse)').matches;
  const k = Math.min((innerWidth - 16) / W, (innerHeight - (touch ? 220 : 70)) / H, 2.2);
  $('wrap').style.width = W * k + 'px'; $('wrap').style.height = H * k + 'px';
  $('stage').style.transform = `scale(${k})`;
}
addEventListener('resize', fit); fit();

/* ---------- tweens ---------- */
function tween(ms, f) {
  return new Promise(res => {
    const t0 = performance.now();
    const step = now => { const p = Math.min(1, (now - t0) / ms); f(p); if (p < 1) requestAnimationFrame(step); else res(); };
    requestAnimationFrame(step);
  });
}
function until(cond) { return new Promise(res => { const ch = () => cond() ? res() : requestAnimationFrame(ch); ch(); }); }

/* ---------- dialog & menus ---------- */
async function say(text, auto = false) {
  dlg.classList.add('show'); darrow.style.visibility = 'hidden';
  let skip = false; waitFor(['a', 'b']).then(() => skip = true);
  for (let i = 0; i <= text.length; i += 2) { if (skip) break; dtext.textContent = text.slice(0, i); await sleep(15); }
  dtext.textContent = text;
  if (auto) { await Promise.race([sleep(900), waitFor(['a', 'b'])]); return; }
  darrow.style.visibility = 'visible';
  await waitFor(['a', 'b']);
}
function prompt(text) { dlg.classList.add('show'); darrow.style.visibility = 'hidden'; dtext.textContent = text; }
function hideDlg() { dlg.classList.remove('show'); }
const typeTag = t => `<span class="tag" style="background:${TYPE_COLORS[t]}">${t.toUpperCase()}</span>`;

async function choose(opts, o = {}) {
  const { cancel = true, cols = 1, title = '', wide = false, mid = false, onSel = null } = o;
  opts = opts.map(x => typeof x === 'string' ? { label: x } : x);
  let sel = o.start || 0, result = null;
  menuEl.innerHTML = '';
  menuEl.className = 'show' + (cols === 2 ? ' cols2' : '') + (wide ? ' wide' : '') + (mid ? ' mid' : '');
  if (title) { const t = document.createElement('div'); t.className = 'mtitle'; t.textContent = title; menuEl.appendChild(t); }
  const els = opts.map((op, i) => {
    const d = document.createElement('div');
    d.className = 'opt' + (op.disabled ? ' dis' : '');
    d.innerHTML = op.label + (op.sub ? `<small>${op.sub}</small>` : '');
    d.onmouseenter = () => { sel = i; upd(); };
    d.onclick = () => { result = i; press('__click'); };
    menuEl.appendChild(d); return d;
  });
  const upd = () => { els.forEach((e, i) => e.classList.toggle('sel', i === sel)); els[sel].scrollIntoView({ block: 'nearest' }); onSel && onSel(sel); };
  upd();
  while (result === null) {
    const k = await nextKey();
    if (result !== null) break;
    const n = opts.length;
    if (k === 'up') sel = (sel - cols + n) % n;
    else if (k === 'down') sel = (sel + cols) % n;
    else if (k === 'left' && cols > 1) sel = (sel - 1 + n) % n;
    else if (k === 'right' && cols > 1) sel = (sel + 1) % n;
    else if (k === 'a') result = sel;
    else if (k === 'b' && cancel) result = -1;
    upd();
  }
  menuEl.className = ''; menuEl.innerHTML = '';
  return result;
}

/* ---------- creatures ---------- */
const nm = m => SPECIES[m.sp].name;
const xpFor = L => L <= 1 ? 0 : Math.floor(L ** 3 * 0.8);
function calcStats(m) {
  const b = SPECIES[m.sp].base, L = m.level;
  m.maxhp = Math.floor(b.hp * 2 * L / 100) + L + 10;
  for (const s of ['atk', 'def', 'spd']) m[s] = Math.floor(b[s] * 2 * L / 100) + 5;
}
function makeMon(sp, level) {
  const m = { sp, level, xp: xpFor(level), moves: [], stages: { atk: 0, def: 0, spd: 0 } };
  for (const [l, mv] of SPECIES[sp].learn) if (l <= level && !m.moves.includes(mv)) m.moves.push(mv);
  m.moves = m.moves.slice(-4);
  calcStats(m); m.hp = m.maxhp; m.dispHp = m.hp;
  return m;
}
const healMon = m => { m.hp = m.maxhp; m.dispHp = m.hp; };
const healAll = () => S.party.forEach(healMon);
const resetStages = m => m.stages = { atk: 0, def: 0, spd: 0 };
function stat(m, s) { const st = m.stages[s]; return m[s] * (st >= 0 ? (2 + st) / 2 : 2 / (2 - st)); }

/* ---------- state ---------- */
let S = null;          // saved game state
let mode = 'title';    // title | world | starter | battle | evolve
let busy = false;
let B = null;          // battle state
let EV = null;         // evolution scene state
let fade = { c: '#000', a: 0 };
let banner = null;
let starterSel = 0;
const P = { moving: false, anim: false, prog: 0, fx: 0, fy: 0, tx: 0, ty: 0, walk: 0 };

async function run(fn) {
  if (busy) return; busy = true;
  try { await fn(); } catch (e) { console.error(e); }
  hideDlg(); busy = false;
}

/* ---------- save/load ---------- */
function saveGame() { try { localStorage.setItem(SAVE_KEY, JSON.stringify(S)); return true; } catch { return false; } }
function loadRaw() { try { return JSON.parse(localStorage.getItem(SAVE_KEY)); } catch { return null; } }

/* ---------- world helpers ---------- */
const map = () => MAPS[S.map];
const tileAt = (x, y) => (x < 0 || y < 0 || x >= COLS || y >= ROWS) ? 'c' : map().rows[y][x];
const SOLID = new Set(['T', '~', 'R', 'B', '#', 'w', 'S', 'r', 'c', 'x', 'p']);
const npcVisible = n => !((n.vanish || n.legend) && S.flags[n.id]) && !(n.requires && !S.flags[n.requires]);
const npcAt = (x, y) => map().npcs.find(n => n.x === x && n.y === y && npcVisible(n));
const blocked = (x, y) => SOLID.has(tileAt(x, y)) || !!npcAt(x, y);

function onPress(k) {
  if (mode !== 'world' || busy || P.moving) return;
  if (k === 'a') interact();
  if (k === 'b') run(worldMenu);
}

function update(dt) {
  // HP bar animation
  const mons = S ? [...S.party, ...(B ? B.foes : [])] : [];
  for (const m of mons) {
    if (m.dispHp === undefined) m.dispHp = m.hp;
    if (m.dispHp !== m.hp) {
      const sp = Math.max(m.maxhp / 1.1, 18) * dt / 1000;
      m.dispHp = m.dispHp < m.hp ? Math.min(m.hp, m.dispHp + sp) : Math.max(m.hp, m.dispHp - sp);
    }
  }
  if (mode !== 'world') return;
  if (P.moving) {
    P.prog += dt / 170;
    if (P.prog >= 1) { P.moving = false; P.prog = 0; S.x = P.tx; S.y = P.ty; arrive(); }
  }
  if (!P.moving && !busy) {
    const d = ['up', 'down', 'left', 'right'].find(d => held[d]);
    if (d) tryMove(d);
  }
}

function tryMove(d) {
  S.dir = d;
  const [dx, dy] = DIRS[d], nx = S.x + dx, ny = S.y + dy;
  if (nx < 0 || ny < 0 || nx >= COLS || ny >= ROWS) {
    if (!map().exits || !map().exits[d]) return;
    const lock = map().locks && map().locks[d];
    if (lock && !S.flags[lock.flag]) { run(async () => { await say(lock.msg); await walkPlayer(OPP[d]); }); return; }
    run(() => changeMap(d)); return;
  }
  if (blocked(nx, ny)) return;
  P.moving = true; P.fx = S.x; P.fy = S.y; P.tx = nx; P.ty = ny; P.prog = 0; P.walk ^= 1;
}
async function walkPlayer(d) {
  S.dir = d; const [dx, dy] = DIRS[d];
  if (blocked(S.x + dx, S.y + dy)) return;
  P.fx = S.x; P.fy = S.y; P.tx = S.x + dx; P.ty = S.y + dy; P.walk ^= 1; P.anim = true;
  await tween(170, p => P.prog = p);
  P.anim = false; P.prog = 0; S.x = P.tx; S.y = P.ty;
}

async function changeMap(d) {
  await tween(220, p => fade = { c: '#000', a: p });
  S.map = map().exits[d];
  // the Elite Four must be beaten in one run
  if (S.map === 'league' && !S.flags.champion) for (const n of MAPS.league.npcs) if (n.elite) delete S.flags[n.id];
  if (d === 'up') S.y = ROWS - 1; if (d === 'down') S.y = 0;
  if (d === 'left') S.x = COLS - 1; if (d === 'right') S.x = 0;
  banner = { text: map().name, t: performance.now() };
  await tween(220, p => fade.a = 1 - p);
}

function arrive() {
  const m = map(), key = S.x + ',' + S.y;
  if (m.doors && m.doors[key]) return run(() => doorEvent(m.doors[key]));
  const tr = spotTrainer(); if (tr) return run(() => trainerEncounter(tr));
  if (tileAt(S.x, S.y) === ',' && m.wild && Math.random() < 0.11) return run(wildEncounter);
}

function spotTrainer() {
  for (const n of map().npcs) {
    if (!n.team || !n.sight || S.flags[n.id] || !npcVisible(n)) continue;
    const [dx, dy] = DIRS[n.dir];
    for (let i = 1; i <= n.sight; i++) {
      const x = n.x + dx * i, y = n.y + dy * i;
      if (x === S.x && y === S.y) return n;
      if (SOLID.has(tileAt(x, y)) || npcAt(x, y)) break;
    }
  }
  return null;
}

function interact() {
  const [dx, dy] = DIRS[S.dir], x = S.x + dx, y = S.y + dy;
  const npc = npcAt(x, y);
  if (npc) return run(() => talk(npc));
  const sign = map().signs && map().signs[x + ',' + y];
  if (sign) return run(() => say(sign));
  if (tileAt(x, y) === '~') return run(() => say('The water is calm and sparkling.'));
}

async function talk(npc) {
  if (npc.legend) return legendaryEncounter(npc);
  npc.dir = OPP[S.dir];
  if (npc.team && !S.flags[npc.id]) return trainerBattle(npc);
  if (npc.gift && !S.flags[npc.id]) {
    for (const l of npc.text) await say(`${npc.name}: ${l}`);
    for (const [k, n] of Object.entries(npc.gift)) { S.bag[k] += n; await say(`You received ${n} ${itemName(k)}${n > 1 ? 's' : ''}!`); }
    S.flags[npc.id] = true; return;
  }
  const lines = (S.flags.champion && npc.champText) || ((npc.team || npc.gift) ? npc.after : npc.text);
  for (const l of lines) await say(`${npc.name}: ${l}`);
}

async function npcStep(n, dx, dy) {
  const fx = n.x * TILE, fy = n.y * TILE;
  n.x += dx; n.y += dy;
  await tween(180, p => { n.rx = fx + dx * TILE * p; n.ry = fy + dy * TILE * p; n.walking = p < .5; });
  n.rx = n.ry = undefined; n.walking = false;
}

async function trainerEncounter(n) {
  n.alert = true; await sleep(750); n.alert = false;
  const [dx, dy] = DIRS[n.dir];
  while (Math.abs(S.x - n.x) + Math.abs(S.y - n.y) > 1) await npcStep(n, dx, dy);
  S.dir = OPP[n.dir];
  await trainerBattle(n);
}

async function trainerBattle(n) {
  for (const l of n.pre) await say(`${n.name}: ${l}`);
  const res = await battle({ trainer: n, foes: n.team.map(([s, l]) => makeMon(s, l)) });
  if (res === 'win') {
    S.flags[n.id] = true;
    if (n.leader) {
      await say(`${n.name}: You've earned the Summit Badge. Wear it with pride!`);
      await say('You received the SUMMIT BADGE!');
      await say(`${n.name}: The stone gate to the north will now open for you. Beyond lies Victory Road... and the Wildling League.`);
    }
    if (n.vanish && !n.champion) await say(`${n.name}: Go on. The next challenger awaits.`);
    if (n.champion) {
      S.flags.champion = true;
      await say(`${n.name}: From this day on, you are the Champion of the Wildling League!`);
      await say('Your team was inducted into the HALL OF FAME!');
      for (const m of S.party) await say(`★ ${nm(m)}  Lv${m.level} ★`, true);
      await say('Congratulations, Champion! Thanks for playing Wildling Tales!');
      await say(`${n.name}: Oh, one more thing... There's a shrine on Victory Road. Something stirs there only for a true Champion.`);
      healAll();
      saveGame();
      await say('(Your team was healed and the game was saved.)');
    }
  }
}

async function legendaryEncounter(n) {
  const [sp, lvl] = n.legend;
  await say('The air crackles with an ancient energy...');
  await say(`${SPECIES[sp].name}: Kyaaaoooorrrhh!!`);
  const res = await battle({ wild: true, legendary: true, foes: [makeMon(sp, lvl)] });
  if (res === 'caught' || res === 'win') {
    S.flags[n.id] = true;
    if (res === 'win') await say(`${SPECIES[sp].name} vanished into the sky... It may never return.`);
  } else if (res === 'run') await say(`${SPECIES[sp].name} is still watching from the shrine...`);
}

async function wildEncounter() {
  const list = map().wild, tot = list.reduce((a, w) => a + w[3], 0);
  let r = Math.random() * tot, pick = list[0];
  for (const w of list) { r -= w[3]; if (r < 0) { pick = w; break; } }
  await battle({ wild: true, foes: [makeMon(pick[0], rnd(pick[1], pick[2]))] });
}

/* ---------- buildings ---------- */
const itemName = k => ({ orb: 'Capture Orb', potion: 'Potion', super: 'Super Potion' })[k];
async function doorEvent(type) {
  if (type === 'home') {
    await say('Mom: Welcome home, sweetie! You and your Wildlings should rest a bit.');
    healAll(); await sleep(300);
    await say('Your team was fully healed!');
    if (S.party.length > 1 || S.box.length) {
      const c = await choose(['Use storage box', 'Leave'], { title: 'Storage' });
      if (c === 0) await storage();
    }
  } else if (type === 'heal') {
    await say('Nurse: Welcome to the Peak Heal Center! Let me take care of your team.');
    healAll(); await sleep(400);
    await say('Nurse: All better! Your Wildlings are in perfect health. Good luck up there!');
  } else if (type === 'shop') await shop();
  await walkPlayer('down');
}

async function shop() {
  await say('Clerk: Welcome to the Mapleford Mart!');
  const items = [['orb', 200, 'catch Wildlings'], ['potion', 300, 'heals 20 HP'], ['super', 700, 'heals 60 HP']];
  for (;;) {
    const c = await choose([...items.map(([k, p, d]) => ({ label: `${itemName(k)}  $${p}`, sub: `${d} · have ${S.bag[k]}` })), 'Leave'], { title: `Money: $${S.money}` });
    if (c < 0 || c === items.length) break;
    const [k, price] = items[c];
    const q = await choose(['x1', 'x5', 'x10'], { title: 'How many?' });
    if (q < 0) continue;
    const n = [1, 5, 10][q];
    if (S.money < price * n) { await say("Clerk: Sorry, you don't have enough money."); continue; }
    S.money -= price * n; S.bag[k] += n;
    await say(`You bought ${n} ${itemName(k)}${n > 1 ? 's' : ''}. Thank you!`);
  }
  await say('Clerk: Please come again!');
}

async function storage() {
  for (;;) {
    const c = await choose([`Deposit  (team ${S.party.length}/6)`, `Withdraw (${S.box.length} stored)`, 'Done'], { title: 'Storage Box' });
    if (c < 0 || c === 2) return;
    if (c === 0) {
      if (S.party.length <= 1) { await say("You can't store your last Wildling!"); continue; }
      const i = await pickParty('Deposit which?');
      if (i >= 0) { const [m] = S.party.splice(i, 1); S.box.push(m); await say(`${nm(m)} was put in the box.`); }
    } else {
      if (!S.box.length) { await say('The box is empty.'); continue; }
      if (S.party.length >= 6) { await say('Your team is full!'); continue; }
      const i = await choose(S.box.map(m => ({ label: `${typeTag(SPECIES[m.sp].type)}${nm(m)}  Lv${m.level}` })), { title: 'Withdraw which?' });
      if (i >= 0) { const [m] = S.box.splice(i, 1); healMon(m); S.party.push(m); await say(`${nm(m)} joined your team!`); }
    }
  }
}

/* ---------- world menu ---------- */
async function worldMenu() {
  for (;;) {
    const c = await choose(['Team', 'Bag', 'Save', 'Close'], { title: `$${S.money}  ·  Dex ${S.dex.length}/${Object.keys(SPECIES).length}` });
    if (c === 0) await teamMenu();
    else if (c === 1) await worldBag();
    else if (c === 2) { await say(saveGame() ? 'Game saved!' : 'Could not save (storage blocked).'); return; }
    else return;
  }
}
async function pickParty(title, cancel = true) {
  const opts = S.party.map(m => ({
    label: `${typeTag(SPECIES[m.sp].type)}${nm(m)}  Lv${m.level}`,
    sub: `HP ${Math.ceil(m.hp)}/${m.maxhp}${m.hp <= 0 ? '  (fainted)' : ''}`, disabled: m.hp <= 0,
  }));
  return choose(opts, { title, cancel, mid: mode === 'battle' });
}
async function teamMenu() {
  for (;;) {
    const i = await pickParty('Your team');
    if (i < 0) return;
    const c = await choose(['Summary', 'Move to front', 'Back']);
    const m = S.party[i];
    if (c === 0) await say(`${nm(m)}  Lv${m.level}  [${SPECIES[m.sp].type}]  XP ${m.xp}/${xpFor(m.level + 1)}\nHP ${m.hp}/${m.maxhp}  ATK ${m.atk}  DEF ${m.def}  SPD ${m.spd}\n${m.moves.map(x => MOVES[x].name).join(', ')}`);
    else if (c === 1) { S.party.splice(i, 1); S.party.unshift(m); }
  }
}
async function worldBag() {
  for (;;) {
    const c = await choose(['orb', 'potion', 'super'].map(k => `${itemName(k)}  x${S.bag[k]}`), { title: 'Bag' });
    if (c < 0) return;
    if (c === 0) await say('Throw Capture Orbs at wild Wildlings during battle. Weaker targets are easier to catch!');
    else await usePotion(c === 1 ? 'potion' : 'super');
  }
}
async function usePotion(kind) {
  if (!S.bag[kind]) { await say(`You don't have any ${itemName(kind)}s.`); return false; }
  const i = await pickParty('Use on which?');
  if (i < 0) return false;
  const m = S.party[i];
  if (m.hp <= 0 || m.hp >= m.maxhp) { await say("It won't have any effect."); return false; }
  const before = m.hp; m.hp = Math.min(m.maxhp, m.hp + (kind === 'potion' ? 20 : 60)); S.bag[kind]--;
  await until(() => m.dispHp === m.hp);
  await say(`${nm(m)} recovered ${m.hp - before} HP!`);
  return true;
}

/* ================= BATTLE ================= */
const foe = () => B.foes[B.fi];
const me = () => S.party[B.pi];
const foeName = () => (B.wild ? 'Wild ' : 'Foe ') + nm(foe());

async function battle(opts) {
  // transition
  for (let i = 0; i < 3; i++) { await tween(80, p => fade = { c: '#fff', a: p * .85 }); await tween(80, p => fade.a = (1 - p) * .85); }
  await tween(280, p => fade = { c: '#000', a: p });
  B = {
    wild: !!opts.wild, trainer: opts.trainer || null, foes: opts.foes, fi: 0,
    pi: S.party.findIndex(m => m.hp > 0), fought: new Set(), evolve: new Set(),
    fx: { pX: 0, eX: 0, pY: 0, eY: 0, pA: 0, eA: 0, eScale: 1, pScale: 1, pFlash: 0, eFlash: 0, orb: null },
  };
  B.fought.add(B.pi);
  S.party.forEach(resetStages);
  mode = 'battle';
  if (B.wild) B.fx.eA = 1;
  await tween(300, p => fade.a = 1 - p);

  if (opts.legendary) { B.fx.shake = performance.now() + 900; await say(`The legendary ${nm(foe())} appeared!`); }
  else if (B.wild) await say(`A wild ${nm(foe())} appeared!`);
  else { await say(`${B.trainer.name} wants to battle!`); await sendFoe(); }
  await sendMe();

  const res = await battleLoop();

  if (res === 'win' && B.trainer) {
    await say(`You defeated ${B.trainer.name}!`);
    await say(`${B.trainer.name}: ${B.trainer.lose}`);
    S.money += B.trainer.prize;
    await say(`You got $${B.trainer.prize} for winning!`);
  }
  if (res === 'lose') {
    await say('You have no Wildlings left that can fight...');
    await say('You rushed back home in a daze...');
  }
  await tween(350, p => fade = { c: '#000', a: p });
  const evo = [...B.evolve];
  S.party.forEach(resetStages);
  B = null; mode = 'world'; hideDlg();
  if (res === 'lose') {
    S.money = Math.floor(S.money / 2); healAll();
    S.map = 'town'; S.x = 4; S.y = 5; S.dir = 'down';
  }
  await tween(350, p => fade.a = 1 - p);
  if (res === 'lose') await say('Mom: Oh my, you look exhausted! I patched up your Wildlings. Be careful out there!');
  for (const m of evo) await evolveScene(m);
  return res;
}

async function sendFoe() {
  const fx = B.fx; fx.eA = 0; fx.eY = 0; fx.eScale = .2;
  await say(`${B.trainer.name} sent out ${nm(foe())}!`, true);
  await tween(300, p => { fx.eA = p; fx.eScale = .2 + .8 * p; });
}
async function sendMe() {
  const fx = B.fx; fx.pA = 0; fx.pY = 0; fx.pScale = .2;
  await say(`Go, ${nm(me())}!`, true);
  await tween(300, p => { fx.pA = p; fx.pScale = .2 + .8 * p; });
}

async function battleLoop() {
  for (;;) {
    const act = await chooseAction();
    if (act.type === 'caught') return 'caught';
    if (act.type === 'run') {
      const ok = Math.random() < clamp(0.55 + (stat(me(), 'spd') - stat(foe(), 'spd')) / (2 * stat(foe(), 'spd')), 0.3, 1);
      if (ok) { await say('Got away safely!', true); return 'run'; }
      await say("Couldn't get away!", true);
    }
    let r;
    if (act.type === 'move') {
      const pm = act.move, fm = pickFoeMove();
      const ps = stat(me(), 'spd'), es = stat(foe(), 'spd');
      const meFirst = ps > es || (ps === es && Math.random() < .5);
      const order = meFirst ? [['p', pm], ['e', fm]] : [['e', fm], ['p', pm]];
      for (const [who, mv] of order) { await useMove(who, mv); r = await checkFaints(); if (r) break; }
    } else {
      await useMove('e', pickFoeMove()); r = await checkFaints();
    }
    if (r === 'win' || r === 'lose') return r;
  }
}

async function chooseAction() {
  for (;;) {
    prompt(`What will ${nm(me())} do?`);
    const c = await choose(['Fight', 'Bag', 'Team', 'Run'], { cancel: false, cols: 2 });
    if (c === 0) {
      const opts = me().moves.map(id => { const mv = MOVES[id]; return { label: mv.name, sub: `${typeTag(mv.type)}${mv.pow ? 'POW ' + mv.pow : STATN[mv.stat] + (mv.kind === 'buff' ? ' up' : ' down')}` }; });
      const i = await choose(opts, { cols: 2, wide: true });
      if (i >= 0) return { type: 'move', move: me().moves[i] };
    } else if (c === 1) {
      const r = await battleBag(); if (r) return r;
    } else if (c === 2) {
      const i = await pickParty('Switch to which?');
      if (i < 0) continue;
      if (i === B.pi) { await say(`${nm(me())} is already battling!`); continue; }
      if (S.party[i].hp <= 0) { await say(`${nm(S.party[i])} has no energy left to battle!`); continue; }
      await say(`Come back, ${nm(me())}!`, true);
      await tween(250, p => { B.fx.pA = 1 - p; B.fx.pScale = 1 - .8 * p; });
      resetStages(me()); B.pi = i; B.fought.add(i);
      await sendMe();
      return { type: 'switch' };
    } else {
      if (!B.wild) { await say("No! There's no running from a trainer battle!"); continue; }
      return { type: 'run' };
    }
  }
}

async function battleBag() {
  for (;;) {
    prompt('Use which item?');
    const c = await choose(['orb', 'potion', 'super'].map(k => `${itemName(k)}  x${S.bag[k]}`), { title: 'Bag' });
    if (c < 0) return null;
    if (c === 0) {
      if (!S.bag.orb) { await say("You're out of Capture Orbs!"); continue; }
      if (!B.wild) { await say("The trainer blocked the orb! You can't catch someone else's Wildling!"); continue; }
      S.bag.orb--;
      await say('You threw a Capture Orb!', true);
      if (await throwOrb()) {
        const m = foe(); resetStages(m);
        await say(`Gotcha! ${nm(m)} was caught!`);
        if (!S.dex.includes(m.sp)) { S.dex.push(m.sp); await say(`${nm(m)}'s data was added to your Dex!`); }
        if (S.party.length < 6) S.party.push(m);
        else { S.box.push(m); await say(`Your team is full, so ${nm(m)} was sent to the storage box at home.`); }
        return { type: 'caught' };
      }
      await say(['Oh no! It broke free!', 'Argh! Almost had it!', 'Aww! It appeared to be caught!'][rnd(0, 2)], true);
      return { type: 'item' };
    }
    if (await usePotion(c === 1 ? 'potion' : 'super')) return { type: 'item' };
  }
}

async function throwOrb() {
  const fx = B.fx;
  fx.orb = { x: 150, y: 300, wob: 0 };
  await tween(500, p => { fx.orb.x = lerp(150, 470, p); fx.orb.y = lerp(300, 150, p) - Math.sin(p * Math.PI) * 110; });
  await tween(250, p => { fx.eScale = 1 - p; fx.eA = 1 - p; });
  await tween(220, p => fx.orb.y = lerp(150, 192, p));
  const m = foe(), sp = SPECIES[m.sp];
  const chance = clamp(sp.catch * (1 - 0.7 * m.hp / m.maxhp) * 1.6, 0.03, 0.98);
  const ok = Math.random() < chance;
  const shakes = ok ? 3 : rnd(0, 2);
  for (let i = 0; i < shakes; i++) { await sleep(280); await tween(420, q => fx.orb.wob = Math.sin(q * Math.PI * 2) * .5); fx.orb.wob = 0; }
  await sleep(300);
  if (ok) { fx.orb.caught = true; return true; }
  fx.orb = null;
  await tween(200, p => { fx.eScale = p; fx.eA = p; });
  return false;
}

function pickFoeMove() {
  const f = foe(), t = me();
  if (Math.random() < .15) return f.moves[rnd(0, f.moves.length - 1)];
  const scored = f.moves.map(id => {
    const mv = MOVES[id]; let sc;
    if (mv.pow) sc = mv.pow * effectiveness(mv.type, SPECIES[t.sp].type) * (mv.type === SPECIES[f.sp].type ? 1.5 : 1) * (mv.acc || 100) / 100;
    else { const st = mv.kind === 'buff' ? f.stages[mv.stat] : -t.stages[mv.stat]; sc = st < 2 ? 38 : 4; }
    return { id, sc: sc * (0.7 + Math.random() * 0.6) };
  });
  scored.sort((a, b) => b.sc - a.sc);
  return scored[0].id;
}

async function useMove(who, id) {
  const isP = who === 'p', u = isP ? me() : foe(), t = isP ? foe() : me(), mv = MOVES[id], fx = B.fx;
  const un = isP ? nm(u) : foeName(), tn = isP ? foeName() : nm(t);
  await say(`${un} used ${mv.name}!`, true);
  if (mv.acc && Math.random() * 100 >= mv.acc) { await say(`${un}'s attack missed!`, true); return; }
  if (mv.kind) {
    const target = mv.kind === 'buff' ? u : t, amt = mv.amt || 1, sign = mv.kind === 'buff' ? 1 : -1;
    const tname = mv.kind === 'buff' ? un : tn;
    const cur = target.stages[mv.stat];
    if ((sign > 0 && cur >= 6) || (sign < 0 && cur <= -6)) { await say(`${tname}'s ${STATN[mv.stat]} won't go any ${sign > 0 ? 'higher' : 'lower'}!`, true); return; }
    target.stages[mv.stat] = clamp(cur + sign * amt, -6, 6);
    const tgtFlash = (target === me()) ? 'pFlash' : 'eFlash';
    fx[tgtFlash] = performance.now() + 350; await sleep(350);
    await say(`${tname}'s ${STATN[mv.stat]} ${amt > 1 ? 'sharply ' : ''}${sign > 0 ? 'rose' : 'fell'}!`, true);
    return;
  }
  // lunge
  const key = isP ? 'pX' : 'eX', dir = isP ? 1 : -1;
  await tween(110, p => fx[key] = dir * 26 * p);
  await tween(110, p => fx[key] = dir * 26 * (1 - p));
  const eff = effectiveness(mv.type, SPECIES[t.sp].type);
  const crit = Math.random() < 1 / 16;
  const stab = mv.type === SPECIES[u.sp].type ? 1.5 : 1;
  let dmg = Math.floor(((2 * u.level / 5 + 2) * mv.pow * stat(u, 'atk') / stat(t, 'def')) / 50 + 2);
  dmg = Math.max(1, Math.floor(dmg * stab * eff * (crit ? 1.5 : 1) * (0.85 + Math.random() * 0.15)));
  fx[isP ? 'eFlash' : 'pFlash'] = performance.now() + 420;
  if (eff > 1) fx.shake = performance.now() + 300;
  t.hp = Math.max(0, t.hp - dmg);
  await sleep(200);
  await until(() => t.dispHp === t.hp);
  if (crit) await say('A critical hit!', true);
  if (eff > 1) await say("It's super effective!", true);
  else if (eff < 1) await say("It's not very effective...", true);
}

async function checkFaints() {
  const fx = B.fx;
  if (foe().hp <= 0) {
    await tween(380, p => { fx.eY = p * 30; fx.eA = 1 - p; });
    await say(`${foeName()} fainted!`, true);
    await awardXp(foe());
    const next = B.foes.findIndex(m => m.hp > 0);
    if (next < 0) return 'win';
    B.fi = next; B.fought = new Set([B.pi]);
    await sendFoe();
    return 'next';
  }
  if (me().hp <= 0) {
    await tween(380, p => { fx.pY = p * 30; fx.pA = 1 - p; });
    await say(`${nm(me())} fainted!`);
    B.fought.delete(B.pi);
    if (!S.party.some(m => m.hp > 0)) return 'lose';
    let i;
    for (;;) {
      prompt('Choose your next Wildling!');
      i = await pickParty('Send out which?', false);
      if (S.party[i].hp > 0) break;
    }
    B.pi = i; B.fought.add(i);
    await sendMe();
    return 'next';
  }
  return null;
}

async function awardXp(f) {
  const gain = Math.floor(SPECIES[f.sp].xp * f.level / 4 * (B.wild ? 1 : 1.5));
  const parts = [...B.fought].filter(i => S.party[i] && S.party[i].hp > 0);
  if (!parts.length) return;
  const share = Math.max(1, Math.floor(gain / parts.length));
  for (const i of parts) {
    const m = S.party[i];
    await say(`${nm(m)} gained ${share} XP!`, true);
    await gainXp(m, share);
  }
}

async function gainXp(m, amt) {
  m.xp += amt;
  while (m.level < 100 && m.xp >= xpFor(m.level + 1)) {
    m.level++;
    const oldMax = m.maxhp; calcStats(m); m.hp += m.maxhp - oldMax;
    await say(`${nm(m)} grew to Lv. ${m.level}!`);
    for (const [l, id] of SPECIES[m.sp].learn) if (l === m.level) await learnMove(m, id);
    const evo = SPECIES[m.sp].evo;
    if (evo && m.level >= evo[0] && B) B.evolve.add(m);
  }
}

async function learnMove(m, id) {
  if (m.moves.includes(id)) return;
  const name = MOVES[id].name;
  if (m.moves.length < 4) { m.moves.push(id); await say(`${nm(m)} learned ${name}!`); return; }
  await say(`${nm(m)} wants to learn ${name}, but it already knows 4 moves.`);
  const c = await choose([...m.moves.map(x => `Forget ${MOVES[x].name}`), `Don't learn ${name}`], { title: 'Forget a move?', cancel: false, mid: true });
  if (c >= 4) { await say(`${nm(m)} did not learn ${name}.`); return; }
  const old = MOVES[m.moves[c]].name; m.moves[c] = id;
  await say(`1, 2, and... Poof! ${nm(m)} forgot ${old} and learned ${name}!`);
}

async function evolveScene(m) {
  const evo = SPECIES[m.sp].evo; if (!evo) return;
  const from = m.sp, to = evo[1];
  EV = { cur: from, white: false };
  await tween(300, p => fade = { c: '#000', a: p });
  mode = 'evolve';
  await tween(300, p => fade.a = 1 - p);
  await say(`What? ${SPECIES[from].name} is evolving!`);
  hideDlg();
  EV.white = true;
  for (let i = 0; i < 16; i++) { EV.cur = i % 2 ? to : from; await sleep(Math.max(70, 360 - i * 20)); }
  EV.cur = to; EV.flash = performance.now();
  await sleep(500); EV.white = false;
  m.sp = to; const oldMax = m.maxhp; calcStats(m); m.hp += m.maxhp - oldMax;
  await say(`Congratulations! Your ${SPECIES[from].name} evolved into ${SPECIES[to].name}!`);
  if (!S.dex.includes(to)) S.dex.push(to);
  for (const [l, id] of SPECIES[to].learn) if (l === m.level) await learnMove(m, id);
  await tween(300, p => fade = { c: '#000', a: p });
  mode = 'world'; EV = null; hideDlg();
  await tween(300, p => fade.a = 1 - p);
}

/* ================= RENDERING ================= */
const hash = (x, y) => (((x * 73856093) ^ (y * 19349663)) >>> 0);
function ell(c, x, y, rx, ry) { c.beginPath(); c.ellipse(x, y, Math.max(.1, rx), Math.max(.1, ry), 0, 0, Math.PI * 2); c.fill(); }
function rr(c, x, y, w, h, r) { c.beginPath(); c.roundRect(x, y, w, h, r); }
function shade(hex, amt) {
  const n = parseInt(hex.slice(1), 16);
  return `rgb(${clamp((n >> 16) + amt, 0, 255)},${clamp(((n >> 8) & 255) + amt, 0, 255)},${clamp((n & 255) + amt, 0, 255)})`;
}

function drawBase(px, py, h, base) {
  if (base === 'k') {
    ctx.fillStyle = '#4a3a6a'; ctx.fillRect(px, py, TILE, TILE);
    ctx.fillStyle = '#56457a'; if ((px / TILE + py / TILE) % 2 === 0) ctx.fillRect(px, py, TILE, TILE);
    ctx.fillStyle = '#b02a3a'; ctx.fillRect(px + 9, py, 14, TILE);
    ctx.fillStyle = '#e8c04a'; ctx.fillRect(px + 9, py, 2, TILE); ctx.fillRect(px + 21, py, 2, TILE);
  } else if (base === 'm') {
    ctx.fillStyle = '#d6c194'; ctx.fillRect(px, py, TILE, TILE);
    ctx.fillStyle = '#c4ad7e'; if (h % 3 === 0) ctx.fillRect(px + (h % 20) + 4, py + ((h >> 4) % 20) + 4, 3, 3);
    if (h % 5 === 1) ctx.fillRect(px + ((h >> 3) % 22) + 3, py + ((h >> 6) % 22) + 3, 2, 2);
  } else {
    ctx.fillStyle = (h & 1) ? '#7ec850' : '#79c34b'; ctx.fillRect(px, py, TILE, TILE);
    if (h % 4 === 0) { ctx.fillStyle = '#5fa83a'; const ox = px + 6 + (h >> 5) % 16, oy = py + 8 + (h >> 9) % 14; ctx.fillRect(ox, oy, 2, 4); ctx.fillRect(ox + 4, oy - 1, 2, 5); }
  }
}

function drawTile(ch, x, y, t, base) {
  const px = x * TILE, py = y * TILE, h = hash(x + 1, y + 1);
  switch (ch) {
    case 'g': case 'm': case 'k': drawBase(px, py, h, ch); break;
    case 'x': {
      ctx.fillStyle = '#2a2240'; ctx.fillRect(px, py, TILE, TILE);
      ctx.fillStyle = '#382e55'; ctx.fillRect(px + 1, py + 1, 14, 14); ctx.fillRect(px + 17, py + 17, 14, 14);
      ctx.fillStyle = '#30284a'; ctx.fillRect(px + 17, py + 1, 14, 14); ctx.fillRect(px + 1, py + 17, 14, 14);
      if (tileAt(x, y + 1) !== 'x' && tileAt(x, y + 1) !== 'p') { ctx.fillStyle = '#e8c04a'; ctx.fillRect(px, py + 29, TILE, 3); }
      break;
    }
    case 'p': {
      drawBase(px, py, h, 'k');
      ctx.fillStyle = 'rgba(0,0,0,.25)'; ell(ctx, px + 16, py + 29, 12, 3);
      ctx.fillStyle = '#d8d0e8'; ctx.fillRect(px + 8, py + 2, 16, 27);
      ctx.fillStyle = '#b8aed0'; ctx.fillRect(px + 18, py + 2, 4, 27);
      ctx.fillStyle = '#e8c04a'; ctx.fillRect(px + 5, py, 22, 4); ctx.fillRect(px + 5, py + 27, 22, 4);
      break;
    }
    case 'f': {
      drawBase(px, py, h, 'g');
      const cols = ['#ff6b8a', '#fff06b', '#ffffff', '#c58bff'];
      for (let i = 0; i < 3; i++) {
        const fx = px + 6 + ((h >> (i * 4)) % 20), fy = py + 6 + ((h >> (i * 5 + 2)) % 20);
        ctx.fillStyle = cols[(h >> i) % 4]; ctx.fillRect(fx - 2, fy, 6, 2); ctx.fillRect(fx, fy - 2, 2, 6);
        ctx.fillStyle = '#f5b921'; ctx.fillRect(fx, fy, 2, 2);
      }
      break;
    }
    case '.': {
      ctx.fillStyle = base === 'm' ? '#c9b27f' : '#e5cc92'; ctx.fillRect(px, py, TILE, TILE);
      ctx.fillStyle = base === 'm' ? '#b89f6c' : '#d4b878';
      if (h % 3 === 0) ctx.fillRect(px + (h % 24) + 3, py + ((h >> 5) % 24) + 3, 3, 2);
      break;
    }
    case ',': {
      ctx.fillStyle = '#4fa63e'; ctx.fillRect(px, py, TILE, TILE);
      const sway = Math.sin(t / 500 + x * .7 + y) * 1.5;
      for (let r = 0; r < 2; r++) for (let i = 0; i < 4; i++) {
        const bx = px + 2 + i * 8 + (r ? 4 : 0), by = py + 14 + r * 14;
        ctx.fillStyle = r ? '#2f7d2c' : '#3b9036';
        ctx.beginPath(); ctx.moveTo(bx, by); ctx.lineTo(bx + 3 + sway, by - 13); ctx.lineTo(bx + 6, by); ctx.fill();
      }
      break;
    }
    case 'T': {
      drawBase(px, py, h, base);
      ctx.fillStyle = 'rgba(0,0,0,.18)'; ell(ctx, px + 16, py + 28, 12, 4);
      ctx.fillStyle = '#6b4423'; ctx.fillRect(px + 13, py + 18, 6, 10);
      ctx.fillStyle = '#2d6a2e'; ell(ctx, px + 16, py + 13, 14, 13);
      ctx.fillStyle = '#3f8f3a'; ell(ctx, px + 13, py + 10, 9, 8);
      ctx.fillStyle = '#5aad4c'; ell(ctx, px + 11, py + 7, 4, 3);
      break;
    }
    case '~': {
      ctx.fillStyle = '#3b8fd9'; ctx.fillRect(px, py, TILE, TILE);
      ctx.strokeStyle = '#7cc0f5'; ctx.lineWidth = 2;
      for (let i = 0; i < 2; i++) {
        const wy = py + 9 + i * 14, off = Math.sin(t / 600 + x + i * 2) * 4;
        ctx.beginPath(); ctx.moveTo(px + 4 + off, wy); ctx.quadraticCurveTo(px + 10 + off, wy - 4, px + 16 + off, wy); ctx.stroke();
      }
      // shore edges
      ctx.fillStyle = '#e8d8a8';
      if (tileAt(x, y - 1) !== '~') ctx.fillRect(px, py, TILE, 3);
      if (tileAt(x, y + 1) !== '~') ctx.fillRect(px, py + TILE - 3, TILE, 3);
      if (tileAt(x - 1, y) !== '~') ctx.fillRect(px, py, 3, TILE);
      if (tileAt(x + 1, y) !== '~') ctx.fillRect(px + TILE - 3, py, 3, TILE);
      break;
    }
    case 'R': case 'B': {
      const c1 = ch === 'R' ? '#d9534f' : '#4a7bd0', c2 = ch === 'R' ? '#b83d3a' : '#355fa8';
      ctx.fillStyle = c1; ctx.fillRect(px, py, TILE, TILE);
      ctx.fillStyle = c2; for (let i = 0; i < 4; i++) ctx.fillRect(px, py + i * 8 + 6, TILE, 2);
      if (tileAt(x, y - 1) !== ch) { ctx.fillStyle = shade(c1 === '#d9534f' ? '#d9534f' : '#4a7bd0', 40); ctx.fillRect(px, py, TILE, 4); }
      break;
    }
    case '#': case 'w': case 'D': {
      ctx.fillStyle = '#f2e6d0'; ctx.fillRect(px, py, TILE, TILE);
      ctx.fillStyle = '#d8c9ab'; ctx.fillRect(px, py + 26, TILE, 6); ctx.fillRect(px, py, TILE, 3);
      if (ch === 'w') { ctx.fillStyle = '#5a4a3a'; ctx.fillRect(px + 7, py + 7, 18, 14); ctx.fillStyle = '#9fd4ff'; ctx.fillRect(px + 9, py + 9, 14, 10); ctx.fillStyle = '#5a4a3a'; ctx.fillRect(px + 15, py + 9, 2, 10); }
      if (ch === 'D') { ctx.fillStyle = '#7a4a2a'; ctx.fillRect(px + 7, py + 6, 18, 26); ctx.fillStyle = '#5c3519'; ctx.fillRect(px + 9, py + 8, 14, 24); ctx.fillStyle = '#f5c542'; ctx.fillRect(px + 19, py + 19, 3, 3); }
      break;
    }
    case 'S': {
      drawBase(px, py, h, base);
      ctx.fillStyle = '#6b4423'; ctx.fillRect(px + 14, py + 18, 4, 12);
      ctx.fillStyle = '#a0703c'; rr(ctx, px + 4, py + 6, 24, 14, 2); ctx.fill();
      ctx.fillStyle = '#7a5228'; ctx.fillRect(px + 8, py + 10, 16, 2); ctx.fillRect(px + 8, py + 14, 12, 2);
      break;
    }
    case 'r': {
      drawBase(px, py, h, base);
      ctx.fillStyle = 'rgba(0,0,0,.18)'; ell(ctx, px + 16, py + 27, 13, 4);
      ctx.fillStyle = '#8a8a8a'; ell(ctx, px + 16, py + 18, 13, 11);
      ctx.fillStyle = '#a9a9a9'; ell(ctx, px + 13, py + 15, 7, 5);
      ctx.fillStyle = '#6e6e6e'; ctx.fillRect(px + 18, py + 20, 6, 2);
      break;
    }
    case 'c': {
      ctx.fillStyle = '#9a7a52'; ctx.fillRect(px, py, TILE, TILE);
      ctx.fillStyle = '#7d6040'; ctx.fillRect(px, py + 10 + (h % 6), TILE, 2); ctx.fillRect(px + (h % 20), py, 2, 10);
      ctx.fillStyle = '#b0916a'; ctx.fillRect(px + 4 + (h >> 4) % 16, py + 20, 8, 3);
      if (tileAt(x, y + 1) !== 'c') { ctx.fillStyle = '#6a5034'; ctx.fillRect(px, py + 28, TILE, 4); }
      break;
    }
    default: drawBase(px, py, h, base);
  }
}

function drawPerson(x, y, dir, L, walking) {
  const cx = x + 16, step = walking ? 2 : 0;
  ctx.fillStyle = 'rgba(0,0,0,.22)'; ell(ctx, cx, y + 29, 9, 3);
  ctx.fillStyle = L.pants || '#334';
  ctx.fillRect(cx - 6, y + 22, 5, 7 - step); ctx.fillRect(cx + 1, y + 22 + step, 5, 7 - step);
  ctx.fillStyle = L.shirt; rr(ctx, cx - 8, y + 12, 16, 12, 3); ctx.fill();
  ctx.fillStyle = '#f6d1a8';
  if (dir === 'left' || dir === 'right') ctx.fillRect(cx - 2, y + 15 + (walking ? 1 : 0), 4, 7);
  else { ctx.fillRect(cx - 10, y + 14, 3, 7); ctx.fillRect(cx + 7, y + 14, 3, 7); }
  // head
  ctx.fillStyle = '#f6d1a8'; ell(ctx, cx, y + 8, 8, 8);
  ctx.fillStyle = L.hair;
  if (dir === 'up') ell(ctx, cx, y + 7, 8.5, 8);
  else {
    ctx.beginPath(); ctx.ellipse(cx, y + 6, 8.5, 6.5, 0, Math.PI, 0); ctx.fill();
    if (dir === 'left') ctx.fillRect(cx + 2, y + 4, 7, 8);
    if (dir === 'right') ctx.fillRect(cx - 9, y + 4, 7, 8);
  }
  if (L.hat) {
    ctx.fillStyle = L.hat; ctx.beginPath(); ctx.ellipse(cx, y + 4, 9, 5, 0, Math.PI, 0); ctx.fill();
    if (dir === 'down') ctx.fillRect(cx - 9, y + 3, 18, 3);
    if (dir === 'left') ctx.fillRect(cx - 12, y + 3, 10, 3);
    if (dir === 'right') ctx.fillRect(cx + 2, y + 3, 10, 3);
  }
  ctx.fillStyle = '#222';
  if (dir === 'down') { ctx.fillRect(cx - 4, y + 8, 2, 3); ctx.fillRect(cx + 2, y + 8, 2, 3); }
  if (dir === 'left') ctx.fillRect(cx - 5, y + 8, 2, 3);
  if (dir === 'right') ctx.fillRect(cx + 3, y + 8, 2, 3);
}

const PLAYER_LOOK = { shirt: '#e04848', hair: '#3a2a1a', pants: '#2c3e70', hat: '#e04848' };

function renderWorld(t) {
  const m = map();
  for (let y = 0; y < ROWS; y++) for (let x = 0; x < COLS; x++) drawTile(m.rows[y][x], x, y, t, m.base);
  // door labels
  for (const [k, type] of Object.entries(m.doors || {})) {
    const [dx, dy] = k.split(',').map(Number);
    const lx = dx * TILE + 16, ly = dy * TILE - 14;
    if (type === 'shop') { ctx.fillStyle = '#fff'; rr(ctx, lx - 22, ly - 8, 44, 14, 3); ctx.fill(); ctx.fillStyle = '#355fa8'; ctx.font = `8px ${FONT}`; ctx.textAlign = 'center'; ctx.fillText('MART', lx, ly + 3); }
    if (type === 'heal') { ctx.fillStyle = '#fff'; rr(ctx, lx - 9, ly - 9, 18, 18, 3); ctx.fill(); ctx.fillStyle = '#e04848'; ctx.fillRect(lx - 2, ly - 6, 4, 12); ctx.fillRect(lx - 6, ly - 2, 12, 4); }
  }
  ctx.textAlign = 'left';
  // entities sorted by y
  const ents = m.npcs.filter(npcVisible).map(n => ({ y: n.ry ?? n.y * TILE, draw: () => {
    const nx = n.rx ?? n.x * TILE, ny = n.ry ?? n.y * TILE;
    if (n.legend) {
      const glow = .35 + .2 * Math.sin(t / 300);
      ctx.fillStyle = `rgba(120,240,255,${glow})`; ell(ctx, nx + 16, ny + 18, 18, 16);
      drawCreature(ctx, n.legend[0], nx + 16, ny + 29, 13, { phase: 0 });
      return;
    }
    drawPerson(nx, ny, n.dir, n.look, n.walking);
    if (n.alert) { ctx.fillStyle = '#fff'; rr(ctx, nx + 9, ny - 22, 14, 18, 3); ctx.fill(); ctx.fillStyle = '#e02020'; ctx.font = `12px ${FONT}`; ctx.fillText('!', nx + 11, ny - 7); }
  } }));
  const mv = P.moving || P.anim;
  const px = mv ? lerp(P.fx, P.tx, P.prog) * TILE : S.x * TILE, py = mv ? lerp(P.fy, P.ty, P.prog) * TILE : S.y * TILE;
  ents.push({ y: py, draw: () => drawPerson(px, py, S.dir, PLAYER_LOOK, mv && P.prog > .25 && P.prog < .75 && P.walk) });
  ents.sort((a, b) => a.y - b.y).forEach(e => e.draw());
  // tall-grass overlay on player's feet
  const tx = Math.round(px / TILE), ty = Math.round(py / TILE);
  if (tileAt(tx, ty) === ',' && !mv) { ctx.fillStyle = '#3b9036'; for (let i = 0; i < 4; i++) { const bx = px + 4 + i * 7; ctx.beginPath(); ctx.moveTo(bx, py + 32); ctx.lineTo(bx + 3, py + 22); ctx.lineTo(bx + 6, py + 32); ctx.fill(); } }
}

/* ---------- creature art ---------- */
function flame(c, x, y, sz, t, F) {
  const f = 1 + Math.sin(t * 14 + x) * 0.1;
  c.save(); c.translate(x, y); c.scale(1 / f, f);
  c.fillStyle = F('#ff6a1a'); drop(c, 0, 0, sz);
  c.fillStyle = F('#ffd23a'); drop(c, 0, sz * 0.25, sz * 0.55);
  c.restore();
}
function drop(c, x, y, r) {
  c.beginPath(); c.moveTo(x, y - r * 1.5);
  c.bezierCurveTo(x + r * .9, y - r * .6, x + r * .8, y + r * .7, x, y + r * .7);
  c.bezierCurveTo(x - r * .8, y + r * .7, x - r * .9, y - r * .6, x, y - r * 1.5); c.fill();
}

function drawCreature(c, id, x, y, s, o = {}) {
  if (o.hide) return;
  const sp = SPECIES[id], L = sp.look, t = performance.now() / 1000;
  const F = col => o.white ? '#ffffff' : col;
  const rx = s * L.w, ry = s * L.h, cy = -ry;
  const has = f => L.feats.includes(f);
  const out = F(shade(L.body, -70));
  c.save();
  c.translate(x, y);
  c.globalAlpha = o.alpha == null ? 1 : clamp(o.alpha, 0, 1);
  if (o.scale != null) c.scale(o.scale, o.scale);
  if (!o.noShadow) { c.fillStyle = 'rgba(0,0,0,.18)'; ell(c, 0, 0, rx * .95, s * .14); }
  const bob = o.still ? 0 : Math.abs(Math.sin(t * 2.4 + (o.phase || 0))) * s * 0.06;
  c.translate(0, -bob);
  if (o.flip) c.scale(-1, 1);
  c.lineWidth = Math.max(1.5, s * 0.045); c.lineJoin = 'round'; c.lineCap = 'round';
  const stroke = () => { c.strokeStyle = out; c.stroke(); };

  // back features
  if (has('wings')) {
    const fl = Math.sin(t * 9) * 0.3;
    for (const g of [-1, 1]) {
      c.save(); c.translate(g * rx * .6, cy - ry * .25); c.rotate(g * (-0.5 + fl));
      c.fillStyle = F(L.accent); c.beginPath(); c.ellipse(g * s * .42, 0, s * .5, s * .24, 0, 0, Math.PI * 2); c.fill(); stroke();
      c.fillStyle = F(shade(L.accent, 35)); ell(c, g * s * .5, -s * .04, s * .25, s * .1);
      c.restore();
    }
  }
  if (has('tail')) { c.save(); c.strokeStyle = F(shade(L.body, -15)); c.lineWidth = s * .14; c.beginPath(); c.arc(rx * .95 + s * .12, cy + ry * .15, s * .2, Math.PI * .7, Math.PI * 2.1); c.stroke(); c.restore(); }
  if (has('tailfin')) { c.fillStyle = F(L.accent); c.beginPath(); c.moveTo(rx * .7, cy + ry * .35); c.lineTo(rx + s * .5, cy - ry * .15); c.lineTo(rx + s * .45, cy + ry * .75); c.closePath(); c.fill(); stroke(); }
  if (has('bolt')) {
    const bx = rx * .7, by = cy + ry * .4;
    c.save(); c.lineJoin = 'miter'; c.lineCap = 'butt';
    for (const [col, w] of [[out, s * .2], [F(L.accent === '#4a3a1a' ? '#f5d23c' : L.accent), s * .12]]) {
      c.strokeStyle = col; c.lineWidth = w; c.beginPath(); c.moveTo(bx, by); c.lineTo(bx + s * .35, by - s * .1); c.lineTo(bx + s * .2, by - s * .3); c.lineTo(bx + s * .55, by - s * .45); c.lineTo(bx + s * .4, by - s * .72); c.stroke();
    }
    c.restore();
  }
  if (has('flametail')) flame(c, rx * .95, cy + ry * .05, s * .32, t, F);
  // feet
  c.fillStyle = F(shade(L.body, -30)); ell(c, -rx * .45, -s * .05, rx * .26, s * .11); ell(c, rx * .45, -s * .05, rx * .26, s * .11);
  // ears
  if (has('ears')) for (const g of [-1, 1]) {
    const ex = g * rx * .5, ey = cy - ry * .7;
    c.fillStyle = F(L.body); c.beginPath(); c.moveTo(ex - s * .18, ey + s * .12); c.lineTo(ex + g * s * .06, ey - s * .42); c.lineTo(ex + s * .18, ey + s * .12); c.closePath(); c.fill(); stroke();
    c.fillStyle = F(L.accent); c.beginPath(); c.moveTo(ex - s * .09, ey + s * .05); c.lineTo(ex + g * s * .05, ey - s * .27); c.lineTo(ex + s * .09, ey + s * .05); c.fill();
  }
  if (has('spikes')) for (const i of [-1, 0, 1]) {
    const px = i * rx * .5, yt = cy - ry * Math.sqrt(1 - (px / rx) ** 2);
    c.fillStyle = F(L.accent); c.beginPath(); c.moveTo(px - s * .14, yt + s * .1); c.lineTo(px, yt - s * .32); c.lineTo(px + s * .14, yt + s * .1); c.closePath(); c.fill(); stroke();
  }
  if (has('fin')) { c.fillStyle = F(L.accent); c.beginPath(); c.moveTo(-rx * .25, cy - ry * .85); c.quadraticCurveTo(rx * .05, cy - ry - s * .6, rx * .42, cy - ry * .72); c.closePath(); c.fill(); stroke(); }
  // body
  c.fillStyle = F(L.body); c.beginPath(); c.ellipse(0, cy, rx, ry, 0, 0, Math.PI * 2); c.fill(); stroke();
  c.fillStyle = F(L.belly); ell(c, 0, cy + ry * .32, rx * .58, ry * .52);
  c.fillStyle = o.white ? '#fff' : 'rgba(255,255,255,.25)'; ell(c, -rx * .4, cy - ry * .45, rx * .2, ry * .12);
  // top features
  if (has('leaf')) {
    const ly = cy - ry * .95;
    c.strokeStyle = F(shade(L.accent, -20)); c.lineWidth = s * .05; c.beginPath(); c.moveTo(0, ly + s * .05); c.lineTo(0, ly - s * .2); c.stroke();
    for (const g of [-1, 1]) {
      c.save(); c.translate(0, ly - s * .18); c.rotate(g * 0.9 + Math.sin(t * 2) * .12);
      c.fillStyle = F(L.accent); c.beginPath(); c.ellipse(0, -s * .2, s * .11, s * .22, 0, 0, Math.PI * 2); c.fill(); stroke();
      c.restore();
    }
  }
  if (has('horn')) { c.fillStyle = F('#f3ead2'); c.beginPath(); c.moveTo(-s * .09, cy - ry * .9); c.lineTo(0, cy - ry - s * .38); c.lineTo(s * .09, cy - ry * .9); c.closePath(); c.fill(); stroke(); }
  if (has('antenna')) for (const g of [-1, 1]) {
    c.strokeStyle = out; c.lineWidth = s * .045; c.beginPath(); c.moveTo(g * rx * .2, cy - ry * .9); c.quadraticCurveTo(g * rx * .3, cy - ry - s * .4, g * rx * .6, cy - ry - s * .35); c.stroke();
    c.fillStyle = F(L.accent); ell(c, g * rx * .6, cy - ry - s * .35, s * .08, s * .08);
  }
  if (has('tuft')) for (const i of [-1, 0, 1]) {
    c.fillStyle = F(i === 0 ? L.accent : L.body); c.beginPath(); c.moveTo(i * s * .13 - s * .09, cy - ry * .93); c.lineTo(i * s * .18, cy - ry - s * .24); c.lineTo(i * s * .13 + s * .09, cy - ry * .93); c.closePath(); c.fill(); stroke();
  }
  if (has('flamehead')) flame(c, 0, cy - ry * .95, s * .26, t + 1, F);
  // face
  const ex = rx * .34, ey = cy - ry * .12, er = s * .13;
  const blink = !o.still && (t * 1000 % 3400) < 130;
  for (const g of [-1, 1]) {
    if (L.glow) { c.fillStyle = F(L.glow); c.beginPath(); c.ellipse(g * ex, ey, er, er * .6, g * .3, 0, Math.PI * 2); c.fill(); }
    else if (blink) { c.strokeStyle = F('#222'); c.lineWidth = s * .04; c.beginPath(); c.moveTo(g * ex - er, ey); c.lineTo(g * ex + er, ey); c.stroke(); }
    else {
      c.fillStyle = F('#fff'); ell(c, g * ex, ey, er, er * 1.1);
      c.fillStyle = F('#222'); ell(c, g * ex + s * .02, ey + s * .02, er * .58, er * .72);
      c.fillStyle = F('#fff'); ell(c, g * ex + s * .05, ey - s * .03, er * .22, er * .22);
    }
  }
  if (L.cheeks) { c.fillStyle = F(L.cheeks); ell(c, -rx * .6, cy + ry * .12, s * .09, s * .06); ell(c, rx * .6, cy + ry * .12, s * .09, s * .06); }
  c.strokeStyle = F('#3a2020'); c.lineWidth = s * .035; c.beginPath(); c.arc(0, cy + ry * .1, s * .07, .15 * Math.PI, .85 * Math.PI); c.stroke();
  if (L.fangs) { c.fillStyle = F('#fff'); for (const g of [-1, 1]) { c.beginPath(); c.moveTo(g * s * .05, cy + ry * .1 + s * .05); c.lineTo(g * s * .08, cy + ry * .1 + s * .13); c.lineTo(g * s * .11, cy + ry * .1 + s * .04); c.fill(); } }
  c.restore();
}

function drawOrb(x, y, r, wob, caught) {
  ctx.save(); ctx.translate(x, y); ctx.rotate(wob);
  ctx.fillStyle = '#e83a3a'; ctx.beginPath(); ctx.arc(0, 0, r, Math.PI, 0); ctx.fill();
  ctx.fillStyle = '#f4f4f4'; ctx.beginPath(); ctx.arc(0, 0, r, 0, Math.PI); ctx.fill();
  ctx.fillStyle = '#222'; ctx.fillRect(-r, -1.5, r * 2, 3);
  ctx.beginPath(); ctx.arc(0, 0, r, 0, Math.PI * 2); ctx.lineWidth = 2; ctx.strokeStyle = '#222'; ctx.stroke();
  ctx.fillStyle = caught ? '#ffe46b' : '#fff'; ctx.beginPath(); ctx.arc(0, 0, r * .32, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
  ctx.restore();
}

function hpColor(f) { return f > .5 ? '#3cc75a' : f > .2 ? '#f2c12e' : '#e84a3a'; }
function infoBox(x, y, m, mine) {
  const w = 256, h = mine ? 80 : 58;
  ctx.fillStyle = 'rgba(0,0,0,.25)'; rr(ctx, x + 4, y + 4, w, h, 10); ctx.fill();
  ctx.fillStyle = '#fffbe8'; rr(ctx, x, y, w, h, 10); ctx.fill(); ctx.lineWidth = 3; ctx.strokeStyle = '#333'; ctx.stroke();
  ctx.fillStyle = '#222'; ctx.font = `11px ${FONT}`; ctx.textAlign = 'left'; ctx.fillText(nm(m), x + 12, y + 22);
  ctx.textAlign = 'right'; ctx.fillText(`Lv${m.level}`, x + w - 12, y + 22);
  const type = SPECIES[m.sp].type;
  ctx.font = `7px ${FONT}`; ctx.textAlign = 'left';
  const tw = ctx.measureText(type.toUpperCase()).width + 8;
  ctx.fillStyle = TYPE_COLORS[type]; rr(ctx, x + 12, y + 30, tw, 12, 3); ctx.fill();
  ctx.fillStyle = '#fff'; ctx.fillText(type.toUpperCase(), x + 16, y + 39);
  const bx = x + 20 + tw + 26, bw = x + w - 14 - bx, f = clamp(m.dispHp / m.maxhp, 0, 1);
  ctx.fillStyle = '#e09a2a'; ctx.font = `8px ${FONT}`; ctx.fillText('HP', bx - 22, y + 40);
  ctx.fillStyle = '#444'; rr(ctx, bx - 2, y + 31, bw + 4, 11, 4); ctx.fill();
  ctx.fillStyle = '#ddd'; ctx.fillRect(bx, y + 33, bw, 7);
  ctx.fillStyle = hpColor(f); ctx.fillRect(bx, y + 33, bw * f, 7);
  if (mine) {
    ctx.fillStyle = '#222'; ctx.font = `10px ${FONT}`; ctx.textAlign = 'right';
    ctx.fillText(`${Math.ceil(m.dispHp)}/${m.maxhp}`, x + w - 12, y + 59);
    const lo = xpFor(m.level), hi = xpFor(m.level + 1), xf = clamp((m.xp - lo) / (hi - lo), 0, 1);
    ctx.textAlign = 'left'; ctx.font = `7px ${FONT}`; ctx.fillStyle = '#3a6ad0'; ctx.fillText('XP', x + 12, y + 72);
    ctx.fillStyle = '#ccd'; ctx.fillRect(x + 34, y + 67, w - 48, 5);
    ctx.fillStyle = '#3a8ff0'; ctx.fillRect(x + 34, y + 67, (w - 48) * xf, 5);
  }
  ctx.textAlign = 'left';
}

function renderBattle(t) {
  const fx = B.fx, now = performance.now();
  const base = map().base;
  const TH = base === 'k'
    ? { sky: ['#1a1430', '#3a2a5a'], gnd: ['#4a3a6a', '#2a2040'], cloud: '#4a3a7a', hill: '#3a2d58', plat: ['#b02a3a', '#e8c04a'] }
    : base === 'm'
      ? { sky: ['#f6d9b0', '#fbeedd'], gnd: ['#cdb48a', '#b89c70'], cloud: '#e3c69a', hill: '#c9a878', plat: ['#a88a5c', '#bea074'] }
      : { sky: ['#bfe6ff', '#eaf7ff'], gnd: ['#a8d878', '#86c058'], cloud: '#d6efff', hill: '#94cf6a', plat: ['#6fae47', '#82c35a'] };
  ctx.save();
  if (fx.shake && now < fx.shake) ctx.translate(Math.sin(now / 20) * 4, 0);
  const g = ctx.createLinearGradient(0, 0, 0, H);
  g.addColorStop(0, TH.sky[0]); g.addColorStop(.45, TH.sky[1]);
  g.addColorStop(.46, TH.gnd[0]); g.addColorStop(1, TH.gnd[1]);
  ctx.fillStyle = g; ctx.fillRect(-10, 0, W + 20, H);
  // distant hills / clouds
  ctx.fillStyle = TH.cloud;
  for (let i = 0; i < 4; i++) ell(ctx, (i * 190 + t / 60) % (W + 200) - 100, 60 + (i % 2) * 30, 50, 14);
  ctx.fillStyle = TH.hill;
  ell(ctx, 120, 220, 220, 28); ell(ctx, 520, 222, 200, 22);
  // platforms
  ctx.fillStyle = TH.plat[0]; ell(ctx, 470, 200, 115, 26); ell(ctx, 170, 362, 140, 32);
  ctx.fillStyle = TH.plat[1]; ell(ctx, 470, 196, 100, 20); ell(ctx, 170, 357, 122, 25);
  if (base === 'k') { ctx.fillStyle = TH.plat[0]; ell(ctx, 470, 194, 92, 17); ell(ctx, 170, 355, 112, 21); }
  // foe
  const e = foe(), flashE = now < fx.eFlash && Math.floor(now / 70) % 2 === 0;
  if (fx.eA > 0.01) drawCreature(ctx, e.sp, 470 + fx.eX, 198 + fx.eY, 46, { alpha: fx.eA, scale: fx.eScale, hide: flashE, phase: 1.3 });
  // player
  const p = me(), flashP = now < fx.pFlash && Math.floor(now / 70) % 2 === 0;
  if (p && fx.pA > 0.01) drawCreature(ctx, p.sp, 170 + fx.pX, 360 + fx.pY, 62, { alpha: fx.pA, scale: fx.pScale, hide: flashP, flip: true });
  if (fx.orb) drawOrb(fx.orb.x, fx.orb.y, 10, fx.orb.wob, fx.orb.caught);
  infoBox(22, 22, e, false);
  if (p) infoBox(362, 262, p, true);
  // trainer party balls
  if (!B.wild) B.foes.forEach((m, i) => {
    drawOrb(36 + i * 18, 96, 6, 0, false);
    if (m.hp <= 0) { ctx.fillStyle = 'rgba(60,60,60,.75)'; ell(ctx, 36 + i * 18, 96, 7, 7); }
  });
  ctx.restore();
}

function renderTitle(t) {
  const g = ctx.createLinearGradient(0, 0, 0, H);
  g.addColorStop(0, '#5aa8f0'); g.addColorStop(.6, '#bfe6ff'); g.addColorStop(.61, '#7ec850'); g.addColorStop(1, '#5fa83a');
  ctx.fillStyle = g; ctx.fillRect(0, 0, W, H);
  ctx.fillStyle = '#fff'; for (let i = 0; i < 5; i++) { const cx = (i * 170 + t / 40) % (W + 160) - 80; ell(ctx, cx, 50 + (i % 3) * 30, 40, 12); ell(ctx, cx + 25, 45 + (i % 3) * 30, 25, 12); }
  ctx.fillStyle = '#4f9a36'; ell(ctx, 100, 300, 200, 30); ell(ctx, 560, 300, 180, 26);
  ctx.textAlign = 'center';
  ctx.font = `40px ${FONT}`; ctx.fillStyle = '#1d3d7a'; ctx.fillText('WILDLING', W / 2 + 4, 118); ctx.fillStyle = '#ffd23a'; ctx.fillText('WILDLING', W / 2, 114);
  ctx.font = `26px ${FONT}`; ctx.fillStyle = '#1d3d7a'; ctx.fillText('TALES', W / 2 + 3, 163); ctx.fillStyle = '#fff'; ctx.fillText('TALES', W / 2, 160);
  drawCreature(ctx, 'sproutle', 180, 340, 46, { phase: 0 });
  drawCreature(ctx, 'cindercub', 320, 350, 52, { phase: 1 });
  drawCreature(ctx, 'driplet', 460, 340, 46, { phase: 2 });
  if (!menuEl.classList.contains('show') && Math.floor(t / 500) % 2 === 0) {
    ctx.font = `12px ${FONT}`; ctx.fillStyle = '#fff'; ctx.fillText('PRESS Z / ENTER', W / 2, 430);
  }
  ctx.textAlign = 'left';
}

const STARTERS = ['cindercub', 'sproutle', 'driplet'];
function renderStarter(t) {
  renderWorld(t);
  ctx.fillStyle = 'rgba(10,15,30,.72)'; ctx.fillRect(0, 0, W, H);
  ctx.textAlign = 'center'; ctx.font = `14px ${FONT}`; ctx.fillStyle = '#fff'; ctx.fillText('Choose your partner!', W / 2, 60);
  STARTERS.forEach((id, i) => {
    const x = 140 + i * 180, sel = i === starterSel;
    ctx.fillStyle = sel ? 'rgba(255,240,180,.25)' : 'rgba(255,255,255,.07)'; rr(ctx, x - 75, 90, 150, 240, 14); ctx.fill();
    if (sel) { ctx.strokeStyle = '#ffd23a'; ctx.lineWidth = 3; ctx.stroke(); }
    drawCreature(ctx, id, x, 250, sel ? 54 : 44, { phase: i, still: !sel });
    ctx.font = `11px ${FONT}`; ctx.fillStyle = '#fff'; ctx.fillText(SPECIES[id].name, x, 290);
    const type = SPECIES[id].type; ctx.fillStyle = TYPE_COLORS[type]; rr(ctx, x - 30, 302, 60, 16, 4); ctx.fill();
    ctx.fillStyle = '#fff'; ctx.font = `8px ${FONT}`; ctx.fillText(type.toUpperCase(), x, 314);
  });
  ctx.textAlign = 'left';
}

function renderEvolve(t) {
  const g = ctx.createRadialGradient(W / 2, 220, 20, W / 2, 220, 400);
  g.addColorStop(0, '#3a4a8a'); g.addColorStop(1, '#0a0e22'); ctx.fillStyle = g; ctx.fillRect(0, 0, W, H);
  for (let i = 0; i < 24; i++) {
    const a = i / 24 * Math.PI * 2 + t / 1500, r = 120 + Math.sin(t / 300 + i) * 30;
    ctx.fillStyle = `rgba(255,240,180,${.4 + .4 * Math.sin(t / 200 + i)})`; ell(ctx, W / 2 + Math.cos(a) * r, 220 + Math.sin(a) * r * .6, 3, 3);
  }
  drawCreature(ctx, EV.cur, W / 2, 300, 70, { white: EV.white });
  if (EV.flash) { const a = 1 - (performance.now() - EV.flash) / 600; if (a > 0) { ctx.fillStyle = `rgba(255,255,255,${a})`; ctx.fillRect(0, 0, W, H); } }
}

function render(t) {
  ctx.clearRect(0, 0, W, H);
  if (mode === 'title') renderTitle(t);
  else if (mode === 'world') renderWorld(t);
  else if (mode === 'starter') renderStarter(t);
  else if (mode === 'battle' && B) renderBattle(t);
  else if (mode === 'evolve' && EV) renderEvolve(t);
  if (banner && mode === 'world') {
    const age = t - banner.t;
    if (age < 2400) {
      const a = clamp(Math.min(age / 250, (2400 - age) / 400), 0, 1);
      ctx.globalAlpha = a; ctx.font = `11px ${FONT}`;
      const w = ctx.measureText(banner.text).width + 32;
      ctx.fillStyle = '#fffdf3'; rr(ctx, 12, 12, w, 34, 8); ctx.fill(); ctx.strokeStyle = '#333'; ctx.lineWidth = 3; ctx.stroke();
      ctx.fillStyle = '#222'; ctx.fillText(banner.text, 28, 34); ctx.globalAlpha = 1;
    } else banner = null;
  }
  if (fade.a > 0) { ctx.globalAlpha = fade.a; ctx.fillStyle = fade.c; ctx.fillRect(0, 0, W, H); ctx.globalAlpha = 1; }
}

let last = performance.now();
function frame(now) { const dt = Math.min(50, now - last); last = now; update(dt); render(now); requestAnimationFrame(frame); }
requestAnimationFrame(frame);

/* ================= FLOW ================= */
async function newGame() {
  S = { map: 'town', x: 4, y: 5, dir: 'down', party: [], box: [], bag: { orb: 5, potion: 3, super: 0 }, money: 500, flags: {}, dex: [] };
  await tween(300, p => fade = { c: '#000', a: p });
  mode = 'world';
  await tween(300, p => fade.a = 1 - p);
  await say('Prof. Hazel: Hello there! Welcome to the Mapleford region!');
  await say('Prof. Hazel: This world is home to creatures called Wildlings. Some people battle with them, others just keep them as friends.');
  await say('Prof. Hazel: Your adventure starts today! First, you need a partner. Pick one!');
  hideDlg();
  mode = 'starter';
  let pick;
  for (;;) {
    prompt('Which Wildling will you choose?');
    const c = await choose(STARTERS.map(id => ({ label: SPECIES[id].name, sub: SPECIES[id].type })), { cancel: false, onSel: i => starterSel = i });
    const id = STARTERS[c];
    const ok = await choose([`Yes, ${SPECIES[id].name}!`, 'Let me think...'], { title: 'Are you sure?' });
    if (ok === 0) { pick = id; break; }
  }
  const mon = makeMon(pick, 5);
  S.party.push(mon); S.dex.push(pick);
  mode = 'world';
  await say(`You received ${SPECIES[pick].name}!`);
  await say(`Prof. Hazel: Wonderful! Here are 5 Capture Orbs and 3 Potions to get you started.`);
  await say('Prof. Hazel: Head north through Route 1 to reach Cragtop Peak. A powerful Leader awaits at the summit!');
  await say('Prof. Hazel: If your team gets tired, rest at your house. Press X anytime to open your menu and save.');
  banner = { text: map().name, t: performance.now() };
}

async function titleFlow() {
  mode = 'title';
  await waitFor(['a']);
  const saved = loadRaw();
  const opts = saved ? ['Continue', 'New Game'] : ['New Game'];
  const c = await choose(opts, { cancel: false });
  if (saved && c === 0) {
    S = saved;
    S.dex = S.dex || []; S.flags = S.flags || {};
    [...S.party, ...S.box].forEach(m => { m.dispHp = m.hp; m.stages = m.stages || { atk: 0, def: 0, spd: 0 }; });
    await tween(300, p => fade = { c: '#000', a: p });
    mode = 'world';
    banner = { text: map().name, t: performance.now() };
    await tween(300, p => fade.a = 1 - p);
  } else await newGame();
}
run(titleFlow);
