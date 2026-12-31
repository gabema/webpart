/** Keeps random values for different uses independent of each other. */
export const Purpose = { home: 1, piece: 2 } as const;

/**
 * A whole number from 0 up to but not including `limit`, calculated only from
 * its inputs, so the order in which values are requested does not matter.
 */
export function randomInt(limit: number, seed: number, purpose: number, a: number, b: number): number {
  let hash = 0x9e3779b9;
  for (const value of [seed, purpose, a, b]) {
    hash = mix(hash ^ mix(value + 0x6d2b79f5));
  }
  return Math.floor((hash / 0x1_0000_0000) * limit);
}

function mix(value: number): number {
  let h = value >>> 0;
  h = Math.imul(h ^ (h >>> 16), 0x85ebca6b);
  h = Math.imul(h ^ (h >>> 13), 0xc2b2ae35);
  return (h ^ (h >>> 16)) >>> 0;
}
