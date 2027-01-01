import { describe, expect, test } from "vitest";
import {
  advance, applyMove, cannonTiles, createMatch, defaultConfig, findEnclosed, findFree, type MatchEvent, type MatchState, type Move, type Player, shapeAt, shapeTiles,
} from "../../src/engine";
import { at } from "../helpers";

type Random = () => number;

function seeded(seed: number): Random {
  let state = seed + 1;
  return () => {
    state = (Math.imul(state, 1664525) + 1013904223) >>> 0;
    return state / 2 ** 32;
  };
}

/** The best placement toward a square wall around the home castle, or a random one. */
function build(state: MatchState, player: Player, random: Random): Move | null {
  if (player.piece === null) return null;
  const free = findFree(defaultConfig, player);
  const home = defaultConfig.castles[player.home!]!;
  const missing = [3, 4].map((distance) =>
    player.ground.flatMap((tile, i) => {
      const away = Math.max(Math.abs((i % 16) - home.col), Math.abs(Math.floor(i / 16) - home.row));
      return away === distance && tile !== "wall" ? [i] : [];
    }),
  );
  const wanted = new Set(missing.find((tiles) => tiles.every((i) => free[i])) ?? []);
  const shape = defaultConfig.shapes[shapeAt(state, player.piece)]!;
  let best: Move | null = null;
  let bestValue = -Infinity;
  for (let rotation = 0; rotation < 4; rotation++) {
    for (let i = 0; i < 320; i++) {
      const position = { col: i % 16, row: Math.floor(i / 16) };
      const tiles = shapeTiles(shape, rotation, position);
      if (!tiles.every(({ col, row }) => col < 16 && row < 20 && free[at(col, row)])) continue;
      const value = tiles.filter(({ col, row }) => wanted.has(at(col, row))).length + random() / 2;
      if (value <= bestValue) continue;
      bestValue = value;
      best = { type: "placePiece", playerId: player.id, piece: player.piece, rotation, ...position };
    }
  }
  return best;
}

/** A random place where a cannon fits, or any random place if there is none. */
function cannonSpot(player: Player, random: Random): { col: number; row: number } {
  const free = findFree(defaultConfig, player);
  const enclosed = findEnclosed(defaultConfig, player.ground);
  const spots = player.ground.flatMap((_, i) => {
    const spot = { col: i % 16, row: Math.floor(i / 16) };
    return cannonTiles(spot).every(({ col, row }) => free[at(col, row)] && enclosed[at(col, row)]) ? [spot] : [];
  });
  return spots[Math.floor(random() * spots.length)] ?? { col: Math.floor(random() * 16), row: Math.floor(random() * 20) };
}

/** `accuracy` is how often a player aims at a wall. Accurate players also build less, so some matches end early. */
function choose(state: MatchState, player: Player, random: Random, accuracy: number): Move | null {
  const playerId = player.id;
  const pick = (limit: number) => Math.floor(random() * limit);
  switch (state.phase) {
    case "claim":
      return random() < 0.2 ? { type: "claim", playerId, castle: pick(4) } : null;
    case "arm":
      if (player.cannons.length > 0 && random() < 0.1) {
        return { type: "removeCannon", playerId, cannonId: player.cannons[pick(player.cannons.length)]!.id };
      }
      return { type: "placeCannon", playerId, ...cannonSpot(player, random) };
    case "battle": {
      const target = state.players[pick(state.players.length)]!;
      const walls = target.ground.flatMap((tile, i) => (tile === "wall" ? [i] : []));
      const tile = walls.length > 0 && random() < accuracy ? walls[pick(walls.length)]! : pick(320);
      return { type: "fire", playerId, targetId: target.id, col: tile % 16, row: Math.floor(tile / 16) };
    }
    case "rebuild":
      return random() < accuracy * 0.8 ? null : build(state, player, random);
    case "finished":
      return null;
  }
}

interface Played {
  readonly start: MatchState;
  readonly moves: readonly { move: Move; time: number }[];
  readonly events: readonly MatchEvent[];
  readonly final: MatchState;
}

/** Plays a match with random players, saving and restoring it as JSON along the way if asked. */
function play(players: number, seed: number, accuracy: number): Played {
  const random = seeded(seed);
  const start = createMatch(["a", "b", "c", "d"].slice(0, players), seed);
  const moves: { move: Move; time: number }[] = [];
  const events: MatchEvent[] = [];
  let state = start;
  while (state.phase !== "finished") {
    const time = state.time + 1 + Math.floor(random() * 400);
    const update = advance(state, time);
    events.push(...update.events);
    state = update.state;
    const player = state.players[Math.floor(random() * players)]!;
    const move = choose(state, player, random, accuracy);
    if (!move) continue;
    moves.push({ move, time });
    const moved = applyMove(state, move, time);
    events.push(...moved.events);
    state = moved.state;
  }
  return { start, moves, events, final: state };
}

function replay(
  { start, moves, final }: Played,
  options: { stepMs?: number; restoreEvery?: number },
): { events: MatchEvent[]; state: MatchState; restoredWithBalls: number } {
  const events: MatchEvent[] = [];
  let state = start;
  let restoredWithBalls = 0;
  const advanceTo = (time: number) => {
    const update = advance(state, time);
    events.push(...update.events);
    state = update.state;
  };
  const stepTo = (time: number) => {
    if (options.stepMs) while (state.time + options.stepMs < time) advanceTo(state.time + options.stepMs);
  };
  moves.forEach(({ move, time }, index) => {
    stepTo(time);
    const update = applyMove(state, move, time);
    events.push(...update.events);
    state = update.state;
    if (options.restoreEvery && index % options.restoreEvery === 0) {
      if (state.balls.length > 0) restoredWithBalls += 1;
      state = JSON.parse(JSON.stringify(state)) as MatchState;
    }
  });
  stepTo(final.time);
  advanceTo(final.time);
  return { events, state, restoredWithBalls };
}

/** Each player count has its own test file, so that they run at the same time. */
export function checkWholeMatches(players: number): void {
  describe(`Whole matches with ${players} random players`, { timeout: 30_000 }, () => {
    const matches = Array.from({ length: 8 }, (_, i) => play(players, players * 100 + i, [0, 0.1, 0.4, 1][i % 4]!));

    test("each one ends with a valid result", () => {
      for (const { final, events } of matches) {
        const { winners } = final.result!;
        expect(winners.length).toBeGreaterThan(0);
        expect(final.round).toBeLessThanOrEqual(8);
        expect(ofFinish(events)).toBe(1);
        expect(events.at(-1)).toMatchObject({ type: "matchFinished", winners });
        const survivors = final.players.filter(({ active }) => active);
        if (survivors.length > 0) for (const id of winners) expect(survivors.map((p) => p.id)).toContain(id);
      }
    });

    test("the matches cover short games, full-length games and hits", () => {
      expect(matches.some(({ final }) => final.round < 8)).toBe(true);
      expect(matches.some(({ final }) => final.round === 8 && final.players.filter((p) => p.active).length > 1)).toBe(true);
      expect(matches.some(({ final }) => final.players.some((p) => p.wallsDestroyed > 10))).toBe(true);
    });

    test("events are in time order", () => {
      for (const { events } of matches) {
        events.forEach((event, i) => expect(event.time).toBeGreaterThanOrEqual(events[i - 1]?.time ?? 0));
      }
    });

    test("Different time steps", () => {
      for (const match of matches) {
        const stepped = replay(match, { stepMs: 16 });
        expect(stepped.events).toEqual(match.events);
        expect(stepped.state).toEqual(match.final);
      }
    });

    test("Restore during Battle", () => {
      let restoredWithBalls = 0;
      for (const match of matches) {
        const restored = replay(match, { restoreEvery: 5 });
        restoredWithBalls += restored.restoredWithBalls;
        expect(restored.events).toEqual(match.events);
        expect(restored.state).toEqual(match.final);
      }
      expect(restoredWithBalls).toBeGreaterThan(3);
    });
  });
}

function ofFinish(events: readonly MatchEvent[]): number {
  return events.filter(({ type }) => type === "matchFinished").length;
}
