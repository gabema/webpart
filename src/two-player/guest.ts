import { applyMove, type Config, type MatchEvent, type MatchState, type Move, type Rejection } from "../engine";
import type { ClockStatus } from "../session/clock";
import type { Ending, Match, ScreenStatus, UndoReason, Waiting } from "../session/match";
import { type SavedSummary, SummaryCollector } from "../session/summary";
import type { Link, Times } from "./link";
import { type ClockMessage, GUEST, HOST, readToGuest, type ToGuest, type ToHost } from "./messages";
import { cleanName, describeTrips, Room } from "./room";

/** Remembers the guest's seat on the device, so that a reloaded page can return to it. */
export interface SeatStore {
  load(): string | null;
  save(seat: string): void;
}

/** The phone that joined. It shows what the host sends. */
export class GuestRoom extends Room<ToHost, ToGuest> {
  readonly role = "guest";
  match: GuestMatch | null = null;
  hostName: string | null = null;
  config: Config | null = null;

  constructor(name: string, version: string, times: Times, private readonly seats: SeatStore) {
    super(name, version, times);
  }

  get otherName(): string {
    return this.hostName ?? "Player";
  }

  get playing(): boolean {
    return this.match !== null && !this.match.over;
  }

  get wall(): number {
    return this.times.wall();
  }

  attach(link: Link): void {
    this.listen(link, (message) => {
      if (message.type === "welcome") this.enter(link, message);
      if (message.type === "refused") {
        this.problem = message.reason;
        link.close();
        this.update();
      }
    });
    link.send(JSON.stringify({
      type: "hello", version: this.version, name: this.name, seat: this.seats.load(),
    } satisfies ToHost));
  }

  override leave(): void {
    this.match?.end({ title: null, text: "You left the match." });
    super.leave();
  }

  override setScreen(screen: ScreenStatus): void {
    if (screen.hidden || screen.sideways) this.match?.hold();
    super.setScreen(screen);
  }

  /** Measures the round trip again soon, which keeps match time close to the host's. */
  measure(): void {
    this.beat();
  }

  protected read(text: string): ToGuest | null {
    return readToGuest(text);
  }

  private enter(link: Link, { seat, name, config, match }: Extract<ToGuest, { type: "welcome" }>): void {
    this.problem = null;
    this.seats.save(seat);
    this.hostName = cleanName(name);
    this.config = config;
    this.use(link);
    if (match && this.playing) this.match!.rejoin(match.state, match.summary);
    else if (match) this.open(match.state, match.summary);
    else this.match?.end({ title: "No winner", text: "The match is no longer going." });
    this.beat();
    this.update();
  }

  private open(state: MatchState, summary?: SavedSummary): void {
    this.match = new GuestMatch(this, state, (message) => this.send(message), () => this.times.now(), summary);
  }

  protected receive(message: ToGuest): void {
    switch (message.type) {
      case "start":
        this.trips.length = 0;
        this.open(message.state);
        break;
      case "update":
        this.match?.receive(message);
        break;
      case "clock":
        this.match?.setClock(message);
        break;
    }
  }

  protected review(): void {
    const { match } = this;
    if (!match || match.over) return;
    if (!this.other.away) return;
    match.hold();
    if (this.other.msLeft(this.wall) > 0) return;
    match.end({ title: "No winner", text: `${this.otherName} didn't come back.` });
    this.disconnect({ type: "leave", timedOut: true });
  }

  protected timeOut(): void {
    if (!this.playing) return;
    this.match!.end({ title: `${this.otherName} won`, text: "You were away for too long." });
    this.disconnect({ type: "leave", timedOut: true });
  }

  protected matchTime(): null {
    return null;
  }

  protected measured(sent: number, now: number, time: number | null): void {
    if (time !== null) this.match?.measured(sent, now, time);
  }

  protected otherLeft(timedOut: boolean): void {
    if (this.match) {
      this.match.end({ title: "No winner", text: timedOut ? `${this.otherName} was away for too long.` : `${this.otherName} left the match.` });
    } else {
      this.problem = "left";
    }
  }

  protected describe(): string {
    return `${this.hostName} ${this.playing} ${this.match?.state.seed}`;
  }
}

interface Pending {
  readonly number: number;
  readonly move: Move;
  /** Match time on this phone when the move was made. */
  readonly madeAt: number;
}

/** The match on the guest's phone: what the host confirmed, plus the guest's moves that it has yet to judge. */
export class GuestMatch implements Match {
  readonly myId = GUEST;
  readonly names: ReadonlyMap<string, string>;
  summary: SummaryCollector;
  ending: Ending | null = null;
  private pending: Pending[] = [];
  private lastNumber = 0;
  /** The confirmed state with the pending moves applied. */
  private predicted: MatchState;
  private status: ClockStatus = "paused";
  private resumesAt = 0;
  private paused: string | null = null;
  /** A moment whose match time and real time are both known, and the round trip it was measured with. */
  private anchor = { time: 0, now: 0, trip: Infinity };
  private runningSince = 0;
  private shownTime: number;
  private readonly updateListeners: ((events: readonly MatchEvent[], state: MatchState) => void)[] = [];
  private readonly undoListeners: ((reason: UndoReason) => void)[] = [];

  constructor(
    private readonly room: GuestRoom,
    private confirmed: MatchState,
    private readonly send: (message: ToHost) => void,
    private readonly now: () => number,
    summary?: SavedSummary,
  ) {
    this.names = new Map([[HOST, room.otherName], [GUEST, "You"]]);
    this.summary = new SummaryCollector(summary);
    this.predicted = confirmed;
    this.shownTime = confirmed.time;
  }

  readonly clock = (() => {
    const match = this;
    return {
      get status() {
        return match.status;
      },
      get secondsToResume() {
        return Math.max(Math.ceil((match.resumesAt - match.now()) / 1000), 1);
      },
      pause: () => match.send({ type: "pause" }),
      resume: () => match.send({ type: "resume" }),
    };
  })();

  get state(): MatchState {
    return { ...this.predicted, time: Math.max(Math.floor(this.shownTime), this.confirmed.time) };
  }

  get over(): boolean {
    return this.ending !== null || this.confirmed.phase === "finished";
  }

  get pausedBy(): string | null {
    return this.paused === HOST ? this.room.otherName : null;
  }

  get waitingFor(): Waiting | null {
    const { other, otherName: name, wall } = this.room;
    if (other.away) return { name, secondsLeft: Math.ceil(other.msLeft(wall) / 1000) };
    return other.sideways ? { name, secondsLeft: null } : null;
  }

  get leaveText(): string {
    return `${this.room.otherName} wins if you leave.`;
  }

  get setup(): string {
    return `Two phones, this phone was the guest, seed: ${this.confirmed.seed}, ${describeTrips(this.room.trips)}`;
  }

  onUpdate(listener: (events: readonly MatchEvent[], state: MatchState) => void): void {
    this.updateListeners.push(listener);
  }

  onUndo(listener: (reason: UndoReason) => void): void {
    this.undoListeners.push(listener);
  }

  frame(now: number): void {
    if (this.clock.status !== "running" || this.over) return;
    // Waits instead of moving back when the phone turns out to be ahead of the host.
    this.shownTime = Math.max(this.shownTime, this.anchor.time + now - this.anchor.now);
  }

  move(move: Move): Rejection | null {
    if (this.clock.status !== "running" || this.over) return null;
    const { rejection } = applyMove(this.predicted, move, this.predicted.time);
    if (rejection) return rejection;
    const number = ++this.lastNumber;
    this.pending.push({ number, move, madeAt: this.state.time });
    this.predict();
    this.send({ type: "move", number, move });
    return null;
  }

  setScreen(screen: ScreenStatus): void {
    this.room.setScreen(screen);
  }

  receive({ state, events, judged }: Extract<ToGuest, { type: "update" }>): void {
    if (this.ending) return;
    this.confirmed = state;
    if (judged) this.pending = this.pending.filter(({ number }) => number > judged.number);
    this.predict();
    this.summary.update(events, state);
    for (const listener of this.updateListeners) listener(events, this.state);
    if (judged?.rejection) this.undone(judged.rejection);
    if (events.some(({ type }) => type === "phaseStarted")) this.room.measure();
  }

  setClock({ status, time, countdownMs, pausedBy }: ClockMessage): void {
    const now = this.now();
    this.status = status;
    this.paused = pausedBy;
    this.resumesAt = now + countdownMs;
    if (status !== "running") return;
    this.anchor = { time, now, trip: Infinity };
    this.runningSince = now;
    this.room.measure();
  }

  /** Stops time here until the host says that it runs, so that an outage is not counted as match time. */
  hold(): void {
    this.status = "paused";
  }

  /** Uses a round trip to work out the host's match time. The shortest one is the most exact. */
  measured(sent: number, now: number, time: number): void {
    const trip = now - sent;
    if (this.status !== "running" || sent < this.runningSince || trip >= this.anchor.trip) return;
    this.anchor = { time: time + trip / 2, now, trip };
  }

  /** Continues on a new connection. Moves that the host never judged are taken back. */
  rejoin(state: MatchState, summary: SavedSummary): void {
    const lost = this.pending.length > 0;
    this.pending = [];
    this.confirmed = state;
    this.summary = new SummaryCollector(summary);
    this.predict();
    if (lost) this.undone("disconnected");
  }

  end(ending: Ending): void {
    if (!this.over) this.ending = ending;
  }

  private undone(reason: UndoReason): void {
    for (const listener of this.undoListeners) listener(reason);
  }

  private predict(): void {
    let state = this.confirmed;
    for (const { move, madeAt } of this.pending) {
      // At the confirmed time nothing else is due, so only the move itself changes the state.
      const update = applyMove(state, move, state.time);
      if (update.rejection) continue;
      state = update.state;
      if (move.type !== "fire") continue;
      const landsAt = Math.max(madeAt, this.confirmed.time) + state.config.flightMs;
      state = { ...state, balls: state.balls.map((ball, index) => (index === state.balls.length - 1 ? { ...ball, landsAt } : ball)) };
    }
    this.predicted = state;
  }
}
