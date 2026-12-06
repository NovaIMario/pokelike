// Menus: the pause menu, team and summary screens, bag, Field Guide, trainer card, options,
// storage terminal and shops. Lists are DOM menus; pictures are drawn on the canvas behind them.
import { SPECIES, SPECIES_ORDER } from '../data/species.js';
import { MOVES } from '../data/moves.js';
import { ITEMS, BAG_ORDER, BADGES } from '../data/items.js';
import { TRAITS } from '../data/traits.js';
import { TYPE_COLORS } from '../data/types.js';
import { MAPS } from '../data/maps.js';
import { xpFor } from '../core/mon.js';
import { STATUS_TAGS } from '../core/battle.js';
import { G, nm, itemCount, takeItem, addItem, itemName, seenCount, caughtCount } from './state.js';
import { say, prompt, hideDlg, choose, ask, pickNumber, hpBar, nextKey, waitFor, esc, prefs } from '../ui.js';
import { sfx, jingle, setVolume } from '../audio.js';
import { drawCreature } from '../render/creatures.js';
import { drawPerson, drawOrb, PLAYER_LOOKS } from '../render/people.js';
import { panel, text, rr, W, H } from '../render/gfx.js';
import { saveGame } from '../save.js';

const STATUS_COL = { brn: '#e8643a', psn: '#a33ea1', par: '#d8a810', slp: '#7a7a96', frz: '#3fb0c0' };

// ---------------- canvas helpers ----------------
function paper(c) {
  c.fillStyle = '#f3ecd6'; c.fillRect(0, 0, W, H);
  c.fillStyle = '#ebe2c6';
  for (let y = 0; y < H; y += 24) c.fillRect(0, y, W, 12);
}
export function wrap(c, s, x, y, w, lh, o = {}) {
  c.font = `${o.size || 9}px "Press Start 2P", monospace`;
  const words = String(s).split(' ');
  let line = '';
  for (const word of words) {
    const tryLine = line ? line + ' ' + word : word;
    if (c.measureText(tryLine).width > w && line) { text(c, line, x, y, o); y += lh; line = word; } else line = tryLine;
  }
  if (line) { text(c, line, x, y, o); y += lh; }
  return y;
}
function typePill(c, t, x, y) {
  c.font = '8px "Press Start 2P", monospace';
  const w = c.measureText(t.toUpperCase()).width + 14;
  c.fillStyle = TYPE_COLORS[t]; rr(c, x, y, w, 16, 4); c.fill();
  text(c, t.toUpperCase(), x + 7, y + 12, { size: 8, color: '#fff' });
  return x + w + 6;
}
function statusPill(c, st, x, y) {
  c.fillStyle = STATUS_COL[st]; rr(c, x, y, 40, 16, 4); c.fill();
  text(c, STATUS_TAGS[st], x + 20, y + 12, { size: 8, color: '#fff', align: 'center' });
}
function bar(c, x, y, w, h, f, col) {
  c.fillStyle = '#555'; rr(c, x - 2, y - 2, w + 4, h + 4, 3); c.fill();
  c.fillStyle = '#e8e8e8'; c.fillRect(x, y, w, h);
  c.fillStyle = col; c.fillRect(x, y, Math.max(0, w * Math.min(1, f)), h);
}
const hpCol = f => (f > 0.5 ? '#3cc75a' : f > 0.2 ? '#f2c12e' : '#e84a3a');

// ---------------- lists ----------------
const statusTag = s => `<span class="tag" style="background:${STATUS_COL[s]}">${STATUS_TAGS[s]}</span>`;
export const monLabel = m => `<b>${esc(nm(m))}</b> <span class="lv">Lv${m.level}</span>${m.hp <= 0 ? '<span class="tag" style="background:#777">FNT</span>' : m.status ? statusTag(m.status) : ''}`;
export const monSub = m => `${hpBar(m.hp, m.maxhp, 110)} ${m.hp}/${m.maxhp}`;

/** Canvas behind a team list: the highlighted creature, big. */
function monPreview(get) {
  return {
    draw(c, t) {
      paper(c);
      const m = get();
      if (!m) return;
      panel(c, 16, 16, 290, 330);
      c.fillStyle = '#e8f4e0'; rr(c, 30, 60, 262, 200, 8); c.fill();
      drawCreature(c, m.sp, 161, 236, 64, { t });
      text(c, nm(m), 30, 44, { size: 12 });
      text(c, 'Lv' + m.level, 292, 44, { size: 10, align: 'right' });
      let x = 30;
      for (const ty of SPECIES[m.sp].types) x = typePill(c, ty, x, 272);
      if (m.status) statusPill(c, m.status, 240, 272);
      text(c, 'HP', 30, 314, { size: 8, color: '#e8a000' });
      bar(c, 58, 307, 176, 8, m.hp / m.maxhp, hpCol(m.hp / m.maxhp));
      text(c, `${m.hp}/${m.maxhp}`, 292, 314, { size: 8, align: 'right' });
      text(c, TRAITS[SPECIES[m.sp].trait].name, 30, 336, { size: 8, color: '#6a5a3a' });
    },
  };
}

/**
 * Choose a team member. o: title, action (label of the confirm option), cancel, check(m) -> reason or null.
 * Resolves to the index, or -1.
 */
export async function pickFromParty(o = {}) {
  const { title = 'Choose a Wildling.', action = 'SELECT', cancel = true, check = null } = o;
  const party = G.S.party;
  let sel = 0;
  const prev = G.screen;
  G.screen = monPreview(() => party[sel]);
  try {
    for (;;) {
      prompt(title);
      const c = await choose(party.map(m => ({ label: monLabel(m), sub: monSub(m) })), { at: 'list', cancel, start: sel, onSel: i => { sel = i; } });
      if (c < 0) return -1;
      sel = c;
      const sub = await choose([action, 'SUMMARY', 'CANCEL'], { at: 'mid-right', width: 200 });
      if (sub === 1) { await showSummary(party, c); continue; }
      if (sub !== 0) continue;
      const why = check ? check(party[c]) : null;
      if (why) { await say(why); continue; }
      return c;
    }
  } finally {
    G.screen = prev;
    hideDlg();
  }
}

/** The team screen from the pause menu: summaries and reordering. */
export async function teamMenu() {
  const party = G.S.party;
  let sel = 0;
  const prev = G.screen;
  G.screen = monPreview(() => party[sel]);
  try {
    for (;;) {
      prompt('Your team. The first healthy Wildling leads in battle.');
      const c = await choose(party.map(m => ({ label: monLabel(m), sub: monSub(m) })), { at: 'list', start: sel, onSel: i => { sel = i; } });
      if (c < 0) return;
      sel = c;
      const sub = await choose(['SUMMARY', 'MOVE', 'CANCEL'], { at: 'mid-right', width: 200 });
      if (sub === 0) await showSummary(party, c);
      else if (sub === 1) {
        prompt(`Move ${nm(party[c])} to where?`);
        const to = await choose(party.map(m => ({ label: monLabel(m), sub: monSub(m) })), { at: 'list', start: c, onSel: i => { sel = i; } });
        if (to >= 0 && to !== c) { [party[c], party[to]] = [party[to], party[c]]; sfx('ok'); sel = to; }
      }
    }
  } finally {
    G.screen = prev;
    hideDlg();
  }
}

// ---------------- summary ----------------
const PAGES = ['INFO', 'STATS', 'MOVES'];

function drawSummary(c, t, m, page, idx, n) {
  paper(c);
  const sp = SPECIES[m.sp];
  // tabs
  PAGES.forEach((p, i) => {
    c.fillStyle = i === page ? '#3a6ad0' : '#c8bc9c'; rr(c, 300 + i * 110, 12, 100, 28, 6); c.fill();
    text(c, p, 350 + i * 110, 31, { size: 9, color: i === page ? '#fff' : '#5a4a2a', align: 'center' });
  });
  text(c, `${idx + 1}/${n}`, 24, 32, { size: 9, color: '#8a7a5a' });
  // left card
  panel(c, 16, 50, 268, 340);
  c.fillStyle = '#e8f4e0'; rr(c, 30, 96, 240, 196, 8); c.fill();
  drawCreature(c, m.sp, 150, 270, 66, { t });
  text(c, nm(m), 30, 80, { size: 12 });
  text(c, 'Lv' + m.level, 270, 80, { size: 10, align: 'right' });
  let x = 30;
  for (const ty of sp.types) x = typePill(c, ty, x, 304);
  if (m.status) statusPill(c, m.status, 228, 304);
  if (m.hp <= 0) { c.fillStyle = '#777'; rr(c, 228, 304, 40, 16, 4); c.fill(); text(c, 'FNT', 248, 316, { size: 8, color: '#fff', align: 'center' }); }
  text(c, `No.${String(SPECIES_ORDER.indexOf(m.sp) + 1).padStart(3, '0')}  ${sp.name}`, 30, 344, { size: 8, color: '#6a5a3a' });
  text(c, 'HP', 30, 372, { size: 8, color: '#e8a000' });
  bar(c, 56, 365, 150, 8, m.hp / m.maxhp, hpCol(m.hp / m.maxhp));
  text(c, `${m.hp}/${m.maxhp}`, 270, 372, { size: 8, align: 'right' });

  // right page
  panel(c, 298, 50, 326, 386);
  const rx = 314;
  if (page === 0) {
    const tr = TRAITS[sp.trait];
    text(c, 'TRAIT', rx, 80, { size: 8, color: '#8a7a5a' });
    text(c, tr.name, rx, 100, { size: 10, color: '#3a2a6a' });
    let y = wrap(c, tr.desc, rx, 120, 296, 16, { size: 8 });
    text(c, 'FIELD GUIDE', rx, y + 14, { size: 8, color: '#8a7a5a' });
    y = wrap(c, sp.dex, rx, y + 34, 296, 16, { size: 8 });
    const next = m.level >= 100 ? 0 : xpFor(m.level + 1) - m.xp;
    text(c, 'XP', rx, 372, { size: 8, color: '#8a7a5a' });
    text(c, String(m.xp), 608, 372, { size: 8, align: 'right' });
    text(c, 'To next level', rx, 392, { size: 8, color: '#8a7a5a' });
    text(c, String(next), 608, 392, { size: 8, align: 'right' });
    const f = m.level >= 100 ? 1 : (m.xp - xpFor(m.level)) / (xpFor(m.level + 1) - xpFor(m.level));
    bar(c, rx, 404, 292, 5, f, '#4a9af0');
    if (sp.evo) text(c, `Evolves at Lv${sp.evo[0]}`, rx, y + 20, { size: 8, color: '#2a8a4a' });
  } else if (page === 1) {
    const rows = [['HP', m.maxhp, 'hp'], ['Attack', m.atk, 'atk'], ['Defense', m.def, 'def'], ['Speed', m.spd, 'spd']];
    const top = Math.max(...rows.map(r => r[1]), 50);
    rows.forEach(([lab, v, k], i) => {
      const y = 92 + i * 62;
      text(c, lab, rx, y, { size: 10 });
      text(c, String(v), 608, y, { size: 10, align: 'right' });
      bar(c, rx, y + 12, 292, 7, v / top, ['#e86a5a', '#f0a03a', '#e8c84a', '#5ab0e8'][i]);
      const g = m.genes[k];
      text(c, 'genes', rx, y + 36, { size: 7, color: '#8a7a5a' });
      for (let s = 0; s < 5; s++) {
        c.fillStyle = s < Math.round(g / 3) ? '#e8b020' : '#d8ccb0';
        c.beginPath();
        for (let j = 0; j < 10; j++) { const a = -Math.PI / 2 + j * Math.PI / 5, r = j % 2 ? 2.5 : 6; c.lineTo(rx + 70 + s * 16 + Math.cos(a) * r, y + 32 + Math.sin(a) * r); }
        c.fill();
      }
      text(c, `${g}/15`, 608, y + 36, { size: 7, color: '#8a7a5a', align: 'right' });
    });
    text(c, 'Genes are fixed at birth.', rx, 362, { size: 7, color: '#8a7a5a' });
    text(c, 'More stars, stronger stats.', rx, 380, { size: 7, color: '#8a7a5a' });
  } else {
    m.moves.forEach((mv, i) => {
      const M = MOVES[mv.id], y = 70 + i * 88;
      typePill(c, M.type, rx, y);
      text(c, M.name, rx + 90, y + 13, { size: 10 });
      text(c, `USES ${mv.pp}/${M.pp}   POW ${M.pow || '-'}   ACC ${M.acc == null ? '-' : M.acc}`, rx, y + 36, { size: 7, color: '#6a5a3a' });
      wrap(c, M.desc || '', rx, y + 54, 296, 14, { size: 7, color: '#3a3a3a' });
    });
  }
  text(c, '◀▶ page  ▲▼ Wildling  X back', W / 2, 466, { size: 8, color: '#8a7a5a', align: 'center' });
}

export async function showSummary(list, idx) {
  let page = 0;
  const prev = G.screen;
  G.screen = { draw: (c, t) => drawSummary(c, t, list[idx], page, idx, list.length) };
  hideDlg();
  for (;;) {
    const k = await nextKey();
    if (k === 'left') { page = (page + 2) % 3; sfx('move'); }
    else if (k === 'right' || k === 'a') { page = (page + 1) % 3; sfx('move'); }
    else if (k === 'up') { idx = (idx - 1 + list.length) % list.length; sfx('move'); }
    else if (k === 'down') { idx = (idx + 1) % list.length; sfx('move'); }
    else if (k === 'b') { sfx('back'); break; }
  }
  G.screen = prev;
}

// ---------------- items ----------------
export function itemProblem(it, m) {
  if (it.kind === 'heal') return m.hp <= 0 ? `${nm(m)} has fainted. A Revival Herb would help.` : m.hp >= m.maxhp ? `${nm(m)}'s HP is already full.` : null;
  if (it.kind === 'cure') return m.hp <= 0 ? `${nm(m)} has fainted.` : !m.status ? `${nm(m)} doesn't need curing.` : null;
  if (it.kind === 'revive') return m.hp > 0 ? `${nm(m)} hasn't fainted.` : null;
  return null;
}

const itemOpt = id => ({ label: `${ITEMS[id].name}<span class="qty">${ITEMS[id].kind === 'key' ? '' : '×' + itemCount(id)}</span>`, sub: ITEMS[id].desc });

export async function bagMenu() {
  let start = 0;
  for (;;) {
    const ids = BAG_ORDER.filter(id => itemCount(id) > 0);
    if (!ids.length) { await say('Your bag is empty.'); return; }
    hideDlg();
    const c = await choose(ids.map(itemOpt), { at: 'bag', title: `BAG · $${G.S.money}`, start });
    if (c < 0) return;
    start = c;
    const id = ids[c], it = ITEMS[id];
    if (it.kind === 'orb') { await say('Throw it at a wild Wildling during a battle.'); continue; }
    if (id === 'rod') {
      const { fishHere } = await import('./world.js');
      return fishHere() ? 'close' : say('There is no water to fish in here. Face the water first!');
    }
    if (it.kind === 'key') { await say(it.desc); continue; }
    if (it.kind === 'repel') {
      if (G.S.repel > 0) { await say('The last Ward Spray is still working.'); continue; }
      takeItem(id); G.S.repel = it.steps; sfx('heal');
      await say('You sprayed the Ward Spray. Weaker wild Wildlings will keep away.');
      continue;
    }
    const i = await pickFromParty({ title: `Use the ${it.name} on which Wildling?`, action: 'USE', check: m => itemProblem(it, m) });
    if (i < 0) continue;
    const m = G.S.party[i];
    takeItem(id); sfx('heal');
    if (it.kind === 'heal') { const a = Math.min(m.maxhp - m.hp, it.amount); m.hp += a; await say(`${nm(m)} recovered ${a} HP.`); }
    else if (it.kind === 'cure') { m.status = null; m.slp = 0; await say(`${nm(m)} is feeling much better.`); }
    else if (it.kind === 'revive') { m.hp = Math.floor(m.maxhp / 2); await say(`${nm(m)} was revived!`); }
  }
}

export async function battleBag(B) {
  for (;;) {
    const ids = BAG_ORDER.filter(id => itemCount(id) > 0 && !['key', 'repel'].includes(ITEMS[id].kind));
    if (!ids.length) { await say("You don't have anything you can use in battle."); return null; }
    prompt('Use which item?');
    const c = await choose(ids.map(itemOpt), { at: 'bag', title: 'BAG' });
    if (c < 0) return null;
    const id = ids[c], it = ITEMS[id];
    if (it.kind === 'orb') {
      if (!B.wild) { await say("The trainer knocks the orb aside. That Wildling isn't yours to take!"); continue; }
      return { kind: 'orb', id };
    }
    const i = await pickFromParty({ title: `Use the ${it.name} on which Wildling?`, action: 'USE', check: m => itemProblem(it, m) });
    if (i < 0) continue;
    return { kind: 'item', id, idx: i };
  }
}

// ---------------- field guide ----------------
let habitats = null;
function habitatOf(id) {
  if (!habitats) {
    habitats = {};
    for (const m of Object.values(MAPS)) {
      const add = (sp, how) => { const h = (habitats[sp] ||= []); const s = m.name + how; if (!h.includes(s)) h.push(s); };
      for (const tab of Object.values(m.wild || {})) for (const [sp] of tab) add(sp, '');
      for (const [sp] of m.fish || []) add(sp, ' (fishing)');
    }
  }
  return habitats[id] || [];
}

function drawGuide(c, t, id) {
  paper(c);
  const S = G.S, sp = SPECIES[id], seen = S.seen[id], caught = S.caught[id];
  panel(c, 16, 16, 318, 448);
  const no = String(SPECIES_ORDER.indexOf(id) + 1).padStart(3, '0');
  text(c, `No.${no}`, 30, 44, { size: 10, color: '#8a7a5a' });
  text(c, seen ? sp.name : '?????', 100, 44, { size: 12 });
  if (caught) drawOrb(c, 312, 38, 7);
  c.fillStyle = '#e8f4e0'; rr(c, 30, 58, 290, 170, 8); c.fill();
  if (seen) drawCreature(c, id, 175, 210, 56, { t, dark: !caught && !seen });
  else drawCreature(c, id, 175, 210, 56, { t, dark: true, still: true });
  if (!seen) { text(c, 'Not seen yet.', 175, 260, { size: 9, align: 'center', color: '#8a7a5a' }); return; }
  let x = 30;
  for (const ty of sp.types) x = typePill(c, ty, x, 240);
  if (sp.legendary) { c.fillStyle = '#c8a020'; rr(c, x, 240, 90, 16, 4); c.fill(); text(c, 'LEGENDARY', x + 45, 252, { size: 7, color: '#fff', align: 'center' }); }
  let y = 284;
  if (caught) {
    y = wrap(c, sp.dex, 30, y, 290, 16, { size: 8 });
    const b = sp.base;
    [['HP', b.hp], ['ATK', b.atk], ['DEF', b.def], ['SPD', b.spd]].forEach(([l, v], i) => {
      text(c, l, 30 + i * 74, y + 14, { size: 7, color: '#8a7a5a' });
      bar(c, 30 + i * 74, y + 22, 60, 5, v / 130, '#5ab0e8');
    });
    y += 44;
  } else y = wrap(c, 'Catch one to learn more about it.', 30, y, 290, 16, { size: 8, color: '#8a7a5a' }) + 6;
  const where = habitatOf(id);
  text(c, 'FOUND IN', 30, y + 6, { size: 7, color: '#8a7a5a' });
  wrap(c, where.length ? where.join(', ') : sp.legendary ? 'Somewhere special.' : 'Not in the wild.', 30, y + 24, 290, 14, { size: 7 });
}

export async function guideMenu() {
  const S = G.S, ids = SPECIES_ORDER;
  let sel = 0;
  const prev = G.screen;
  G.screen = { draw: (c, t) => drawGuide(c, t, ids[sel]) };
  hideDlg();
  const opts = ids.map((id, i) => ({
    label: `<span class="num">${String(i + 1).padStart(3, '0')}</span> ${S.seen[id] ? SPECIES[id].name : '- - - - -'}${S.caught[id] ? ' <span class="caught">●</span>' : ''}`,
  }));
  await choose(opts, { at: 'guide', title: `SEEN ${seenCount()} · CAUGHT ${caughtCount()} / ${ids.length}`, onSel: i => { sel = i; } });
  G.screen = prev;
}

// ---------------- trainer card ----------------
export function fmtTime(ms) {
  const m = Math.floor(ms / 60000);
  return `${Math.floor(m / 60)}:${String(m % 60).padStart(2, '0')}`;
}

function drawBadge(c, i, x, y, got) {
  const cols = [['#5ab04a', '#2f7a35'], ['#4a9ae8', '#2a5ab0'], ['#a08ad0', '#5a4a8a']][i];
  c.save(); c.translate(x, y);
  c.fillStyle = got ? cols[0] : '#d8ccb0'; c.strokeStyle = got ? cols[1] : '#b8ac90'; c.lineWidth = 3;
  c.beginPath();
  if (i === 0) { c.ellipse(0, 0, 10, 18, 0.5, 0, Math.PI * 2); }
  else if (i === 1) { c.moveTo(0, -18); c.quadraticCurveTo(16, 4, 0, 16); c.quadraticCurveTo(-16, 4, 0, -18); }
  else { c.moveTo(-18, 14); c.lineTo(0, -18); c.lineTo(18, 14); c.closePath(); }
  c.fill(); c.stroke();
  if (got) { c.fillStyle = 'rgba(255,255,255,.5)'; c.beginPath(); c.arc(-4, -6, 4, 0, Math.PI * 2); c.fill(); }
  c.restore();
}

function drawCard(c, t) {
  paper(c);
  const S = G.S;
  c.fillStyle = '#3a6ad0'; rr(c, 40, 40, 560, 400, 16); c.fill();
  c.fillStyle = '#fffbe8'; rr(c, 52, 52, 536, 376, 12); c.fill();
  text(c, 'TRAINER CARD', 70, 86, { size: 12, color: '#3a6ad0' });
  c.save(); c.translate(470, 210); c.scale(4, 4); drawPerson(c, -16, -30, 'down', PLAYER_LOOKS[S.look || 0], 0); c.restore();
  const rows = [['NAME', S.name], ['MONEY', '$' + S.money], ['FIELD GUIDE', `${caughtCount()} caught, ${seenCount()} seen`], ['PLAY TIME', fmtTime(S.playMs)], ['BATTLES', String(S.stats.battles)], ['STEPS', String(S.stats.steps)]];
  rows.forEach(([k, v], i) => { text(c, k, 70, 126 + i * 34, { size: 8, color: '#8a7a5a' }); text(c, v, 70, 142 + i * 34, { size: 10 }); });
  text(c, 'BADGES', 70, 360, { size: 8, color: '#8a7a5a' });
  BADGES.forEach((b, i) => { drawBadge(c, i, 100 + i * 70, 396, !!S.flags[b.id]); });
  if (S.flags.champion) { c.fillStyle = '#e8c04a'; rr(c, 380, 360, 190, 50, 8); c.fill(); text(c, 'CHAMPION', 475, 384, { size: 10, align: 'center', color: '#6a4a10' }); text(c, `Hall of Fame x${S.hof.length}`, 475, 402, { size: 7, align: 'center', color: '#6a4a10' }); }
}

export async function trainerCard() {
  const prev = G.screen;
  G.screen = { draw: drawCard };
  hideDlg();
  await waitFor(['a', 'b']);
  sfx('back');
  G.screen = prev;
}

// ---------------- options and saving ----------------
export function applySettings(st) {
  prefs.textSpeed = st.textSpeed;
  setVolume('music', [0, 0.25, 0.5, 0.8][st.music]);
  setVolume('sfx', [0, 0.35, 0.7, 1][st.sfx]);
}

export async function optionsMenu() {
  const st = G.S.settings;
  let start = 0;
  for (;;) {
    const opts = [
      `Text speed: ${['Slow', 'Normal', 'Instant'][st.textSpeed]}`,
      `Music: ${['Off', 'Low', 'Medium', 'High'][st.music]}`,
      `Sound: ${['Off', 'Low', 'Medium', 'High'][st.sfx]}`,
      `Day & night: ${st.daynight ? 'On' : 'Off'}`,
      'DONE',
    ];
    hideDlg();
    const c = await choose(opts, { at: 'tr', width: 330, title: 'OPTIONS · A to change', start });
    if (c < 0 || c === 4) return;
    start = c;
    if (c === 0) st.textSpeed = (st.textSpeed + 1) % 3;
    if (c === 1) st.music = (st.music + 1) % 4;
    if (c === 2) st.sfx = (st.sfx + 1) % 4;
    if (c === 3) st.daynight = !st.daynight;
    applySettings(st);
  }
}

export async function saveMenu() {
  if (!(await ask('Save your progress?'))) return;
  if (saveGame(localStorage, G.S)) { await jingle('save'); await say(`${G.S.name} saved the game.`); }
  else await say("The game couldn't be saved. Is storage turned off in this browser?");
}

// ---------------- storage terminal ----------------
export async function storageMenu() {
  const S = G.S;
  await say(`${S.name} switched on the storage terminal.`, { auto: 700 });
  let sel = 0;
  const prev = G.screen;
  try {
    for (;;) {
      G.screen = prev;
      prompt(`Box: ${S.box.length} Wildling${S.box.length === 1 ? '' : 's'}. What would you like to do?`);
      const c = await choose(['WITHDRAW', 'DEPOSIT', 'GOODBYE'], { at: 'tr', width: 230 });
      if (c < 0 || c === 2) return;
      if (c === 0) {
        if (!S.box.length) { await say('Your storage box is empty.'); continue; }
        if (S.party.length >= 6) { await say('Your team is full! Deposit a Wildling first.'); continue; }
        sel = 0;
        G.screen = monPreview(() => S.box[sel]);
        prompt('Withdraw which Wildling?');
        const i = await choose(S.box.map(m => ({ label: monLabel(m), sub: monSub(m) })), { at: 'list', onSel: k => { sel = k; } });
        if (i < 0) continue;
        const m = S.box.splice(i, 1)[0];
        S.party.push(m); sfx('ok');
        await say(`${nm(m)} joined your team.`);
      } else {
        if (S.party.length <= 1) { await say("That's your only Wildling! You can't deposit it."); continue; }
        sel = 0;
        G.screen = monPreview(() => S.party[sel]);
        prompt('Deposit which Wildling?');
        const i = await choose(S.party.map(m => ({ label: monLabel(m), sub: monSub(m) })), { at: 'list', onSel: k => { sel = k; } });
        if (i < 0) continue;
        const m = S.party[i];
        if (m.hp > 0 && S.party.filter(x => x.hp > 0).length <= 1) { await say(`${nm(m)} is your last healthy Wildling!`); continue; }
        S.party.splice(i, 1);
        S.box.push(m); sfx('ok');
        await say(`${nm(m)} was sent to the box.`);
      }
    }
  } finally {
    G.screen = prev;
  }
}

// ---------------- shops ----------------
export async function shopMenu(stock) {
  const S = G.S;
  for (;;) {
    prompt(`Welcome! How may I help you? (You have $${S.money})`);
    const c = await choose(['BUY', 'SELL', 'SEE YA!'], { at: 'tr', width: 200 });
    if (c < 0 || c === 2) { await say('Come back any time!'); return; }
    if (c === 0) {
      let start = 0;
      for (;;) {
        hideDlg();
        const i = await choose(stock.map(id => ({ label: `${ITEMS[id].name}<span class="qty">$${ITEMS[id].price}</span>`, sub: ITEMS[id].desc })), { at: 'bag', title: `BUY · you have $${S.money}`, start });
        if (i < 0) break;
        start = i;
        const id = stock[i], price = ITEMS[id].price;
        const max = Math.min(99, Math.floor(S.money / price));
        if (max < 1) { await say("You don't have enough money for that."); continue; }
        const n = await pickNumber(max, k => `×${k}  $${k * price}`);
        if (!n) continue;
        if (!(await ask(`${itemName(id, n)}, ×${n}? That will be $${n * price}.`))) continue;
        S.money -= n * price;
        addItem(id, n);
        sfx('coin');
        await say('There you go. Good luck out there!');
        if (id === 'orb' && n >= 10) { addItem('orb', 1); await say('Ten orbs! Have one more on the house.'); }
      }
    } else {
      let start = 0;
      for (;;) {
        const ids = BAG_ORDER.filter(id => itemCount(id) > 0 && ITEMS[id].price);
        if (!ids.length) { await say('You have nothing to sell.'); break; }
        hideDlg();
        const i = await choose(ids.map(id => ({ label: `${ITEMS[id].name}<span class="qty">×${itemCount(id)}</span>`, sub: `Sells for $${Math.floor(ITEMS[id].price / 2)} each` })), { at: 'bag', title: `SELL · you have $${S.money}`, start });
        if (i < 0) break;
        start = i;
        const id = ids[i], each = Math.floor(ITEMS[id].price / 2);
        const n = await pickNumber(itemCount(id), k => `×${k}  $${k * each}`);
        if (!n) continue;
        if (!(await ask(`I'll give you $${n * each} for that. Deal?`))) continue;
        takeItem(id, n);
        S.money += n * each;
        sfx('coin');
        await say(`Sold the ${itemName(id, n)} for $${n * each}.`);
      }
    }
  }
}

/** The pause menu. */
export async function worldMenu() {
  let start = 0;
  for (;;) {
    const S = G.S;
    const items = [];
    if (S.flags.guide) items.push(['GUIDE', guideMenu]);
    if (S.party.length) items.push(['TEAM', teamMenu]);
    items.push(['BAG', bagMenu], ['CARD', trainerCard], ['SAVE', saveMenu], ['OPTIONS', optionsMenu], ['CLOSE', null]);
    hideDlg();
    const c = await choose(items.map(x => x[0]), { at: 'tr', width: 170, start });
    if (c < 0 || !items[c][1]) return;
    start = c;
    const r = await items[c][1]();
    if (r === 'close') return;
  }
}
