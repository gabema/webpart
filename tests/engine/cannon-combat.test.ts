import { describe, expect, test } from "vitest";
import { advance, defaultConfig, eliminate, type Move } from "../../src/engine";
import {
  accept, addRing, ARM, at, battle, BATTLE, CHECK, fire, matchAt, ofType, openGround, player, REBUILD, reject, setGround, withPlayer,
} from "../helpers";

const cannon = (col: number, row: number): Move => ({ type: "placeCannon", playerId: "a", col, row });
const second = defaultConfig.castles[1];

describe("Cannon allowance", () => {
  test("First round", () => {
    expect(player(matchAt(ARM), "a").cannonsToPlace).toBe(2);
  });

  test("Home and another castle", () => {
    const state = withPlayer(matchAt(REBUILD), "a", (p) => addRing(p, second!, 1));
    expect(player(advance(state, CHECK).state, "a").cannonsToPlace).toBe(3);
  });

  test("Home castle is open", () => {
    const state = withPlayer(matchAt(REBUILD), "a", (p) => {
      openGround(p);
      addRing(p, second!, 2);
    });
    expect(player(advance(state, CHECK).state, "a").cannonsToPlace).toBe(1);
  });

  test("Unused cannons", () => {
    const { state } = accept(matchAt(ARM), cannon(3, 3));
    expect(player(advance(state, BATTLE).state, "a").cannonsToPlace).toBe(0);
    expect(player(advance(state, CHECK).state, "a").cannonsToPlace).toBe(2);
  });
});

describe("Cannon placement", () => {
  const state = matchAt(ARM);

  test("Valid cannon placement", () => {
    const { state: after, events } = accept(state, cannon(3, 3));
    expect(player(after, "a")).toMatchObject({ cannonsToPlace: 1, cannons: [{ col: 3, row: 3 }] });
    expect(events).toMatchObject([{ type: "cannonPlaced", playerId: "a", col: 3, row: 3 }]);
  });

  test("Partly blocked placement", () => {
    reject(state, cannon(2, 3), "blocked"); // wall
    reject(state, cannon(4, 4), "blocked"); // castle
    reject(accept(state, cannon(3, 3)).state, cannon(4, 3), "blocked"); // cannon
    reject(state, cannon(11, 3), "blocked"); // not enclosed
    reject(state, cannon(15, 19), "blocked"); // partly off the grid
  });

  test("Allowance used up", () => {
    let { state: after } = accept(state, cannon(3, 3));
    after = accept(after, cannon(6, 3)).state;
    reject(after, cannon(3, 6), "no-cannons-left");
  });
});

describe("Undoing a cannon", () => {
  const placed = accept(matchAt(ARM), cannon(3, 3)).state;
  const remove: Move = { type: "removeCannon", playerId: "a", cannonId: player(placed, "a").cannons[0]!.id };

  test("Remove a new cannon", () => {
    const { state } = accept(placed, remove);
    expect(player(state, "a")).toMatchObject({ cannons: [], cannonsToPlace: 2 });
    accept(state, cannon(3, 3));
  });

  test("Remove an old cannon", () => {
    reject(advance(placed, CHECK).state, remove, "cannon-from-earlier-round");
  });

  test("another player's cannon cannot be removed", () => {
    reject(placed, { ...remove, playerId: "b" }, "unknown-cannon");
  });
});

describe("Cannons are permanent", () => {
  test("Shot at a cannon", () => {
    const { state } = accept(battle(), fire("a", "b", 3, 3));
    const after = advance(state, BATTLE + 2_000).state;
    expect(player(after, "b").cannons).toHaveLength(2);
    expect(player(after, "a").score).toBe(0);
    expect(player(advance(after, CHECK).state, "b").cannons).toHaveLength(2);
  });
});

describe("Cannons able to fire", () => {
  test("Wall breached during Battle", () => {
    let { state } = accept(battle(), fire("a", "b", 2, 2));
    state = advance(state, BATTLE + 2_000).state;
    expect(player(state, "b").ground[at(2, 2)]).toBe("rubble");
    accept(state, fire("b", "a", 2, 2));
    accept(state, fire("b", "a", 2, 2), BATTLE + 15_000);
  });

  test("Cannon left outside", () => {
    let { state } = accept(matchAt(ARM), cannon(3, 3));
    state = accept(state, cannon(6, 6)).state;
    // Move the wall so that it encloses only the second cannon.
    state = withPlayer(state, "a", (p) => {
      openGround(p);
      addRing(p, { col: 7, row: 7 }, 2);
    });
    state = advance(state, BATTLE).state;
    expect(player(state, "a").cannons.map(({ canFire }) => canFire)).toEqual([false, true]);
    state = accept(state, fire("a", "b", 2, 2)).state;
    reject(state, fire("a", "b", 2, 2), "no-cannon-ready");
  });
});

describe("Firing", () => {
  test("All cannons are busy", () => {
    let { state } = accept(battle(), fire("a", "b", 2, 2));
    state = accept(state, fire("a", "b", 3, 2)).state;
    expect(state.balls.map(({ cannonId }) => cannonId)).toEqual(player(state, "a").cannons.map(({ id }) => id));
    reject(state, fire("a", "b", 4, 2), "no-cannon-ready", BATTLE + 1_999);
    accept(state, fire("a", "b", 4, 2), BATTLE + 2_000);
  });

  test("Invalid target", () => {
    const state = battle(3);
    reject(state, fire("a", "a", 2, 2), "invalid-target");
    reject(state, fire("a", "b", -1, 2), "invalid-target");
    reject(state, fire("a", "b", 2.5, 2), "invalid-target");
    reject(state, fire("a", "nobody", 2, 2), "invalid-target");
    reject(eliminate(state, ["b"], BATTLE).state, fire("a", "b", 2, 2), "invalid-target");
  });

  test("Target without a wall", () => {
    const { events } = accept(battle(), fire("a", "b", 12, 12), BATTLE + 700);
    expect(events).toMatchObject([{ type: "shotFired", time: BATTLE + 700, landsAt: BATTLE + 2_700 }]);
  });
});

describe("Landing", () => {
  test("Hit", () => {
    const { state } = accept(battle(), fire("a", "b", 4, 2));
    const before = player(state, "b").ground;
    expect(player(advance(state, BATTLE + 1_999).state, "b").ground).toEqual(before);
    const after = player(advance(state, BATTLE + 2_000).state, "b").ground;
    expect(after.flatMap((tile, i) => (tile === before[i] ? [] : [[i, tile]]))).toEqual([[at(4, 2), "rubble"]]);
  });

  test("Two balls on the same tile", () => {
    let { state } = accept(battle(), fire("a", "b", 4, 2));
    state = accept(state, fire("a", "b", 4, 2), BATTLE + 100).state;
    const { state: after, events } = advance(state, BATTLE + 3_000);
    expect(ofType(events, "ballLanded").map(({ destroyedWall }) => destroyedWall)).toEqual([true, false]);
    expect(player(after, "a").score).toBe(2);
  });
});

describe("Rubble lifetime", () => {
  const state = withPlayer(matchAt(REBUILD), "a", (p) => setGround(p, "rubble", [11, 15]));

  test("Rubble during Rebuild", () => {
    const { piece } = player(state, "a");
    const place = { type: "placePiece", playerId: "a", piece: piece!, rotation: 0, col: 11, row: 15 } as const;
    const open = withPlayer(state, "a", (p) => setGround(p, "open", [11, 15]));
    const { events } = accept(open, place);
    expect(ofType(events, "wallsBuilt")[0]!.tiles).toContainEqual({ col: 11, row: 15 });
    reject(state, place, "blocked");
  });

  test("Rubble has cleared", () => {
    const inside = withPlayer(state, "a", (p) => setGround(p, "rubble", [3, 3]));
    const next = advance(inside, CHECK).state;
    expect(player(next, "a").ground).not.toContain("rubble");
    accept(next, cannon(3, 3));
  });
});
