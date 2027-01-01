import type { Ball, MatchState, Phase, Player, Position } from "../engine";
import { opponentToShow, readyCannons } from "../touch/touch";

export interface MatchView {
  readonly title: string;
  readonly instruction: string;
  readonly secondsLeft: number;
  /** Whose territory the main board shows. */
  readonly mainBoard: string;
  readonly cannonStatus: string | null;
  readonly smallBoards: readonly {
    readonly id: string;
    readonly score: number;
    readonly isYou: boolean;
    readonly isOut: boolean;
    readonly isShown: boolean;
  }[];
}

export const phaseNames: Record<Phase, string> = {
  claim: "Claim",
  arm: "Arm",
  battle: "Battle",
  rebuild: "Rebuild",
  finished: "Finished",
};

const instructions: Record<Phase, string> = {
  claim: "Tap a castle to make it home",
  arm: "Tap enclosed land to place cannons",
  battle: "Tap walls to fire",
  rebuild: "Close a wall around a castle",
  finished: "",
};

export function secondsLeft(state: MatchState): number {
  const { config } = state;
  const length = {
    claim: config.claimMs,
    arm: config.armMs,
    battle: config.battleMs,
    rebuild: config.rebuildMs,
    finished: 0,
  }[state.phase];
  return Math.max(Math.ceil((state.phaseStartedAt + length - state.time) / 1000), 0);
}

export function viewMatch(state: MatchState, myId: string, chosenId: string | null): MatchView {
  const me = state.players.find(({ id }) => id === myId)!;
  const mainBoard = (state.phase === "battle" ? opponentToShow(state, myId, chosenId) : null) ?? myId;
  return {
    title: state.round === 0 ? phaseNames[state.phase] : `Round ${state.round} · ${phaseNames[state.phase]}`,
    instruction: me.active ? instructions[state.phase] : "You're out. Watch the rest or leave",
    secondsLeft: secondsLeft(state),
    mainBoard,
    cannonStatus: me.active ? cannonStatus(state, me) : null,
    smallBoards: state.players.map((player) => ({
      id: player.id,
      score: player.score,
      isYou: player.id === myId,
      isOut: !player.active,
      isShown: player.id === mainBoard,
    })),
  };
}

function cannonStatus(state: MatchState, me: Player): string | null {
  if (state.phase === "arm") return `${me.cannonsToPlace} left to place`;
  if (state.phase !== "battle") return null;
  const { ready, total } = readyCannons(state, me);
  return `${ready} of ${total} ready`;
}

/** Where a ball is over its target's board, in tiles, and how far along it is from 0 to 1. */
export function ballPosition(ball: Ball, state: MatchState, myId: string): Position & { progress: number } {
  const { cols, rows, flightMs } = state.config;
  const progress = Math.min(Math.max(1 - (ball.landsAt - state.time) / flightMs, 0), 1);
  // The player's own shots come from the bottom of the screen and everyone else's from the top.
  const from = { col: cols / 2, row: ball.playerId === myId ? rows : 0 };
  const to = { col: ball.col + 0.5, row: ball.row + 0.5 };
  return {
    col: from.col + (to.col - from.col) * progress,
    row: from.row + (to.row - from.row) * progress,
    progress,
  };
}

/** Vibrates on phones that can. iPhone browsers cannot. */
export function vibrate(device: { vibrate?: Navigator["vibrate"] }): void {
  device.vibrate?.(80);
}

export function resultTitle(winners: readonly string[], names: ReadonlyMap<string, string>, myId: string): string {
  const named = winners.map((id) => names.get(id) ?? id);
  if (named.length > 1) return `Draw: ${named.slice(0, -1).join(", ")} and ${named.at(-1)}`;
  return winners[0] === myId ? "You won" : `${named[0]} won`;
}
