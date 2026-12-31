import type { Config, Position } from "./config";

export type Phase = "claim" | "arm" | "battle" | "rebuild" | "finished";
export type Ground = "open" | "wall" | "rubble";

export interface Cannon {
  readonly id: number;
  /** Top-left of its 2 by 2 tiles. */
  readonly col: number;
  readonly row: number;
  readonly placedInRound: number;
  /** Set when Battle starts and unchanged until the next one. */
  canFire: boolean;
}

export interface Ball {
  readonly playerId: string;
  readonly cannonId: number;
  readonly targetId: string;
  readonly col: number;
  readonly row: number;
  readonly landsAt: number;
}

export interface Player {
  readonly id: string;
  active: boolean;
  /** Index into the castle list. Changeable during Claim, then fixed. */
  home: number | null;
  /** Row by row, `cols * rows` long. */
  ground: Ground[];
  /** In the order they were placed. */
  cannons: Cannon[];
  cannonsToPlace: number;
  /** Position in this Rebuild's piece sequence, or null with no piece. */
  piece: number | null;
  score: number;
  wallsDestroyed: number;
}

export interface Result {
  /** One player, or several for a draw. */
  readonly winners: readonly string[];
}

/** Plain data: safe to serialize as JSON and restore. */
export interface MatchState {
  readonly config: Config;
  readonly seed: number;
  time: number;
  phase: Phase;
  phaseStartedAt: number;
  /** 0 during Claim, then 1 and up. */
  round: number;
  players: Player[];
  /** In the order they were fired. */
  balls: Ball[];
  nextCannonId: number;
  result: Result | null;
}

export type Move =
  | { readonly type: "claim"; readonly playerId: string; readonly castle: number }
  | ({ readonly type: "placeCannon"; readonly playerId: string } & Position)
  | { readonly type: "removeCannon"; readonly playerId: string; readonly cannonId: number }
  | ({ readonly type: "fire"; readonly playerId: string; readonly targetId: string } & Position)
  | ({
      readonly type: "placePiece";
      readonly playerId: string;
      readonly piece: number;
      /** Clockwise quarter turns. */
      readonly rotation: number;
    } & Position);

export type Rejection =
  | "match-finished"
  | "unknown-player"
  | "eliminated"
  | "wrong-phase"
  | "phase-closed"
  | "invalid-castle"
  | "no-cannons-left"
  | "blocked"
  | "unknown-cannon"
  | "cannon-from-earlier-round"
  | "invalid-target"
  | "no-cannon-ready"
  | "not-current-piece"
  | "invalid-rotation";

export type EventBody =
  | { readonly type: "phaseStarted"; readonly phase: Phase; readonly round: number }
  | { readonly type: "castleChosen"; readonly playerId: string; readonly castle: number }
  | { readonly type: "homeFixed"; readonly playerId: string; readonly castle: number }
  | { readonly type: "cannonsEarned"; readonly playerId: string; readonly count: number }
  | ({ readonly type: "cannonPlaced"; readonly playerId: string; readonly cannonId: number } & Position)
  | { readonly type: "cannonRemoved"; readonly playerId: string; readonly cannonId: number }
  | ({ readonly type: "shotFired" } & Ball)
  | ({ readonly type: "ballLanded"; readonly destroyedWall: boolean } & Ball)
  | {
      readonly type: "pieceReady";
      readonly playerId: string;
      /** Null when nothing fits. */
      readonly piece: number | null;
      readonly shape: number | null;
    }
  | { readonly type: "wallsBuilt"; readonly playerId: string; readonly tiles: readonly Position[] }
  | { readonly type: "rubbleCleared"; readonly playerId: string }
  | { readonly type: "landScored"; readonly playerId: string; readonly points: number }
  | { readonly type: "playerEliminated"; readonly playerId: string }
  | ({ readonly type: "matchFinished" } & Result);

export type MatchEvent = EventBody & { readonly time: number };

export interface Update {
  readonly state: MatchState;
  readonly events: readonly MatchEvent[];
}

export interface MoveUpdate extends Update {
  /** Null when the move was accepted. */
  readonly rejection: Rejection | null;
}
