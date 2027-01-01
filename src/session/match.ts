import type { MatchEvent, MatchState, Move, Rejection } from "../engine";
import type { ClockStatus } from "./clock";
import type { SummaryCollector } from "./summary";

/** Why a move the player has already seen was taken back. */
export type UndoReason = Rejection | "paused" | "disconnected";

export interface ScreenStatus {
  readonly hidden: boolean;
  readonly sideways: boolean;
}

/** Another player whose phone holds the match up. */
export interface Waiting {
  readonly name: string;
  /** Null while nothing limits the wait, because the phone is only sideways. */
  readonly secondsLeft: number | null;
}

/** How a match ended when the rules did not decide it. */
export interface Ending {
  readonly title: string | null;
  readonly text: string;
}

/** A match as one player sees it, whoever the others are and wherever it runs. */
export interface Match {
  readonly myId: string;
  /** Names to show, with You for this player. */
  readonly names: ReadonlyMap<string, string>;
  readonly state: MatchState;
  readonly summary: SummaryCollector;
  readonly clock: {
    readonly status: ClockStatus;
    readonly secondsToResume: number;
    pause(): void;
    resume(): void;
  };
  /** One line about the match for the copied summary. */
  readonly setup: string;
  readonly over: boolean;
  readonly ending: Ending | null;
  /** Who paused on purpose, if it was another player. */
  readonly pausedBy: string | null;
  readonly waitingFor: Waiting | null;
  /** What leaving means, shown before the player confirms. */
  readonly leaveText: string;

  onUpdate(listener: (events: readonly MatchEvent[], state: MatchState) => void): void;
  onUndo(listener: (reason: UndoReason) => void): void;
  /** Moves the match on to the real time `now`, in milliseconds. */
  frame(now: number): void;
  /** Makes a move for the player. Moves are ignored while the match is paused. */
  move(move: Move): Rejection | null;
  setScreen(screen: ScreenStatus): void;
}
