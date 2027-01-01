export interface Position {
  readonly col: number;
  readonly row: number;
}

/** Rows of a piece, where `#` is a wall tile and `.` is empty. */
export type Shape = readonly string[];

export interface Config {
  readonly claimMs: number;
  readonly armMs: number;
  readonly battleMs: number;
  readonly rebuildMs: number;
  /** How long after a phase's displayed end moves are still accepted. */
  readonly lateMs: number;
  readonly flightMs: number;
  readonly maxRounds: number;
  readonly cols: number;
  readonly rows: number;
  readonly castles: readonly Position[];
  /** Distance from the home castle to its starting wall. */
  readonly wallDistance: number;
  readonly homeCannons: number;
  readonly otherCannons: number;
  readonly landPoints: number;
  readonly wallPoints: number;
  /** Whether pieces can cover rubble. If not, it blocks them until it clears. */
  readonly buildOnRubble: boolean;
  readonly shapes: readonly Shape[];
}

export const defaultConfig: Config = {
  claimMs: 10_000,
  armMs: 10_000,
  battleMs: 15_000,
  rebuildMs: 25_000,
  lateMs: 250,
  flightMs: 2_000,
  maxRounds: 8,
  cols: 16,
  rows: 20,
  castles: [
    { col: 5, row: 5 },
    { col: 10, row: 10 },
    { col: 5, row: 14 },
  ],
  wallDistance: 3,
  homeCannons: 2,
  otherCannons: 1,
  landPoints: 1,
  wallPoints: 2,
  buildOnRubble: true,
  shapes: [
    ["#"],
    ["##"],
    ["###"],
    ["##", "#."],
    ["####"],
    ["###", "#.."],
    ["###", "..#"],
    ["###", ".#."],
    [".##", "##."],
    ["##.", ".##"],
    ["###", "#..", "#.."],
    ["#.#", "###"],
    ["###", ".#.", ".#."],
  ],
};
