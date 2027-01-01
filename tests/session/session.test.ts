import { describe, expect, test } from "vitest";
import { createMatch, type MatchState } from "../../src/engine";
import { MatchClock } from "../../src/session/clock";
import { HostSession } from "../../src/session/host";
import { createMemoryTransport, type ToGuest } from "../../src/session/transport";

describe("in-memory transport", () => {
  test("messages arrive in order and share no objects", () => {
    const { host, guest } = createMemoryTransport();
    const state = createMatch(["a", "b"], 1);
    const received: ToGuest[] = [];
    for (const time of [1, 2, 3]) host.send({ type: "update", state: { ...state, time }, events: [] });
    guest.onMessage((message) => received.push(message));
    host.send({ type: "update", state: { ...state, time: 4 }, events: [] });
    expect(received.map((message) => message.state.time)).toEqual([1, 2, 3, 4]);
    expect(received[0]!.state.players).toEqual(state.players);
    expect(received[0]!.state.players).not.toBe(state.players);
  });
});

describe("host session", () => {
  test("a guest can only move as themselves", () => {
    const session = new HostSession(createMatch(["a", "b"], 1));
    const { host, guest } = createMemoryTransport();
    session.connect("b", host);
    guest.send({ type: "move", move: { type: "claim", playerId: "a", castle: 1 } });
    expect(session.state.players.map(({ home }) => home)).toEqual([null, 1]);
  });

  test("guests get the state at once and after every change", () => {
    const session = new HostSession(createMatch(["a", "b"], 1));
    const { host, guest } = createMemoryTransport();
    const states: MatchState[] = [];
    guest.onMessage(({ state }) => states.push(state));
    session.connect("b", host);
    session.advanceTo(5_000);
    expect(states).toHaveLength(1);
    session.move({ type: "claim", playerId: "a", castle: 2 });
    session.advanceTo(10_250);
    expect(states.map(({ phase }) => phase)).toEqual(["claim", "claim", "arm"]);
    expect(states.at(-1)).toEqual(session.state);
  });
});

describe("match clock", () => {
  test("a stalled frame moves the match on by 1 s at most", () => {
    const clock = new MatchClock();
    clock.frame(500);
    clock.frame(516.7);
    expect(clock.time).toBe(16);
    clock.frame(60_000);
    expect(clock.time).toBe(1_016);
  });

  test("times that arrive out of order are not counted twice", () => {
    const clock = new MatchClock();
    for (const now of [0, 10, 4, 20]) clock.frame(now);
    expect(clock.time).toBe(20);
  });

  test("resuming waits for the countdown, and pausing again cancels it", () => {
    const clock = new MatchClock();
    clock.frame(0);
    clock.pause();
    clock.resume();
    clock.frame(1_000);
    expect([clock.status, clock.secondsToResume]).toEqual(["resuming", 2]);
    clock.pause();
    clock.frame(2_000);
    clock.frame(3_000);
    clock.frame(4_000);
    expect([clock.status, clock.time]).toEqual(["paused", 0]);
  });
});
