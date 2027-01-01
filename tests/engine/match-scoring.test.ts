import { describe, expect, test } from "vitest";
import { advance, eliminate, type MatchState, type Player } from "../../src/engine";
import { accept, addRing, battle, BATTLE, CHECK, fire, matchAt, ofType, openGround, player, REBUILD, reject, withPlayer } from "../helpers";

/** Sets each player's points and destroyed walls. Players without walls fail the next Check with 0 land points. */
function setUp(state: MatchState, players: Record<string, { score: number; walls?: number; fails?: boolean }>) {
  for (const [id, { score, walls = 0, fails = false }] of Object.entries(players)) {
    state = withPlayer(state, id, (p: Player) => {
      p.score = score;
      p.wallsDestroyed = walls;
      if (fails) openGround(p);
    });
  }
  return state;
}

/** Rebuild of the last round. */
const lastRebuild = (players = 2): MatchState => ({ ...matchAt(REBUILD, players), round: 8 });
const resultAtCheck = (state: MatchState) => advance(state, CHECK).state.result;

describe("Points for land", () => {
  test("Intact starting wall", () => {
    const { state, events } = advance(battle(), CHECK);
    expect(state.players.map(({ score }) => score)).toEqual([25, 25]);
    expect(ofType(events, "landScored").map(({ points }) => points)).toEqual([25, 25]);
  });

  test("Land enclosed without a castle", () => {
    const state = withPlayer(matchAt(REBUILD), "a", (p) => {
      openGround(p);
      addRing(p, { col: 13, row: 3 }, 2); // 9 tiles inside
      for (const row of [2, 3, 4]) p.ground[row * 16 + 12] = "wall"; // leaves 6
    });
    expect(player(advance(state, CHECK).state, "a")).toMatchObject({ score: 6, active: false });
  });
});

describe("Points for walls", () => {
  test("Two players hit the same tile", () => {
    let { state } = accept(battle(3), fire("b", "c", 2, 2));
    state = accept(state, fire("a", "c", 2, 2)).state;
    state = advance(state, BATTLE + 2_000).state;
    expect(player(state, "b")).toMatchObject({ score: 2, wallsDestroyed: 1 });
    expect(player(state, "a")).toMatchObject({ score: 0, wallsDestroyed: 0 });
  });
});

describe("Last player standing", () => {
  test("Survivor has fewer points", () => {
    const state = setUp(matchAt(REBUILD), { a: { score: 500, fails: true }, b: { score: 0 } });
    expect(resultAtCheck(state)).toEqual({ winners: ["b"] });
  });
});

describe("Round limit", () => {
  test("Eliminated player has the highest score", () => {
    const three = eliminate(lastRebuild(3), ["c"], REBUILD).state;
    const state = setUp(three, { a: { score: 10 }, b: { score: 20 }, c: { score: 900 } });
    const { state: after, events } = advance(state, CHECK);
    expect(after).toMatchObject({ phase: "finished", round: 8, result: { winners: ["b"] } });
    expect(events.at(-1)?.type).toBe("matchFinished");
  });

  test("a match does not end early", () => {
    expect(advance({ ...matchAt(REBUILD), round: 7 }, CHECK).state).toMatchObject({ phase: "arm", round: 8 });
  });
});

describe("Everyone eliminated together", () => {
  test("Last two fail together", () => {
    const state = setUp(matchAt(REBUILD), { a: { score: 64, fails: true }, b: { score: 80, fails: true } });
    expect(resultAtCheck(state)).toEqual({ winners: ["b"] });
  });

  test("Last two are removed together", () => {
    const state = setUp(matchAt(REBUILD), { a: { score: 64 }, b: { score: 80 } });
    expect(eliminate(state, ["a", "b"], REBUILD).state.result).toEqual({ winners: ["b"] });
  });

  test("a player eliminated earlier cannot win", () => {
    const three = eliminate(matchAt(REBUILD, 3), ["c"], REBUILD).state;
    const state = setUp(three, { a: { score: 1, fails: true }, b: { score: 2, fails: true }, c: { score: 900 } });
    expect(resultAtCheck(state)).toEqual({ winners: ["b"] });
  });
});

describe("Ties", () => {
  test("Tie decided by walls", () => {
    const state = setUp(lastRebuild(), { a: { score: 75, walls: 15 }, b: { score: 75, walls: 20 } });
    const after = advance(state, CHECK).state;
    expect(after.players.map(({ score }) => score)).toEqual([100, 100]);
    expect(after.result).toEqual({ winners: ["b"] });
  });

  test("Draw", () => {
    const state = setUp(lastRebuild(3), {
      a: { score: 75, walls: 15 },
      b: { score: 75, walls: 15 },
      c: { score: 10, walls: 40 },
    });
    expect(resultAtCheck(state)).toEqual({ winners: ["a", "b"] });
  });
});

describe("Finished match", () => {
  test("Shot after the match ends", () => {
    const { state } = eliminate(battle(), ["a"], BATTLE);
    reject(state, fire("b", "a", 2, 2), "match-finished", BATTLE + 60_000);
    expect(eliminate(state, ["b"], BATTLE + 60_000).state.result).toEqual({ winners: ["b"] });
  });
});
