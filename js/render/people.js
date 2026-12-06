// People, orbs, speech bubbles and the fishing line.
import { ell, rr, shade } from './gfx.js';

export const PLAYER_LOOKS = [
  { shirt: '#e04848', hair: '#3a2a1a', pants: '#2c3e70', hat: '#e04848' },
  { shirt: '#3aa070', hair: '#e0a030', pants: '#3a3a5a', hat: '#ffffff', dress: true },
  { shirt: '#5a5ad0', hair: '#1a1a2a', pants: '#2a2a2a', hat: '#f0c040' },
];

/**
 * A person in a 32x32 tile with its top-left at (x, y).
 * frame: 0 standing, 1 or 2 mid-step (which foot is forward).
 */
export function drawPerson(c, x, y, dir, L, frame = 0) {
  const cx = x + 16, bob = frame ? -1 : 0;
  const skin = L.skin || '#f6d1a8';
  c.fillStyle = 'rgba(0,0,0,.22)'; ell(c, cx, y + 29, 9, 3);
  y += bob;
  // legs
  c.fillStyle = L.pants || '#334';
  const l1 = frame === 1 ? 2 : 0, l2 = frame === 2 ? 2 : 0;
  if (dir === 'left' || dir === 'right') {
    c.fillRect(cx - 4 + (frame === 1 ? -2 : frame === 2 ? 2 : 0), y + 22, 4, 7);
    c.fillRect(cx + (frame === 1 ? 2 : frame === 2 ? -2 : 0), y + 22, 4, 7);
  } else {
    c.fillRect(cx - 6, y + 22, 5, 7 - l1); c.fillRect(cx + 1, y + 22, 5, 7 - l2);
  }
  c.fillStyle = '#2a2a2a';
  if (dir !== 'left' && dir !== 'right') { c.fillRect(cx - 6, y + 28 - l1, 5, 2); c.fillRect(cx + 1, y + 28 - l2, 5, 2); }
  // body
  if (L.dress) {
    c.fillStyle = L.shirt; rr(c, cx - 7, y + 12, 14, 9, 3); c.fill();
    c.fillStyle = shade(L.shirt, -25);
    c.beginPath(); c.moveTo(cx - 7, y + 19); c.lineTo(cx + 7, y + 19); c.lineTo(cx + 10, y + 26); c.lineTo(cx - 10, y + 26); c.closePath(); c.fill();
  } else {
    c.fillStyle = L.shirt; rr(c, cx - 8, y + 12, 16, 12, 3); c.fill();
  }
  if (L.coat) {
    c.fillStyle = '#f4f4f4';
    c.fillRect(cx - 9, y + 12, 6, 15); c.fillRect(cx + 3, y + 12, 6, 15);
    if (dir === 'up') c.fillRect(cx - 9, y + 12, 18, 15);
    c.fillStyle = '#d8d8d8'; c.fillRect(cx - 9, y + 26, 18, 1);
  }
  if (L.belt) { c.fillStyle = '#222'; c.fillRect(cx - 8, y + 20, 16, 2); }
  // arms
  c.fillStyle = skin;
  if (dir === 'left' || dir === 'right') c.fillRect(cx - 2 + (frame ? (dir === 'left' ? -1 : 1) : 0), y + 15, 4, 7);
  else { c.fillRect(cx - 10, y + 14 + (frame === 1 ? 1 : 0), 3, 7); c.fillRect(cx + 7, y + 14 + (frame === 2 ? 1 : 0), 3, 7); }
  // head
  c.fillStyle = skin; ell(c, cx, y + 8, 8, 8);
  c.fillStyle = L.hair;
  if (dir === 'up') ell(c, cx, y + 7, 8.5, 8);
  else {
    c.beginPath(); c.ellipse(cx, y + 6, 8.5, 6.5, 0, Math.PI, 0); c.fill();
    if (dir === 'left') c.fillRect(cx + 2, y + 4, 7, 8);
    if (dir === 'right') c.fillRect(cx - 9, y + 4, 7, 8);
  }
  if (L.spiky) {
    c.fillStyle = L.hair;
    for (let i = -2; i <= 2; i++) { c.beginPath(); c.moveTo(cx + i * 4 - 3, y + 3); c.lineTo(cx + i * 4.5, y - 5 + Math.abs(i)); c.lineTo(cx + i * 4 + 3, y + 3); c.fill(); }
  }
  if (L.hat) {
    c.fillStyle = L.hat; c.beginPath(); c.ellipse(cx, y + 4, 9, 5, 0, Math.PI, 0); c.fill();
    c.fillStyle = shade(L.hat, -30);
    if (dir === 'down') c.fillRect(cx - 9, y + 3, 18, 3);
    if (dir === 'left') c.fillRect(cx - 12, y + 3, 10, 3);
    if (dir === 'right') c.fillRect(cx + 2, y + 3, 10, 3);
  }
  // face
  c.fillStyle = '#222';
  if (dir === 'down') { c.fillRect(cx - 4, y + 8, 2, 3); c.fillRect(cx + 2, y + 8, 2, 3); }
  if (dir === 'left') c.fillRect(cx - 5, y + 8, 2, 3);
  if (dir === 'right') c.fillRect(cx + 3, y + 8, 2, 3);
}

/** A Capture Orb lying on the ground. */
export function drawItemBall(c, x, y, t) {
  const cx = x + 16, cy = y + 19 + Math.sin(t / 400 + x) * 0.8;
  c.fillStyle = 'rgba(0,0,0,.2)'; ell(c, cx, y + 27, 8, 3);
  drawOrb(c, cx, cy, 8);
}

/** The glass of a Capture Orb. Sure Orbs are blue and Prime Orbs gold. */
export const ORB_TINT = '#3fb08c';

/**
 * An orb centred at (x, y) with radius r: a seed of tinted glass under a woven cap with a sprout
 * on top. open: 0..1 lifts the cap on its hinge.
 */
export function drawOrb(c, x, y, r, open = 0, tint = ORB_TINT) {
  const lw = Math.max(1, r / 6);
  c.save();
  c.translate(x, y);
  c.lineWidth = lw; c.strokeStyle = '#2b2118';
  // the glass seed, a little taller than it is wide
  c.fillStyle = tint;
  c.beginPath(); c.ellipse(0, r * 0.1, r * 0.92, r, 0, 0, Math.PI * 2); c.fill(); c.stroke();
  c.fillStyle = 'rgba(255,255,255,.55)'; ell(c, -r * 0.4, r * 0.32, r * 0.17, r * 0.3);
  // the cap, hinged at its left edge
  c.save(); c.translate(-r, -r * 0.15); c.rotate(-open * 1.2); c.translate(r, r * 0.15);
  c.fillStyle = '#9a6a35';
  c.beginPath(); c.moveTo(-r * 1.04, -r * 0.15);
  c.bezierCurveTo(-r * 1.02, -r * 1.25, r * 1.02, -r * 1.25, r * 1.04, -r * 0.15);
  c.closePath(); c.fill(); c.stroke();
  if (r >= 6) {
    // the weave
    c.strokeStyle = 'rgba(60,35,12,.6)'; c.lineWidth = Math.max(1, r / 10);
    for (const k of [-0.5, 0, 0.5]) { c.beginPath(); c.moveTo(r * (k - 0.17), -r * 0.24); c.lineTo(r * (k + 0.17), -r * 0.74); c.stroke(); }
  }
  // the sprout
  c.fillStyle = '#62b84c'; c.strokeStyle = '#2b2118'; c.lineWidth = lw;
  c.beginPath(); c.ellipse(r * 0.3, -r * 1.02, r * 0.36, r * 0.17, -0.5, 0, Math.PI * 2); c.fill(); c.stroke();
  c.restore();
  c.restore();
}

/** Speech bubble over a person: '!', '?', '...', 'heart', 'note', 'zzz'. */
export function drawEmote(c, x, y, kind, p = 1) {
  const bx = x + 8, by = y - 24 + (1 - p) * 6;
  c.save();
  c.globalAlpha = Math.min(1, p * 2);
  c.fillStyle = '#ffffff'; rr(c, bx, by, 18, 18, 4); c.fill();
  c.strokeStyle = '#333'; c.lineWidth = 2; c.stroke();
  c.beginPath(); c.moveTo(bx + 6, by + 18); c.lineTo(bx + 9, by + 23); c.lineTo(bx + 12, by + 18); c.fillStyle = '#ffffff'; c.fill();
  c.font = '10px "Press Start 2P", monospace'; c.textAlign = 'center';
  if (kind === '!') { c.fillStyle = '#e02020'; c.fillText('!', bx + 10, by + 14); }
  else if (kind === '?') { c.fillStyle = '#2050e0'; c.fillText('?', bx + 10, by + 14); }
  else if (kind === 'heart') { c.fillStyle = '#e8487a'; c.beginPath(); c.arc(bx + 6.5, by + 7, 3, 0, Math.PI * 2); c.arc(bx + 11.5, by + 7, 3, 0, Math.PI * 2); c.fill(); c.beginPath(); c.moveTo(bx + 3.6, by + 8); c.lineTo(bx + 9, by + 14); c.lineTo(bx + 14.4, by + 8); c.fill(); }
  else if (kind === 'note') { c.fillStyle = '#5a3ac8'; c.fillText('♪', bx + 10, by + 14); }
  else if (kind === 'zzz') { c.fillStyle = '#4a6ad0'; c.font = '8px "Press Start 2P", monospace'; c.fillText('z', bx + 7, by + 14); c.fillText('z', bx + 12, by + 9); }
  else { c.fillStyle = '#333'; c.fillText('…', bx + 9, by + 12); }
  c.restore();
}

/** A fishing line from the player to a bobber in front of them. */
export function drawRod(c, x, y, dir, t, bite) {
  const hand = { up: [16, 10], down: [16, 20], left: [6, 16], right: [26, 16] }[dir];
  const off = { up: [0, -40], down: [0, 34], left: [-36, 6], right: [36, 6] }[dir];
  const hx = x + hand[0], hy = y + hand[1];
  const bx = x + 16 + off[0], by = y + 16 + off[1] + (bite ? Math.sin(t / 40) * 3 : Math.sin(t / 300) * 1.5);
  c.strokeStyle = '#6a4423'; c.lineWidth = 3;
  c.beginPath(); c.moveTo(hx, hy); c.lineTo(hx + off[0] * 0.35, hy + off[1] * 0.35 - 10); c.stroke();
  c.strokeStyle = 'rgba(255,255,255,.8)'; c.lineWidth = 1;
  c.beginPath(); c.moveTo(hx + off[0] * 0.35, hy + off[1] * 0.35 - 10); c.quadraticCurveTo(bx, hy - 14, bx, by); c.stroke();
  c.fillStyle = '#e04848'; ell(c, bx, by, 4, 4);
  c.fillStyle = '#ffffff'; ell(c, bx, by - 2, 4, 2);
  if (bite) { c.strokeStyle = 'rgba(255,255,255,.7)'; c.lineWidth = 1.5; c.beginPath(); c.ellipse(bx, by + 3, 9 + Math.sin(t / 60) * 2, 3, 0, 0, Math.PI * 2); c.stroke(); }
}
