import { describe, expect, test } from "vitest";
import { advance, defaultConfig, type MatchState, type Move, shapeAt, shapeTiles } from "../../src/engine";
import { accept, ARM, at, CHECK, isEnclosed, matchAt, ofType, player, REBUILD, reject, rubbleBlocks, setGround, withPlayer } from "../helpers";

const place = (state: MatchState, playerId: string, col: number, row: number, rotation = 0): Move => ({
  type: "placePiece",
  playerId,
  piece: player(state, playerId).piece!,
  rotation,
  col,
  row,
});
const single = defaultConfig.shapes.findIndex((shape) => shape.join("/") === "#");
const four = defaultConfig.shapes.findIndex((shape) => shape.join("/") === "####");

/** Round 1's Rebuild in a match whose first piece is the given shape. */
function startingWith(shape: number): MatchState {
  for (let seed = 0; ; seed++) {
    const state = matchAt(REBUILD, 2, seed);
    if (shapeAt(state, 0) === shape) return state;
  }
}

describe("Piece shapes", () => {
  test("Valid shapes only", () => {
    const state = matchAt(REBUILD);
    const drawn = Array.from({ length: 1000 }, (_, i) => shapeAt(state, i));
    expect(new Set(drawn)).toEqual(new Set(defaultConfig.shapes.keys()));
    expect(new Set(drawn).size).toBe(13);
  });

  test("shapes have 1 to 5 joined tiles and none repeats another when rotated", () => {
    const seen = new Set<string>();
    for (const shape of defaultConfig.shapes) {
      const tiles = shapeTiles(shape, 0, { col: 0, row: 0 });
      expect(tiles.length).toBeGreaterThanOrEqual(1);
      expect(tiles.length).toBeLessThanOrEqual(5);
      const joined = [tiles[0]!];
      for (const tile of joined) {
        for (const other of tiles) {
          const touching = Math.abs(tile.col - other.col) + Math.abs(tile.row - other.row) === 1;
          if (touching && !joined.includes(other)) joined.push(other);
        }
      }
      expect(joined).toHaveLength(tiles.length);
      const turns = [0, 1, 2, 3].map((rotation) => key(shape, rotation));
      for (const turn of turns) expect(seen.has(turn)).toBe(false);
      for (const turn of turns) seen.add(turn);
    }
  });
});

function key(shape: readonly string[], rotation: number): string {
  return shapeTiles(shape, rotation, { col: 0, row: 0 })
    .map(({ col, row }) => `${col},${row}`)
    .sort()
    .join(" ");
}

describe("Shared piece sequence", () => {
  test("Players at different speeds", () => {
    let state = matchAt(REBUILD);
    const shapes: Record<string, (number | null)[]> = { a: [], b: [] };
    const record = (events: Parameters<typeof ofType>[0]) => {
      for (const event of ofType(events, "pieceReady")) shapes[event.playerId]!.push(event.shape);
    };
    record(advance(matchAt(REBUILD - 1), REBUILD).events);
    const spots = [[10, 0], [10, 4], [12, 14], [0, 11], [4, 11]] as const;
    const build = (id: string, count: number) => {
      for (const [col, row] of spots.slice(0, count)) {
        const update = accept(state, place(state, id, col, row));
        state = update.state;
        record(update.events);
      }
    };
    build("a", 5);
    build("b", 2);
    expect(player(state, "a").piece).toBe(5);
    expect(player(state, "b").piece).toBe(2);
    expect(shapes["b"]![2]).toBe(shapes["a"]![2]);
  });

  test("New sequence each round", () => {
    const one = accept(matchAt(REBUILD), place(matchAt(REBUILD), "a", 11, 15)).state;
    const between = advance(one, CHECK).state;
    expect(player(between, "a").piece).toBeNull();
    const two = advance(between, CHECK + (REBUILD - ARM)).state;
    expect(two).toMatchObject({ phase: "rebuild", round: 2 });
    expect(two.players.map(({ piece }) => piece)).toEqual([0, 0]);
    const sequence = (state: MatchState) => Array.from({ length: 20 }, (_, i) => shapeAt(state, i));
    expect(sequence(two)).not.toEqual(sequence(one));
  });
});

describe("Piece placement", () => {
  test("Valid piece placement", () => {
    const state = matchAt(REBUILD);
    const { state: after, events } = accept(state, place(state, "a", 11, 15));
    const expected = shapeTiles(defaultConfig.shapes[shapeAt(state, 0)]!, 0, { col: 11, row: 15 });
    expect(ofType(events, "wallsBuilt")).toMatchObject([{ playerId: "a", tiles: expected }]);
    for (const { col, row } of expected) expect(player(after, "a").ground[at(col, row)]).toBe("wall");
    expect(player(after, "a").piece).toBe(1);
    expect(player(after, "b")).toEqual(player(state, "b"));
  });

  test("Blocked placement", () => {
    const state = startingWith(four);
    reject(state, place(state, "a", 1, 2), "blocked"); // walls from column 2
    reject(state, place(state, "a", 3, 5), "blocked"); // castle at column 5
    reject(state, place(state, "a", 13, 0), "blocked"); // off the right edge
    reject(state, place(state, "a", 0, 17, 1), "blocked"); // off the bottom edge
    const changed = withPlayer(state, "a", (p) => {
      p.cannons.push({ id: 9, col: 12, row: 14, placedInRound: 1, canFire: true });
    });
    reject(changed, place(changed, "a", 10, 15), "blocked"); // cannon
  });

  test("Placement not touching other walls", () => {
    const state = startingWith(single);
    expect(isEnclosed(player(state, "a"), 4, 4)).toBe(true);
    accept(state, place(state, "a", 4, 4));
    accept(state, place(state, "a", 15, 19));
  });

  test("Hole is patched", () => {
    const holed = withPlayer(startingWith(single), "a", (p) => setGround(p, "rubble", [5, 2]));
    expect(isEnclosed(player(holed, "a"), 5, 5)).toBe(false);
    const after = player(accept(holed, place(holed, "a", 5, 2)).state, "a");
    expect(after.ground[at(5, 2)]).toBe("wall");
    expect(isEnclosed(after, 5, 5)).toBe(true);
  });

  const onRubble = withPlayer(startingWith(four), "a", (p) => setGround(p, "rubble", [11, 0]));

  test("Piece covers rubble and open land", () => {
    const after = player(accept(onRubble, place(onRubble, "a", 10, 0)).state, "a");
    expect([10, 11, 12, 13].map((col) => after.ground[at(col, 0)])).toEqual(["wall", "wall", "wall", "wall"]);
  });

  test("Rubble blocks a piece", () => {
    const state = rubbleBlocks(onRubble);
    reject(state, place(state, "a", 10, 0), "blocked");
    accept(state, place(state, "a", 12, 0));
  });

  test("pieces turn clockwise and are never mirrored", () => {
    const rows = (rotation: number) => key(["###", "#.."], rotation);
    expect(rows(0)).toBe("0,0 0,1 1,0 2,0");
    expect(rows(1)).toBe("0,0 1,0 1,1 1,2");
    expect(rows(2)).toBe("0,1 1,1 2,0 2,1");
    expect(rows(3)).toBe("0,0 0,1 0,2 1,2");
    const state = matchAt(REBUILD);
    for (const rotation of [-1, 4, 0.5]) reject(state, place(state, "a", 11, 15, rotation), "invalid-rotation");
  });
});

describe("Placement names its piece", () => {
  test("Same placement sent twice", () => {
    const state = matchAt(REBUILD);
    const move = place(state, "a", 11, 15);
    reject(accept(state, move).state, move, "not-current-piece");
  });
});

describe("Pieces that do not fit", () => {
  /** Fills the territory except for the given tiles. */
  const only = (state: MatchState, ...open: [number, number][]) =>
    withPlayer(state, "a", (p) => {
      p.ground = p.ground.map(() => "wall");
      setGround(p, "open", ...open);
    });

  test("Large piece with no room", () => {
    for (let seed = 0; ; seed++) {
      const start = matchAt(REBUILD, 2, seed);
      if (shapeAt(start, 0) !== single || shapeAt(start, 1) !== four) continue;
      const state = only(start, [0, 0], [4, 0], [8, 0]);
      const after = player(accept(state, place(state, "a", 0, 0)).state, "a");
      expect(after.piece).toBeGreaterThan(1);
      expect(shapeAt(start, after.piece!)).toBe(single);
      for (let skipped = 1; skipped < after.piece!; skipped++) expect(shapeAt(start, skipped)).not.toBe(single);
      return;
    }
  });

  test("Only rubble is left", () => {
    const start = only(startingWith(single), [0, 0]);
    const state = withPlayer(start, "a", (p) => setGround(p, "rubble", [15, 19]));
    const on = player(accept(state, place(state, "a", 0, 0)).state, "a");
    expect(shapeAt(state, on.piece!)).toBe(single);
    const off = rubbleBlocks(state);
    expect(player(accept(off, place(off, "a", 0, 0)).state, "a").piece).toBeNull();
  });

  test("No free tile", () => {
    const state = only(startingWith(single), [0, 0]);
    const { state: after, events } = accept(state, place(state, "a", 0, 0));
    expect(player(after, "a").piece).toBeNull();
    expect(ofType(events, "pieceReady")).toMatchObject([{ piece: null, shape: null }]);
    reject(after, { type: "placePiece", playerId: "a", piece: 1, rotation: 0, col: 0, row: 0 }, "not-current-piece");
  });
});
