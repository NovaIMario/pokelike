// Input, the dialog box, menus and small async helpers. Menus are DOM lists laid over the canvas.
import { TYPE_COLORS } from './data/types.js';

export const $ = id => document.getElementById(id);
export const sleep = ms => new Promise(r => setTimeout(r, ms));
export const W = 640, H = 480;

// ---------------- input ----------------
// Logical keys: up down left right a b run. Everything waits on these, never on raw key codes.
export const held = {};
export const prefs = { textSpeed: 1, runToggle: false };
let waiters = [];
let typing = false, skipTyping = false;
let worldHandler = null, firstInput = null;
export const setWorldHandler = f => { worldHandler = f; };
export const onFirstInput = f => { firstInput = f; };

const KEYMAP = {
  ArrowUp: 'up', KeyW: 'up', ArrowDown: 'down', KeyS: 'down', ArrowLeft: 'left', KeyA: 'left', ArrowRight: 'right', KeyD: 'right',
  KeyZ: 'a', Enter: 'a', Space: 'a', KeyX: 'b', Escape: 'b', Backspace: 'b', ShiftLeft: 'run', ShiftRight: 'run',
};

export function press(k) {
  if (firstInput) { const f = firstInput; firstInput = null; f(); }
  held[k] = true;
  if (typing && (k === 'a' || k === 'b')) { skipTyping = true; return; }
  const w = waiters; waiters = [];
  w.forEach(f => f(k));
  if (worldHandler) worldHandler(k);
}
export function release(k) { held[k] = false; }
export const isRunning = () => !!held.run !== prefs.runToggle;

export function initInput() {
  addEventListener('keydown', e => {
    const k = KEYMAP[e.code];
    if (!k) return;
    e.preventDefault();
    if (!e.repeat) press(k); else held[k] = true;
  });
  addEventListener('keyup', e => { const k = KEYMAP[e.code]; if (k) release(k); });
  addEventListener('blur', () => Object.keys(held).forEach(k => { held[k] = false; }));
  document.querySelectorAll('.pb').forEach(b => {
    const k = b.dataset.k;
    if (k === 'run') {
      b.addEventListener('pointerdown', e => {
        e.preventDefault();
        if (firstInput) { const f = firstInput; firstInput = null; f(); }
        prefs.runToggle = !prefs.runToggle;
        b.classList.toggle('on', prefs.runToggle);
      });
      return;
    }
    b.addEventListener('pointerdown', e => { e.preventDefault(); b.setPointerCapture?.(e.pointerId); press(k); });
    ['pointerup', 'pointercancel', 'lostpointercapture'].forEach(ev => b.addEventListener(ev, () => release(k)));
  });
  // tapping the dialog box advances it, like pressing A
  $('dialog').addEventListener('pointerdown', e => { e.preventDefault(); press('a'); release('a'); });
}

export const nextKey = () => new Promise(r => waiters.push(r));
export async function waitFor(list) { for (;;) { const k = await nextKey(); if (list.includes(k)) return k; } }

// ---------------- scaling ----------------
export function fit() {
  const touch = matchMedia('(pointer: coarse)').matches;
  const k = Math.min((innerWidth - 16) / W, (innerHeight - (touch ? 230 : 70)) / H, 2.2);
  $('wrap').style.width = W * k + 'px';
  $('wrap').style.height = H * k + 'px';
  $('stage').style.transform = `scale(${k})`;
}

// ---------------- tweens ----------------
export function tween(ms, f, ease = p => p) {
  return new Promise(res => {
    const t0 = performance.now();
    const step = now => {
      const p = Math.min(1, (now - t0) / ms);
      f(ease(p));
      if (p < 1) requestAnimationFrame(step); else res();
    };
    requestAnimationFrame(step);
  });
}
export const easeOut = p => 1 - (1 - p) * (1 - p);
export const easeIn = p => p * p;
export function until(cond) { return new Promise(res => { const ch = () => (cond() ? res() : requestAnimationFrame(ch)); ch(); }); }

// ---------------- dialog ----------------
let dlg, dtext, darrow, menuEl;
export function initDialog() { dlg = $('dialog'); dtext = $('dtext'); darrow = $('darrow'); menuEl = $('menu'); }

/** Type out a message and wait for A or B. auto: wait a moment instead (still skippable). */
export async function say(text, o = {}) {
  dlg.classList.add('show');
  darrow.style.visibility = 'hidden';
  const per = [1, 2, 100][prefs.textSpeed] ?? 2;
  typing = true; skipTyping = false;
  for (let i = 0; i <= text.length && !skipTyping; i += per) {
    dtext.textContent = text.slice(0, i);
    await sleep(16);
  }
  typing = false;
  dtext.textContent = text;
  if (o.wait === false) return;
  if (o.auto) { await Promise.race([sleep(o.auto === true ? 900 : o.auto), waitFor(['a', 'b'])]); return; }
  darrow.style.visibility = 'visible';
  await waitFor(['a', 'b']);
  if (o.sfx) o.sfx();
}
/** Show text without waiting (used while a menu is open). */
export function prompt(text) { dlg.classList.add('show'); darrow.style.visibility = 'hidden'; dtext.textContent = text; }
export function hideDlg() { dlg.classList.remove('show'); }
export const dialogOpen = () => dlg.classList.contains('show');

// ---------------- menus ----------------
let menuSfx = () => {};
export const setMenuSfx = f => { menuSfx = f; };

/**
 * A list menu. opts: strings or { label (html), sub, disabled }.
 * o: cancel, cols, title, at ('br' bottom-right, 'bl', 'tr', 'tl', 'right', 'left', 'mid', 'full'), width, start, onSel, maxH
 * Resolves to the chosen index, or -1 when cancelled.
 */
export async function choose(opts, o = {}) {
  const { cancel = true, cols = 1, title = '', at = 'br', width = null, onSel = null, maxH = null } = o;
  opts = opts.map(x => (typeof x === 'string' ? { label: x } : x));
  let sel = Math.min(o.start || 0, opts.length - 1), result = null;
  menuEl.innerHTML = '';
  menuEl.className = 'show at-' + at + (cols > 1 ? ' cols' : '');
  menuEl.style.gridTemplateColumns = cols > 1 ? `repeat(${cols}, 1fr)` : '';
  menuEl.style.width = width ? width + 'px' : '';
  menuEl.style.maxHeight = maxH ? maxH + 'px' : '';
  if (title) { const t = document.createElement('div'); t.className = 'mtitle'; t.innerHTML = title; menuEl.appendChild(t); }
  const els = opts.map((op, i) => {
    const d = document.createElement('div');
    d.className = 'opt' + (op.disabled ? ' dis' : '');
    d.innerHTML = op.label + (op.sub ? `<small>${op.sub}</small>` : '');
    d.onmouseenter = () => { if (sel !== i) { sel = i; upd(); } };
    d.onclick = () => { if (result === null) { result = i; press('__click'); } };
    menuEl.appendChild(d);
    return d;
  });
  const upd = () => {
    els.forEach((e, i) => e.classList.toggle('sel', i === sel));
    els[sel]?.scrollIntoView({ block: 'nearest' });
    if (onSel) onSel(sel);
  };
  upd();
  while (result === null) {
    const k = await nextKey();
    if (result !== null) break;
    const n = opts.length, before = sel;
    if (k === 'up') sel = (sel - cols + n) % n;
    else if (k === 'down') sel = (sel + cols) % n;
    else if (k === 'left' && cols > 1) sel = (sel - 1 + n) % n;
    else if (k === 'right' && cols > 1) sel = (sel + 1) % n;
    else if (k === 'a') result = sel;
    else if (k === 'b' && cancel) result = -1;
    if (sel !== before) { menuSfx('move'); upd(); }
  }
  menuSfx(result === -1 ? 'back' : 'ok');
  menuEl.className = ''; menuEl.innerHTML = '';
  return result;
}

/** A yes/no question. Resolves true for yes. */
export async function ask(text, yes = 'Yes', no = 'No') {
  await say(text, { wait: false });
  const c = await choose([yes, no], { at: 'mid-right' });
  return c === 0;
}

/** Pick a number between 1 and max with up/down (±1) and left/right (±10). */
export async function pickNumber(max, label = n => 'x' + n, title = 'How many?') {
  let n = 1;
  menuEl.className = 'show at-mid-right';
  menuEl.style.gridTemplateColumns = ''; menuEl.style.width = '230px'; menuEl.style.maxHeight = '';
  const draw = () => { menuEl.innerHTML = `<div class="mtitle">${title}</div><div class="opt sel num">◀ ${label(n)} ▶</div>`; };
  draw();
  for (;;) {
    const k = await nextKey();
    if (k === 'up') n = n >= max ? 1 : n + 1;
    else if (k === 'down') n = n <= 1 ? max : n - 1;
    else if (k === 'right') n = Math.min(max, n + 10);
    else if (k === 'left') n = Math.max(1, n - 10);
    else if (k === 'a' || k === '__click') { menuSfx('ok'); break; }
    else if (k === 'b') { n = 0; menuSfx('back'); break; }
    menuSfx('move');
    draw();
  }
  menuEl.className = ''; menuEl.innerHTML = '';
  return n;
}

export const typeTag = t => `<span class="tag" style="background:${TYPE_COLORS[t]}">${t.toUpperCase()}</span>`;
export const hpBar = (hp, max, w = 60) => {
  const f = Math.max(0, hp / max);
  const col = f > 0.5 ? '#3cc75a' : f > 0.2 ? '#f2c12e' : '#e84a3a';
  return `<span class="hpb" style="width:${w}px"><i style="width:${Math.round(f * 100)}%;background:${col}"></i></span>`;
};
export const esc = s => String(s).replace(/[&<>]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;' }[c]));
