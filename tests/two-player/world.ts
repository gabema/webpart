import { type Config, defaultConfig, type MatchEvent } from "../../src/engine";
import type { UndoReason } from "../../src/session/match";
import { GuestRoom } from "../../src/two-player/guest";
import { HostRoom } from "../../src/two-player/host";
import type { Link } from "../../src/two-player/link";

export type Phone = "host" | "guest" | "stranger";

interface Options {
  /** How long a message takes, in milliseconds. */
  delay?: () => number;
  config?: Partial<Config>;
  seed?: number;
  hostWall?: number;
  guestWall?: number;
  guestVersion?: string;
}

interface Wire {
  cut: boolean;
  closed: boolean;
}

/** Two phones and the network between them, all on a fake clock. */
export class World {
  now = 0;
  readonly host: HostRoom;
  guest: GuestRoom;
  seat: string | null = null;
  readonly events: Record<"host" | "guest", MatchEvent[]> = { host: [], guest: [] };
  readonly undone: UndoReason[] = [];
  /** Phones that are locked, so that nothing runs on them. */
  readonly frozen = new Set<Phone>();
  wire!: Wire;
  private queue: { at: number; order: number; run: () => void; to: Phone; wire: Wire }[] = [];
  private order = 0;
  private readonly watched = new Set<unknown>();

  constructor(private readonly options: Options = {}) {
    let seats = 0;
    let seed = options.seed ?? 1;
    this.host = new HostRoom("Ann", "v1", this.times(options.hostWall ?? 0), { ...defaultConfig, ...options.config }, {
      seat: () => `seat-${++seats}`,
      seed: () => seed++,
    });
    this.guest = this.newGuest();
  }

  newGuest(name = "Ben", seats = { load: () => this.seat, save: (seat: string) => void (this.seat = seat) }): GuestRoom {
    return new GuestRoom(name, this.options.guestVersion ?? "v1", this.times(this.options.guestWall ?? 0), seats);
  }

  private times(offset: number) {
    return { now: () => this.now, wall: () => this.now + offset };
  }

  /** Connects a phone to the host, as if both codes had just been scanned. */
  connect(guest: GuestRoom = this.guest, phone: Phone = "guest"): this {
    const wire: Wire = { cut: false, closed: false };
    if (phone === "guest") this.wire = wire;
    const [hostEnd, guestEnd] = this.ends(wire, phone);
    this.host.attach(hostEnd);
    guest.attach(guestEnd);
    return this;
  }

  private ends(wire: Wire, phone: Phone): [Link, Link] {
    const sides = [0, 1].map(() => ({ message: (_: string) => {}, close: () => {}, waiting: [] as string[], ready: false }));
    const end = (mine: number): Link => {
      const me = sides[mine]!;
      const other = sides[1 - mine]!;
      const to: Phone = mine === 0 ? phone : "host";
      let last = 0;
      const later = (run: () => void): void => {
        // Messages arrive in order, as they do on a data channel.
        last = Math.max(last, this.now + (this.options.delay?.() ?? 10));
        this.queue.push({ at: last, order: this.order++, run, to, wire });
      };
      return {
        send: (text) => {
          if (!wire.closed) later(() => (other.ready ? other.message(text) : void other.waiting.push(text)));
        },
        onMessage: (handler) => {
          me.message = handler;
          me.ready = true;
          for (const text of me.waiting.splice(0)) handler(text);
        },
        onClose: (handler) => void (me.close = handler),
        close: () => {
          later(() => other.close());
          wire.closed = true;
        },
      };
    };
    return [end(0), end(1)];
  }

  /** Sends raw text to the host over the guest's current connection. */
  inject(text: string): void {
    (this.guest as unknown as { link: Link }).link.send(text);
  }

  run(ms: number): this {
    for (const end = this.now + ms; this.now < end; ) {
      this.now += 10;
      // Cut messages wait, and arrive once the connection works again.
      const due = this.queue.filter(({ at, to, wire }) => at <= this.now && !wire.cut && !this.frozen.has(to));
      this.queue = this.queue.filter((message) => !due.includes(message));
      for (const { run } of due.sort((a, b) => a.order - b.order)) {
        run();
        this.watch();
      }
      for (const phone of ["host", "guest"] as const) {
        if (this.frozen.has(phone)) continue;
        if (this.now % 250 === 0) this[phone].tick();
        if (this.now % 20 === 0) this[phone].match?.frame(this.now);
      }
      this.watch();
    }
    return this;
  }

  private watch(): void {
    for (const phone of ["host", "guest"] as const) {
      const { match } = this[phone];
      if (!match || this.watched.has(match)) continue;
      this.watched.add(match);
      match.onUpdate((events) => this.events[phone].push(...events));
      match.onUndo((reason) => void this.undone.push(reason));
    }
  }

  runUntil(done: () => boolean, limit = 3_600_000): this {
    const end = this.now + limit;
    while (!done()) {
      if (this.now > end) throw new Error("It never got there");
      this.run(10);
    }
    return this;
  }

  /** Connects and starts a match. */
  play(): this {
    this.connect().runUntil(() => this.host.connected && this.guest.connected);
    this.host.start();
    return this.runUntil(() => this.guest.match !== null).run(200);
  }

  get h() {
    return this.host.match!;
  }

  get g() {
    return this.guest.match!;
  }

  toPhase(phase: string, round = 1): this {
    return this.runUntil(() => this.g.state.phase === phase && this.g.state.round === round).run(300);
  }

  /** To Battle with both players' two cannons in place. */
  toBattle(): this {
    this.toPhase("arm");
    for (const { match } of [this.host, this.guest]) {
      const { myId, state } = match!;
      const { col, row } = state.config.castles[state.players.find(({ id }) => id === myId)!.home!]!;
      for (const shift of [-2, 1]) match!.move({ type: "placeCannon", playerId: myId, col: col + shift, row: row - 2 });
    }
    return this.toPhase("battle");
  }

  lock(phone: "host" | "guest"): this {
    this[phone].setScreen({ hidden: true, sideways: false });
    this.frozen.add(phone);
    return this;
  }

  unlock(phone: "host" | "guest"): this {
    this.frozen.delete(phone);
    this[phone].setScreen({ hidden: false, sideways: false });
    return this;
  }
}
