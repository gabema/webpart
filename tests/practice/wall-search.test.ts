import { describe, expect, test } from "vitest";
import { defaultConfig, findEnclosed, type Ground } from "../../src/engine";
import { randomInt } from "../../src/engine/random";
import { findCheapestWall } from "../../src/practice/wall-search";
import { at } from "../helpers";

const open = (): Ground[] => new Array<Ground>(320).fill("open");
const buildable = (ground: Ground[]) => ground.map((tile, i) => tile === "open" && !castles.has(i));
const castles = new Set(defaultConfig.castles.map(({ col, row }) => at(col, row)));

describe("cheapest closed wall", () => {
  test("encloses the castle and uses no blocked tile on random territories", () => {
    let found = 0;
    for (let seed = 0; seed < 300; seed++) {
      const ground = open().map<Ground>((_, i) => {
        const roll = randomInt(100, seed, 1, i, 0);
        return roll < 25 ? "wall" : roll < 25 + (seed % 40) ? "rubble" : "open";
      });
      for (const castle of castles) if (ground[castle] !== "open") ground[castle] = "open";
      const free = buildable(ground);
      for (const castle of defaultConfig.castles) {
        const plan = findCheapestWall(defaultConfig, ground, free, castle);
        if (!plan) continue;
        found += 1;
        for (const index of plan.missing) expect(free[index]).toBe(true);
        for (const index of plan.tiles) expect(free[index] || ground[index] === "wall").toBe(true);
        // Built on otherwise empty land, the plan alone must hold.
        const alone = open();
        for (const index of plan.tiles) alone[index] = "wall";
        expect(findEnclosed(defaultConfig, alone)[at(castle.col, castle.row)]).toBe(true);
      }
    }
    expect(found).toBeGreaterThan(200);
  });

  test("goes around a hole with the fewest tiles", () => {
    const ground = open();
    for (let i = 2; i <= 8; i++) for (const [c, r] of [[i, 2], [i, 8], [2, i], [8, i]] as const) ground[at(c, r)] = "wall";
    ground[at(5, 2)] = "rubble";
    const plan = findCheapestWall(defaultConfig, ground, buildable(ground), { col: 5, row: 5 })!;
    expect(plan.cost).toBe(3);
    expect([...plan.missing].sort((a, b) => a - b)).toEqual([at(4, 1), at(5, 1), at(6, 1)]);
  });

  test("finds nothing when the castle cannot be surrounded", () => {
    const ground = open().map<Ground>((tile, i) => (i % 16 === 5 && i < at(5, 5) ? "rubble" : tile));
    expect(findCheapestWall(defaultConfig, ground, buildable(ground), { col: 5, row: 5 })).toBeNull();
  });
});
