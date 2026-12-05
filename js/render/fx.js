// Particles for moves, status, healing and catching. One emitter per type.
import { ell, rgba } from './gfx.js';
import { TYPE_COLORS } from '../data/types.js';

const parts = [];
export const screenFx = { flash: 0, flashColor: '#ffffff', shake: 0 };
const rnd = (a, b) => a + Math.random() * (b - a);

function add(p) {
  parts.push({ vx: 0, vy: 0, g: 0, rot: 0, vr: 0, size: 4, life: 0.8, shape: 'circle', color: '#fff', drag: 0, grow: 0, ...p, age: 0 });
}

/** Burst for a move of `type` landing at (x, y). from: where the attacker is, for directional effects. */
export function burst(type, x, y, from = null) {
  const dir = from ? Math.sign(x - from[0]) || 1 : 1;
  switch (type) {
    case 'Fire':
      for (let i = 0; i < 22; i++) add({ x: x + rnd(-30, 30), y: y + rnd(-10, 30), vx: rnd(-20, 20), vy: rnd(-140, -60), size: rnd(5, 11), life: rnd(0.4, 0.8), shape: 'flame', color: ['#ff6a1a', '#ffb22e', '#ffd23a'][i % 3], grow: -8 });
      screenFx.flash = 0.25; screenFx.flashColor = '#ff8a3a';
      break;
    case 'Water':
      for (let i = 0; i < 20; i++) { const a = rnd(-Math.PI, 0); add({ x: x + rnd(-10, 10), y: y + rnd(-10, 10), vx: Math.cos(a) * rnd(60, 180), vy: Math.sin(a) * rnd(60, 200), g: 420, size: rnd(3, 6), life: rnd(0.5, 0.9), shape: 'drop', color: i % 3 ? '#4aa8ff' : '#d8f0ff' }); }
      break;
    case 'Grass':
      for (let i = 0; i < 14; i++) add({ x: x - dir * rnd(60, 140), y: y + rnd(-40, 30), vx: dir * rnd(160, 260), vy: rnd(-30, 30), size: rnd(5, 8), life: rnd(0.5, 0.8), shape: 'leaf', color: i % 2 ? '#4fc04a' : '#2f9a3e', vr: rnd(-12, 12) });
      break;
    case 'Electric':
      for (let i = 0; i < 7; i++) add({ x: x + rnd(-40, 40), y: y + rnd(-50, 20), size: rnd(14, 26), life: rnd(0.15, 0.35), shape: 'bolt', color: i % 2 ? '#fff27a' : '#f5d23c', rot: rnd(0, 6.28) });
      screenFx.flash = 0.45; screenFx.flashColor = '#fff27a';
      break;
    case 'Rock':
      for (let i = 0; i < 9; i++) add({ x: x + rnd(-40, 40), y: y - rnd(120, 200), vy: rnd(100, 200), g: 900, size: rnd(6, 11), life: 0.55, shape: 'rock', color: i % 2 ? '#8a7a66' : '#a8987e', vr: rnd(-6, 6) });
      screenFx.shake = 0.3;
      break;
    case 'Air':
      for (let i = 0; i < 5; i++) add({ x: x + rnd(-30, 30), y: y + rnd(-40, 20), size: rnd(26, 40), life: 0.35, shape: 'slash', color: '#ffffff', rot: rnd(-0.6, 0.6) + (i % 2 ? Math.PI : 0) });
      break;
    case 'Shadow':
      for (let i = 0; i < 18; i++) { const a = rnd(0, 6.28), r = rnd(50, 80); add({ x: x + Math.cos(a) * r, y: y - 20 + Math.sin(a) * r, vx: -Math.cos(a) * r * 1.8, vy: -Math.sin(a) * r * 1.8, size: rnd(5, 9), life: 0.55, shape: 'circle', color: i % 2 ? '#5a3a8a' : '#2a1a3a', grow: -6 }); }
      screenFx.flash = 0.3; screenFx.flashColor = '#1a0a2a';
      break;
    case 'Frost':
      for (let i = 0; i < 16; i++) { const a = rnd(0, 6.28); add({ x, y: y - 20, vx: Math.cos(a) * rnd(60, 160), vy: Math.sin(a) * rnd(60, 160), size: rnd(4, 9), life: rnd(0.5, 0.8), shape: i % 3 ? 'shard' : 'flake', color: i % 2 ? '#bfefff' : '#ffffff', rot: a, vr: rnd(-4, 4), drag: 2 }); }
      screenFx.flash = 0.2; screenFx.flashColor = '#bfefff';
      break;
    case 'Toxic':
      for (let i = 0; i < 16; i++) add({ x: x + rnd(-35, 35), y: y + rnd(-10, 30), vx: rnd(-15, 15), vy: rnd(-90, -40), size: rnd(4, 9), life: rnd(0.5, 0.9), shape: 'bubble', color: i % 2 ? '#a65ad8' : '#7a3aa8' });
      break;
    case 'Brawl':
      add({ x, y: y - 20, size: 34, life: 0.25, shape: 'star', color: '#fff27a', grow: 60 });
      add({ x, y: y - 20, size: 10, life: 0.35, shape: 'ring', color: '#ffffff', grow: 220 });
      screenFx.shake = 0.35;
      break;
    case 'Mystic':
      for (let i = 0; i < 14; i++) { const a = rnd(0, 6.28); add({ x: x + Math.cos(a) * 20, y: y - 20 + Math.sin(a) * 20, vx: Math.cos(a) * 90, vy: Math.sin(a) * 90, size: rnd(4, 8), life: 0.7, shape: 'star', color: i % 2 ? '#ff9ae8' : '#9af0ff', vr: 6, drag: 1.5 }); }
      for (let i = 0; i < 3; i++) add({ x, y: y - 20, size: 6, life: 0.5 + i * 0.12, shape: 'ring', color: '#e08aff', grow: 160 });
      break;
    default:
      add({ x, y: y - 16, size: 28, life: 0.2, shape: 'star', color: '#ffffff', grow: 50 });
      for (let i = 0; i < 6; i++) { const a = i * 1.047; add({ x, y: y - 16, vx: Math.cos(a) * 200, vy: Math.sin(a) * 200, size: 10, life: 0.18, shape: 'line', color: '#ffffff', rot: a }); }
  }
}

/** A coloured glow for status moves and stat changes. */
export function aura(x, y, kind) {
  if (kind === 'up' || kind === 'down') {
    for (let i = 0; i < 10; i++) add({ x: x + rnd(-35, 35), y: y + (kind === 'up' ? rnd(0, 20) : rnd(-60, -40)), vy: kind === 'up' ? -90 : 90, size: 7, life: 0.6, shape: kind === 'up' ? 'arrowUp' : 'arrowDown', color: kind === 'up' ? '#ff6a5a' : '#5a8aff' });
  } else if (kind === 'heal') {
    for (let i = 0; i < 12; i++) add({ x: x + rnd(-35, 35), y: y + rnd(-20, 20), vy: rnd(-80, -40), size: rnd(4, 7), life: 0.8, shape: 'plus', color: i % 2 ? '#7aff9a' : '#ffffff' });
  } else if (kind === 'slp') {
    for (let i = 0; i < 3; i++) add({ x: x + 10 + i * 8, y: y - 40 - i * 8, vx: 20, vy: -30, size: 10 + i * 3, life: 0.9, shape: 'z', color: '#9ab4ff' });
  } else if (kind === 'sparkle') {
    for (let i = 0; i < 16; i++) { const a = rnd(0, 6.28); add({ x, y, vx: Math.cos(a) * rnd(40, 140), vy: Math.sin(a) * rnd(40, 140), size: rnd(3, 7), life: rnd(0.5, 0.9), shape: 'star', color: i % 3 ? '#fff6a0' : '#ffffff', vr: 5, drag: 2 }); }
  } else {
    const col = { brn: '#ff7a2a', psn: '#a65ad8', par: '#f5d23c', frz: '#9ae8ff' }[kind] || '#ffffff';
    for (let i = 0; i < 12; i++) add({ x: x + rnd(-35, 35), y: y + rnd(-50, 10), vy: rnd(-40, 10), size: rnd(3, 6), life: 0.7, shape: kind === 'par' ? 'bolt' : 'circle', color: col, rot: rnd(0, 6) });
  }
}

/** A short burst of leaves when walking through tall grass (world coordinates). */
export function rustle(x, y, snowy) {
  for (let i = 0; i < 5; i++) add({ x: x + rnd(4, 28), y: y + rnd(14, 26), vx: rnd(-40, 40), vy: rnd(-90, -50), g: 260, size: rnd(2, 4), life: 0.45, shape: 'leaf', color: snowy ? '#ffffff' : i % 2 ? '#4fa63e' : '#7ec850', vr: rnd(-10, 10), world: true });
}

export function updateFx(dt) {
  const s = dt / 1000;
  for (let i = parts.length - 1; i >= 0; i--) {
    const p = parts[i];
    p.age += s;
    if (p.age >= p.life) { parts.splice(i, 1); continue; }
    p.vy += p.g * s;
    if (p.drag) { p.vx *= 1 - Math.min(1, p.drag * s); p.vy *= 1 - Math.min(1, p.drag * s); }
    p.x += p.vx * s; p.y += p.vy * s;
    p.rot += p.vr * s;
    p.size = Math.max(0.5, p.size + p.grow * s);
  }
  screenFx.flash = Math.max(0, screenFx.flash - s * 2.2);
  screenFx.shake = Math.max(0, screenFx.shake - s);
}

export function clearFx() { parts.length = 0; screenFx.flash = 0; screenFx.shake = 0; }

/** Draw particles. world: draw only world-space particles offset by (ox, oy). */
export function drawFx(c, world = false, ox = 0, oy = 0) {
  for (const p of parts) {
    if (!!p.world !== world) continue;
    const a = 1 - p.age / p.life;
    c.save();
    c.globalAlpha = Math.min(1, a * 1.5);
    c.translate(p.x - ox, p.y - oy);
    c.rotate(p.rot);
    c.fillStyle = p.color; c.strokeStyle = p.color;
    const s = p.size;
    switch (p.shape) {
      case 'flame': c.beginPath(); c.moveTo(0, -s * 1.6); c.quadraticCurveTo(s, 0, 0, s); c.quadraticCurveTo(-s, 0, 0, -s * 1.6); c.fill(); break;
      case 'drop': c.beginPath(); c.arc(0, 0, s, 0, Math.PI * 2); c.fill(); break;
      case 'leaf': ell(c, 0, 0, s, s * 0.45); break;
      case 'bolt': c.lineWidth = 3; c.beginPath(); c.moveTo(0, -s); c.lineTo(s * 0.3, -s * 0.2); c.lineTo(-s * 0.3, s * 0.1); c.lineTo(0, s); c.stroke(); break;
      case 'rock': c.beginPath(); c.moveTo(-s, 0); c.lineTo(-s * 0.4, -s); c.lineTo(s * 0.7, -s * 0.7); c.lineTo(s, s * 0.3); c.lineTo(0, s); c.closePath(); c.fill(); break;
      case 'slash': c.lineWidth = 3; c.beginPath(); c.arc(0, 0, s, -0.9, 0.9); c.stroke(); break;
      case 'shard': c.beginPath(); c.moveTo(0, -s * 1.4); c.lineTo(s * 0.4, 0); c.lineTo(0, s * 1.4); c.lineTo(-s * 0.4, 0); c.closePath(); c.fill(); break;
      case 'flake': c.lineWidth = 1.5; for (let i = 0; i < 3; i++) { c.rotate(Math.PI / 3); c.beginPath(); c.moveTo(-s, 0); c.lineTo(s, 0); c.stroke(); } break;
      case 'bubble': c.lineWidth = 2; c.beginPath(); c.arc(0, 0, s, 0, Math.PI * 2); c.stroke(); c.globalAlpha *= 0.3; c.fill(); break;
      case 'star': c.beginPath(); for (let i = 0; i < 8; i++) { const an = i * Math.PI / 4, r = i % 2 ? s * 0.4 : s; c.lineTo(Math.cos(an) * r, Math.sin(an) * r); } c.closePath(); c.fill(); break;
      case 'ring': c.lineWidth = 3; c.beginPath(); c.arc(0, 0, s, 0, Math.PI * 2); c.stroke(); break;
      case 'line': c.lineWidth = 3; c.beginPath(); c.moveTo(0, 0); c.lineTo(s, 0); c.stroke(); break;
      case 'plus': c.fillRect(-s, -s / 3, s * 2, s * 2 / 3); c.fillRect(-s / 3, -s, s * 2 / 3, s * 2); break;
      case 'arrowUp': case 'arrowDown': {
        const d = p.shape === 'arrowUp' ? -1 : 1;
        c.beginPath(); c.moveTo(0, d * s); c.lineTo(-s, 0); c.lineTo(-s * 0.4, 0); c.lineTo(-s * 0.4, -d * s); c.lineTo(s * 0.4, -d * s); c.lineTo(s * 0.4, 0); c.lineTo(s, 0); c.closePath(); c.fill(); break;
      }
      case 'z': c.font = `${Math.round(s)}px "Press Start 2P", monospace`; c.fillText('z', 0, 0); break;
      default: c.beginPath(); c.arc(0, 0, s, 0, Math.PI * 2); c.fill();
    }
    c.restore();
  }
}

export const typeGlow = (type, a = 0.5) => rgba(TYPE_COLORS[type] || '#ffffff', a);
