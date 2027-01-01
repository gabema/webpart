import { describe, expect, test } from "vitest";
import { advance, applyMove, createMatch, defaultConfig, eliminate, type MatchState, type Move } from "../../src/engine";
import {
  accept, addRing, ARM, at, battle, BATTLE, CHECK, fire, matchAt, ofType, openGround, player, REBUILD, reject, setGround, withPlayer,
} from "../helpers";

/** A valid placement of the current piece on open land at the bottom right. */
const place = (state: MatchState, playerId: string): Move => ({
  type: "placePiece",
  playerId,
  piece: player(state, playerId).piece!,
  rotation: 0,
  col: 11,
  row: 15,
});

describe("Match setup", () => {
  test("Valid player count", () => {
    const state = createMatch(["a", "b", "c"], 1);
    expect(state.phase).toBe("claim");
    expect(state.players.map(({ active }) => active)).toEqual([true, true, true]);
  });

  test("Invalid player count", () => {
    expect(() => createMatch(["a"], 1)).toThrow();
    expect(() => createMatch(["a", "b", "c", "d", "e"], 1)).toThrow();
  });

  test("repeated IDs and unusable seeds are refused", () => {
    expect(() => createMatch(["a", "a"], 1)).toThrow();
    for (const seed of [-1, 1.5, NaN, 2 ** 32]) expect(() => createMatch(["a", "b"], seed)).toThrow();
  });
});

describe("Phase order", () => {
  test("First round begins", () => {
    expect(matchAt(ARM - 1)).toMatchObject({ phase: "claim", round: 0 });
    expect(matchAt(ARM)).toMatchObject({ phase: "arm", round: 1 });
  });

  test("Next round begins", () => {
    const { state, events } = advance(matchAt(CHECK - 1), CHECK);
    expect(state).toMatchObject({ phase: "arm", round: 2, phaseStartedAt: CHECK });
    expect(ofType(events, "phaseStarted")).toEqual([{ type: "phaseStarted", phase: "arm", round: 2, time: CHECK }]);
  });
});

describe("Phase length", () => {
  test("Arm closes", () => {
    expect(matchAt(ARM + 10_249).phase).toBe("arm");
    expect(matchAt(ARM + 10_250).phase).toBe("battle");
  });

  test("every phase has its full length", () => {
    const { events } = advance(createMatch(["a", "b"], 1), CHECK);
    expect(ofType(events, "phaseStarted").map(({ phase, time }) => [phase, time])).toEqual([
      ["arm", 10_250],
      ["battle", 20_500],
      ["rebuild", 35_750],
      ["arm", 61_000],
    ]);
  });

  test("Everyone finishes early", () => {
    let state = createMatch(["a", "b"], 1);
    state = accept(state, { type: "claim", playerId: "a", castle: 0 }, 3_000).state;
    state = accept(state, { type: "claim", playerId: "b", castle: 1 }, 3_000).state;
    expect(advance(state, 10_249).state.phase).toBe("claim");
  });
});

describe("Battle waits for balls in the air", () => {
  test("Ball in the air at the end", () => {
    const { state } = accept(battle(), fire("a", "b", 2, 2), BATTLE + 15_100);
    expect(advance(state, BATTLE + 17_099).state.phase).toBe("battle");
    const after = advance(state, BATTLE + 17_100);
    expect(after.state).toMatchObject({ phase: "rebuild", phaseStartedAt: BATTLE + 17_100 });
    expect(player(after.state, "b").ground[at(2, 2)]).toBe("rubble");
    expect(player(after.state, "a").score).toBe(2);
  });

  test("Shot while waiting for the last ball", () => {
    const { state } = accept(battle(), fire("a", "b", 2, 2), BATTLE + 15_249);
    reject(state, fire("b", "a", 2, 2), "phase-closed", BATTLE + 15_250);
    reject(state, fire("b", "a", 2, 2), "phase-closed", BATTLE + 16_000);
  });
});

describe("Claiming a home castle", () => {
  test("Changed choice", () => {
    let state = createMatch(["a", "b"], 1);
    state = accept(state, { type: "claim", playerId: "a", castle: 0 }).state;
    state = accept(state, { type: "claim", playerId: "a", castle: 2 }, 9_000).state;
    const a = player(advance(state, ARM).state, "a");
    expect(a.home).toBe(2);
    expect(a.ground.filter((tile) => tile === "wall")).toHaveLength(24);
    expect(a.ground[at(2, 11)]).toBe("wall");
    expect(a.ground[at(2, 2)]).toBe("open");
  });

  test("No choice made", () => {
    const homes = (seed: number) =>
      advance(createMatch(["a", "b", "c", "d"], seed), ARM).state.players.map(({ home }) => home);
    expect(homes(5)).toEqual(homes(5));
    const all = new Set(Array.from({ length: 20 }, (_, seed) => homes(seed)).flat());
    expect(all).toEqual(new Set([0, 1, 2]));
  });

  test("a castle that does not exist is refused", () => {
    const state = createMatch(["a", "b"], 1);
    for (const castle of [-1, 3, 0.5]) reject(state, { type: "claim", playerId: "a", castle }, "invalid-castle");
  });
});

describe("Move validation", () => {
  const state = matchAt(REBUILD);

  test("Move in the late window", () => {
    accept(state, place(state, "a"), REBUILD + 25_200);
  });

  test("Move at the closing moment", () => {
    accept(state, place(state, "a"), REBUILD + 25_249);
    reject(state, place(state, "a"), "wrong-phase", REBUILD + 25_250);
  });

  test("Move in the wrong phase", () => {
    reject(matchAt(ARM), fire("a", "b", 2, 2), "wrong-phase");
  });

  test("Move from an eliminated player", () => {
    const three = matchAt(REBUILD, 3);
    const move = place(three, "a");
    reject(eliminate(three, ["a"], three.time).state, move, "eliminated");
  });

  test("a move from someone not in the match is refused", () => {
    reject(state, { type: "claim", playerId: "x", castle: 0 }, "unknown-player");
  });
});

describe("Elimination at Check", () => {
  test("Only another castle is enclosed", () => {
    const state = withPlayer(matchAt(REBUILD), "a", (p) => {
      openGround(p);
      addRing(p, defaultConfig.castles[1]!, 2);
    });
    expect(player(advance(state, CHECK).state, "a")).toMatchObject({ active: true, home: 0 });
  });

  test("No castle is enclosed", () => {
    const state = withPlayer(matchAt(REBUILD), "a", (p) => {
      openGround(p);
      addRing(p, { col: 13, row: 3 }, 2);
    });
    const after = advance(state, CHECK).state;
    expect(player(after, "a").active).toBe(false);
  });
});

describe("Elimination on request", () => {
  test("One of three players is removed", () => {
    const { state } = eliminate(battle(3), ["a"], BATTLE + 1_000);
    expect(state.phase).toBe("battle");
    accept(state, fire("b", "c", 2, 2));
  });

  test("One player remains", () => {
    const { state, events } = eliminate(battle(2), ["a"], BATTLE + 1_000);
    expect(state).toMatchObject({ phase: "finished", result: { winners: ["b"] } });
    expect(events.at(-1)).toEqual({ type: "matchFinished", winners: ["b"], time: BATTLE + 1_000 });
  });

  test("players who are already out are ignored", () => {
    const once = eliminate(battle(3), ["a"], BATTLE);
    const twice = eliminate(once.state, ["a"], BATTLE);
    expect(twice.events).toEqual([]);
    expect(twice.state).toEqual(once.state);
  });
});

describe("Effects of elimination", () => {
  test("walls and cannons turn to rubble that stays", () => {
    const { state } = eliminate(battle(3), ["a"], BATTLE);
    const later = advance(state, CHECK).state;
    for (const s of [state, later]) {
      const a = player(s, "a");
      expect(a.cannons).toEqual([]);
      expect(a.ground.filter((tile) => tile === "rubble")).toHaveLength(24 + 8);
      expect(a.ground).not.toContain("wall");
    }
  });

  test("Ball flying toward an eliminated player", () => {
    let { state } = accept(battle(3), fire("b", "a", 2, 2));
    state = eliminate(state, ["a"], BATTLE + 1_000).state;
    const { state: after, events } = advance(state, BATTLE + 2_000);
    expect(ofType(events, "ballLanded")).toMatchObject([{ destroyedWall: false }]);
    expect(player(after, "b").score).toBe(0);
  });

  test("Ball fired before elimination", () => {
    let { state } = accept(battle(3), fire("a", "b", 2, 2));
    state = eliminate(state, ["a"], BATTLE + 1_000).state;
    expect(player(advance(state, BATTLE + 2_000).state, "b").ground[at(2, 2)]).toBe("rubble");
  });
});

describe("Ordered event reporting", () => {
  test("Ball lands as a move arrives", () => {
    let { state } = accept(battle(), fire("a", "b", 2, 2));
    state = accept(state, fire("a", "b", 3, 2)).state;
    const { events } = accept(state, fire("a", "b", 4, 2), BATTLE + 2_000);
    expect(events.map(({ type }) => type)).toEqual(["ballLanded", "ballLanded", "shotFired"]);
    expect(ofType(events, "ballLanded").map(({ col }) => col)).toEqual([2, 3]);
  });

  test("a landing comes before the phase change at the same moment", () => {
    const { state } = accept(battle(), fire("a", "b", 2, 2), BATTLE + 13_250);
    const { events } = advance(state, REBUILD);
    expect(events.slice(0, 2)).toMatchObject([
      { type: "ballLanded", time: REBUILD },
      { type: "phaseStarted", phase: "rebuild", time: REBUILD },
    ]);
  });
});

describe("Repeatable matches", () => {
  test("Time stands still", () => {
    const { state } = accept(battle(), fire("a", "b", 2, 2), BATTLE + 500);
    const saved = structuredClone(state);
    const { state: same, events } = advance(state, state.time);
    expect(events).toEqual([]);
    expect(same).toEqual(saved);
  });

  test("time cannot go backward and must be whole", () => {
    expect(() => advance(matchAt(ARM), ARM - 1)).toThrow();
    expect(() => advance(matchAt(ARM), ARM + 0.5)).toThrow();
  });

  test("functions never change the state they are given", () => {
    const state = battle();
    const saved = structuredClone(state);
    applyMove(state, fire("a", "b", 2, 2), BATTLE + 100);
    eliminate(state, ["a"], BATTLE + 100);
    advance(state, CHECK);
    expect(state).toEqual(saved);
  });
});

test("rubble from round 1 does not stop round 2 from starting", () => {
  const state = withPlayer(matchAt(REBUILD), "a", (p) => {
    setGround(p, "rubble", [5, 2]);
    setGround(p, "wall", [4, 1], [5, 1], [6, 1]);
  });
  expect(advance(state, CHECK).state).toMatchObject({ phase: "arm", round: 2 });
});
