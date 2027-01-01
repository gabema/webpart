import { advance, applyMove, eliminate, type MatchEvent, type MatchState, type Move, type Rejection } from "../engine";
import type { ToGuest, ToHost, Transport } from "./transport";

type Listener = (events: readonly MatchEvent[], state: MatchState) => void;

/** Owns the match on the host's phone. Every player's moves, the host's included, go through it. */
export class HostSession {
  private current: MatchState;
  private readonly guests: Transport<ToGuest, ToHost>[] = [];
  private readonly listeners: Listener[] = [];

  constructor(start: MatchState) {
    this.current = start;
  }

  get state(): MatchState {
    return this.current;
  }

  /** Connects a guest, who can only move as `playerId`. */
  connect(playerId: string, transport: Transport<ToGuest, ToHost>): void {
    this.guests.push(transport);
    transport.onMessage(({ move }) => this.move({ ...move, playerId }));
    transport.send({ type: "update", state: this.current, events: [] });
  }

  onUpdate(listener: Listener): void {
    this.listeners.push(listener);
  }

  advanceTo(time: number): void {
    const { state, events } = advance(this.current, time);
    this.publish(state, events);
  }

  /** Applies a move at the current match time. Returns why it was rejected, or null. */
  move(move: Move): Rejection | null {
    const { state, events, rejection } = applyMove(this.current, move, this.current.time);
    this.publish(state, events);
    return rejection;
  }

  eliminate(playerId: string): void {
    const { state, events } = eliminate(this.current, [playerId], this.current.time);
    this.publish(state, events);
  }

  private publish(state: MatchState, events: readonly MatchEvent[]): void {
    this.current = state;
    if (events.length === 0) return;
    for (const listener of this.listeners) listener(events, state);
    for (const guest of this.guests) guest.send({ type: "update", state, events });
  }
}
