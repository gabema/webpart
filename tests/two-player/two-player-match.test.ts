import * as fc from "fast-check";
import { describe, expect, test } from "vitest";
import { type MatchState, type Move, shapeAt, shapeTiles, findFree } from "../../src/engine";
import { viewNext } from "../../src/app/two-phone-views";
import { coverFor } from "../../src/app/cover";
import { resultTitle, secondsLeft } from "../../src/display/match-view";
import { fireAt } from "../../src/touch/touch";
import { GUEST, HOST } from "../../src/two-player/messages";
import { ofType, player } from "../helpers";
import { World } from "./world";

/** The first place where the player's current piece fits. */
function anyPiece(state: MatchState, playerId: string): Move | null {
  const me = player(state, playerId);
  if (me.piece === null) return null;
  const free = findFree(state.config, me);
  const shape = state.config.shapes[shapeAt(state, me.piece)]!;
  for (let row = state.config.rows - 1; row >= 0; row--) {
    for (let col = 0; col < state.config.cols; col++) {
      const fits = shapeTiles(shape, 0, { col, row }).every(
        (tile) => tile.col < state.config.cols && tile.row < state.config.rows && free[tile.row * state.config.cols + tile.col],
      );
      if (fits) return { type: "placePiece", playerId, piece: me.piece, rotation: 0, col, row };
    }
  }
  return null;
}

const shotAt = (world: World, shooter: string, target: string): Move => {
  const state = shooter === HOST ? world.h.state : world.g.state;
  const index = player(state, target).ground.indexOf("wall");
  return { type: "fire", playerId: shooter, targetId: target, col: index % state.config.cols, row: Math.floor(index / state.config.cols) };
};

/** Neither time nor guesses by the guest count as a difference. */
const settled = ({ time: _, ...state }: MatchState) => state;
const expectSame = (world: World) => expect(settled(world.g.state)).toEqual(settled(world.h.state));
const walls = (state: MatchState, id: string) => player(state, id).ground.filter((tile) => tile === "wall").length;
const cover = (match: World["h"] | World["g"]) => coverFor(match, { leaving: false, sideways: false });

describe("One match on two phones", () => {
  test("Whole match", () => {
    const world = new World({ config: { maxRounds: 2 } }).play().toBattle();
    for (const [match, me, other] of [[world.h, HOST, GUEST], [world.g, GUEST, HOST]] as const) {
      expect(match.move(shotAt(world, me, other))).toBeNull();
    }
    world.runUntil(() => world.h.over).run(200);
    expect(world.g.over).toBe(true);
    expect(world.g.state.result).toEqual(world.h.state.result);
    expect(world.events.guest).toEqual(world.events.host);
    expect(world.g.summary.save()).toEqual(world.h.summary.save());
    expectSame(world);
  });

  test("Move for the other player", () => {
    const world = new World().play();
    world.inject(JSON.stringify({ type: "move", number: 1, move: { type: "claim", playerId: HOST, castle: 2 } }));
    world.run(100);
    expect(world.h.state.players.map(({ home }) => home)).toEqual([null, 2]);
  });

  test("random matches with random delays end the same on both phones", { timeout: 60_000 }, async () => {
    await fc.assert(
      fc.property(fc.integer({ min: 1, max: 1e6 }), fc.array(fc.nat(600), { minLength: 50, maxLength: 50 }), (seed, delays) => {
        let count = 0;
        const world = new World({
          seed,
          delay: () => delays[count++ % delays.length]!,
          config: { maxRounds: 2, rebuildMs: 8_000, battleMs: 8_000 },
        }).play();
        let turn = 0;
        world.runUntil(() => {
          if (++turn % 40 === 0) {
            for (const [match, me, other] of [[world.h, HOST, GUEST], [world.g, GUEST, HOST]] as const) {
              const { state } = match;
              if (match.over || !player(state, me).active) continue;
              if (state.phase === "battle") match.move(shotAt(world, me, other));
              const piece = state.phase === "rebuild" ? anyPiece(state, me) : null;
              if (piece) match.move(piece);
            }
          }
          return world.h.over;
        });
        world.run(2_000);
        expectSame(world);
        expect(world.events.guest).toEqual(world.events.host);
      }),
      { numRuns: 15 },
    );
  });
});

describe("Guest's moves show at once", () => {
  test("Two quick pieces", () => {
    const world = new World({ delay: () => 100 }).play().toPhase("rebuild");
    const before = walls(world.g.state, GUEST);
    const placed = [1, 2].map(() => {
      const move = anyPiece(world.g.state, GUEST)!;
      expect(world.g.move(move)).toBeNull();
      return walls(world.g.state, GUEST);
    });
    expect(placed[1]!).toBeGreaterThan(placed[0]!);
    expect(placed[0]!).toBeGreaterThan(before);
    expect(walls(world.h.state, GUEST)).toBe(before);
    for (let i = 0; i < 40; i++) {
      world.run(10);
      expect(walls(world.g.state, GUEST)).toBe(placed[1]!);
    }
    expectSame(world);
    expect(world.undone).toEqual([]);
  });

  test("Piece arrives too late", () => {
    const world = new World({ delay: () => 300 }).play().toPhase("rebuild");
    world.runUntil(() => world.h.state.time > world.h.state.phaseStartedAt + 25_100);
    const before = walls(world.g.state, GUEST);
    world.g.move(anyPiece(world.g.state, GUEST)!);
    expect(walls(world.g.state, GUEST)).toBeGreaterThan(before);
    world.run(1_000);
    expect(world.undone).toEqual(["wrong-phase"]);
    expect(walls(world.g.state, GUEST)).toBe(before);
    expectSame(world);
  });

  test("Cannon already used", () => {
    const world = new World({ delay: () => 100 }).play().toBattle();
    const tap = () => {
      const { state } = world.g;
      const result = fireAt(state, player(state, GUEST), HOST, { col: 2.5, row: 2.5 });
      if ("move" in result) world.g.move(result.move);
      return result;
    };
    expect([tap(), tap()].every((result) => "move" in result)).toBe(true);
    expect(tap()).toEqual({ notice: "No cannon is ready" });
    world.run(500);
    expect(ofType(world.events.host, "shotFired")).toHaveLength(2);
  });

  test("a ball fired by the guest flies smoothly and lands when the host says", () => {
    const world = new World({ delay: () => 50 }).play().toBattle();
    world.g.move(shotAt(world, GUEST, HOST));
    let last = Infinity;
    world.runUntil(() => {
      const [ball] = world.g.state.balls;
      if (!ball) return true;
      const left = ball.landsAt - world.g.state.time;
      // The host's landing time replaces the guess, and differs by no more than the delay.
      expect(left).toBeLessThanOrEqual(last + 100);
      last = left;
      return false;
    });
    expect(ofType(world.events.guest, "ballLanded")[0]!.destroyedWall).toBe(true);
  });
});

describe("Matching time", () => {
  const delays = () => {
    let i = 0;
    return () => [20, 90, 5, 100, 60, 95][i++ % 6]!;
  };

  test("Phone clocks differ", () => {
    const world = new World({ hostWall: 1e12, guestWall: 1e12 + 300_000, delay: delays() }).play();
    world.run(1_000);
    for (let i = 0; i < 600; i++) {
      world.run(100);
      expect(Math.abs(world.g.state.time - world.h.state.time)).toBeLessThanOrEqual(100);
      const phases = [world.g, world.h].map(({ state }) => state.phaseStartedAt);
      if (phases[0] !== phases[1]) continue;
      expect(Math.abs(secondsLeft(world.g.state) - secondsLeft(world.h.state))).toBeLessThanOrEqual(1);
    }
  });

  test("Estimate is corrected", () => {
    const world = new World().play().run(5_000);
    const match = world.g;
    const internals = match as unknown as { anchor: { time: number; now: number; trip: number } };
    internals.anchor = { time: match.state.time + 80, now: world.now, trip: 200 };
    match.frame(world.now);
    const ahead = match.state.time;
    const seen: number[] = [];
    for (let i = 0; i < 100; i++) seen.push(world.run(10).g.state.time);
    expect(seen).toEqual([...seen].sort((a, b) => a - b));
    expect(seen[0]!).toBeGreaterThanOrEqual(ahead);
    expect(Math.abs(match.state.time - world.h.state.time)).toBeLessThanOrEqual(20);
  });

  test("time never runs backward on the guest's phone", () => {
    const world = new World({ delay: delays() }).play();
    let last = 0;
    for (let i = 0; i < 6_000; i++) {
      if (i === 2_000) world.g.clock.pause();
      if (i === 2_300) world.h.clock.resume();
      const { time } = world.run(10).g.state;
      expect(time).toBeGreaterThanOrEqual(last);
      last = time;
    }
  });
});

describe("Judging by arrival", () => {
  test("Last-moment piece", () => {
    const world = new World({ delay: () => 150 }).play().toPhase("rebuild");
    world.runUntil(() => world.h.state.time >= world.h.state.phaseStartedAt + 25_000);
    const before = walls(world.h.state, GUEST);
    world.g.move(anyPiece(world.g.state, GUEST)!);
    world.run(160);
    expect(walls(world.h.state, GUEST)).toBeGreaterThan(before);
    expect(world.undone).toEqual([]);
  });
});

describe("Pausing together", () => {
  test("Guest pauses", () => {
    const world = new World().play().toBattle();
    world.h.move(shotAt(world, HOST, GUEST));
    world.run(500);
    world.g.clock.pause();
    world.run(100);
    const frozen = [world.h.state, world.g.state];
    world.run(120_000);
    expect([world.h.state, world.g.state]).toEqual(frozen);
    expect(world.h.state.balls).toHaveLength(1);
    expect(cover(world.h)).toMatchObject({ title: "Paused", text: "Ben paused the match", resume: true });
    expect(cover(world.g)).toMatchObject({ title: "Paused", resume: true });
    world.h.clock.resume();
    world.run(1_500);
    expect([cover(world.h)?.title, cover(world.g)?.title]).toEqual(["2", "2"]);
    world.run(1_700);
    expect([world.h.clock.status, world.g.clock.status]).toEqual(["running", "running"]);
  });

  test("Move sent during a pause", () => {
    const world = new World({ delay: () => 100 }).play().toPhase("rebuild");
    const before = walls(world.g.state, GUEST);
    world.h.clock.pause();
    expect(world.g.move(anyPiece(world.g.state, GUEST)!)).toBeNull();
    expect(walls(world.g.state, GUEST)).toBeGreaterThan(before);
    world.run(500);
    expect(world.undone).toEqual(["paused"]);
    expect(walls(world.g.state, GUEST)).toBe(before);
    expectSame(world);
  });
});

describe("Absent phone", () => {
  test("Guest's phone is locked", () => {
    const world = new World().play().toBattle();
    world.h.move(shotAt(world, HOST, GUEST));
    world.run(300).lock("guest").run(50);
    const { time } = world.h.state;
    expect(cover(world.h)).toMatchObject({ title: "Waiting for Ben", text: "60 s left to come back" });
    world.run(10_000);
    expect(world.h.state.time).toBe(time);
    world.unlock("guest").run(100);
    expect(cover(world.h)?.title).toBe("3");
    // The guest must not count the time it was locked.
    expect(world.g.state.time - time).toBeLessThan(100);
    world.run(3_500);
    expect(world.h.clock.status).toBe("running");
    expect(world.h.state.time - time).toBeLessThan(600);
    expect(Math.abs(world.g.state.time - world.h.state.time)).toBeLessThan(50);
  });

  test("Wi-Fi drops", () => {
    const world = new World().play().toBattle();
    world.wire.cut = true;
    world.run(2_500);
    expect([world.h.clock.status, world.g.clock.status]).toEqual(["running", "running"]);
    world.run(1_000);
    expect(cover(world.h)?.title).toBe("Waiting for Ben");
    expect(cover(world.g)?.title).toBe("Waiting for Ann");
    const { time } = world.h.state;
    world.run(20_000);
    world.wire.cut = false;
    for (let i = 0; i < 350; i++) expect(world.run(10).g.state.time - time).toBeLessThan(500);
    world.run(500);
    expect([world.h.clock.status, world.g.clock.status]).toEqual(["running", "running"]);
    expect(Math.abs(world.g.state.time - world.h.state.time)).toBeLessThan(50);
  });

  test("Gone again during the countdown", () => {
    const world = new World().play().run(2_000).lock("guest").run(5_000).unlock("guest").run(1_500);
    const { time } = world.h.state;
    expect(world.h.clock.status).toBe("resuming");
    world.lock("guest").run(5_000);
    expect(world.h.clock.status).toBe("paused");
    expect(world.h.state.time).toBe(time);
  });

  test("a pause on purpose outlasts an absence", () => {
    const world = new World().play().run(1_000);
    world.h.clock.pause();
    world.run(100).lock("guest").run(5_000).unlock("guest").run(10_000);
    expect(world.h.clock.status).toBe("paused");
  });

  test("the host's phone being locked pauses the guest", () => {
    const world = new World().play().run(1_000).lock("host").run(100);
    expect(cover(world.g)).toMatchObject({ title: "Waiting for Ann", scan: true });
    world.run(8_000).unlock("host").run(3_500);
    expect([world.h.clock.status, world.g.clock.status]).toEqual(["running", "running"]);
  });
});

describe("Limit on waiting", () => {
  test("Guest does not return", () => {
    const world = new World().play().run(1_000).lock("guest").run(59_500);
    expect(world.h.over).toBe(false);
    world.run(1_000);
    expect(world.h.over).toBe(true);
    expect(resultTitle(world.h.state.result!.winners, world.h.names, HOST)).toBe("You won");
    expect(world.h.ending).toEqual({ title: null, text: "Ben didn't come back." });
  });

  test("Host does not return", () => {
    const world = new World().play().run(1_000).lock("host").run(61_000);
    expect(world.g.ending).toEqual({ title: "No winner", text: "Ann didn't come back." });
    world.unlock("host");
    expect(world.h.ending).toEqual({ title: "No winner", text: "You were away for too long." });
  });

  test("Returning too late", () => {
    const world = new World().play().run(1_000).lock("guest").run(70_000).unlock("guest").run(100);
    expect(world.g.over).toBe(true);
    expect(world.g.ending).toEqual({ title: "Ann won", text: "You were away for too long." });
  });

  test("a sideways phone has no limit", () => {
    const world = new World().play().run(1_000);
    world.guest.setScreen({ hidden: false, sideways: true });
    world.run(120_000);
    expect(world.h.over).toBe(false);
    expect(cover(world.h)).toMatchObject({ title: "Waiting for Ben", text: "Their phone is sideways", scan: false });
    world.guest.setScreen({ hidden: false, sideways: false });
    expect(world.run(3_500).h.clock.status).toBe("running");
  });
});

describe("Scanning again", () => {
  const dropped = () => {
    const world = new World().play().toBattle();
    world.h.move(shotAt(world, HOST, GUEST));
    world.run(3_000);
    world.wire.cut = true;
    return world.run(3_500);
  };

  test("Guest pairs again", () => {
    const world = dropped();
    const before = world.h.state;
    world.run(50_000).connect().run(200);
    expect(world.h.state).toEqual(before);
    expectSame(world);
    world.run(3_500);
    expect([world.h.clock.status, world.g.clock.status]).toEqual(["running", "running"]);
    expect(Math.abs(world.g.state.time - world.h.state.time)).toBeLessThan(50);
  });

  test("Guest's page was reloaded", () => {
    const world = dropped();
    world.guest = world.newGuest();
    world.connect().run(4_000);
    expectSame(world);
    world.runUntil(() => world.h.over).run(200);
    expect(world.g.summary.save()).toEqual(world.h.summary.save());
    expect(world.g.summary.rounds).toHaveLength(world.h.state.round);
  });

  test("Someone else scans", () => {
    const world = dropped();
    const stranger = world.newGuest("Cat", { load: () => null, save: () => {} });
    world.connect(stranger, "stranger").run(500);
    expect(stranger.problem).toBe("full");
    expect(stranger.match).toBeNull();
    world.connect().run(4_000);
    expect(world.h.clock.status).toBe("running");
  });

  test("a move lost with the connection is taken back", () => {
    const world = new World().play().toPhase("rebuild");
    const before = walls(world.g.state, GUEST);
    world.wire.cut = true;
    world.g.move(anyPiece(world.g.state, GUEST)!);
    world.run(4_000).connect().run(200);
    expect(world.undone).toEqual(["disconnected"]);
    expect(walls(world.g.state, GUEST)).toBe(before);
  });
});

describe("Leaving a two-player match", () => {
  test("Guest leaves", () => {
    const world = new World().play().run(1_000);
    expect(world.g.leaveText).toBe("Ann wins if you leave.");
    world.guest.leave();
    world.run(50);
    expect(world.h.over).toBe(true);
    expect(world.h.state.result).toEqual({ winners: [HOST] });
    expect(world.h.ending).toEqual({ title: null, text: "Ben left the match." });
  });

  test("Host leaves", () => {
    const world = new World().play().run(1_000);
    expect(world.h.leaveText).toBe("The match ends with no winner, for Ben too.");
    world.host.leave();
    world.run(50);
    expect(world.g.ending).toEqual({ title: "No winner", text: "Ann left the match." });
  });
});

describe("Rematch on two phones", () => {
  const finished = () => {
    const world = new World({ config: { maxRounds: 1 } }).play();
    return world.runUntil(() => world.h.over).run(200);
  };

  test("Host starts a rematch", () => {
    const world = finished();
    const [first, config] = [world.g.state.seed, world.g.state.config];
    world.host.start();
    world.run(200);
    for (const { state } of [world.h, world.g]) {
      expect(state.phase).toBe("claim");
      expect(state.seed).not.toBe(first);
      expect(state.config).toEqual(config);
    }
    expect(world.g.clock.status).toBe("running");
  });

  test("Guest has gone", () => {
    const world = finished();
    let changes = 0;
    world.host.onChange(() => changes++);
    world.guest.leave();
    world.run(100);
    expect(world.host.connected).toBe(false);
    expect(viewNext(world.host, "match")).toMatchObject({ canStart: false, pair: "Pair again" });
    expect(changes).toBeGreaterThan(0);
    const before = world.h;
    world.host.start();
    expect(world.h).toBe(before);
    world.connect().run(200);
    expect(world.host.connected).toBe(true);
  });
});

describe("Damaged messages", () => {
  test("Nonsense move", () => {
    const world = new World().play().toBattle();
    const before = world.h.state.players;
    const moves = [
      { type: "fire", playerId: GUEST, targetId: HOST, col: 1e9, row: -4 },
      { type: "fire", playerId: GUEST, targetId: HOST, col: "3", row: 1 },
      { type: "fire", playerId: GUEST, targetId: HOST, row: 1 },
      { type: "explode", playerId: GUEST },
      { type: "constructor" },
      null,
    ];
    for (const move of moves) world.inject(JSON.stringify({ type: "move", number: 99, move }));
    for (const text of ["", "{", "null", "[]", "7", '{"type":"toString"}', '{"type":"clock"}', "x".repeat(300_000)]) world.inject(text);
    world.run(200);
    expect(world.h.state.players).toEqual(before);
    expect(world.h.clock.status).toBe("running");
  });

  test("randomly damaged messages never stop either phone", async () => {
    const world = new World().play().toBattle();
    const real = JSON.stringify({ type: "update", state: world.h.state, events: [], judged: null });
    const hostLink = (world.host as unknown as { link: { send(text: string): void } }).link;
    await fc.assert(
      fc.property(fc.nat(real.length), fc.nat(40), fc.string({ maxLength: 20 }), fc.json(), (at, cut, text, json) => {
        const damaged = real.slice(0, at) + text + real.slice(at + cut);
        for (const message of [damaged, json]) {
          hostLink.send(message);
          world.inject(message);
        }
        world.run(20);
      }),
      { numRuns: 200 },
    );
    world.run(1_000);
    expect(world.h.clock.status).toBe("running");
  });
});
