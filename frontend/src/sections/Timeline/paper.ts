// Seeded helpers that give each piece of paper its own slightly irregular edge.

function hash(str: string): number {
  let h = 2166136261;
  for (let i = 0; i < str.length; i++) {
    h ^= str.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}

/** Small deterministic PRNG (mulberry32). Same seed, same paper. */
function rng(seed: number) {
  let a = seed;
  return () => {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/**
 * clip-path polygon() for a roughly rectangular sheet with ragged edges.
 * `amp` is the maximum inward notch in percent of the box; `steps` points per side.
 */
export function raggedPolygon(seed: string, amp: number, steps = 22): string {
  const rand = rng(hash(seed));
  const pts: string[] = [];
  const jitter = () => (rand() * amp).toFixed(2);
  for (let i = 0; i <= steps; i++)
    pts.push(`${((i / steps) * 100).toFixed(2)}% ${jitter()}%`);
  for (let i = 1; i <= steps; i++)
    pts.push(
      `${(100 - Number(jitter())).toFixed(2)}% ${((i / steps) * 100).toFixed(2)}%`,
    );
  for (let i = steps - 1; i >= 0; i--)
    pts.push(
      `${((i / steps) * 100).toFixed(2)}% ${(100 - Number(jitter())).toFixed(2)}%`,
    );
  for (let i = steps - 1; i > 0; i--)
    pts.push(`${jitter()}% ${((i / steps) * 100).toFixed(2)}%`);
  return `polygon(${pts.join(",")})`;
}
