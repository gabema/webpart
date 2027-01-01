import { expect } from "vitest";
import {
  advance,
  applyMove,
  createMatch,
  defaultConfig,
  findEnclosed,
  type Ground,
  type MatchEvent,
  type MatchState,
  type Move,
  type MoveUpdate,
  type Player,
  type Position,
  type Rejection,
} from "../src/engine";

/** When each phase of round 1 starts if no ball delays the end of Battle. */
export const ARM = 10_250;
export const BATTLE = ARM + 10_250;
export const REBUILD = BATTLE + 15_250;
export const CHECK = REBUILD + 25_250;

/** A match in which everyone has claimed the first castle, advanced to `time`. */
export function matchAt(time: number, players = 2, seed = 1): MatchState {
  let state = createMatch(["a", "b", "c", "d"].slice(0, players), seed);
  for (const { id } of state.players) state = accept(state, { type: "claim", playerId: id, castle: 0 }, 0).state;
  return advance(state, time).state;
}

export function accept(state: MatchState, move: Move, time = state.time): MoveUpdate {
  const update = applyMove(state, move, time);
  expect(update.rejection).toBeNull();
  return update;
}

/** Checks that a move is rejected for `reason` and changes nothing. */
export function reject(state: MatchState, move: Move, reason: Rejection, time = state.time): void {
  const update = applyMove(state, move, time);
  expect(update.rejection).toBe(reason);
  expect(update.state).toEqual(advance(state, time).state);
}

export function player(state: MatchState, id: string): Player {
  const found = state.players.find((candidate) => candidate.id === id);
  if (!found) throw new Error(`No player ${id}`);
  return found;
}

/** A copy of the match with one player changed, to set up a situation directly. */
export function withPlayer(state: MatchState, id: string, change: (player: Player) => void): MatchState {
  const copy = structuredClone(state);
  change(player(copy, id));
  return copy;
}

/** The same match with Build on rubble turned off. */
export function rubbleBlocks(state: MatchState): MatchState {
  return { ...state, config: { ...state.config, buildOnRubble: false } };
}

export const at = (col: number, row: number): number => row * defaultConfig.cols + col;

export function setGround(target: Player, kind: Ground, ...tiles: [col: number, row: number][]): void {
  for (const [col, row] of tiles) target.ground[at(col, row)] = kind;
}

/** Adds a closed square wall whose sides are `distance` tiles from the center. */
export function addRing(target: Player, center: Position, distance: number): void {
  for (let row = center.row - distance; row <= center.row + distance; row++) {
    for (let col = center.col - distance; col <= center.col + distance; col++) {
      if (Math.max(Math.abs(col - center.col), Math.abs(row - center.row)) === distance) {
        setGround(target, "wall", [col, row]);
      }
    }
  }
}

export function openGround(target: Player): void {
  target.ground = target.ground.map(() => "open");
}

export function isEnclosed(target: Player, col: number, row: number): boolean {
  return findEnclosed(defaultConfig, target.ground)[at(col, row)]!;
}

export function ofType<T extends MatchEvent["type"]>(
  events: readonly MatchEvent[],
  type: T,
): Extract<MatchEvent, { type: T }>[] {
  return events.filter((event): event is Extract<MatchEvent, { type: T }> => event.type === type);
}

/** Round 1 Battle, where each player has 2 cannons able to fire. */
export function battle(players = 2): MatchState {
  let state = matchAt(ARM, players);
  for (const { id } of state.players) {
    state = accept(state, { type: "placeCannon", playerId: id, col: 3, row: 3 }).state;
    state = accept(state, { type: "placeCannon", playerId: id, col: 6, row: 3 }).state;
  }
  return advance(state, BATTLE).state;
}

export const fire = (playerId: string, targetId: string, col: number, row: number): Move => ({
  type: "fire",
  playerId,
  targetId,
  col,
  row,
});
