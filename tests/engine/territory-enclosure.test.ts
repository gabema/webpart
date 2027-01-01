import * as fc from "fast-check";
import { describe, expect, test } from "vitest";
import { advance, createMatch, defaultConfig, findEnclosed, type Ground } from "../../src/engine";
import {
  accept, addRing, ARM, at, BATTLE, fire, isEnclosed, matchAt, openGround, player, REBUILD, reject, setGround, withPlayer,
} from "../helpers";

describe("Territory grid", () => {
  test("Grid limits", () => {
    const state = matchAt(REBUILD);
    const place = { type: "placePiece", playerId: "a", piece: player(state, "a").piece!, rotation: 0 } as const;
    reject(state, { ...place, col: 16, row: 0 }, "blocked");
    reject(state, { ...place, col: 0, row: 20 }, "blocked");
    reject(matchAt(BATTLE), fire("a", "b", 16, 0), "invalid-target");
    reject(matchAt(BATTLE), fire("a", "b", 0, 20), "invalid-target");
  });
});

describe("Castles", () => {
  test("Same layout for everyone", () => {
    const state = createMatch(["a", "b", "c", "d"], 1);
    expect(state.config.castles).toEqual([
      { col: 5, row: 5 },
      { col: 10, row: 10 },
      { col: 5, row: 14 },
    ]);
    expect(state.players.map(({ ground }) => ground.length)).toEqual([320, 320, 320, 320]);
  });
});

describe("Starting wall", () => {
  test("Wall around the first castle", () => {
    const { ground } = player(matchAt(ARM), "a");
    const walls = ground.flatMap((tile, i) => (tile === "wall" ? [{ col: i % 16, row: Math.floor(i / 16) }] : []));
    expect(walls).toHaveLength(24);
    for (const { col, row } of walls) {
      expect(col === 2 || col === 8 || row === 2 || row === 8).toBe(true);
      expect(Math.min(col, row)).toBeGreaterThanOrEqual(2);
      expect(Math.max(col, row)).toBeLessThanOrEqual(8);
    }
    expect(findEnclosed(defaultConfig, ground).filter(Boolean)).toHaveLength(25);
  });

  test.each([0, 1, 2])("Room for a detour (castle %i)", (castle) => {
    let state = createMatch(["a", "b"], 1);
    state = accept(state, { type: "claim", playerId: "a", castle }).state;
    const { ground } = player(advance(state, ARM).state, "a");
    ground.forEach((tile, i) => {
      if (tile !== "wall") return;
      expect(i % 16).toBeGreaterThanOrEqual(2);
      expect(i % 16).toBeLessThanOrEqual(13);
      expect(Math.floor(i / 16)).toBeGreaterThanOrEqual(2);
      expect(Math.floor(i / 16)).toBeLessThanOrEqual(17);
    });
  });
});

describe("Enclosed tiles", () => {
  const start = matchAt(ARM);
  const change = (edit: Parameters<typeof withPlayer>[2]) => player(withPlayer(start, "a", edit), "a");

  test("Missing corner", () => {
    expect(isEnclosed(change(() => {}), 5, 5)).toBe(true);
    expect(isEnclosed(change((p) => setGround(p, "open", [2, 2])), 5, 5)).toBe(false);
  });

  test("Wall does not cover the territory edge", () => {
    const p = change((p) => {
      openGround(p);
      for (let col = 0; col <= 8; col++) setGround(p, "wall", [col, 8]);
      for (let row = 0; row <= 8; row++) setGround(p, "wall", [8, row]);
    });
    expect(isEnclosed(p, 5, 5)).toBe(false);
  });

  test("Wall built along the territory edge", () => {
    const p = change((p) => {
      openGround(p);
      addRing(p, { col: 5, row: 5 }, 5);
    });
    expect(p.ground[at(0, 0)]).toBe("wall");
    expect(isEnclosed(p, 5, 5)).toBe(true);
    expect(isEnclosed(p, 1, 1)).toBe(true);
  });

  test("Detour around a hole", () => {
    const p = change((p) => {
      setGround(p, "rubble", [5, 2]);
      setGround(p, "wall", [4, 1], [5, 1], [6, 1]);
    });
    expect(isEnclosed(p, 5, 5)).toBe(true);
    expect(isEnclosed(p, 5, 2)).toBe(true);
  });

  test("Cannon in a gap", () => {
    const rubble = change((p) => setGround(p, "rubble", [5, 2]));
    expect(isEnclosed(rubble, 5, 5)).toBe(false);
    const cannon = change((p) => {
      setGround(p, "open", [5, 2], [6, 2]);
      p.cannons.push({ id: 9, col: 5, row: 1, placedInRound: 1, canFire: false });
    });
    expect(isEnclosed(cannon, 5, 5)).toBe(false);
  });

  test("matches a separately written version on random grids", async () => {
    // Repeatedly spreads "reachable" to neighbors until nothing changes.
    const reference = (ground: readonly Ground[]): boolean[] => {
      const reachable = ground.map(
        (tile, i) => tile !== "wall" && (i < 16 || i >= 304 || i % 16 === 0 || i % 16 === 15),
      );
      for (let changed = true; changed; ) {
        changed = false;
        ground.forEach((tile, i) => {
          if (tile === "wall" || reachable[i]) return;
          // Tiles on the edge are already reachable, so these neighbors are all in the grid.
          if ([-17, -16, -15, -1, 1, 15, 16, 17].some((step) => reachable[i + step])) {
            reachable[i] = true;
            changed = true;
          }
        });
      }
      return ground.map((tile, i) => tile !== "wall" && !reachable[i]);
    };
    let withEnclosed = 0;
    const tile = fc.oneof(
      { weight: 7, arbitrary: fc.constant<Ground>("wall") },
      { weight: 2, arbitrary: fc.constant<Ground>("open") },
      { weight: 1, arbitrary: fc.constant<Ground>("rubble") },
    );
    await fc.assert(
      fc.property(fc.array(tile, { minLength: 320, maxLength: 320 }), (ground) => {
        const expected = reference(ground);
        if (expected.includes(true)) withEnclosed += 1;
        expect(findEnclosed(defaultConfig, ground)).toEqual(expected);
      }),
      { numRuns: 500 },
    );
    expect(withEnclosed).toBeGreaterThan(100);
  });
});
