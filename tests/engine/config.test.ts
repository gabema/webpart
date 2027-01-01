import { expect, test } from "vitest";
import { defaultConfig } from "../../src/engine";

test("defaults match the specs", () => {
  expect(defaultConfig).toEqual({
    claimMs: 10_000,
    armMs: 10_000,
    battleMs: 15_000,
    rebuildMs: 25_000,
    lateMs: 250,
    flightMs: 2_000,
    maxRounds: 8,
    cols: 16,
    rows: 20,
    castles: [
      { col: 5, row: 5 },
      { col: 10, row: 10 },
      { col: 5, row: 14 },
    ],
    wallDistance: 3,
    homeCannons: 2,
    otherCannons: 1,
    landPoints: 1,
    wallPoints: 2,
    buildOnRubble: true,
    shapes: "# ## ### ##/#. #### ###/#.. ###/..# ###/.#. .##/##. ##./.## ###/#../#.. #.#/### ###/.#./.#."
      .split(" ")
      .map((shape) => shape.split("/")),
  });
});
