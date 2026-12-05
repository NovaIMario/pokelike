// Boot: input, the game loop and the top-level renderer.
import { initInput, initDialog, fit, setWorldHandler, onFirstInput, setMenuSfx, W, H } from './ui.js';
import { initAudio, sfx } from './audio.js';
import { G, run, addItem, addMon, healParty } from './game/state.js';
import { updateWorld, renderWorld, worldKey, goTo, P, npcAt, itemAt, map as curMap } from './game/world.js';
import { DIRS, tileAt, walkable, inBounds } from './core/world.js';
import { renderBattle } from './game/battle.js';
import { renderTitle, renderIntro, renderEvolve, renderHof, titleScreen } from './game/scenes.js';
import { updateFx } from './render/fx.js';
import { text, rr } from './render/gfx.js';
import { makeMon } from './core/mon.js';
import { seeded } from './core/rng.js';
import { saveGame } from './save.js';

const cvs = document.getElementById('game');
const c = cvs.getContext('2d');

initDialog();
initInput();
fit();
addEventListener('resize', fit);
onFirstInput(initAudio);
setMenuSfx(k => sfx(k));
setWorldHandler(worldKey);

function drawOverlays(t) {
  if (G.screen) G.screen.draw(c, t);
  if (G.blinds) {
    c.fillStyle = '#000';
    for (let i = 0; i < 8; i++) {
      const band = H / 8, h = band * G.blinds;
      c.fillRect(0, i * band + (i % 2 ? band - h : 0), W, h);
    }
  }
  if (G.fade.a > 0) { c.globalAlpha = Math.min(1, G.fade.a); c.fillStyle = G.fade.c; c.fillRect(0, 0, W, H); c.globalAlpha = 1; }
  if (G.sailing) {
    const p = Math.min(1, (t - G.sailing) / 1400);
    c.strokeStyle = 'rgba(160,210,255,.6)'; c.lineWidth = 2;
    for (let i = 0; i < 9; i++) { const y = 220 + i * 26; c.beginPath(); for (let x = 0; x <= W; x += 16) c.lineTo(x, y + Math.sin(x / 40 + t / 300 + i) * 4); c.stroke(); }
    const bx = -80 + p * (W + 160), by = 250 + Math.sin(t / 250) * 4;
    c.fillStyle = '#8a5a2a'; c.beginPath(); c.moveTo(bx - 50, by); c.lineTo(bx + 50, by); c.lineTo(bx + 36, by + 22); c.lineTo(bx - 36, by + 22); c.fill();
    c.fillStyle = '#f4f4f4'; c.beginPath(); c.moveTo(bx, by - 70); c.lineTo(bx + 40, by - 6); c.lineTo(bx, by - 6); c.fill();
    c.fillStyle = '#6a4a2a'; c.fillRect(bx - 2, by - 72, 4, 72);
  }
  if (G.toast) {
    const age = t - G.toast.t;
    if (age > 1800) G.toast = null;
    else {
      c.globalAlpha = Math.min(1, (1800 - age) / 300);
      c.fillStyle = 'rgba(20,20,40,.8)'; rr(c, 12, H - 40, 170, 28, 8); c.fill();
      text(c, G.toast.text, 24, H - 21, { size: 8, color: '#fff' });
      c.globalAlpha = 1;
    }
  }
}

let last = performance.now();
function frame(now) {
  const dt = Math.min(50, now - last);
  last = now;
  if (G.S && (G.mode === 'world' || G.mode === 'battle')) G.S.playMs += dt;
  if (G.mode === 'world') updateWorld(dt);
  updateFx(dt);
  c.save();
  if (G.mode === 'title') renderTitle(c, now);
  else if (G.mode === 'intro') renderIntro(c, now);
  else if (G.mode === 'world') renderWorld(c, now);
  else if (G.mode === 'battle') renderBattle(c, now);
  else if (G.mode === 'evolve') renderEvolve(c, now);
  else if (G.mode === 'hof') renderHof(c, now);
  c.restore();
  drawOverlays(now);
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);

// ?seed=N makes battles and encounters repeatable; ?debug exposes helpers for testing.
const qs = new URLSearchParams(location.search);
if (qs.has('seed')) G.rng = seeded(+qs.get('seed') || 1);
if (qs.has('debug')) {
  G.debug = true;
  window.WT = {
    G,
    P,
    warp: (map, x, y, dir = 'down') => run(() => goTo(map, x, y, dir)),
    give: (id, n = 1) => addItem(id, n),
    mon: (sp, lv) => addMon(makeMon(sp, lv, G.rng)),
    heal: healParty,
    flag: (...ids) => ids.forEach(id => { G.S.flags[id] = true; }),
    party: (...specs) => { G.S.party = specs.map(([sp, lv]) => makeMon(sp, lv, G.rng, { genes: 12 })); },
    noWild: (on = true) => { G.noWild = on; },
    save: () => saveGame(localStorage, G.S),
    mapRows: () => curMap().rows,
    // first step of a shortest walk to (tx, ty) around people and items, or null (used by the browser tests)
    nextDir: (tx, ty) => {
      const m = curMap(), key = (x, y) => x + ',' + y;
      const prev = new Map([[key(P.x, P.y), null]]), q = [[P.x, P.y]];
      while (q.length) {
        const [x, y] = q.shift();
        if (x === tx && y === ty) {
          let k = key(x, y), d = null;
          while (prev.get(k)) { const [px, py, dd] = prev.get(k); d = dd; k = key(px, py); }
          return d;
        }
        for (const [d, [dx, dy]] of Object.entries(DIRS)) {
          let nx = x + dx, ny = y + dy;
          if (!inBounds(m, nx, ny)) continue;
          if (tileAt(m, nx, ny) === 'L') { if (d !== 'down') continue; ny += 1; }
          const k = key(nx, ny), ch = tileAt(m, nx, ny), goal = nx === tx && ny === ty;
          if (prev.has(k) || (!goal && (ch === 'D' || ch === 'M'))) continue;
          if (!walkable(ch) || npcAt(nx, ny) || itemAt(nx, ny)) continue;
          prev.set(k, [x, y, d]);
          q.push([nx, ny]);
        }
      }
      return null;
    },
  };
}

run(titleScreen);
