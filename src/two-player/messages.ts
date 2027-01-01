import type { Config, MatchEvent, MatchState, Move, Rejection } from "../engine";
import type { ClockStatus } from "../session/clock";
import type { SavedSummary } from "../session/summary";

/** Seats in the match. The host also runs it. */
export const HOST = "host";
export const GUEST = "guest";

/** Sent by both sides twice a second, and at once when something about the screen changes. */
export interface Beat {
  readonly type: "beat";
  /** The sender's own clock, returned in the echo to measure the round trip. */
  readonly sent: number;
  readonly hidden: boolean;
  readonly sideways: boolean;
  /** The sender has stopped hearing from the other side. */
  readonly deaf: boolean;
}

export interface Echo {
  readonly type: "echo";
  readonly sent: number;
  /** Match time on the host when it replied, or null when time stood still or a guest replied. */
  readonly time: number | null;
}

export interface Leave {
  readonly type: "leave";
  /** The sender was gone for too long, instead of leaving on purpose. */
  readonly timedOut: boolean;
}

export type ToHost =
  | { readonly type: "hello"; readonly version: string; readonly name: string; readonly seat: string | null }
  | { readonly type: "move"; readonly number: number; readonly move: Move }
  | { readonly type: "pause" }
  | { readonly type: "resume" }
  | Beat
  | Echo
  | Leave;

export interface Judged {
  readonly number: number;
  readonly rejection: Rejection | "paused" | null;
}

export interface ClockMessage {
  readonly type: "clock";
  readonly status: ClockStatus;
  readonly time: number;
  /** Until play resumes, while resuming. */
  readonly countdownMs: number;
  /** The seat that paused on purpose. */
  readonly pausedBy: string | null;
}

export type ToGuest =
  | {
      readonly type: "welcome";
      readonly version: string;
      readonly seat: string;
      readonly name: string;
      readonly config: Config;
      /** Set when the guest returns to a match that is still going. */
      readonly match: { readonly state: MatchState; readonly summary: SavedSummary } | null;
    }
  | { readonly type: "refused"; readonly reason: "version" | "full" }
  | { readonly type: "start"; readonly state: MatchState }
  | {
      readonly type: "update";
      readonly state: MatchState;
      readonly events: readonly MatchEvent[];
      readonly judged: Judged | null;
    }
  | ClockMessage
  | Beat
  | Echo
  | Leave;

// Checks. Anything that does not match exactly is ignored.

type Check = (value: unknown) => boolean;
type Fields = Record<string, unknown>;

const LONGEST_MESSAGE = 200_000;
const isBoolean: Check = (value) => typeof value === "boolean";
const isNumber: Check = (value) => typeof value === "number" && Number.isFinite(value) && value >= 0;
const isWhole: Check = (value) => Number.isSafeInteger(value);
const isText: Check = (value) => typeof value === "string" && value.length <= 200;
const oneOf = (...values: readonly unknown[]): Check => (value) => values.includes(value);
const orNull = (check: Check): Check => (value) => value === null || check(value);
const listOf = (check: Check, longest = 1_000): Check => (value) =>
  Array.isArray(value) && value.length <= longest && value.every(check);
const pair = (first: Check, second: Check): Check => (value) =>
  Array.isArray(value) && value.length === 2 && first(value[0]) && second(value[1]);
const object = (fields: Record<string, Check>): Check => (value) =>
  typeof value === "object" && value !== null && Object.entries(fields).every(([key, check]) => check((value as Fields)[key]));
const byType = (types: Record<string, Check>): Check => (value) => {
  const type = (value as Fields | null)?.["type"];
  return typeof type === "string" && Object.hasOwn(types, type) && types[type]!(value);
};

const isSeat = oneOf(HOST, GUEST);
const isPhase = oneOf("claim", "arm", "battle", "rebuild", "finished");
const place = { col: isWhole, row: isWhole };

const isMove = byType({
  claim: object({ playerId: isText, castle: isWhole }),
  placeCannon: object({ playerId: isText, ...place }),
  removeCannon: object({ playerId: isText, cannonId: isWhole }),
  fire: object({ playerId: isText, targetId: isText, ...place }),
  placePiece: object({ playerId: isText, piece: isWhole, rotation: isWhole, ...place }),
});

const isConfig = object({
  claimMs: isNumber, armMs: isNumber, battleMs: isNumber, rebuildMs: isNumber, lateMs: isNumber, flightMs: isNumber,
  maxRounds: isWhole, cols: isWhole, rows: isWhole, wallDistance: isWhole, homeCannons: isWhole, otherCannons: isWhole,
  landPoints: isNumber, wallPoints: isNumber, buildOnRubble: isBoolean,
  castles: listOf(object(place)),
  shapes: listOf(listOf(isText)),
});

const ballFields = { playerId: isSeat, cannonId: isWhole, targetId: isSeat, ...place, landsAt: isNumber };

const isState: Check = (value) => {
  const fits = object({
    config: isConfig,
    seed: isWhole,
    time: isNumber,
    phase: isPhase,
    phaseStartedAt: isNumber,
    round: isWhole,
    players: listOf(object({
      id: isSeat,
      active: isBoolean,
      home: orNull(isWhole),
      ground: listOf(oneOf("open", "wall", "rubble")),
      cannons: listOf(object({ id: isWhole, ...place, placedInRound: isWhole, canFire: isBoolean })),
      cannonsToPlace: isWhole,
      piece: orNull(isWhole),
      score: isNumber,
      wallsDestroyed: isWhole,
    })),
    balls: listOf(object(ballFields)),
    nextCannonId: isWhole,
    result: orNull(object({ winners: listOf(isSeat) })),
  })(value);
  if (!fits) return false;
  const { config, players } = value as MatchState;
  return (
    players.length === 2 && players[0]!.id === HOST && players[1]!.id === GUEST &&
    players.every(({ ground }) => ground.length === config.cols * config.rows)
  );
};

const byPlayer = { time: isNumber, playerId: isSeat };
const isEvent = byType({
  phaseStarted: object({ time: isNumber, phase: isPhase, round: isWhole }),
  castleChosen: object({ ...byPlayer, castle: isWhole }),
  homeFixed: object({ ...byPlayer, castle: isWhole }),
  cannonsEarned: object({ ...byPlayer, count: isWhole }),
  cannonPlaced: object({ ...byPlayer, cannonId: isWhole, ...place }),
  cannonRemoved: object({ ...byPlayer, cannonId: isWhole }),
  shotFired: object({ time: isNumber, ...ballFields }),
  ballLanded: object({ time: isNumber, ...ballFields, destroyedWall: isBoolean }),
  pieceReady: object({ ...byPlayer, piece: orNull(isWhole), shape: orNull(isWhole) }),
  wallsBuilt: object({ ...byPlayer, tiles: listOf(object(place)) }),
  rubbleCleared: object(byPlayer),
  landScored: object({ ...byPlayer, points: isNumber }),
  playerEliminated: object(byPlayer),
  matchFinished: object({ time: isNumber, winners: listOf(isSeat) }),
});

const isSummary = object({
  rounds: listOf(listOf(pair(isSeat, object({
    wallsLost: isWhole,
    piecesPlaced: isWhole,
    rebuild: (value) =>
      object({ kind: oneOf("neverOpen", "enclosed", "out", "open") })(value) &&
      ((value as Fields)["kind"] !== "enclosed" || isNumber((value as Fields)["secondsLeft"])),
  })))),
  outIn: listOf(pair(isSeat, isWhole)),
});

const shared = {
  beat: object({ sent: isNumber, hidden: isBoolean, sideways: isBoolean, deaf: isBoolean }),
  echo: object({ sent: isNumber, time: orNull(isNumber) }),
  leave: object({ timedOut: isBoolean }),
};

const isToHost = byType({
  hello: object({ version: isText, name: isText, seat: orNull(isText) }),
  move: object({ number: isWhole, move: isMove }),
  pause: object({}),
  resume: object({}),
  ...shared,
});

const isToGuest = byType({
  welcome: object({
    version: isText, seat: isText, name: isText, config: isConfig,
    match: orNull(object({ state: isState, summary: isSummary })),
  }),
  refused: object({ reason: oneOf("version", "full") }),
  start: object({ state: isState }),
  update: object({
    state: isState,
    events: listOf(isEvent),
    judged: orNull(object({ number: isWhole, rejection: orNull(isText) })),
  }),
  clock: object({
    status: oneOf("running", "paused", "resuming"), time: isNumber, countdownMs: isNumber, pausedBy: orNull(isSeat),
  }),
  ...shared,
});

function read(text: string, check: Check): unknown {
  if (text.length > LONGEST_MESSAGE) return null;
  try {
    const value: unknown = JSON.parse(text);
    return check(value) ? value : null;
  } catch {
    return null;
  }
}

/** The message, or null if it is not a valid one. */
export const readToHost = (text: string): ToHost | null => read(text, isToHost) as ToHost | null;
export const readToGuest = (text: string): ToGuest | null => read(text, isToGuest) as ToGuest | null;
