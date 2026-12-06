// The overworld: walking, the camera, people, doors, edges, ledges, trainers' line of sight,
// wild encounters, fishing, and drawing it all with day/night and weather.
import { MAPS } from '../data/maps.js';
import { DIRS, tileAt, walkable, inBounds, npcVisible, linkFor, linkTarget, linkNeeds, doorAt, mapSize } from '../core/world.js';
import { makeMon } from '../core/mon.js';
import { weighted, randInt } from '../core/rng.js';
import { G, run, firstAlive, itemCount } from './state.js';
import { held, isRunning, say, ask, sleep, tween } from '../ui.js';
import { playMusic, sfx } from '../audio.js';
import { buildLayer, drawTile, drawWindowGlow } from '../render/tiles.js';
import { drawPerson, drawItemBall, drawEmote, drawRod, drawOrb, ORB_TINT, PLAYER_LOOKS } from '../render/people.js';
import { drawCreature } from '../render/creatures.js';
import { rustle, drawFx } from '../render/fx.js';
import { TILE, W, H, text, rr, ell, clamp, lerp } from '../render/gfx.js';
import { battle } from './battle.js';
import { worldMenu, storageMenu } from './menus.js';
import * as story from './story.js';

export const P = { x: 0, y: 0, dir: 'down', moving: false, fx: 0, fy: 0, tx: 0, ty: 0, prog: 0, dur: 200, hop: false, alt: 0, chain: false, turnT: 0, onDone: null, fishing: null, emote: null };
const npcs = new Map();   // npc definition -> { x, y, dir, moving, tx, ty, prog, timer, emote, alpha, alt }
let layer = null, lastBump = 0, lastDir = null, pendingFish = false, ambient = [], lastT = 0;
export const healFx = { n: 0 };

export const map = () => MAPS[G.S.map];
export const npcState = n => npcs.get(n);
const visibleNpcs = () => (map().npcs || []).filter(n => npcVisible(n, G.S.flags));

export function npcAt(x, y) {
  for (const n of visibleNpcs()) {
    const s = npcs.get(n);
    if (s && ((s.x === x && s.y === y) || (s.moving && s.tx === x && s.ty === y))) return n;
  }
  return null;
}
export const itemAt = (x, y) => (map().items || []).find(it => it.x === x && it.y === y && !G.S.flags[it.id]) || null;
const playerOn = (x, y) => (P.x === x && P.y === y) || (P.moving && P.tx === x && P.ty === y);
const canStand = (x, y) => walkable(tileAt(map(), x, y)) && !npcAt(x, y) && !itemAt(x, y);

// ---------------- entering maps ----------------
export function setupMap() {
  const S = G.S, m = map();
  layer = buildLayer(m);
  npcs.clear();
  for (const n of m.npcs || []) npcs.set(n, { x: n.x, y: n.y, dir: n.dir, moving: false, tx: n.x, ty: n.y, prog: 0, timer: 800 + Math.random() * 3000, emote: null, alpha: 1, alt: 0 });
  Object.assign(P, { x: S.x, y: S.y, dir: S.dir, moving: false, prog: 0, hop: false, fishing: null, emote: null, chain: false, onDone: null });
  ambient = [];
  const kind = S.map === 'cragtop' ? 'snow' : m.forest ? 'leaf' : S.map === 'embercave' ? 'ember' : null;
  if (kind) for (let i = 0; i < (kind === 'snow' ? 80 : 18); i++) ambient.push({ kind, x: Math.random() * W, y: Math.random() * H, s: 1 + Math.random() * 2, ph: Math.random() * 6 });
}

/** Move to a map position, with a fade. Runs the arrival checks (trainers who can see you). */
export async function goTo(id, x, y, dir, o = {}) {
  const S = G.S, from = S.map;
  const fade = o.fade !== false, ms = o.door ? 200 : 150;
  if (fade) await tween(ms, p => { G.fade.a = p; G.fade.c = '#000'; });
  // leaving the League before winning resets the Four Wardens
  if (from === 'league' && id !== 'league' && !S.flags.champion) for (const n of MAPS.league.npcs) if (n.elite) delete S.flags[n.id];
  S.map = id; S.x = x; S.y = y; S.dir = dir;
  setupMap();
  const m = map();
  playMusic(m.music);
  G.banner = !m.inside && MAPS[from].name !== m.name ? { text: m.name, t: performance.now() } : null;
  if (fade) await tween(ms, p => { G.fade.a = 1 - p; });
  G.fade.a = 0;
  if (o.checks !== false) await arrivalScripts();
}

async function enterDoor(x, y) {
  const S = G.S, d = doorAt(map(), x, y);
  if (!d) return;
  sfx('door');
  S.ret.push({ map: S.map, x, y: y + 1, door: d });
  const to = MAPS[d.to];
  await goTo(d.to, to.entry[0], to.entry[1], 'up', { door: true });
}

async function exitInterior() {
  const S = G.S;
  let r = S.ret.pop();
  if (!r) {
    for (const [id, mm] of Object.entries(MAPS)) for (const [k, d] of Object.entries(mm.doors || {})) {
      if (!r && d.to === S.map) { const [x, y] = k.split(',').map(Number); r = { map: id, x, y: y + 1 }; }
    }
  }
  sfx('door');
  await goTo(r.map, r.x, r.y, 'down', { door: true });
}

/** The door the player came in through (shared interiors use it for their name and stock). */
export const currentDoor = () => { const r = G.S.ret[G.S.ret.length - 1]; return r ? r.door : null; };

// ---------------- moving ----------------
function startStep(tx, ty, onDone, hop = false) {
  Object.assign(P, { moving: true, fx: P.x, fy: P.y, tx, ty, prog: 0, hop, onDone, dur: hop ? 380 : isRunning() ? 115 : 205 });
}
function bump() {
  P.chain = false;
  const now = performance.now();
  if (now - lastBump > 320) { sfx('bump'); lastBump = now; }
}

function tryStep(d) {
  const S = G.S, m = map(), [dx, dy] = DIRS[d];
  P.dir = d; S.dir = d;
  const nx = P.x + dx, ny = P.y + dy;
  if (!inBounds(m, nx, ny)) {
    const link = linkFor(m, d);
    if (!link) return bump();
    if (linkNeeds(link).some(f => !S.flags[f])) {
      P.chain = false;
      run(() => say(link.msg || "You can't go that way yet."));
      return;
    }
    const tgt = linkTarget(m, link, P.x, P.y);
    startStep(nx, ny, () => run(() => goTo(tgt.map, tgt.x, tgt.y, d)));
    return;
  }
  const ch = tileAt(m, nx, ny);
  if (ch === 'L') {
    if (d === 'down' && canStand(nx, ny + 1)) { sfx('ledge'); startStep(nx, ny + 1, arrive, true); return; }
    return bump();
  }
  if (!canStand(nx, ny)) return bump();
  startStep(nx, ny, arrive);
}

function arrive() {
  const S = G.S, m = map(), ch = tileAt(m, P.x, P.y);
  S.stats.steps++;
  if (ch === 'D') { P.chain = false; run(() => enterDoor(P.x, P.y)); return; }
  if (ch === 'M' && P.dir === 'down') { P.chain = false; run(exitInterior); return; }
  if (S.repel > 0 && --S.repel === 0) { P.chain = false; run(() => say('The Ward Spray wore off.')); return; }
  if (checkSight()) return;
  const table = m.wild && m.wild[ch];
  if (table && !G.noWild) {
    if (ch === ',' || ch === '*') { rustle(P.x * TILE, P.y * TILE, ch === '*'); sfx('rustle'); }
    const rate = (m.rate && m.rate[ch]) ?? 0.1;
    if (G.rng() < rate) {
      const enc = rollWild(table);
      if (enc) { P.chain = false; run(() => wildBattle(enc)); }
    }
  }
}

function rollWild(table) {
  const row = weighted(G.rng, table.map(r => [r, r[3]]));
  const lv = randInt(G.rng, row[1], row[2]);
  const lead = firstAlive();
  if (G.S.repel > 0 && lead && lv < lead.level) return null;
  return [row[0], lv];
}

/** After arriving somewhere: does a trainer see us, or did we step on a rival's trigger? */
function checkSight() {
  const S = G.S;
  for (const n of visibleNpcs()) {
    if (!n.team || !n.sight || n.trigger || S.flags[n.id] || n.rematch) continue;
    const st = npcs.get(n), [dx, dy] = DIRS[st.dir];
    for (let k = 1; k <= n.sight; k++) {
      const x = st.x + dx * k, y = st.y + dy * k;
      if (x === P.x && y === P.y) { P.chain = false; run(() => trainerSpots(n)); return true; }
      if (!walkable(tileAt(map(), x, y)) || npcAt(x, y) || itemAt(x, y)) break;
    }
  }
  for (const n of visibleNpcs()) {
    if (!n.trigger || S.flags[n.id]) continue;
    const [x1, y1, x2, y2] = n.trigger;
    if (P.x >= x1 && P.x <= x2 && P.y >= y1 && P.y <= y2) { P.chain = false; run(() => rivalApproach(n)); return true; }
  }
  return false;
}

async function arrivalScripts() {
  // a trainer might be looking at the entrance; checkSight starts its own script, so wait for ours to end
  const S = G.S;
  for (const n of visibleNpcs()) {
    if (!n.team || !n.sight || n.trigger || S.flags[n.id] || n.rematch) continue;
    const st = npcs.get(n), [dx, dy] = DIRS[st.dir];
    for (let k = 1; k <= n.sight; k++) {
      const x = st.x + dx * k, y = st.y + dy * k;
      if (x === P.x && y === P.y) { await trainerSpots(n); return; }
      if (!walkable(tileAt(map(), x, y)) || npcAt(x, y) || itemAt(x, y)) break;
    }
  }
}

// ---------------- people moving about ----------------
export function npcStep(n, d) {
  const st = npcs.get(n), [dx, dy] = DIRS[d];
  st.dir = d;
  return new Promise(res => Object.assign(st, { moving: true, tx: st.x + dx, ty: st.y + dy, prog: 0, cb: res, speed: 230 }));
}
const dirTo = (ax, ay, bx, by) => (Math.abs(bx - ax) > Math.abs(by - ay) ? (bx > ax ? 'right' : 'left') : (by > ay ? 'down' : 'up'));

/** Turn a person to face the player, and the player to face them. */
export function faceEachOther(n) {
  const st = npcs.get(n);
  if (!st) return;
  if (!n.legend) st.dir = dirTo(st.x, st.y, P.x, P.y);
  P.dir = dirTo(P.x, P.y, st.x, st.y);
  G.S.dir = P.dir;
}

/** Walk a person along the shortest path until they stand next to the player. */
export async function approach(n) {
  const st = npcs.get(n), m = map();
  const key = (x, y) => x + ',' + y;
  const prev = new Map([[key(st.x, st.y), null]]);
  const q = [[st.x, st.y]];
  let goal = null;
  while (q.length && !goal) {
    const [x, y] = q.shift();
    if (Math.abs(x - P.x) + Math.abs(y - P.y) === 1) { goal = [x, y]; break; }
    for (const [d, [dx, dy]] of Object.entries(DIRS)) {
      const nx = x + dx, ny = y + dy, k = key(nx, ny);
      if (prev.has(k) || !inBounds(m, nx, ny) || playerOn(nx, ny)) continue;
      const ch = tileAt(m, nx, ny);
      if (!walkable(ch) || ch === 'D' || itemAt(nx, ny)) continue;
      const other = npcAt(nx, ny);
      if (other && other !== n) continue;
      prev.set(k, [x, y, d]);
      q.push([nx, ny]);
    }
  }
  if (!goal) return;
  const path = [];
  for (let at = goal; prev.get(key(at[0], at[1])); at = prev.get(key(at[0], at[1]))) path.unshift(prev.get(key(at[0], at[1]))[2]);
  for (const d of path) await npcStep(n, d);
  faceEachOther(n);
}

function updateNpcs(dt) {
  const m = map();
  for (const n of m.npcs || []) {
    const st = npcs.get(n);
    if (!st) continue;
    if (st.moving) {
      st.prog += dt / (st.speed || 260);
      if (st.prog >= 1) {
        Object.assign(st, { prog: 0, moving: false, x: st.tx, y: st.ty });
        st.alt ^= 1;
        if (st.cb) { const cb = st.cb; st.cb = null; cb(); }
      }
      continue;
    }
    if (!n.wander || G.busy || G.mode !== 'world' || !npcVisible(n, G.S.flags)) continue;
    st.timer -= dt;
    if (st.timer > 0) continue;
    st.timer = 1400 + Math.random() * 3200;
    const d = ['up', 'down', 'left', 'right'][Math.floor(Math.random() * 4)];
    st.dir = d;
    if (Math.random() < 0.35) continue; // sometimes just look around
    const [dx, dy] = DIRS[d], nx = st.x + dx, ny = st.y + dy;
    if (Math.abs(nx - n.x) > n.wander || Math.abs(ny - n.y) > n.wander) continue;
    const ch = tileAt(m, nx, ny);
    if (!walkable(ch) || ch === 'D' || ch === 'M' || npcAt(nx, ny) || itemAt(nx, ny) || playerOn(nx, ny)) continue;
    Object.assign(st, { moving: true, tx: nx, ty: ny, prog: 0, speed: 300 });
  }
}

// ---------------- scripts ----------------
async function trainerSpots(n) {
  const st = npcs.get(n);
  playMusic(n.leader || n.elite ? 'leader' : 'encounter');
  sfx('spot');
  st.emote = '!';
  await sleep(750);
  st.emote = null;
  await approach(n);
  await story.trainerBattle(n);
}

async function rivalApproach(n) {
  const st = npcs.get(n);
  playMusic('rival');
  sfx('spot');
  st.emote = '!';
  P.dir = dirTo(P.x, P.y, st.x, st.y);
  await sleep(700);
  st.emote = null;
  await approach(n);
  await story.trainerBattle(n);
}

export async function encounterFlash(music = 'wild') {
  playMusic(music);
  sfx('encounter');
  for (let i = 0; i < 2; i++) {
    await tween(80, p => { G.fade.c = '#fff'; G.fade.a = p * 0.85; });
    await tween(80, p => { G.fade.a = 0.85 * (1 - p); });
  }
  G.fade.c = '#000';
  await tween(420, p => { G.blinds = p; });
}

export function battleBg(fishing = false) {
  const id = G.S.map, m = map();
  if (fishing) return 'sea';
  if (id.startsWith('hall') || id === 'lab' || m.inside && id !== 'league') return 'hall';
  if (id === 'league') return 'league';
  if (id === 'embercave') return 'cave';
  if (id === 'starfall') return 'isle';
  if (id === 'whisperwood') return 'forest';
  if (id === 'cragtop') return tileAt(m, P.x, P.y) === '*' ? 'snow' : 'rock';
  if (id === 'victory') return 'rock';
  if (id === 'route2' && P.y >= 8) return 'sea';
  return 'grass';
}

async function wildBattle([sp, lv], fishing = false) {
  const mon = makeMon(sp, lv, G.rng);
  await encounterFlash();
  const res = await battle({ wild: mon, bg: battleBg(fishing) });
  G.blinds = 0;
  G.mode = 'world';
  if (res === 'lose') return story.whiteout();
  playMusic(map().music);
}

/** Called from the bag: fish if facing water. */
export function fishHere() {
  const [dx, dy] = DIRS[P.dir];
  if (tileAt(map(), P.x + dx, P.y + dy) !== '~') return false;
  pendingFish = true;
  return true;
}

async function fish() {
  const m = map();
  P.fishing = { bite: false };
  sfx('splash');
  await say('You cast the line...', { auto: 500 });
  await sleep(900 + G.rng() * 1500);
  if (m.fish && G.rng() < 0.75) {
    P.fishing.bite = true;
    sfx('spot');
    P.emote = '!';
    await sleep(600);
    P.emote = null;
    await say('Something is tugging on the line!');
    P.fishing = null;
    const row = weighted(G.rng, m.fish.map(r => [r, r[3]]));
    await wildBattle([row[0], randInt(G.rng, row[1], row[2])], true);
  } else {
    P.fishing = null;
    await say(m.fish ? 'Nothing is biting...' : 'Nothing seems to live in this water.');
  }
}

// ---------------- input ----------------
const DIR_KEYS = ['up', 'down', 'left', 'right'];
export function worldKey(k) {
  if (G.mode !== 'world' || G.busy || !G.S) return;
  if (DIR_KEYS.includes(k)) {
    lastDir = k;
    if (!P.moving && P.dir !== k) { P.dir = k; G.S.dir = k; P.turnT = performance.now(); P.chain = false; }
    return;
  }
  if (P.moving) return;
  if (k === 'a') interact();
  else if (k === 'b') run(async () => { await worldMenu(); if (pendingFish) { pendingFish = false; await fish(); } });
}

function interact() {
  const S = G.S, m = map(), [dx, dy] = DIRS[P.dir], fx = P.x + dx, fy = P.y + dy;
  const n = npcAt(fx, fy);
  if (n) return run(() => story.talk(n));
  const ch = tileAt(m, fx, fy);
  if (ch === 'C') { const n2 = npcAt(fx + dx, fy + dy); if (n2) return run(() => story.talk(n2)); }
  const it = itemAt(fx, fy);
  if (it) return run(() => story.pickUp(it));
  if (ch === 'S' && m.signs && m.signs[`${fx},${fy}`]) return run(() => say(m.signs[`${fx},${fy}`]));
  if (ch === '@') return run(storageMenu);
  if (m.starterTable && fy === m.starterTable.y && m.starterTable.xs.includes(fx)) return run(() => story.starterTable(fx));
  if (ch === '~') {
    return run(async () => {
      if (itemCount('rod')) { if (await ask('The water looks deep. Cast a line?')) await fish(); }
      else await say('The water is too deep to wade into.');
    });
  }
  const flavour = { Q: 'Field notes and sketches of Wildlings, stacked to the ceiling.', $: 'Shelves packed with supplies for trainers.', H: 'A machine that restores Wildlings to full health.', Y: 'A potted plant. Someone waters it every day.' }[ch];
  if (flavour) run(() => say(flavour));
  void S;
}

// ---------------- update ----------------
export function updateWorld(dt) {
  const S = G.S;
  if (!S) return;
  updateNpcs(dt);
  if (P.moving) {
    P.prog += dt / P.dur;
    if (P.prog < 1) return;
    Object.assign(P, { prog: 0, moving: false, x: P.tx, y: P.ty, hop: false });
    S.x = P.x; S.y = P.y;
    P.alt ^= 1;
    P.chain = true;
    const cb = P.onDone;
    P.onDone = null;
    if (cb) cb();
  }
  if (G.busy || G.mode !== 'world' || P.moving) return;
  const d = lastDir && held[lastDir] ? lastDir : DIR_KEYS.find(k => held[k]);
  if (!d) { P.chain = false; return; }
  if (d !== P.dir) { P.dir = d; S.dir = d; P.turnT = performance.now(); P.chain = false; return; }
  if (P.chain || performance.now() - P.turnT > 110) tryStep(d);
}

// ---------------- drawing ----------------
function playerPx() {
  if (!P.moving) return { x: P.x * TILE, y: P.y * TILE, lift: 0 };
  return { x: lerp(P.fx, P.tx, P.prog) * TILE, y: lerp(P.fy, P.ty, P.prog) * TILE, lift: P.hop ? Math.sin(P.prog * Math.PI) * 14 : 0 };
}

function grassOver(c, x, y, snowy) {
  c.fillStyle = snowy ? '#5a9a8a' : '#3b9036';
  for (let i = 0; i < 4; i++) { const bx = x + 3 + i * 7; c.beginPath(); c.moveTo(bx, y + 32); c.lineTo(bx + 3, y + 21); c.lineTo(bx + 6, y + 32); c.fill(); }
}

function nightTint() {
  if (!G.S.settings.daynight) return null;
  const d = new Date(), h = d.getHours() + d.getMinutes() / 60;
  if (h >= 7 && h < 17.5) return null;
  if (h >= 17.5 && h < 19.5) return ['255,120,40', 0.16, false];
  if (h >= 5 && h < 7) return ['255,160,200', 0.13, false];
  return ['12,18,70', 0.5, true];
}

export function renderWorld(c, t) {
  const S = G.S, m = map();
  const dt = lastT ? Math.min(50, t - lastT) : 16;
  lastT = t;
  const { w, h } = mapSize(m), mw = w * TILE, mh = h * TILE;
  const pp = playerPx();
  const ox = Math.round(mw <= W ? -(W - mw) / 2 : clamp(pp.x + 16 - W / 2, 0, mw - W));
  const oy = Math.round(mh <= H ? -(H - mh) / 2 : clamp(pp.y + 16 - H / 2, 0, mh - H));
  c.fillStyle = '#000'; c.fillRect(0, 0, W, H);
  c.drawImage(layer.canvas, -ox, -oy);
  const x0 = Math.floor(ox / TILE), y0 = Math.floor(oy / TILE), x1 = Math.ceil((ox + W) / TILE), y1 = Math.ceil((oy + H) / TILE);
  for (const [x, y] of layer.anim) if (x >= x0 && x <= x1 && y >= y0 && y <= y1) drawTile(c, m, x, y, x * TILE - ox, y * TILE - oy, t);

  // starter orbs on the lab table
  if (m.starterTable) story.starterOrbs().forEach(x => drawOrb(c, x * TILE - ox + 16, m.starterTable.y * TILE - oy + 14, 7));
  // the healing machine at work
  if (healFx.n && S.map === 'heal') for (let i = 0; i < healFx.n; i++) drawOrb(c, (5 + (i % 2)) * TILE - ox + 10 + Math.floor(i / 2) * 6, TILE - oy + 12, 4, 0, Math.floor(t / 150) % 2 ? '#a8f0d4' : ORB_TINT);
  for (const it of m.items || []) if (!S.flags[it.id]) drawItemBall(c, it.x * TILE - ox, it.y * TILE - oy, t);

  const ents = [];
  for (const n of m.npcs || []) {
    if (!npcVisible(n, S.flags)) continue;
    const st = npcs.get(n);
    if (!st) continue;
    const nx = (st.moving ? lerp(st.x, st.tx, st.prog) : st.x) * TILE - ox, ny = (st.moving ? lerp(st.y, st.ty, st.prog) : st.y) * TILE - oy;
    ents.push({ y: ny, draw: () => {
      c.save(); c.globalAlpha = st.alpha;
      if (n.legend) {
        const glow = 0.3 + 0.2 * Math.sin(t / 300);
        c.fillStyle = `rgba(140,230,255,${glow})`; ell(c, nx + 16, ny + 18, 20, 18);
        drawCreature(c, n.legend[0], nx + 16, ny + 30, 13, { t });
      } else drawPerson(c, nx, ny, st.dir, n.look, st.moving && st.prog > 0.2 && st.prog < 0.8 ? 1 + st.alt : 0);
      c.restore();
      if (st.emote) drawEmote(c, nx, ny, st.emote);
    } });
  }
  const px = pp.x - ox, py = pp.y - oy;
  ents.push({ y: py, draw: () => {
    if (pp.lift) { c.fillStyle = 'rgba(0,0,0,.25)'; ell(c, px + 16, py + 29, 9, 3); }
    drawPerson(c, px, py - pp.lift, P.dir, PLAYER_LOOKS[S.look || 0], P.moving && P.prog > 0.2 && P.prog < 0.8 ? 1 + P.alt : 0);
    const under = tileAt(m, Math.round(pp.x / TILE), Math.round(pp.y / TILE));
    if ((under === ',' || under === '*') && !pp.lift) grassOver(c, px, py, under === '*');
    if (P.fishing) drawRod(c, px, py, P.dir, t, P.fishing.bite);
    if (P.emote) drawEmote(c, px, py, P.emote);
  } });
  ents.sort((a, b) => a.y - b.y).forEach(e => e.draw());
  drawFx(c, true, ox, oy);

  // weather
  for (const p of ambient) {
    if (p.kind === 'snow') {
      p.y += (18 + p.s * 16) * dt / 1000; p.x += Math.sin(t / 900 + p.ph) * 0.35;
      if (p.y > H) { p.y = -4; p.x = Math.random() * W; }
      c.fillStyle = 'rgba(255,255,255,.85)'; c.fillRect(p.x, p.y, p.s + 1, p.s + 1);
    } else if (p.kind === 'leaf') {
      p.y += 22 * dt / 1000; p.x += Math.sin(t / 700 + p.ph) * 0.7 + 0.15;
      if (p.y > H) { p.y = -6; p.x = Math.random() * W; }
      c.fillStyle = p.s > 2 ? '#c8a03a' : '#5a9a3a'; ell(c, p.x, p.y, 3, 1.6, t / 500 + p.ph);
    } else if (p.kind === 'ember') {
      p.y -= (10 + p.s * 8) * dt / 1000; p.x += Math.sin(t / 500 + p.ph) * 0.3;
      if (p.y < 0) { p.y = H; p.x = Math.random() * W; }
      c.fillStyle = `rgba(255,${140 + p.s * 30},60,${0.5 + 0.4 * Math.sin(t / 200 + p.ph)})`; c.fillRect(p.x, p.y, 2, 2);
    }
  }
  // light
  if (m.cave) {
    const g = c.createRadialGradient(px + 16, py + 16, 40, px + 16, py + 16, 230);
    g.addColorStop(0, 'rgba(10,5,0,0)'); g.addColorStop(1, 'rgba(10,5,0,.82)');
    c.fillStyle = g; c.fillRect(0, 0, W, H);
  } else if (m.outdoor) {
    const tint = nightTint();
    if (tint) {
      c.fillStyle = `rgba(${tint[0]},${tint[1]})`; c.fillRect(Math.max(0, -ox), Math.max(0, -oy), Math.min(W, mw), Math.min(H, mh));
      if (tint[2]) drawWindowGlow(c, m, ox, oy, x0, y0, x1, y1, 0.8);
    }
  }
  // map name
  if (G.banner) {
    const age = t - G.banner.t;
    if (age > 2600) G.banner = null;
    else {
      const slide = age < 300 ? age / 300 : age > 2300 ? (2600 - age) / 300 : 1;
      const y = -40 + 54 * slide;
      c.fillStyle = '#fffbe8'; rr(c, 12, y, 260, 36, 8); c.fill();
      c.lineWidth = 3; c.strokeStyle = '#333'; c.stroke();
      text(c, G.banner.text, 26, y + 23, { size: 11 });
    }
  }
}
