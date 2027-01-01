import type { ScreenStatus } from "../session/match";
import type { Link, Times } from "./link";
import type { Beat, Echo, Leave } from "./messages";
import { LIMIT_MS, Presence } from "./presence";

const BEAT_MS = 500;
/** Longer round trips come from a dropped connection, not from a slow one. */
const LONGEST_TRIP_MS = 3_000;
const LONGEST_NAME = 12;

export function cleanName(name: string): string {
  return [...name.trim()].slice(0, LONGEST_NAME).join("").trim() || "Player";
}

export function describeTrips(trips: readonly number[]): string {
  if (trips.length === 0) return "round trip not measured";
  const sorted = [...trips].sort((a, b) => a - b);
  return `round trip: median ${Math.round(sorted[sorted.length >> 1]!)} ms, slowest ${Math.round(sorted.at(-1)!)} ms`;
}

type Shared = Beat | Echo | Leave;

/** What both sides of a two-phone game do: keep a connection, and know whether the other phone is there. */
export abstract class Room<Out extends { type: string }, In extends { type: string }> {
  readonly other = new Presence();
  /** Measured round trips in milliseconds. */
  readonly trips: number[] = [];
  /** Why the phones cannot play together. */
  problem: "version" | "full" | "left" | null = null;
  protected link: Link | null = null;
  protected screen: ScreenStatus = { hidden: false, sideways: false };
  private hiddenSince: number | null = null;
  private lastBeat = -Infinity;
  private toldDeaf = false;
  private shown = "";
  private readonly listeners: (() => void)[] = [];

  constructor(
    readonly name: string,
    protected readonly version: string,
    protected readonly times: Times,
  ) {}

  /** Calls the listener when something other than the match itself changes. */
  onChange(listener: () => void): void {
    this.listeners.push(listener);
  }

  get connected(): boolean {
    return this.link !== null && !this.other.isSilent(this.times.wall());
  }

  /** Takes a new connection, which is used once the other phone has introduced itself. */
  abstract attach(link: Link): void;
  protected abstract read(text: string): In | null;
  protected abstract receive(message: In): void;
  /** Brings the match in line with who is there. */
  protected abstract review(): void;
  /** Ends the match because this phone was gone for too long. */
  protected abstract timeOut(): void;
  protected abstract matchTime(): number | null;
  protected abstract measured(sent: number, now: number, time: number | null): void;
  protected abstract otherLeft(timedOut: boolean): void;
  /** Text that differs whenever listeners should hear of a change. */
  protected abstract describe(): string;

  /** Must be called several times a second, whether or not a match is on. */
  tick(): void {
    const wall = this.times.wall();
    if (this.hiddenSince !== null && wall - this.hiddenSince >= LIMIT_MS) {
      this.hiddenSince = wall;
      this.timeOut();
    }
    if (wall - this.lastBeat >= BEAT_MS) this.beat();
    this.update();
  }

  setScreen(screen: ScreenStatus): void {
    if (screen.hidden === this.screen.hidden && screen.sideways === this.screen.sideways) return;
    // Notice a limit that passed while the phone was locked and nothing ran.
    this.tick();
    this.screen = screen;
    this.hiddenSince = screen.hidden ? (this.hiddenSince ?? this.times.wall()) : null;
    this.beat();
    this.update();
  }

  leave(): void {
    this.disconnect({ type: "leave", timedOut: false } as unknown as Out);
  }

  protected send(message: Out | Shared): void {
    this.link?.send(JSON.stringify(message));
  }

  protected disconnect(last: Out | null): void {
    if (last) this.send(last);
    const { link } = this;
    this.link = null;
    this.other.connected = false;
    link?.close();
    this.update();
  }

  /** Makes a connection the one in use and closes the one before it. */
  protected use(link: Link): void {
    const old = this.link;
    this.link = link;
    this.other.connect(this.times.wall());
    if (old !== link) old?.close();
  }

  /** Listens to a new connection. Its first valid message goes to `greet`, the rest to the room. */
  protected listen(link: Link, greet: (message: In) => void): void {
    link.onMessage((text) => {
      const message = this.read(text);
      if (!message) return;
      if (this.link !== link) return greet(message);
      this.other.heard(this.times.wall());
      if (!this.receiveShared(message as unknown as Shared)) this.receive(message);
      this.update();
    });
    link.onClose(() => {
      if (this.link !== link) return;
      this.link = null;
      this.other.connected = false;
      this.update();
    });
  }

  protected beat(): void {
    this.lastBeat = this.times.wall();
    this.toldDeaf = this.other.isSilent(this.lastBeat);
    this.send({ type: "beat", sent: this.times.now(), ...this.screen, deaf: this.toldDeaf });
  }

  protected update(): void {
    const wall = this.times.wall();
    this.other.review(wall);
    // Even a short silence must reach the other phone, or only this one would pause.
    if (this.link && this.other.isSilent(wall) !== this.toldDeaf) this.beat();
    this.review();
    const shown = `${this.describe()} ${this.connected} ${this.other.away} ${this.problem}`;
    if (shown === this.shown) return;
    this.shown = shown;
    for (const listener of this.listeners) listener();
  }

  private receiveShared(message: Shared): boolean {
    switch (message.type) {
      case "beat":
        this.other.screen(message);
        this.send({ type: "echo", sent: message.sent, time: this.matchTime() });
        return true;
      case "echo": {
        const now = this.times.now();
        const trip = now - message.sent;
        if (trip >= 0 && trip < LONGEST_TRIP_MS) {
          this.trips.push(trip);
          this.measured(message.sent, now, message.time);
        }
        return true;
      }
      case "leave":
        this.otherLeft(message.timedOut);
        this.disconnect(null);
        return true;
      default:
        return false;
    }
  }
}
