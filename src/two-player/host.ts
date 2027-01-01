import { type Config, createMatch, type MatchEvent, type MatchState, type Move, type Rejection } from "../engine";
import { MatchClock } from "../session/clock";
import { HostSession } from "../session/host";
import type { Ending, Match, ScreenStatus, Waiting } from "../session/match";
import { SummaryCollector } from "../session/summary";
import type { Link, Times } from "./link";
import { GUEST, HOST, type Judged, readToHost, type ToGuest, type ToHost } from "./messages";
import { cleanName, describeTrips, Room } from "./room";

/** The phone that runs the match. It keeps the guest's seat free while the guest is gone. */
export class HostRoom extends Room<ToGuest, ToHost> {
  readonly role = "host";
  match: HostMatch | null = null;
  guestName: string | null = null;
  private seat = "";

  constructor(
    name: string,
    version: string,
    times: Times,
    readonly config: Config,
    private readonly random: { seat(): string; seed(): number },
  ) {
    super(name, version, times);
  }

  get otherName(): string {
    return this.guestName ?? "Player";
  }

  attach(link: Link): void {
    this.listen(link, (message) => {
      if (message.type === "hello") this.greet(link, message);
    });
  }

  /** Starts a match, or a rematch, with the guest who is connected. */
  start(): void {
    if (!this.connected || this.playing) return;
    this.match = new HostMatch(this, createMatch([HOST, GUEST], this.random.seed(), this.config), (message) => this.send(message));
    this.trips.length = 0;
    this.send({ type: "start", state: this.match.state });
    this.match.sendClock();
    this.update();
  }

  get playing(): boolean {
    return this.match !== null && !this.match.over;
  }

  get ownScreen(): ScreenStatus {
    return this.screen;
  }

  get wall(): number {
    return this.times.wall();
  }

  override leave(): void {
    this.match?.end({ title: "No winner", text: "You left the match." });
    super.leave();
  }

  protected read(text: string): ToHost | null {
    return readToHost(text);
  }

  private greet(link: Link, { version, name, seat }: Extract<ToHost, { type: "hello" }>): void {
    const refuse = (reason: "version" | "full"): void => {
      link.send(JSON.stringify({ type: "refused", reason } satisfies ToGuest));
      link.close();
      this.problem = reason;
      this.update();
      this.problem = null;
    };
    if (version !== this.version) return refuse("version");
    const isGuest = this.seat !== "" && seat === this.seat;
    if (!isGuest && (this.playing || this.connected)) return refuse("full");

    if (!isGuest) this.seat = this.random.seat();
    this.guestName = cleanName(name);
    this.use(link);
    const match = this.playing ? this.match : null;
    this.send({
      type: "welcome",
      version: this.version,
      seat: this.seat,
      name: this.name,
      config: this.config,
      match: match && { state: match.state, summary: match.summary.save() },
    });
    match?.sendClock(true);
    this.beat();
    this.update();
  }

  protected receive(message: ToHost): void {
    switch (message.type) {
      case "move":
        this.match?.judge(message.number, message.move, this.times.now());
        break;
      case "pause":
        this.match?.pauseFor(GUEST);
        break;
      case "resume":
        this.match?.clock.resume();
        break;
    }
  }

  protected review(): void {
    const { match } = this;
    if (!match || match.over) return;
    if (this.other.away && this.other.msLeft(this.wall) === 0) {
      match.removeGuest(`${this.otherName} didn't come back.`);
      this.disconnect(null);
      return;
    }
    match.review();
  }

  protected timeOut(): void {
    if (!this.playing) return;
    this.match!.end({ title: "No winner", text: "You were away for too long." });
    this.disconnect({ type: "leave", timedOut: true });
  }

  protected matchTime(): number | null {
    return this.match?.exactTime(this.times.now()) ?? null;
  }

  protected measured(): void {
    // The host's own clock is the match clock, so it has nothing to correct.
  }

  protected otherLeft(): void {
    this.match?.removeGuest(`${this.otherName} left the match.`);
    this.seat = "";
  }

  protected describe(): string {
    return `${this.guestName} ${this.playing} ${this.match?.state.seed}`;
  }
}

/** The match on the host's phone, which judges every move. */
export class HostMatch implements Match {
  readonly myId = HOST;
  readonly names: ReadonlyMap<string, string>;
  readonly summary = new SummaryCollector();
  ending: Ending | null = null;
  private readonly time = new MatchClock();
  private readonly session: HostSession;
  private paused: string | null = null;
  private judging: Judged | null = null;
  private sentClock = "";

  constructor(
    private readonly room: HostRoom,
    start: MatchState,
    private readonly send: (message: ToGuest) => void,
  ) {
    this.names = new Map([[HOST, "You"], [GUEST, room.otherName]]);
    this.session = new HostSession(start);
    this.session.onUpdate((events, state) => {
      this.summary.update(events, state);
      send({ type: "update", state, events, judged: this.judging });
    });
  }

  readonly clock = (() => {
    const match = this;
    return {
      get status() {
        return match.time.status;
      },
      get secondsToResume() {
        return match.time.secondsToResume;
      },
      pause: () => match.pauseFor(HOST),
      resume: () => {
        match.paused = null;
        match.review();
      },
    };
  })();

  get state(): MatchState {
    return this.session.state;
  }

  get over(): boolean {
    return this.ending !== null || this.state.phase === "finished";
  }

  get pausedBy(): string | null {
    return this.paused === GUEST ? this.room.otherName : null;
  }

  get waitingFor(): Waiting | null {
    const { other, otherName: name, wall } = this.room;
    if (other.away) return { name, secondsLeft: Math.ceil(other.msLeft(wall) / 1000) };
    return other.sideways ? { name, secondsLeft: null } : null;
  }

  get leaveText(): string {
    return `The match ends with no winner, for ${this.room.otherName} too.`;
  }

  get setup(): string {
    return `Two phones, this phone hosted, seed: ${this.state.seed}, ${describeTrips(this.room.trips)}`;
  }

  onUpdate(listener: (events: readonly MatchEvent[], state: MatchState) => void): void {
    this.session.onUpdate(listener);
  }

  onUndo(): void {
    // The host's moves are judged at once, so none is ever taken back.
  }

  frame(now: number): void {
    if (this.over) return;
    this.time.frame(now);
    if (this.time.time > this.state.time) this.session.advanceTo(this.time.time);
    this.sendClock();
  }

  move(move: Move): Rejection | null {
    return this.time.status === "running" && !this.over ? this.session.move(move) : null;
  }

  setScreen(screen: ScreenStatus): void {
    this.room.setScreen(screen);
  }

  /** Judges a guest's move by the moment it arrived. */
  judge(number: number, move: Move, now: number): void {
    this.frame(now);
    if (this.time.status !== "running") return this.answer({ number, rejection: "paused" });
    this.judging = { number, rejection: null };
    const rejection = this.session.move({ ...move, playerId: GUEST });
    this.judging = null;
    if (rejection) this.answer({ number, rejection });
  }

  private answer(judged: Judged): void {
    this.send({ type: "update", state: this.state, events: [], judged });
  }

  pauseFor(seat: string): void {
    if (this.over) return;
    this.paused ??= seat;
    this.review();
  }

  /** Lets time run only while nothing holds the match up. */
  review(): void {
    if (this.over) return;
    const { other, ownScreen } = this.room;
    const held = this.paused !== null || other.away || other.sideways || other.deaf || ownScreen.hidden || ownScreen.sideways;
    if (held) this.time.pause();
    else this.time.resume();
    this.sendClock();
  }

  /** Match time at the real time `now`, or null while it stands still. */
  exactTime(now: number): number | null {
    if (this.over) return null;
    this.frame(now);
    return this.time.status === "running" ? this.time.time : null;
  }

  /** Tells the guest whether time runs, if that has changed. */
  sendClock(always = false): void {
    const { status, secondsToResume, time } = this.time;
    const key = `${status} ${this.paused}`;
    if (key === this.sentClock && !always) return;
    this.sentClock = key;
    this.send({ type: "clock", status, time, countdownMs: secondsToResume * 1000, pausedBy: this.paused });
  }

  removeGuest(text: string): void {
    if (this.over) return;
    this.session.eliminate(GUEST);
    this.ending = { title: null, text };
  }

  end(ending: Ending): void {
    if (!this.over) this.ending = ending;
  }
}
