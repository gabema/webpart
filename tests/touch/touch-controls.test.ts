import { describe, expect, test } from "vitest";
import { applyMove, defaultConfig, eliminate, type MatchState, type Move, shapeAt } from "../../src/engine";
import { viewMatch } from "../../src/display/match-view";
import {
  aimAt, blockedTiles, cannonAt, claimAt, dragTo, fireAt, type Hover, hoverNext, hoverTiles, opponentToShow, placeHover, rotate, type TouchResult,
} from "../../src/touch/touch";
import { accept, ARM, at, battle, BATTLE, CHECK, matchAt, player, REBUILD, rubbleBlocks, setGround, withPlayer } from "../helpers";
import { advance, createMatch } from "../../src/engine";

const moveOf = (result: TouchResult): Move => {
  if (!("move" in result)) throw new Error(`No move: ${result.notice}`);
  return result.move;
};
const shapeNamed = (rows: string) => defaultConfig.shapes.findIndex((shape) => shape.join("/") === rows);

/** Round 1's Rebuild with the given shape first. */
function rebuildWith(rows: string): { state: MatchState; hover: Hover } {
  for (let seed = 0; ; seed++) {
    const state = matchAt(REBUILD, 2, seed);
    if (shapeAt(state, 0) === shapeNamed(rows)) return { state, hover: hoverNext(state, player(state, "a"), null)! };
  }
}

describe("Claiming by touch", () => {
  test("Tap near a castle", () => {
    const state = createMatch(["a", "b"], 1);
    const move = moveOf(claimAt(state, "a", { col: 12.5, row: 11.5 }));
    expect(move).toEqual({ type: "claim", playerId: "a", castle: 1 });
    expect(player(accept(state, move).state, "a").home).toBe(1);
  });
});

describe("Placing a cannon by touch", () => {
  const state = matchAt(ARM);
  const tap = (s: MatchState, col: number, row: number) => cannonAt(s, player(s, "a"), { col, row });

  test("Several spots fit", () => {
    expect(moveOf(tap(state, 3.8, 6.8))).toEqual({ type: "placeCannon", playerId: "a", col: 3, row: 6 });
    // The upper left part of the same tile leads to the spot above, where the left side is wall.
    expect(moveOf(tap(state, 4.2, 6.9))).toMatchObject({ col: 3, row: 6 });
    accept(state, moveOf(tap(state, 3.8, 6.8)));
  });

  test("Only one spot fits", () => {
    for (const [col, row] of [[3.1, 3.1], [3.9, 3.1], [3.1, 3.9], [3.9, 3.9]] as const) {
      expect(moveOf(tap(state, col, row))).toMatchObject({ type: "placeCannon", col: 3, row: 3 });
    }
  });

  test("No spot fits", () => {
    expect(tap(state, 12.5, 12.5)).toEqual({ notice: "A cannon doesn't fit there" });
    expect(tap(state, 5.5, 5.5)).toEqual({ notice: "A cannon doesn't fit there" });
    expect(tap(state, 0, 0)).toHaveProperty("notice");
  });

  test("nothing is left to place", () => {
    const none = withPlayer(state, "a", (p) => (p.cannonsToPlace = 0));
    expect(tap(none, 3.5, 3.5)).toEqual({ notice: "No cannons left to place" });
  });
});

describe("Removing a cannon by touch", () => {
  test("Tap a new cannon", () => {
    const start = matchAt(ARM);
    const placed = accept(start, moveOf(cannonAt(start, player(start, "a"), { col: 3.5, row: 3.5 }))).state;
    const removed = accept(placed, moveOf(cannonAt(placed, player(placed, "a"), { col: 4.5, row: 4.5 }))).state;
    expect(player(removed, "a")).toMatchObject({ cannons: [], cannonsToPlace: 2 });
    const later = advance(placed, CHECK).state;
    expect(cannonAt(later, player(later, "a"), { col: 4.5, row: 4.5 })).toEqual({ notice: "Older cannons can't be moved" });
  });
});

describe("Firing by touch", () => {
  test("No cannon is ready", () => {
    let state = battle();
    for (const col of [2.5, 4.5]) state = accept(state, moveOf(fireAt(state, player(state, "a"), "b", { col, row: 2.5 }))).state;
    expect(fireAt(state, player(state, "a"), "b", { col: 5.5, row: 2.5 })).toEqual({ notice: "No cannon is ready" });
    expect(viewMatch(state, "a", null).cannonStatus).toBe("0 of 2 ready");
  });
});

describe("Aim assist", () => {
  const target = player(matchAt(BATTLE), "b");

  test("Just beside a wall", () => {
    expect(aimAt(defaultConfig, target, { col: 1.5, row: 5.5 })).toEqual({ col: 2, row: 5 });
    expect(aimAt(defaultConfig, target, { col: 1.9, row: 1.9 })).toEqual({ col: 2, row: 2 });
    expect(aimAt(defaultConfig, target, { col: 5.2, row: 1.4 })).toEqual({ col: 5, row: 2 });
    expect(aimAt(defaultConfig, target, { col: 2.1, row: 2.1 })).toEqual({ col: 2, row: 2 });
  });

  test("Far from any wall", () => {
    expect(aimAt(defaultConfig, target, { col: 13.5, row: 15.5 })).toEqual({ col: 13, row: 15 });
    expect(aimAt(defaultConfig, target, { col: 0.5, row: 5.5 })).toEqual({ col: 0, row: 5 });
  });
});

describe("Choosing an opponent", () => {
  const state = battle(4);

  test("Switch target", () => {
    expect(viewMatch(state, "a", "c").mainBoard).toBe("c");
    expect(moveOf(fireAt(state, player(state, "a"), "c", { col: 2.5, row: 2.5 }))).toMatchObject({ targetId: "c" });
  });

  test("Opponent shown is eliminated", () => {
    const without = eliminate(state, ["c"], BATTLE).state;
    expect(viewMatch(without, "a", "c").mainBoard).toBe("d");
    expect(opponentToShow(eliminate(state, ["d"], BATTLE).state, "a", "d")).toBe("b");
  });

  test("Next Battle", () => {
    const next = { ...state, round: 2 };
    expect(viewMatch(next, "a", "d").mainBoard).toBe("d");
  });
});

describe("Dragging a piece", () => {
  const { state, hover } = rebuildWith("###/#..");
  const lowest = (h: Hover) => Math.max(...hoverTiles(state, h).map(({ row }) => row));

  test("Finger lifted", () => {
    const moved = dragTo(state, hover, { col: 12.5, row: 15.5 });
    expect(lowest(moved)).toBe(13);
    expect(moved.col).toBe(11);
    // Nothing but Place makes a move, so lifting the finger leaves the match as it was.
    expect(blockedTiles(state, player(state, "a"), moved)).toEqual([]);
  });

  test("Reaching the bottom row", () => {
    expect(lowest(dragTo(state, hover, { col: 8, row: 21.2 }))).toBe(19);
    expect(lowest(dragTo(state, hover, { col: 8, row: 40 }))).toBe(19);
  });

  test("Dragging past the side", () => {
    for (const col of [-5, 30]) {
      for (const tile of hoverTiles(state, dragTo(state, hover, { col, row: -5 }))) {
        expect(tile.col).toBeGreaterThanOrEqual(0);
        expect(tile.col).toBeLessThan(16);
        expect(tile.row).toBeGreaterThanOrEqual(0);
      }
    }
  });
});

describe("Rotating a piece", () => {
  test("Rotate at the edge", () => {
    const { state, hover } = rebuildWith("####");
    const vertical: Hover = { ...hover, rotation: 1, col: 15, row: 8 };
    expect(hoverTiles(state, rotate(state, vertical)).map(({ col }) => col).sort((a, b) => a - b)).toEqual([12, 13, 14, 15]);
  });

  test.each(["####", "###/#..", "##/#.", "###/.#./.#.", ".##/##."])("four turns of %s end where they started", (rows) => {
    const { state, hover } = rebuildWith(rows);
    let turned = hover;
    for (let i = 0; i < 4; i++) turned = rotate(state, turned);
    expect(turned).toEqual(hover);
  });
});

describe("Showing whether a piece fits", () => {
  test("Partly over rubble", () => {
    const { state, hover } = rebuildWith("####");
    const there = { ...hover, col: 10, row: 1 };
    expect(blockedTiles(state, player(state, "a"), there)).toEqual([]);
    const rubble = rubbleBlocks(withPlayer(state, "a", (p) => setGround(p, "rubble", [12, 1])));
    expect(blockedTiles(rubble, player(rubble, "a"), there)).toEqual([{ col: 12, row: 1 }]);
  });

  test("Over rubble that can be built on", () => {
    const { state, hover } = rebuildWith("####");
    const rubble = withPlayer(state, "a", (p) => setGround(p, "rubble", [12, 1]));
    expect(blockedTiles(rubble, player(rubble, "a"), { ...hover, col: 10, row: 1 })).toEqual([]);
  });
});

describe("Placing a piece", () => {
  const { state, hover } = rebuildWith("####");
  const there = { ...hover, col: 10, row: 1 };

  test("Valid place", () => {
    const after = accept(state, moveOf(placeHover(state, player(state, "a"), there))).state;
    for (const col of [10, 11, 12, 13]) expect(player(after, "a").ground[at(col, 1)]).toBe("wall");
    const next = hoverNext(after, player(after, "a"), there)!;
    expect(next).toMatchObject({ piece: 1, rotation: 0, col: 10, row: 1 });
  });

  test("Piece does not fit", () => {
    const over = { ...hover, col: 1, row: 2 };
    expect(placeHover(state, player(state, "a"), over)).toEqual({ notice: "The piece doesn't fit there" });
  });

  test("Double tap", () => {
    const move = moveOf(placeHover(state, player(state, "a"), there));
    const after = accept(state, move).state;
    // The next piece hovers over the walls just built, so a second tap builds nothing.
    const next = hoverNext(after, player(after, "a"), there)!;
    expect(placeHover(after, player(after, "a"), next)).toHaveProperty("notice");
    expect(applyMove(after, move, after.time).rejection).toBe("not-current-piece");
  });
});
