import { expect, test } from "vitest";
import { randomInt } from "../../src/engine/random";

test("the same inputs always give the same value", () => {
  expect(randomInt(1000, 7, 2, 3, 4)).toBe(randomInt(1000, 7, 2, 3, 4));
});

test("changing any input changes the sequence", () => {
  const sequence = (seed: number, purpose: number, round: number) =>
    Array.from({ length: 20 }, (_, i) => randomInt(1000, seed, purpose, round, i));
  const base = sequence(1, 2, 1);
  expect(sequence(2, 2, 1)).not.toEqual(base);
  expect(sequence(1, 1, 1)).not.toEqual(base);
  expect(sequence(1, 2, 2)).not.toEqual(base);
});

test("values are spread evenly", () => {
  const counts = new Array<number>(13).fill(0);
  for (let seed = 0; seed < 130; seed++) {
    for (let i = 0; i < 100; i++) counts[randomInt(13, seed, 2, 1, i)]! += 1;
  }
  // 1,000 expected of each. The standard deviation is about 30.
  for (const count of counts) expect(Math.abs(count - 1000)).toBeLessThan(150);
});
