// Random numbers. The game uses Math.random; tests pass a seeded generator.

/** mulberry32: small, fast, good enough for games and tests. */
export function seeded(seed) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export const defaultRng = () => Math.random();

/** Integer in [a, b] inclusive. */
export const randInt = (rng, a, b) => a + Math.floor(rng() * (b - a + 1));

/** Weighted pick from [[value, weight], ...]. */
export function weighted(rng, list) {
  const total = list.reduce((s, [, w]) => s + w, 0);
  let r = rng() * total;
  for (const [v, w] of list) { r -= w; if (r < 0) return v; }
  return list[list.length - 1][0];
}
