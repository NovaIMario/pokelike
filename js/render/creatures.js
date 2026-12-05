// Procedural creature art. Every Wildling is drawn from its `look` in data/species.js:
// a body (round, flat, fish or serpent) plus a list of features.
import { SPECIES } from '../data/species.js';
import { ell, shade, clamp } from './gfx.js';

function drop(c, x, y, r) {
  c.beginPath(); c.moveTo(x, y - r * 1.5);
  c.bezierCurveTo(x + r * 0.9, y - r * 0.6, x + r * 0.8, y + r * 0.7, x, y + r * 0.7);
  c.bezierCurveTo(x - r * 0.8, y + r * 0.7, x - r * 0.9, y - r * 0.6, x, y - r * 1.5); c.fill();
}
function flame(c, x, y, sz, t, F) {
  const f = 1 + Math.sin(t * 14 + x) * 0.1;
  c.save(); c.translate(x, y); c.scale(1 / f, f);
  c.fillStyle = F('#ff6a1a'); drop(c, 0, 0, sz);
  c.fillStyle = F('#ffd23a'); drop(c, 0, sz * 0.25, sz * 0.55);
  c.restore();
}
function star(c, x, y, r) {
  c.beginPath();
  for (let i = 0; i < 8; i++) { const a = i * Math.PI / 4, rr = i % 2 ? r * 0.35 : r; c.lineTo(x + Math.cos(a) * rr, y + Math.sin(a) * rr); }
  c.closePath(); c.fill();
}
function tri(c, ax, ay, bx, by, cx, cy) { c.beginPath(); c.moveTo(ax, ay); c.lineTo(bx, by); c.lineTo(cx, cy); c.closePath(); }

/**
 * Draw a creature with its feet at (x, y). s is the size in pixels (about the body's radius).
 * o: alpha, scale, flip, still, phase, white (evolution flash), dark (unseen silhouette), noShadow, hide, t (ms)
 */
export function drawCreature(c, id, x, y, s, o = {}) {
  if (o.hide) return;
  const sp = SPECIES[id];
  if (!sp) return;
  const L = sp.look, t = (o.t ?? performance.now()) / 1000;
  const F = col => (o.white ? '#ffffff' : o.dark ? '#262838' : col);
  const has = f => L.feats.includes(f);
  const shape = L.shape || 'round';
  const rx = s * L.w, ry = s * L.h;
  const out = o.dark ? '#262838' : F(shade(L.body, -70));
  const floating = shape === 'fish' || has('wisp');

  c.save();
  c.translate(x, y);
  c.globalAlpha = o.alpha == null ? 1 : clamp(o.alpha, 0, 1);
  if (o.scale != null) c.scale(o.scale, o.scale);
  if (!o.noShadow) { c.fillStyle = 'rgba(0,0,0,.18)'; ell(c, 0, 0, rx * 0.95, s * 0.14); }
  const bobAmt = floating ? 0.12 : 0.06;
  const bob = o.still ? 0 : (floating ? (Math.sin(t * 2.2 + (o.phase || 0)) + 1) / 2 : Math.abs(Math.sin(t * 2.4 + (o.phase || 0)))) * s * bobAmt;
  c.translate(0, -bob - (floating ? s * 0.15 : 0));
  if (o.flip) c.scale(-1, 1);
  c.lineWidth = Math.max(1.5, s * 0.045); c.lineJoin = 'round'; c.lineCap = 'round';
  const stroke = () => { c.strokeStyle = out; c.stroke(); };

  // ---- geometry: body ellipse and the head (where the face goes) ----
  const body = { x: 0, y: -ry, rx, ry };
  let head = body;
  if (shape === 'serpent') head = { x: rx * 0.15, y: -ry * 1.75, rx: rx * 0.62, ry: ry * 0.5 };
  const top = head.y - head.ry; // top of the head

  // ================= back layer =================
  if (has('wings')) {
    const fl = Math.sin(t * 9 + (o.phase || 0)) * 0.3;
    for (const g of [-1, 1]) {
      c.save(); c.translate(g * rx * 0.6, body.y - ry * 0.25); c.rotate(g * (-0.5 + fl));
      c.fillStyle = F(L.accent); c.beginPath(); c.ellipse(g * s * 0.42, 0, s * 0.5, s * 0.24, 0, 0, Math.PI * 2); c.fill(); stroke();
      c.fillStyle = F(shade(L.accent, 35)); ell(c, g * s * 0.5, -s * 0.04, s * 0.25, s * 0.1);
      c.restore();
    }
  }
  if (has('mane')) {
    c.fillStyle = F(L.accent);
    for (let i = 0; i < 9; i++) {
      const a = Math.PI * (1.05 + i * 0.1125);
      const px = head.x + Math.cos(a) * head.rx * 1.0, py = head.y - head.ry * 0.15 + Math.sin(a) * head.ry * 1.0;
      ell(c, px, py, s * 0.2, s * 0.2);
    }
    c.fillStyle = F(shade(L.accent, -30));
    for (let i = 0; i < 4; i++) { const a = Math.PI * (1.2 + i * 0.2); ell(c, head.x + Math.cos(a) * head.rx * 0.9, head.y - head.ry * 0.1 + Math.sin(a) * head.ry * 0.9, s * 0.09, s * 0.09); }
  }
  if (has('shell')) {
    const sx = rx * 0.5, sy = body.y - ry * 0.45, sr = s * 0.5;
    c.fillStyle = F(L.accent); ell(c, sx, sy, sr, sr); stroke();
    c.strokeStyle = F(shade(L.accent, -50)); c.lineWidth = s * 0.05; c.beginPath();
    for (let a = 0; a < Math.PI * 4; a += 0.2) { const r = sr * (1 - a / (Math.PI * 4.4)); c.lineTo(sx + Math.cos(a) * r * 0.85, sy + Math.sin(a) * r * 0.85); }
    c.stroke(); c.lineWidth = Math.max(1.5, s * 0.045);
  }
  if (has('rocks')) {
    for (const [dx, dy, r] of [[-0.45, -0.75, 0.3], [0.1, -0.95, 0.36], [0.55, -0.7, 0.26]]) {
      const px = rx * dx, py = body.y + ry * dy;
      c.fillStyle = F('#8a8276'); ell(c, px, py, s * r, s * r * 0.85); stroke();
      c.fillStyle = F('#a8a094'); ell(c, px - s * r * 0.3, py - s * r * 0.3, s * r * 0.35, s * r * 0.25);
      if (has('leafcrown') || L.body === '#3f8a4a') { c.fillStyle = F('#6ab04a'); ell(c, px, py - s * r * 0.7, s * r * 0.6, s * r * 0.25); }
    }
  }
  if (has('crystals')) {
    for (const [dx, h, w] of [[-0.45, 0.55, 0.16], [0.02, 0.8, 0.2], [0.5, 0.6, 0.15]]) {
      const bx = rx * dx, by = body.y - ry * 0.7;
      c.fillStyle = F(L.accent); c.beginPath(); c.moveTo(bx - s * w, by + s * 0.1); c.lineTo(bx - s * w * 0.4, by - s * h); c.lineTo(bx + s * w * 0.6, by - s * h * 0.85); c.lineTo(bx + s * w, by + s * 0.1); c.closePath(); c.fill(); stroke();
      c.fillStyle = F('#ffffff'); c.globalAlpha *= 0.6; tri(c, bx - s * w * 0.3, by, bx - s * w * 0.2, by - s * h * 0.8, bx + s * w * 0.1, by - s * h * 0.6); c.fill(); c.globalAlpha /= 0.6;
    }
  }
  if (has('sidefins')) {
    for (const g of [-1, 1]) {
      const fx = g * rx * 0.92, fy = body.y + ry * 0.1;
      c.fillStyle = F(L.accent); c.beginPath(); c.moveTo(fx, fy - s * 0.18); c.quadraticCurveTo(fx + g * s * 0.55, fy - s * 0.1, fx + g * s * 0.4, fy + s * 0.3); c.lineTo(fx, fy + s * 0.15); c.closePath(); c.fill(); stroke();
    }
  }
  if (has('tail')) { c.save(); c.strokeStyle = F(shade(L.body, -15)); c.lineWidth = s * 0.14; c.beginPath(); c.arc(rx * 0.95 + s * 0.12, body.y + ry * 0.15, s * 0.2, Math.PI * 0.7, Math.PI * 2.1); c.stroke(); c.restore(); }
  if (has('tailfin') || shape === 'fish') {
    const big = shape === 'fish' ? 1.4 : 1;
    c.fillStyle = F(L.accent); c.beginPath(); c.moveTo(rx * 0.7, body.y + ry * 0.35); c.lineTo(rx + s * 0.5 * big, body.y - ry * 0.15 * big); c.lineTo(rx + s * 0.45 * big, body.y + ry * 0.75 * big); c.closePath(); c.fill(); stroke();
  }
  if (has('stinger')) {
    c.strokeStyle = F(shade(L.body, -25)); c.lineWidth = s * 0.12; c.beginPath(); c.moveTo(rx * 0.7, body.y + ry * 0.3); c.quadraticCurveTo(rx + s * 0.45, body.y + ry * 0.2, rx + s * 0.4, body.y - ry * 0.5); c.stroke();
    c.lineWidth = Math.max(1.5, s * 0.045);
    c.fillStyle = F(L.accent); tri(c, rx + s * 0.28, body.y - ry * 0.45, rx + s * 0.52, body.y - ry * 0.5, rx + s * 0.42, body.y - ry * 0.95); c.fill(); stroke();
  }
  if (has('bolt')) {
    const bx = rx * 0.7, by = body.y + ry * 0.4;
    c.save(); c.lineJoin = 'miter'; c.lineCap = 'butt';
    for (const [col, w] of [[out, s * 0.2], [F(L.accent === '#4a3a1a' ? '#f5d23c' : L.accent), s * 0.12]]) {
      c.strokeStyle = col; c.lineWidth = w; c.beginPath(); c.moveTo(bx, by); c.lineTo(bx + s * 0.35, by - s * 0.1); c.lineTo(bx + s * 0.2, by - s * 0.3); c.lineTo(bx + s * 0.55, by - s * 0.45); c.lineTo(bx + s * 0.4, by - s * 0.72); c.stroke();
    }
    c.restore();
  }
  if (has('flametail')) flame(c, rx * 0.95, body.y + ry * 0.05, s * 0.32, t, F);
  if (has('wisp')) {
    c.fillStyle = F(L.body); c.globalAlpha *= 0.85;
    const w = Math.sin(t * 3) * s * 0.1;
    c.beginPath(); c.moveTo(-rx * 0.6, body.y + ry * 0.4); c.quadraticCurveTo(-rx * 0.2, s * 0.25, rx * 0.4 + w, s * 0.2); c.quadraticCurveTo(rx * 0.9 + w, s * 0.1, rx * 0.8 + w * 1.5, -s * 0.3); c.quadraticCurveTo(rx * 0.4, body.y + ry * 0.9, rx * 0.5, body.y + ry * 0.3); c.closePath(); c.fill();
    c.globalAlpha /= 0.85;
  }
  if (has('coral')) {
    c.strokeStyle = F(L.accent); c.lineWidth = s * 0.09;
    for (const g of [-1, 1]) {
      const bx = head.x + g * head.rx * 0.35, by = top + head.ry * 0.2;
      c.beginPath(); c.moveTo(bx, by); c.lineTo(bx + g * s * 0.1, by - s * 0.35); c.lineTo(bx + g * s * 0.3, by - s * 0.5); c.moveTo(bx + g * s * 0.1, by - s * 0.35); c.lineTo(bx - g * s * 0.05, by - s * 0.55); c.moveTo(bx + g * s * 0.05, by - s * 0.18); c.lineTo(bx + g * s * 0.25, by - s * 0.25); c.stroke();
    }
    c.lineWidth = Math.max(1.5, s * 0.045);
  }

  // ================= feet =================
  if (!floating && shape !== 'serpent' && shape !== 'flat') {
    c.fillStyle = F(shade(L.body, -30)); ell(c, -rx * 0.45, -s * 0.05, rx * 0.26, s * 0.11); ell(c, rx * 0.45, -s * 0.05, rx * 0.26, s * 0.11);
  }
  // ears go behind the head
  if (has('ears')) for (const g of [-1, 1]) {
    const ex = head.x + g * head.rx * 0.5, ey = head.y - head.ry * 0.7;
    c.fillStyle = F(L.body); tri(c, ex - s * 0.18, ey + s * 0.12, ex + g * s * 0.06, ey - s * 0.42, ex + s * 0.18, ey + s * 0.12); c.fill(); stroke();
    c.fillStyle = F(L.accent); tri(c, ex - s * 0.09, ey + s * 0.05, ex + g * s * 0.05, ey - s * 0.27, ex + s * 0.09, ey + s * 0.05); c.fill();
  }
  if (has('batears')) for (const g of [-1, 1]) {
    const ex = head.x + g * head.rx * 0.55, ey = head.y - head.ry * 0.6;
    c.fillStyle = F(L.body); tri(c, ex - g * s * 0.2, ey + s * 0.15, ex + g * s * 0.35, ey - s * 0.6, ex + g * s * 0.3, ey + s * 0.2); c.fill(); stroke();
    c.fillStyle = F(L.belly); tri(c, ex - g * s * 0.05, ey + s * 0.08, ex + g * s * 0.28, ey - s * 0.42, ex + g * s * 0.22, ey + s * 0.12); c.fill();
  }
  if (has('spikes')) for (const i of [-1, 0, 1]) {
    const px = head.x + i * head.rx * 0.5, yt = head.y - head.ry * Math.sqrt(1 - (i * 0.5) ** 2);
    c.fillStyle = F(L.accent); tri(c, px - s * 0.14, yt + s * 0.1, px, yt - s * 0.32, px + s * 0.14, yt + s * 0.1); c.fill(); stroke();
  }
  if (has('fin')) { c.fillStyle = F(L.accent); c.beginPath(); c.moveTo(-rx * 0.25, body.y - ry * 0.85); c.quadraticCurveTo(rx * 0.05, body.y - ry - s * 0.6, rx * 0.42, body.y - ry * 0.72); c.closePath(); c.fill(); stroke(); }
  if (has('horns2')) for (const g of [-1, 1]) {
    const hx = head.x + g * head.rx * 0.65, hy = head.y - head.ry * 0.55;
    c.fillStyle = F(L.accent); c.beginPath(); c.moveTo(hx, hy + s * 0.08); c.quadraticCurveTo(hx + g * s * 0.45, hy - s * 0.05, hx + g * s * 0.42, hy - s * 0.48); c.quadraticCurveTo(hx + g * s * 0.2, hy - s * 0.15, hx - g * s * 0.1, hy - s * 0.08); c.closePath(); c.fill(); stroke();
  }

  // ================= body =================
  c.fillStyle = F(L.body);
  if (shape === 'serpent') {
    // coils, then a neck up to the head
    const coils = [[0, -ry * 0.32, rx * 1.12, ry * 0.36], [-rx * 0.08, -ry * 0.82, rx * 0.9, ry * 0.32]];
    for (const [cx, cy, crx, cry] of coils) {
      c.fillStyle = F(L.body); ell(c, cx, cy, crx, cry); stroke();
      c.fillStyle = F(L.belly); ell(c, cx, cy + cry * 0.35, crx * 0.7, cry * 0.38);
    }
    c.fillStyle = F(L.body); c.beginPath(); c.moveTo(-rx * 0.35, -ry * 1.0); c.quadraticCurveTo(-rx * 0.3, -ry * 1.5, head.x - head.rx * 0.5, head.y + head.ry * 0.3); c.lineTo(head.x + head.rx * 0.5, head.y + head.ry * 0.5); c.quadraticCurveTo(rx * 0.35, -ry * 1.2, rx * 0.35, -ry * 1.0); c.closePath(); c.fill(); stroke();
    c.fillStyle = F(L.body); ell(c, head.x, head.y, head.rx, head.ry); stroke();
    c.fillStyle = F(L.belly); ell(c, head.x, head.y + head.ry * 0.45, head.rx * 0.55, head.ry * 0.35);
  } else if (shape === 'flat') {
    c.beginPath(); c.ellipse(0, body.y + ry * 0.35, rx, ry * 1.25, 0, Math.PI, 0);
    const n = 6;
    for (let i = 0; i <= n; i++) { const px = rx - (2 * rx * i) / n; c.lineTo(px, -s * 0.02 + Math.sin(i * 1.7 + t * 3) * s * 0.03); }
    c.closePath(); c.fill(); stroke();
    c.fillStyle = F(L.belly); ell(c, 0, body.y + ry * 0.55, rx * 0.55, ry * 0.42);
    c.fillStyle = o.white ? '#fff' : 'rgba(255,255,255,.3)'; ell(c, -rx * 0.45, body.y - ry * 0.25, rx * 0.18, ry * 0.12);
  } else {
    c.beginPath(); c.ellipse(0, body.y, rx, ry, 0, 0, Math.PI * 2); c.fill(); stroke();
    c.fillStyle = F(L.belly); ell(c, 0, body.y + ry * 0.32, rx * 0.58, ry * 0.52);
    c.fillStyle = o.white ? '#fff' : o.dark ? '#262838' : 'rgba(255,255,255,.25)'; ell(c, -rx * 0.4, body.y - ry * 0.45, rx * 0.2, ry * 0.12);
  }

  // markings, clipped to the body
  if (!o.white && !o.dark && (has('stripes') || has('spots') || has('lava'))) {
    c.save();
    c.beginPath(); c.ellipse(head.x, head.y, head.rx, head.ry, 0, 0, Math.PI * 2); c.clip();
    if (has('stripes')) {
      c.strokeStyle = shade(L.accent, -10); c.lineWidth = s * 0.07;
      for (const g of [-1, 1]) for (let i = 0; i < 3; i++) {
        const sx = g * head.rx * (0.95 - i * 0.12), sy = head.y - head.ry * 0.4 + i * head.ry * 0.35;
        c.beginPath(); c.moveTo(sx, sy); c.lineTo(sx - g * s * 0.22, sy + s * 0.04); c.stroke();
      }
    }
    if (has('spots')) {
      c.fillStyle = L.accent;
      for (const [dx, dy, r] of [[-0.6, -0.5, 0.09], [0.55, -0.6, 0.11], [0.7, 0.05, 0.08], [-0.75, 0.1, 0.1], [0.2, -0.85, 0.07]]) ell(c, head.x + head.rx * dx, head.y + head.ry * dy, s * r, s * r);
    }
    if (has('lava')) {
      c.strokeStyle = L.accent; c.lineWidth = s * 0.06; c.shadowColor = L.accent; c.shadowBlur = s * 0.2;
      c.beginPath(); c.moveTo(-rx * 0.8, body.y - ry * 0.1); c.lineTo(-rx * 0.5, body.y); c.lineTo(-rx * 0.55, body.y + ry * 0.35);
      c.moveTo(rx * 0.85, body.y - ry * 0.3); c.lineTo(rx * 0.55, body.y - ry * 0.15); c.lineTo(rx * 0.6, body.y + ry * 0.2); c.stroke();
    }
    c.restore();
  }

  // ================= top features =================
  if (has('leaf')) {
    const ly = top + s * 0.05;
    c.strokeStyle = F(shade(L.accent, -20)); c.lineWidth = s * 0.05; c.beginPath(); c.moveTo(head.x, ly + s * 0.05); c.lineTo(head.x, ly - s * 0.2); c.stroke();
    for (const g of [-1, 1]) {
      c.save(); c.translate(head.x, ly - s * 0.18); c.rotate(g * 0.9 + Math.sin(t * 2) * 0.12);
      c.fillStyle = F(L.accent); c.beginPath(); c.ellipse(0, -s * 0.2, s * 0.11, s * 0.22, 0, 0, Math.PI * 2); c.fill(); stroke();
      c.restore();
    }
    c.lineWidth = Math.max(1.5, s * 0.045);
  }
  if (has('leafcrown')) {
    for (let i = -2; i <= 2; i++) {
      c.save(); c.translate(head.x + i * head.rx * 0.22, top + s * 0.08); c.rotate(i * 0.35);
      c.fillStyle = F(i % 2 ? '#5ab04a' : '#3a9040'); c.beginPath(); c.ellipse(0, -s * 0.18, s * 0.09, s * 0.22, 0, 0, Math.PI * 2); c.fill(); stroke();
      c.restore();
    }
  }
  if (has('horn')) { c.fillStyle = F('#f3ead2'); tri(c, head.x - s * 0.09, top + head.ry * 0.1, head.x, top - s * 0.38, head.x + s * 0.09, top + head.ry * 0.1); c.fill(); stroke(); }
  if (has('antenna')) for (const g of [-1, 1]) {
    c.strokeStyle = out; c.lineWidth = s * 0.045; c.beginPath(); c.moveTo(head.x + g * head.rx * 0.2, top + head.ry * 0.1); c.quadraticCurveTo(head.x + g * head.rx * 0.3, top - s * 0.4, head.x + g * head.rx * 0.6, top - s * 0.35); c.stroke();
    c.fillStyle = F(L.accent); ell(c, head.x + g * head.rx * 0.6, top - s * 0.35, s * 0.08, s * 0.08);
  }
  if (has('tuft')) for (const i of [-1, 0, 1]) {
    c.fillStyle = F(i === 0 ? L.accent : L.body); tri(c, head.x + i * s * 0.13 - s * 0.09, top + head.ry * 0.07, head.x + i * s * 0.18, top - s * 0.24, head.x + i * s * 0.13 + s * 0.09, top + head.ry * 0.07); c.fill(); stroke();
  }
  if (has('flamehead')) flame(c, head.x, top + head.ry * 0.05, s * 0.26, t + 1, F);
  if (has('halo')) {
    c.strokeStyle = F('#ffd84a'); c.lineWidth = s * 0.06; c.beginPath(); c.ellipse(head.x, top - s * 0.28 + Math.sin(t * 2) * s * 0.03, head.rx * 0.55, s * 0.1, 0, 0, Math.PI * 2); c.stroke();
    c.lineWidth = Math.max(1.5, s * 0.045);
  }

  // ================= face =================
  const ex = head.rx * 0.34, ey = head.y - head.ry * 0.12, er = s * 0.13 * Math.min(1, head.rx / (s * 0.8));
  const blink = !o.still && (t * 1000 % 3400) < 130;
  if (!o.dark) {
    for (const g of [-1, 1]) {
      const cx = head.x + g * ex;
      if (L.glow) { c.fillStyle = F(L.glow); c.beginPath(); c.ellipse(cx, ey, er, er * 0.6, g * 0.3, 0, Math.PI * 2); c.fill(); }
      else if (blink) { c.strokeStyle = F('#222'); c.lineWidth = s * 0.04; c.beginPath(); c.moveTo(cx - er, ey); c.lineTo(cx + er, ey); c.stroke(); }
      else {
        c.fillStyle = F('#fff'); ell(c, cx, ey, er, er * 1.1);
        c.fillStyle = F('#222'); ell(c, cx + s * 0.02, ey + s * 0.02, er * 0.58, er * 0.72);
        c.fillStyle = F('#fff'); ell(c, cx + s * 0.05, ey - s * 0.03, er * 0.22, er * 0.22);
      }
      if (L.brows) { c.strokeStyle = F(shade(L.body, -90)); c.lineWidth = s * 0.05; c.beginPath(); c.moveTo(cx - g * er * 1.1, ey - er * 1.5); c.lineTo(cx + g * er * 0.9, ey - er * 1.05); c.stroke(); }
    }
    c.lineWidth = Math.max(1.5, s * 0.045);
    if (L.cheeks) { c.fillStyle = F(L.cheeks); ell(c, head.x - head.rx * 0.6, head.y + head.ry * 0.12, s * 0.09, s * 0.06); ell(c, head.x + head.rx * 0.6, head.y + head.ry * 0.12, s * 0.09, s * 0.06); }
    const my = head.y + head.ry * 0.1;
    if (L.beak) {
      c.fillStyle = F(L.beak); tri(c, head.x - s * 0.09, my - s * 0.03, head.x + s * 0.09, my - s * 0.03, head.x, my + s * 0.1); c.fill(); stroke();
    } else {
      c.strokeStyle = F('#3a2020'); c.lineWidth = s * 0.035; c.beginPath(); c.arc(head.x, my, s * 0.07, 0.15 * Math.PI, 0.85 * Math.PI); c.stroke();
      if (L.fangs) { c.fillStyle = F('#fff'); for (const g of [-1, 1]) { tri(c, head.x + g * s * 0.05, my + s * 0.05, head.x + g * s * 0.08, my + s * 0.13, head.x + g * s * 0.11, my + s * 0.04); c.fill(); } }
    }
    if (has('whiskers')) {
      c.strokeStyle = F(shade(L.body, -60)); c.lineWidth = s * 0.025;
      for (const g of [-1, 1]) for (const k of [-1, 1]) { c.beginPath(); c.moveTo(head.x + g * head.rx * 0.45, my + k * s * 0.02); c.lineTo(head.x + g * head.rx * 1.05, my + k * s * 0.08 - s * 0.02); c.stroke(); }
      c.lineWidth = Math.max(1.5, s * 0.045);
    }
    if (has('gem')) { c.fillStyle = F(L.accent); const gy = head.y - head.ry * 0.55; c.beginPath(); c.moveTo(head.x, gy - s * 0.11); c.lineTo(head.x + s * 0.08, gy); c.lineTo(head.x, gy + s * 0.11); c.lineTo(head.x - s * 0.08, gy); c.closePath(); c.fill(); stroke(); c.fillStyle = F('#ffffff'); ell(c, head.x - s * 0.02, gy - s * 0.03, s * 0.025, s * 0.025); }
    if (has('moon')) { const my2 = head.y - head.ry * 0.55; c.fillStyle = F('#ffe66a'); ell(c, head.x, my2, s * 0.13, s * 0.13); c.fillStyle = F(L.body); ell(c, head.x + s * 0.06, my2 - s * 0.03, s * 0.11, s * 0.11); }
    if (has('wrap')) {
      const wy = head.y - head.ry * 0.5;
      c.save(); c.beginPath(); c.ellipse(head.x, head.y, head.rx, head.ry, 0, 0, Math.PI * 2); c.clip();
      c.fillStyle = F(L.accent); c.fillRect(head.x - head.rx, wy - s * 0.07, head.rx * 2, s * 0.14); c.restore();
      c.fillStyle = F(L.accent); const tx = head.x + head.rx * 0.9; const sw = Math.sin(t * 6) * s * 0.05;
      tri(c, tx, wy - s * 0.05, tx + s * 0.35, wy - s * 0.15 + sw, tx + s * 0.3, wy + s * 0.08 + sw); c.fill();
    }
  }

  // ================= front features =================
  if (has('fists')) for (const g of [-1, 1]) {
    const fx = g * rx * 0.62, fy = body.y + ry * 0.55;
    c.fillStyle = F(shade(L.body, -15)); ell(c, fx, fy, s * 0.24, s * 0.2); stroke();
    c.strokeStyle = out; c.lineWidth = s * 0.03; for (let k = -1; k <= 1; k++) { c.beginPath(); c.moveTo(fx + k * s * 0.08, fy - s * 0.17); c.lineTo(fx + k * s * 0.08, fy - s * 0.05); c.stroke(); }
    c.lineWidth = Math.max(1.5, s * 0.045);
  }
  if (has('icicles')) {
    c.fillStyle = F('#e6fbff');
    for (const dx of [-0.35, -0.12, 0.12, 0.35]) { const ix = head.x + head.rx * dx, iy = head.y + head.ry * 0.62; tri(c, ix - s * 0.05, iy, ix + s * 0.05, iy, ix, iy + s * 0.18); c.fill(); }
  }
  if (has('drips')) {
    c.fillStyle = F(L.accent);
    for (const [dx, k] of [[-0.6, 0], [0.1, 1.3], [0.7, 2.4]]) { const d = ((t * 0.7 + k) % 1); ell(c, rx * dx, -s * 0.02 + d * s * 0.12, s * 0.05, s * 0.07 + d * s * 0.03); }
  }
  if (has('sparkles') && !o.dark && !o.still) {
    c.fillStyle = F(L.accent === '#c8b8ff' ? '#ffe66a' : '#ffffff');
    for (let i = 0; i < 5; i++) {
      const a = t * 0.8 + i * 1.26, r = rx * 1.25 + Math.sin(t * 2 + i) * s * 0.1;
      const tw = (Math.sin(t * 5 + i * 2) + 1) / 2;
      star(c, Math.cos(a) * r, body.y + Math.sin(a) * ry * 1.1, s * 0.07 * (0.4 + tw));
    }
  }
  c.restore();
}
