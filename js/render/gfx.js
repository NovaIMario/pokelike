// Small drawing helpers shared by the renderers.
export const TILE = 32, W = 640, H = 480;
export const FONT = '"Press Start 2P", monospace';

export const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
export const lerp = (a, b, p) => a + (b - a) * p;
export const hash = (x, y) => (((x * 73856093) ^ (y * 19349663)) >>> 0);

export function ell(c, x, y, rx, ry, rot = 0) {
  c.beginPath(); c.ellipse(x, y, Math.max(0.1, rx), Math.max(0.1, ry), rot, 0, Math.PI * 2); c.fill();
}
export function rr(c, x, y, w, h, r) { c.beginPath(); c.roundRect(x, y, w, h, r); }

/** Lighten (amt > 0) or darken a #rrggbb colour. */
export function shade(hex, amt) {
  const n = parseInt(hex.slice(1), 16);
  return `rgb(${clamp((n >> 16) + amt, 0, 255)},${clamp(((n >> 8) & 255) + amt, 0, 255)},${clamp((n & 255) + amt, 0, 255)})`;
}

/** #rrggbb -> rgba() with alpha. */
export function rgba(hex, a) {
  const n = parseInt(hex.slice(1), 16);
  return `rgba(${n >> 16},${(n >> 8) & 255},${n & 255},${a})`;
}

export function text(c, s, x, y, { size = 10, color = '#222', align = 'left', shadow = null } = {}) {
  c.font = `${size}px ${FONT}`;
  c.textAlign = align;
  if (shadow) { c.fillStyle = shadow; c.fillText(s, x + 2, y + 2); }
  c.fillStyle = color;
  c.fillText(s, x, y);
  c.textAlign = 'left';
}

/** A cream panel with a dark border, like the dialog box. */
export function panel(c, x, y, w, h, r = 10) {
  c.fillStyle = 'rgba(0,0,0,.25)'; rr(c, x + 4, y + 4, w, h, r); c.fill();
  c.fillStyle = '#fffbe8'; rr(c, x, y, w, h, r); c.fill();
  c.lineWidth = 3; c.strokeStyle = '#333'; c.stroke();
}
