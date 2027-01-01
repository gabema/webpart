import { createMatch, type MatchEvent, type MatchState, type Move, type Rejection } from "../engine";
import { MatchClock } from "../session/clock";
import { HostSession } from "../session/host";
import type { Match, ScreenStatus } from "../session/match";
import { SummaryCollector } from "../session/summary";
import { createMemoryTransport } from "../session/transport";
import { type Choices, configFor } from "./choices";
import { Opponent } from "./opponent";

export const YOU = "you";
const opponentNames = ["Ash", "Elm", "Fir"];
/** Opponents act at fixed match times, so frame rate cannot change what they do. */
const TICK_MS = 50;

/** A match between the player, who hosts, and computer opponents. */
export class PracticeMatch implements Match {
  readonly myId = YOU;
  readonly ending = null;
  readonly pausedBy = null;
  readonly waitingFor = null;
  readonly leaveText = "It will be lost.";
  readonly clock = new MatchClock();
  readonly summary = new SummaryCollector();
  readonly names: ReadonlyMap<string, string>;
  private readonly session: HostSession;
  private readonly opponents: Opponent[];
  private nextTick = TICK_MS;

  constructor(
    readonly choices: Choices,
    readonly seed: number,
  ) {
    const ids = opponentNames.slice(0, choices.opponents).map((name) => name.toLowerCase());
    this.names = new Map([[YOU, "You"], ...ids.map((id, i): [string, string] => [id, opponentNames[i]!])]);
    this.session = new HostSession(createMatch([YOU, ...ids], seed, configFor(choices)));
    this.session.onUpdate((events, state) => this.summary.update(events, state));
    this.opponents = ids.map((id, index) => {
      const { host, guest } = createMemoryTransport();
      this.session.connect(id, host);
      return new Opponent(id, choices.level, guest, seed, index);
    });
  }

  get state(): MatchState {
    return this.session.state;
  }

  get over(): boolean {
    return this.state.phase === "finished";
  }

  get setup(): string {
    return `Opponents: ${this.choices.opponents}, level: ${this.choices.level}, seed: ${this.seed}`;
  }

  onUndo(): void {
    // The rules judge the player's moves at once, so none is ever taken back.
  }

  setScreen({ hidden, sideways }: ScreenStatus): void {
    if (hidden || sideways) this.clock.pause();
  }

  onUpdate(listener: (events: readonly MatchEvent[], state: MatchState) => void): void {
    this.session.onUpdate(listener);
  }

  /** Moves the match on to the real time `now`, in milliseconds. */
  frame(now: number): void {
    this.clock.frame(now);
    const { time } = this.clock;
    for (; this.nextTick <= time; this.nextTick += TICK_MS) {
      this.session.advanceTo(this.nextTick);
      for (const opponent of this.opponents) opponent.tick(this.nextTick);
    }
    if (time > this.state.time) this.session.advanceTo(time);
  }

  /** Makes a move for the player. Moves are ignored while the match is paused. */
  move(move: Move): Rejection | null {
    if (this.clock.status !== "running") return null;
    return this.session.move(move);
  }
}
