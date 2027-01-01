import { describe, expect, test } from "vitest";
import { advance, eliminate, findEnclosed, type MatchState } from "../../src/engine";
import { BUTTONS, GAP, HEADER, layoutFor, SMALL_BOARDS } from "../../src/display/layout";
import { ballPosition, resultTitle, vibrate, viewMatch } from "../../src/display/match-view";
import { accept, ARM, at, battle, BATTLE, fire, matchAt, player, REBUILD, setGround, withPlayer } from "../helpers";

const view = (state: MatchState, chosen: string | null = null) => viewMatch(state, "a", chosen);

describe("Fitting the screen", () => {
  const height = (l: ReturnType<typeof layoutFor>) => HEADER + SMALL_BOARDS + BUTTONS + l.boardHeight;

  test("Smallest supported size", () => {
    const layout = layoutFor(360, 640, 16, 20, 4);
    expect(layout.tile).toBeGreaterThanOrEqual(20);
    expect(layout.boardWidth).toBeLessThanOrEqual(360);
    expect(height(layout)).toBeLessThanOrEqual(640);
  });

  test("Shorter screen", () => {
    for (const [w, h] of [[375, 553], [430, 932], [360, 560], [320, 480]] as const) {
      const layout = layoutFor(w, h, 16, 20, 4);
      expect(layout.boardWidth).toBeLessThanOrEqual(w + 0.001);
      expect(height(layout)).toBeLessThanOrEqual(h + 0.001);
    }
  });
});

describe("Button size", () => {
  test("Buttons at the smallest size", () => {
    const { smallWidth } = layoutFor(360, 640, 16, 20, 4);
    expect(smallWidth).toBeGreaterThanOrEqual(44);
    expect(smallWidth * 4 + GAP * 5).toBeLessThanOrEqual(360);
    for (const size of [HEADER, SMALL_BOARDS, BUTTONS]) expect(size).toBeGreaterThanOrEqual(44);
  });
});

describe("Main board per phase", () => {
  test("Battle starts", () => {
    expect(view(matchAt(BATTLE - 1)).mainBoard).toBe("a");
    expect(view(matchAt(BATTLE)).mainBoard).toBe("b");
  });

  test("Rebuild starts", () => {
    expect(view(matchAt(REBUILD), "b").mainBoard).toBe("a");
  });
});

describe("Telling tiles apart", () => {
  test("Wall is closed", () => {
    // The board shades whatever the rules call enclosed, straight from the current state.
    const open = withPlayer(matchAt(REBUILD), "a", (p) => setGround(p, "open", [5, 2]));
    const closed = withPlayer(open, "a", (p) => setGround(p, "wall", [5, 2]));
    const shaded = (state: MatchState) => findEnclosed(state.config, player(state, "a").ground)[at(4, 4)];
    expect([shaded(open), shaded(closed)]).toEqual([false, true]);
  });
});

describe("Small boards", () => {
  test("Own wall is hit", () => {
    const { state } = accept(battle(), fire("b", "a", 2, 2));
    const after = advance(state, BATTLE + 2_000).state;
    const own = view(after).smallBoards.find(({ isYou }) => isYou)!;
    expect(own.id).toBe("a");
    expect(player(after, own.id).ground[at(2, 2)]).toBe("rubble");
    expect(view(after).mainBoard).toBe("b");
  });

  test("Opponent is eliminated", () => {
    const boards = view(eliminate(battle(3), ["b"], BATTLE).state).smallBoards;
    expect(boards.map(({ isOut }) => isOut)).toEqual([false, true, false]);
  });
});

describe("Phase and time", () => {
  test("Time left in Arm", () => {
    const shown = view(matchAt(ARM + 4_000));
    expect(shown).toMatchObject({ title: "Round 1 · Arm", secondsLeft: 6 });
    expect(shown.instruction).not.toBe("");
    expect(view(matchAt(ARM + 10_100)).secondsLeft).toBe(0);
  });

  test("Waiting for the last ball", () => {
    const { state } = accept(battle(), fire("a", "b", 2, 2), BATTLE + 14_900);
    expect(view(advance(state, BATTLE + 15_000).state).secondsLeft).toBe(0);
    expect(view(advance(state, BATTLE + 16_500).state)).toMatchObject({ title: "Round 1 · Battle", secondsLeft: 0 });
  });
});

describe("Marking phase changes", () => {
  test("Phone without vibration", () => {
    expect(() => vibrate({})).not.toThrow();
    const patterns: unknown[] = [];
    vibrate({ vibrate: (pattern) => patterns.push(pattern) > 0 });
    expect(patterns).toEqual([80]);
  });
});

describe("Balls in the air", () => {
  const { state } = accept(battle(3), fire("a", "b", 2, 2));
  const later = advance(state, BATTLE + 1_000).state;

  test("Ball halfway", () => {
    const { col, row, progress } = ballPosition(later.balls[0]!, later, "a");
    expect(progress).toBe(0.5);
    expect(col).toBe((8 + 2.5) / 2);
    expect(row).toBe((20 + 2.5) / 2);
  });

  test("Switching to a board under fire", () => {
    const { state: more } = accept(later, fire("c", "b", 8, 8));
    const shown = view(advance(more, BATTLE + 1_500).state, "b").mainBoard;
    const now = advance(more, BATTLE + 1_500).state;
    const balls = now.balls.filter(({ targetId }) => targetId === shown);
    expect(balls.map((ball) => ballPosition(ball, now, "a").progress)).toEqual([0.75, 0.25]);
  });
});

describe("Cannon status", () => {
  test("One ball in the air", () => {
    expect(view(accept(battle(), fire("a", "b", 2, 2)).state).cannonStatus).toBe("1 of 2 ready");
    expect(view(matchAt(ARM)).cannonStatus).toBe("2 left to place");
    expect(view(matchAt(REBUILD)).cannonStatus).toBeNull();
  });
});

describe("Result screen", () => {
  const names = new Map([["a", "You"], ["b", "Ash"], ["c", "Birch"]]);

  test("Draw", () => {
    expect(resultTitle(["a", "b"], names, "a")).toBe("Draw: You and Ash");
    expect(resultTitle(["a", "b", "c"], names, "a")).toBe("Draw: You, Ash and Birch");
  });

  test("Player wins", () => {
    expect(resultTitle(["a"], names, "a")).toBe("You won");
    expect(resultTitle(["b"], names, "a")).toBe("Ash won");
  });
});
