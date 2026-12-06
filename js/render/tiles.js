// Map tiles. Static tiles are drawn once per map into an offscreen layer; water, tall grass and
// blinking machines are drawn every frame on top.
import { TILE, hash, ell, rr, shade } from './gfx.js';
import { tileAt } from '../core/world.js';

const T = TILE;
export const ANIMATED = new Set(['~', ',', '*', '@', 'H']);
const GROUND = new Set(['g', 'f', '.', ',', '*', 's', 'm', 'n', 'v', 'k', 'I', 'J', 'A']);
const ROOFS = {
  R: ['#d9534f', '#b83d3a'], B: ['#4a7bd0', '#355fa8'], G: ['#4aa05a', '#357a42'],
  O: ['#e88a3a', '#c06a24'], U: ['#8a5ac8', '#6a42a0'],
};

/** The ground an object tile (tree, rock, sign...) stands on, taken from its neighbours. */
function under(m, x, y) {
  for (const [dx, dy] of [[0, 1], [-1, 0], [1, 0], [0, -1]]) {
    const ch = tileAt(m, x + dx, y + dy);
    if (ch === ',' || ch === 'f') return 'g';
    if (ch === '*') return 'n';
    if (ch && GROUND.has(ch)) return ch;
  }
  return m.base;
}

// ---------------- ground ----------------
function ground(c, ch, px, py, x, y, m) {
  const h = hash(x + 1, y + 1);
  switch (ch) {
    case 'g': case ',': case 'f': {
      const dark = !!m.forest;
      c.fillStyle = dark ? ((h & 1) ? '#62b049' : '#5daa45') : ((h & 1) ? '#7ec850' : '#79c34b');
      c.fillRect(px, py, T, T);
      if (h % 4 === 0) {
        c.fillStyle = dark ? '#488d35' : '#5fa83a';
        const ox = px + 6 + (h >> 5) % 16, oy = py + 8 + (h >> 9) % 14;
        c.fillRect(ox, oy, 2, 4); c.fillRect(ox + 4, oy - 1, 2, 5);
      }
      break;
    }
    case 's': {
      c.fillStyle = '#f0dca0'; c.fillRect(px, py, T, T);
      c.fillStyle = '#e2c888';
      for (let i = 0; i < 3; i++) c.fillRect(px + ((h >> (i * 5)) % 28) + 2, py + ((h >> (i * 4 + 2)) % 28) + 2, 2, 2);
      if (h % 9 === 0) { c.fillStyle = '#fff4e0'; ell(c, px + 10 + (h % 12), py + 12 + (h >> 4) % 10, 3, 2); }
      break;
    }
    case 'm': {
      c.fillStyle = '#d6c194'; c.fillRect(px, py, T, T);
      c.fillStyle = '#c4ad7e';
      if (h % 3 === 0) c.fillRect(px + (h % 20) + 4, py + ((h >> 4) % 20) + 4, 3, 3);
      if (h % 5 === 1) c.fillRect(px + ((h >> 3) % 22) + 3, py + ((h >> 6) % 22) + 3, 2, 2);
      break;
    }
    case 'n': {
      c.fillStyle = (h & 1) ? '#eef4fa' : '#eaf1f8'; c.fillRect(px, py, T, T);
      c.fillStyle = '#d4e0ee';
      if (h % 3 === 0) { c.fillRect(px + (h % 22) + 4, py + ((h >> 4) % 22) + 4, 4, 2); }
      if (h % 7 === 2) { c.fillStyle = '#ffffff'; c.fillRect(px + ((h >> 3) % 24) + 3, py + ((h >> 7) % 24) + 3, 2, 2); }
      break;
    }
    case 'v': {
      c.fillStyle = (h & 1) ? '#6e5c48' : '#6a5844'; c.fillRect(px, py, T, T);
      c.fillStyle = '#5a4a38';
      if (h % 3 === 0) ell(c, px + 6 + (h % 20), py + 8 + ((h >> 4) % 16), 3, 2);
      c.fillStyle = '#84705a';
      if (h % 4 === 1) c.fillRect(px + ((h >> 3) % 24) + 3, py + ((h >> 6) % 24) + 3, 3, 2);
      break;
    }
    case '.': {
      const col = m.base === 'm' ? ['#c9b27f', '#b89f6c'] : m.base === 'v' ? ['#7a6852', '#6a5844'] : ['#e5cc92', '#d4b878'];
      c.fillStyle = col[0]; c.fillRect(px, py, T, T);
      c.fillStyle = col[1];
      if (h % 3 === 0) c.fillRect(px + (h % 24) + 3, py + ((h >> 5) % 24) + 3, 3, 2);
      if (h % 4 === 1) c.fillRect(px + ((h >> 2) % 24) + 3, py + ((h >> 7) % 24) + 3, 2, 2);
      break;
    }
    case 'k': {
      c.fillStyle = '#4a3a6a'; c.fillRect(px, py, T, T);
      if ((x + y) % 2 === 0) { c.fillStyle = '#56457a'; c.fillRect(px, py, T, T); }
      const runner = tileAt(m, x - 1, y) !== 'k' || tileAt(m, x + 1, y) !== 'k' ? false : (x === Math.floor(m.rows[0].length / 2) || x === Math.floor(m.rows[0].length / 2) - 1);
      if (runner) { c.fillStyle = '#b02a3a'; c.fillRect(px, py, T, T); c.fillStyle = '#e8c04a'; c.fillRect(px + (x % 2 ? T - 3 : 0), py, 3, T); }
      break;
    }
    case 'I': {
      c.fillStyle = '#c89a62'; c.fillRect(px, py, T, T);
      c.fillStyle = '#b4864f';
      for (let i = 0; i < 4; i++) c.fillRect(px, py + i * 8 + 7, T, 1);
      c.fillRect(px + ((y * 13) % 24) + 4, py, 1, 8); c.fillRect(px + ((y * 7 + 11) % 24) + 4, py + 16, 1, 8);
      break;
    }
    case 'J': {
      c.fillStyle = (x + y) % 2 ? '#eef2f6' : '#e2eaf2'; c.fillRect(px, py, T, T);
      c.fillStyle = '#d0dae6'; c.fillRect(px, py + T - 1, T, 1); c.fillRect(px + T - 1, py, 1, T);
      break;
    }
    case 'A': {
      c.fillStyle = '#c2baa8'; c.fillRect(px, py, T, T);
      c.fillStyle = (x + y) % 2 ? '#cbc3b1' : '#b8b09e'; c.fillRect(px + 2, py + 2, 12, 12); c.fillRect(px + 18, py + 18, 12, 12);
      c.fillStyle = '#a8a090'; c.fillRect(px, py + 15, T, 2); c.fillRect(px + 15, py, 2, T);
      break;
    }
    default: c.fillStyle = '#000'; c.fillRect(px, py, T, T);
  }
}

// ---------------- the rest ----------------
function wallFace(c, px, py, base) {
  const [a, b, d] = base === 'J' ? ['#dce8f2', '#c8d8e6', '#8aa0b8'] : base === 'A' ? ['#b0a898', '#9c9484', '#6a6458'] : ['#efdcb8', '#e2cca4', '#9a7a52'];
  c.fillStyle = a; c.fillRect(px, py, T, T);
  c.fillStyle = b; for (let i = 0; i < 4; i++) c.fillRect(px + i * 8 + 3, py, 2, T - 6);
  c.fillStyle = d; c.fillRect(px, py + T - 6, T, 6);
}

function tree(c, px, py, style) {
  c.fillStyle = 'rgba(0,0,0,.18)'; ell(c, px + 16, py + 28, 12, 4);
  if (style === 'pine') {
    c.fillStyle = '#6b4423'; c.fillRect(px + 14, py + 22, 4, 7);
    for (const [y0, w] of [[20, 13], [13, 10], [6, 7]]) {
      c.fillStyle = '#2f6a4a'; c.beginPath(); c.moveTo(px + 16 - w, py + y0 + 4); c.lineTo(px + 16, py + y0 - 9); c.lineTo(px + 16 + w, py + y0 + 4); c.fill();
      c.fillStyle = '#f4f8ff'; c.beginPath(); c.moveTo(px + 16 - w * 0.5, py + y0 - 3); c.lineTo(px + 16, py + y0 - 9); c.lineTo(px + 16 + w * 0.5, py + y0 - 3); c.fill();
    }
  } else if (style === 'palm') {
    c.strokeStyle = '#8a6a3a'; c.lineWidth = 4; c.beginPath(); c.moveTo(px + 14, py + 29); c.quadraticCurveTo(px + 20, py + 18, px + 16, py + 8); c.stroke();
    c.fillStyle = '#3a9a4a';
    for (const a of [-2.6, -1.9, -1.2, -0.5, 0.2]) { c.save(); c.translate(px + 16, py + 8); c.rotate(a); c.beginPath(); c.ellipse(9, 0, 10, 3.5, 0, 0, Math.PI * 2); c.fill(); c.restore(); }
    c.fillStyle = '#7a4a2a'; ell(c, px + 14, py + 11, 2.5, 2.5); ell(c, px + 18, py + 11, 2.5, 2.5);
  } else {
    const dark = style === 'forest';
    c.fillStyle = '#6b4423'; c.fillRect(px + 13, py + 18, 6, 10);
    c.fillStyle = dark ? '#1f5a2a' : '#2d6a2e'; ell(c, px + 16, py + 13, 14, 13);
    c.fillStyle = dark ? '#2e7a35' : '#3f8f3a'; ell(c, px + 13, py + 10, 9, 8);
    c.fillStyle = dark ? '#3f9040' : '#5aad4c'; ell(c, px + 11, py + 7, 4, 3);
  }
}

function water(c, m, x, y, px, py, t) {
  c.fillStyle = '#3b8fd9'; c.fillRect(px, py, T, T);
  c.fillStyle = '#4a9be2';
  if ((x + y) % 2) c.fillRect(px, py, T, T);
  c.strokeStyle = '#8cc8f6'; c.lineWidth = 2;
  for (let i = 0; i < 2; i++) {
    const wy = py + 9 + i * 14, off = Math.sin(t / 600 + x * 1.3 + y + i * 2) * 4;
    c.beginPath(); c.moveTo(px + 5 + off + i * 6, wy); c.quadraticCurveTo(px + 10 + off + i * 6, wy - 4, px + 15 + off + i * 6, wy); c.stroke();
  }
  const edge = (dx, dy) => {
    const ch = tileAt(m, x + dx, y + dy);
    if (ch == null || ch === '~' || ch === '=') return null;
    return ch === 's' ? '#ecd9a0' : ch === 'g' || ch === ',' || ch === 'f' ? '#5aa040' : ch === 'T' ? '#5aa040' : '#cfc6b4';
  };
  const foam = Math.sin(t / 400 + x + y) > 0 ? '#d8f0ff' : '#b8e0ff';
  for (const [dx, dy, rx, ry, rw, rh] of [[0, -1, 0, 0, T, 4], [0, 1, 0, T - 4, T, 4], [-1, 0, 0, 0, 4, T], [1, 0, T - 4, 0, 4, T]]) {
    const col = edge(dx, dy);
    if (!col) continue;
    c.fillStyle = col; c.fillRect(px + rx, py + ry, rw, rh);
    c.fillStyle = foam;
    if (dy) c.fillRect(px + rx, py + ry + (dy < 0 ? 4 : -2), rw, 2); else c.fillRect(px + rx + (dx < 0 ? 4 : -2), py + ry, 2, rh);
  }
}

function tallGrass(c, px, py, x, y, t, snowy, m) {
  c.fillStyle = snowy ? '#dce8f0' : m.forest ? '#3f9a36' : '#4fa63e'; c.fillRect(px, py, T, T);
  const sway = Math.sin(t / 500 + x * 0.7 + y) * 1.5;
  for (let r = 0; r < 2; r++) for (let i = 0; i < 4; i++) {
    const bx = px + 2 + i * 8 + (r ? 4 : 0), by = py + 14 + r * 14;
    c.fillStyle = snowy ? (r ? '#4a8a7a' : '#5a9a8a') : r ? '#2f7d2c' : '#3b9036';
    c.beginPath(); c.moveTo(bx, by); c.lineTo(bx + 3 + sway, by - 13); c.lineTo(bx + 6, by); c.fill();
    if (snowy) { c.fillStyle = '#ffffff'; c.fillRect(bx + 2 + sway, by - 13, 3, 3); }
  }
}

/** Draw one tile. static = false draws only the animated part (for tiles in ANIMATED). */
export function drawTile(c, m, x, y, px, py, t = 0) {
  const ch = m.rows[y][x], h = hash(x + 1, y + 1);
  switch (ch) {
    case 'g': case 's': case 'm': case 'n': case 'v': case '.': case 'k': case 'I': case 'J': case 'A':
      ground(c, ch, px, py, x, y, m); break;
    case 'f': {
      ground(c, 'g', px, py, x, y, m);
      const cols = ['#ff6b8a', '#fff06b', '#ffffff', '#c58bff'];
      for (let i = 0; i < 3; i++) {
        const fx = px + 6 + ((h >> (i * 4)) % 20), fy = py + 6 + ((h >> (i * 5 + 2)) % 20);
        c.fillStyle = cols[(h >> i) % 4]; c.fillRect(fx - 2, fy, 6, 2); c.fillRect(fx, fy - 2, 2, 6);
        c.fillStyle = '#f5b921'; c.fillRect(fx, fy, 2, 2);
      }
      break;
    }
    case ',': tallGrass(c, px, py, x, y, t, false, m); break;
    case '*': tallGrass(c, px, py, x, y, t, true, m); break;
    case '~': water(c, m, x, y, px, py, t); break;
    case '=': {
      const wet = [[0, 1], [0, -1], [1, 0], [-1, 0]].some(([dx, dy]) => tileAt(m, x + dx, y + dy) === '~');
      if (wet) { c.fillStyle = '#3b8fd9'; c.fillRect(px, py, T, T); } else ground(c, 's', px, py, x, y, m);
      const vert = tileAt(m, x, y - 1) === '=' || tileAt(m, x, y + 1) === '=';
      c.fillStyle = '#b8874e'; c.fillRect(px + 2, py, T - 4, T);
      c.fillStyle = '#9a6e3a';
      if (vert) for (let i = 0; i < 4; i++) c.fillRect(px + 2, py + i * 8 + 7, T - 4, 1);
      else for (let i = 0; i < 4; i++) c.fillRect(px + i * 8 + 5, py, 1, T);
      c.fillStyle = '#6e4a24'; c.fillRect(px + 2, py, 2, T); c.fillRect(px + T - 4, py, 2, T);
      break;
    }
    case 'M': {
      ground(c, m.base, px, py, x, y, m);
      c.fillStyle = '#b03a3a'; rr(c, px + 2, py + 6, T - 4, T - 10, 3); c.fill();
      c.fillStyle = '#d85a4a'; rr(c, px + 5, py + 9, T - 10, T - 16, 2); c.fill();
      break;
    }
    case 'L': {
      const u = under(m, x, y) === 'm' ? 'm' : 'g';
      ground(c, u, px, py, x, y, m);
      c.fillStyle = u === 'm' ? '#a8905e' : '#4f9a36'; c.fillRect(px, py + 18, T, 10);
      c.fillStyle = u === 'm' ? '#8a7448' : '#3a7a28'; c.fillRect(px, py + 26, T, 4);
      c.fillStyle = u === 'm' ? '#e6d4a8' : '#a6e07a'; c.fillRect(px, py + 17, T, 2);
      break;
    }
    case 'T': {
      const u = under(m, x, y);
      ground(c, u, px, py, x, y, m);
      tree(c, px, py, m.trees || (u === 'n' || m.base === 'm' ? 'pine' : u === 's' ? 'palm' : m.forest ? 'forest' : 'round'));
      break;
    }
    case 'r': {
      const u = under(m, x, y);
      ground(c, u, px, py, x, y, m);
      const cave = u === 'v';
      c.fillStyle = 'rgba(0,0,0,.2)'; ell(c, px + 16, py + 27, 13, 4);
      c.fillStyle = cave ? '#7a6a5a' : '#8a8a8a'; ell(c, px + 16, py + 18, 13, 11);
      c.fillStyle = cave ? '#94826e' : '#a9a9a9'; ell(c, px + 13, py + 15, 7, 5);
      c.fillStyle = cave ? '#5a4c3e' : '#6e6e6e'; c.fillRect(px + 18, py + 20, 6, 2);
      if (u === 'n') { c.fillStyle = '#ffffff'; ell(c, px + 15, py + 9, 9, 3); }
      break;
    }
    case 'S': {
      ground(c, under(m, x, y), px, py, x, y, m);
      c.fillStyle = '#6b4423'; c.fillRect(px + 14, py + 18, 4, 12);
      c.fillStyle = '#a0703c'; rr(c, px + 4, py + 6, 24, 14, 2); c.fill();
      c.fillStyle = '#7a5228'; c.fillRect(px + 8, py + 10, 16, 2); c.fillRect(px + 8, py + 14, 12, 2);
      break;
    }
    case 'R': case 'B': case 'G': case 'O': case 'U': {
      const [c1, c2] = ROOFS[ch];
      c.fillStyle = c1; c.fillRect(px, py, T, T);
      c.fillStyle = c2;
      for (let i = 0; i < 4; i++) {
        c.fillRect(px, py + i * 8 + 6, T, 2);
        for (let k = 0; k < 3; k++) c.fillRect(px + ((k * 11 + i * 5) % 30), py + i * 8, 2, 6);
      }
      if (tileAt(m, x, y - 1) !== ch) { c.fillStyle = shade(c1, 45); c.fillRect(px, py, T, 4); }
      if (tileAt(m, x - 1, y) !== ch) { c.fillStyle = shade(c1, 25); c.fillRect(px, py, 3, T); }
      if (tileAt(m, x + 1, y) !== ch) { c.fillStyle = shade(c1, -40); c.fillRect(px + T - 3, py, 3, T); }
      if (tileAt(m, x, y + 1) !== ch) { c.fillStyle = shade(c1, -55); c.fillRect(px, py + T - 4, T, 4); }
      break;
    }
    case '#': case 'w': case 'D': {
      c.fillStyle = '#f2e6d0'; c.fillRect(px, py, T, T);
      c.fillStyle = '#e2d4b8'; c.fillRect(px, py + 10, T, 1); c.fillRect(px, py + 20, T, 1);
      c.fillStyle = '#d8c9ab'; c.fillRect(px, py + 26, T, 6); c.fillRect(px, py, T, 3);
      if (ch === 'w') { c.fillStyle = '#5a4a3a'; c.fillRect(px + 7, py + 7, 18, 14); c.fillStyle = '#9fd4ff'; c.fillRect(px + 9, py + 9, 14, 10); c.fillStyle = '#d4ecff'; c.fillRect(px + 9, py + 9, 5, 4); c.fillStyle = '#5a4a3a'; c.fillRect(px + 15, py + 9, 2, 10); }
      if (ch === 'D') {
        c.fillStyle = '#7a4a2a'; c.fillRect(px + 7, py + 6, 18, 26);
        c.fillStyle = '#5c3519'; c.fillRect(px + 9, py + 8, 14, 24);
        c.fillStyle = '#6e4224'; c.fillRect(px + 11, py + 10, 10, 8); c.fillRect(px + 11, py + 20, 10, 9);
        c.fillStyle = '#f5c542'; c.fillRect(px + 19, py + 19, 3, 3);
      }
      break;
    }
    case 'c': {
      c.fillStyle = '#9a7a52'; c.fillRect(px, py, T, T);
      c.fillStyle = '#7d6040'; c.fillRect(px, py + 10 + (h % 6), T, 2); c.fillRect(px + (h % 20), py, 2, 10);
      c.fillStyle = '#b0916a'; c.fillRect(px + 4 + (h >> 4) % 16, py + 20, 8, 3);
      if (tileAt(m, x, y - 1) !== 'c' && tileAt(m, x, y - 1) != null) { c.fillStyle = '#c4a47a'; c.fillRect(px, py, T, 3); }
      if (tileAt(m, x, y + 1) !== 'c' && tileAt(m, x, y + 1) != null) { c.fillStyle = '#6a5034'; c.fillRect(px, py + 26, T, 6); }
      break;
    }
    case 'V': {
      c.fillStyle = '#3a3028'; c.fillRect(px, py, T, T);
      c.fillStyle = '#463a30'; ell(c, px + 8 + (h % 14), py + 8 + ((h >> 4) % 12), 6, 4);
      c.fillStyle = '#2c241e'; c.fillRect(px + (h % 24), py + 18, 6, 2);
      const below = tileAt(m, x, y + 1);
      if (below && below !== 'V') {
        c.fillStyle = '#5a4a3a'; c.fillRect(px, py + 18, T, 14);
        c.fillStyle = '#6a5848'; c.fillRect(px, py + 18, T, 3);
        c.fillStyle = '#4a3c2e'; c.fillRect(px + (h % 20) + 4, py + 23, 2, 9); c.fillRect(px + ((h >> 5) % 20) + 4, py + 25, 2, 7);
      }
      break;
    }
    case 'h': {
      ground(c, m.base, px, py, x, y, m);
      c.fillStyle = '#2f7a35'; rr(c, px + 1, py + 2, T - 2, T - 4, 6); c.fill();
      c.fillStyle = '#3f9a45'; rr(c, px + 3, py + 3, T - 6, T - 12, 5); c.fill();
      c.fillStyle = '#5aba58'; ell(c, px + 10, py + 9, 4, 2.5); ell(c, px + 22, py + 12, 3, 2);
      break;
    }
    case 'x': {
      c.fillStyle = '#2a2240'; c.fillRect(px, py, T, T);
      c.fillStyle = '#382e55'; c.fillRect(px + 1, py + 1, 14, 14); c.fillRect(px + 17, py + 17, 14, 14);
      c.fillStyle = '#30284a'; c.fillRect(px + 17, py + 1, 14, 14); c.fillRect(px + 1, py + 17, 14, 14);
      const b = tileAt(m, x, y + 1);
      if (b && b !== 'x' && b !== 'p') { c.fillStyle = '#e8c04a'; c.fillRect(px, py + 29, T, 3); }
      break;
    }
    case 'p': {
      ground(c, 'k', px, py, x, y, m);
      c.fillStyle = 'rgba(0,0,0,.25)'; ell(c, px + 16, py + 29, 12, 3);
      c.fillStyle = '#d8d0e8'; c.fillRect(px + 8, py + 2, 16, 27);
      c.fillStyle = '#b8aed0'; c.fillRect(px + 18, py + 2, 4, 27);
      c.fillStyle = '#e8c04a'; c.fillRect(px + 5, py, 22, 4); c.fillRect(px + 5, py + 27, 22, 4);
      break;
    }
    case 'W': {
      const below = tileAt(m, x, y + 1);
      if (below && below !== 'W') wallFace(c, px, py, m.base);
      else { c.fillStyle = m.base === 'A' ? '#4a4438' : m.base === 'J' ? '#5a6a80' : '#5a4636'; c.fillRect(px, py, T, T); c.fillStyle = 'rgba(255,255,255,.06)'; c.fillRect(px, py, T, 2); }
      break;
    }
    case 'C': {
      ground(c, m.base, px, py, x, y, m);
      const l = tileAt(m, x - 1, y) === 'C', r = tileAt(m, x + 1, y) === 'C', u = tileAt(m, x, y - 1) === 'C', d = tileAt(m, x, y + 1) === 'C';
      c.fillStyle = '#b07a48'; c.fillRect(px + (l ? 0 : 2), py + 4, T - (l ? 0 : 2) - (r ? 0 : 2), d ? T - 4 : 26);
      c.fillStyle = '#f0e2c4'; c.fillRect(px + (l ? 0 : 2), py + (u ? 0 : 4), T - (l ? 0 : 2) - (r ? 0 : 2), d ? T : 14);
      c.fillStyle = '#d8c49e'; if (!d) c.fillRect(px + (l ? 0 : 2), py + 17, T - (l ? 0 : 2) - (r ? 0 : 2), 2);
      break;
    }
    case '@': {
      const back = tileAt(m, x, y + 1) && tileAt(m, x, y + 1) !== 'W' ? 'face' : 'top';
      if (back === 'face') wallFace(c, px, py, m.base); else ground(c, m.base, px, py, x, y, m);
      c.fillStyle = '#8a8f9a'; c.fillRect(px + 4, py + 18, 24, 12);
      c.fillStyle = '#5a5f6a'; c.fillRect(px + 7, py + 4, 18, 15);
      const on = Math.floor(t / 600) % 2;
      c.fillStyle = on ? '#7ae0ff' : '#5ac0e8'; c.fillRect(px + 9, py + 6, 14, 10);
      c.fillStyle = '#ffffff'; c.fillRect(px + 11, py + 8, 6, 2); c.fillRect(px + 11, py + 12, 9, 1);
      c.fillStyle = '#e04848'; c.fillRect(px + 22, py + 22, 3, 3);
      break;
    }
    case 'Q': {
      const below = tileAt(m, x, y + 1);
      if (below && below !== 'W' && below !== 'Q' && y <= 1) wallFace(c, px, py, m.base); else ground(c, m.base, px, py, x, y, m);
      c.fillStyle = '#6e4626'; c.fillRect(px + 1, py + 1, T - 2, T - 3);
      c.fillStyle = '#4e2e16'; c.fillRect(px + 3, py + 3, T - 6, 12); c.fillRect(px + 3, py + 17, T - 6, 11);
      const cols = ['#d84a4a', '#4a7bd0', '#e8c04a', '#4aa05a', '#8a5ac8', '#e88a3a'];
      for (let row = 0; row < 2; row++) for (let i = 0; i < 6; i++) {
        c.fillStyle = cols[(h >> (i + row * 3)) % 6];
        c.fillRect(px + 4 + i * 4, py + 5 + row * 14 + ((h >> i) & 1), 3, 10 - ((h >> i) & 1));
      }
      break;
    }
    case 't': {
      ground(c, m.base, px, py, x, y, m);
      const l = tileAt(m, x - 1, y) === 't', r = tileAt(m, x + 1, y) === 't', u = tileAt(m, x, y - 1) === 't', d = tileAt(m, x, y + 1) === 't';
      c.fillStyle = 'rgba(0,0,0,.15)'; if (!d) c.fillRect(px + (l ? 0 : 3), py + 28, T - (l ? 0 : 3) - (r ? 0 : 3), 3);
      c.fillStyle = '#8a5a30'; c.fillRect(px + (l ? 0 : 3), py + (u ? 0 : 6), T - (l ? 0 : 3) - (r ? 0 : 3), (d ? T : 22) - (u ? 0 : 6));
      c.fillStyle = '#b07a48'; c.fillRect(px + (l ? 0 : 3), py + (u ? 0 : 6), T - (l ? 0 : 3) - (r ? 0 : 3), (d ? T : 18) - (u ? 0 : 6));
      c.fillStyle = '#c89060'; if (!u) c.fillRect(px + (l ? 0 : 3), py + 6, T - (l ? 0 : 3) - (r ? 0 : 3), 2);
      if (!d) { c.fillStyle = '#6a4220'; if (!l) c.fillRect(px + 4, py + 24, 3, 5); if (!r) c.fillRect(px + T - 7, py + 24, 3, 5); }
      break;
    }
    case 'Y': {
      const below = tileAt(m, x, y + 1);
      if (y <= 1 && below && below !== 'W') wallFace(c, px, py, m.base); else ground(c, m.base, px, py, x, y, m);
      c.fillStyle = 'rgba(0,0,0,.15)'; ell(c, px + 16, py + 29, 9, 3);
      c.fillStyle = '#b8643a'; c.beginPath(); c.moveTo(px + 9, py + 19); c.lineTo(px + 23, py + 19); c.lineTo(px + 21, py + 29); c.lineTo(px + 11, py + 29); c.fill();
      c.fillStyle = '#3a9a45';
      for (const [dx, dy, rx, ry] of [[-5, -4, 5, 9], [5, -4, 5, 9], [0, -8, 5, 10], [-8, 2, 4, 6], [8, 2, 4, 6]]) ell(c, px + 16 + dx, py + 13 + dy, rx, ry);
      c.fillStyle = '#5aba58'; ell(c, px + 13, py + 6, 2, 4);
      break;
    }
    case '$': {
      const below = tileAt(m, x, y + 1);
      if (y <= 1 && below && below !== 'W') wallFace(c, px, py, m.base); else ground(c, m.base, px, py, x, y, m);
      c.fillStyle = '#9aa4b0'; c.fillRect(px + 1, py + 2, T - 2, T - 4);
      c.fillStyle = '#c8d0da'; c.fillRect(px + 1, py + 13, T - 2, 2); c.fillRect(px + 1, py + 26, T - 2, 2);
      const cols = ['#e04848', '#4a7bd0', '#f0c040', '#4aa05a', '#ffffff', '#e88ac8'];
      for (let row = 0; row < 2; row++) for (let i = 0; i < 4; i++) {
        c.fillStyle = cols[(h >> (i * 2 + row)) % 6];
        if (row === 0 && (h >> i) % 3 === 0) { ell(c, px + 6 + i * 7, py + 9, 3, 3); continue; }
        c.fillRect(px + 3 + i * 7, py + 5 + row * 13, 5, 8);
      }
      break;
    }
    case 'H': {
      wallFace(c, px, py, m.base);
      c.fillStyle = '#d8dee8'; rr(c, px + 1, py + 4, T - 2, T - 6, 4); c.fill();
      c.fillStyle = '#aab4c4'; c.fillRect(px + 1, py + 20, T - 2, 3);
      for (let i = 0; i < 3; i++) {
        const lit = Math.floor(t / 300 + i + x) % 4 === 0;
        c.fillStyle = lit ? '#a8f0d4' : '#3fb08c'; ell(c, px + 8 + i * 8, py + 13, 3, 3);
        c.fillStyle = '#ffffff'; c.fillRect(px + 7 + i * 8, py + 11, 2, 2);
      }
      break;
    }
    default: ground(c, m.base, px, py, x, y, m);
  }
}

/** Signs over special doors: a heart for the Heal Center, SHOP, and the Trial Hall emblem. */
function doorLabels(c, m) {
  for (const [k, type] of Object.entries(m.labels || {})) {
    const [dx, dy] = k.split(',').map(Number);
    const lx = dx * T + 16, ly = dy * T - 12;
    c.save();
    if (type === 'heal') {
      c.fillStyle = '#3f9a6a'; rr(c, lx - 10, ly - 10, 20, 20, 4); c.fill(); c.strokeStyle = '#ffffff'; c.lineWidth = 2; c.stroke();
      c.fillStyle = '#ffffff'; ell(c, lx - 3, ly - 2, 3.4, 3.4); ell(c, lx + 3, ly - 2, 3.4, 3.4);
      c.beginPath(); c.moveTo(lx - 6.2, ly - 0.8); c.lineTo(lx, ly + 6.5); c.lineTo(lx + 6.2, ly - 0.8); c.closePath(); c.fill();
    } else if (type === 'mart') {
      c.fillStyle = '#fff6e4'; rr(c, lx - 24, ly - 8, 48, 16, 4); c.fill(); c.strokeStyle = '#b8742a'; c.lineWidth = 2; c.stroke();
      c.fillStyle = '#9a5a1c'; c.font = '8px "Press Start 2P", monospace'; c.textAlign = 'center'; c.fillText('SHOP', lx, ly + 4);
    } else if (type === 'hall') {
      c.fillStyle = '#f0d040'; c.beginPath(); c.moveTo(lx, ly - 11); c.lineTo(lx + 10, ly - 4); c.lineTo(lx + 7, ly + 9); c.lineTo(lx - 7, ly + 9); c.lineTo(lx - 10, ly - 4); c.closePath(); c.fill();
      c.strokeStyle = '#8a6a10'; c.lineWidth = 2; c.stroke();
      c.fillStyle = '#8a6a10'; c.fillRect(lx - 1, ly - 5, 2, 10);
    }
    c.restore();
  }
}

/** Pre-render the static parts of a map. */
export function buildLayer(m) {
  const w = m.rows[0].length, h = m.rows.length;
  const cv = document.createElement('canvas');
  cv.width = w * T; cv.height = h * T;
  const c = cv.getContext('2d');
  const anim = [];
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    drawTile(c, m, x, y, x * T, y * T, 0);
    if (ANIMATED.has(m.rows[y][x])) anim.push([x, y]);
  }
  doorLabels(c, m);
  return { canvas: cv, anim, w, h };
}

/** Lit windows at night. */
export function drawWindowGlow(c, m, ox, oy, x0, y0, x1, y1, a) {
  c.fillStyle = `rgba(255,214,120,${a})`;
  for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) {
    if (tileAt(m, x, y) !== 'w') continue;
    c.fillRect(x * T - ox + 9, y * T - oy + 9, 14, 10);
  }
}
