import { type Config, findEnclosed, type MatchEvent, type MatchState, type Player } from "../engine";
import { secondsLeft } from "../display/match-view";

export type RebuildResult =
  | { readonly kind: "neverOpen" }
  | { readonly kind: "enclosed"; readonly secondsLeft: number }
  | { readonly kind: "out" }
  /** Rebuild has not finished, or the match ended first. */
  | { readonly kind: "open" };

export interface PlayerRound {
  wallsLost: number;
  piecesPlaced: number;
  rebuild: RebuildResult;
}

/** One entry per round, holding the players who were in it. */
export type Summary = Map<string, PlayerRound>[];

export interface SavedSummary {
  readonly rounds: readonly (readonly (readonly [string, PlayerRound])[])[];
  readonly outIn: readonly (readonly [string, number])[];
}

/** Collects the round summary while a match is played. */
export class SummaryCollector {
  readonly rounds: Summary;
  /** The round in which each eliminated player went out. */
  readonly outIn: Map<string, number>;

  constructor(saved: SavedSummary = { rounds: [], outIn: [] }) {
    this.rounds = saved.rounds.map((round) => new Map(round.map(([id, entry]) => [id, { ...entry }])));
    this.outIn = new Map(saved.outIn);
  }

  /** Plain data that can be sent to another phone. */
  save(): SavedSummary {
    return { rounds: this.rounds.map((round) => [...round]), outIn: [...this.outIn] };
  }

  /** Must be called for every update, with the state right after its events. */
  update(events: readonly MatchEvent[], state: MatchState): void {
    for (const event of events) {
      switch (event.type) {
        case "phaseStarted":
          if (event.phase === "arm") this.startRound(state);
          if (event.phase === "rebuild") {
            for (const player of state.players) {
              const entry = this.current(player.id);
              if (entry && hasCastle(state, player)) entry.rebuild = { kind: "neverOpen" };
            }
          }
          break;
        case "ballLanded": {
          const entry = this.current(event.targetId);
          if (entry && event.destroyedWall) entry.wallsLost += 1;
          break;
        }
        case "wallsBuilt": {
          const entry = this.current(event.playerId);
          const player = state.players.find(({ id }) => id === event.playerId);
          if (!entry || !player) break;
          entry.piecesPlaced += 1;
          if (entry.rebuild.kind === "open" && hasCastle(state, player)) {
            entry.rebuild = { kind: "enclosed", secondsLeft: secondsLeft(state) };
          }
          break;
        }
        case "playerEliminated": {
          const entry = this.current(event.playerId);
          if (entry) entry.rebuild = { kind: "out" };
          this.outIn.set(event.playerId, this.rounds.length);
          break;
        }
      }
    }
  }

  private startRound(state: MatchState): void {
    this.rounds.push(
      new Map(
        state.players
          .filter(({ active }) => active)
          .map(({ id }) => [id, { wallsLost: 0, piecesPlaced: 0, rebuild: { kind: "open" } }]),
      ),
    );
  }

  private current(playerId: string): PlayerRound | undefined {
    return this.rounds.at(-1)?.get(playerId);
  }
}

function hasCastle(state: MatchState, player: Player): boolean {
  const enclosed = findEnclosed(state.config, player.ground);
  return state.config.castles.some(({ col, row }) => enclosed[row * state.config.cols + col]);
}

export function describeRebuild(rebuild: RebuildResult): string {
  switch (rebuild.kind) {
    case "neverOpen":
      return "never open";
    case "enclosed":
      return `${rebuild.secondsLeft} s left`;
    case "out":
      return "out";
    case "open":
      return "-";
  }
}

export function describeOptions({ armMs, battleMs, rebuildMs, flightMs, buildOnRubble }: Config): string {
  const timers = `Arm ${armMs / 1000} s, Battle ${battleMs / 1000} s, Rebuild ${rebuildMs / 1000} s, ball flight ${flightMs / 1000} s`;
  return `${timers}, build on rubble ${buildOnRubble ? "on" : "off"}`;
}

export function summaryText(
  summary: Summary,
  names: ReadonlyMap<string, string>,
  setup: string,
  config: Config,
): string {
  const lines = [
    "Bastion playtest",
    setup,
    describeOptions(config),
  ];
  summary.forEach((players, index) => {
    lines.push("", `Round ${index + 1}`);
    for (const [id, { wallsLost, piecesPlaced, rebuild }] of players) {
      lines.push(`${names.get(id) ?? id}: ${wallsLost} walls lost, ${piecesPlaced} pieces placed, rebuild ${describeRebuild(rebuild)}`);
    }
  });
  return lines.join("\n");
}

/** Copies the text, or returns false when the browser does not allow it. */
export async function copyText(text: string, clipboard: Pick<Clipboard, "writeText"> | undefined): Promise<boolean> {
  try {
    if (!clipboard) return false;
    await clipboard.writeText(text);
    return true;
  } catch {
    return false;
  }
}
