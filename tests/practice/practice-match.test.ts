import { describe, expect, test } from "vitest";
import { createMatch, defaultConfig, findEnclosed, type MatchState, shapeAt } from "../../src/engine";
import { randomInt } from "../../src/engine/random";
import { nextFlow } from "../../src/app/flow";
import { isSideways } from "../../src/display/layout";
import { viewMatch } from "../../src/display/match-view";
import { defaultChoices } from "../../src/practice/choices";
import { aim, type Level, levels, Opponent } from "../../src/practice/opponent";
import { PracticeMatch, YOU } from "../../src/practice/practice-match";
import { HostSession } from "../../src/session/host";
import { createMemoryTransport } from "../../src/session/transport";
import { at, matchAt, ofType, player, REBUILD, rubbleBlocks, setGround, withPlayer } from "../helpers";
import { Played } from "./play";

const hasCastle = (state: MatchState, id: string) => {
  const enclosed = findEnclosed(state.config, player(state, id).ground);
  return state.config.castles.some(({ col, row }) => enclosed[at(col, row)]);
};

/** Runs one opponent, playing "b", from a prepared state. */
function runOpponent(start: MatchState, level: Level, seed: number, until: (state: MatchState) => boolean) {
  const session = new HostSession(start);
  const { host, guest } = createMemoryTransport();
  session.connect("b", host);
  const opponent = new Opponent("b", level, guest, seed, 0);
  while (!until(session.state)) {
    session.advanceTo(session.state.time + 50);
    opponent.tick(session.state.time);
  }
  return session.state;
}

describe("Starting a practice match", () => {
  test("Default match", () => {
    expect(nextFlow({ screen: "start" }, "start")).toEqual({ screen: "match", confirmingLeave: false });
    const { state, choices } = new PracticeMatch(defaultChoices, 1);
    expect(state.players).toHaveLength(2);
    expect(state.phase).toBe("claim");
    expect(choices.level).toBe("normal");
  });

  test("Four players", () => {
    expect(new PracticeMatch({ ...defaultChoices, opponents: 3 }, 1).state.players).toHaveLength(4);
  });

  test("whole matches run to the end at every level", () => {
    for (const level of ["easy", "normal", "hard"] as const) {
      const played = new Played({ opponents: 3, level }).runToPhase("arm");
      played.runUntil(() => played.match.state.phase === "finished");
      expect(played.match.state.result!.winners.length).toBeGreaterThan(0);
    }
  });

  test("the same seed gives the same match at any frame rate", () => {
    const run = (frameMs: number) => new Played({ opponents: 3 }, 5).run(120_000, frameMs).events;
    expect(run(50)).toEqual(run(17));
  });
});

describe("Opponents follow the rules", () => {
  test("Opponent move is not allowed", () => {
    const { host, guest } = createMemoryTransport();
    const session = new HostSession(matchAt(REBUILD));
    session.connect("b", host);
    const before = session.state;
    guest.send({ type: "move", move: { type: "fire", playerId: "b", targetId: "a", col: 2, row: 2 } });
    expect(session.state).toEqual(before);
    // An opponent whose view is out of date is rejected, and carries on once it is up to date.
    const stale = createMemoryTransport();
    const moves: unknown[] = [];
    stale.host.onMessage(({ move }) => moves.push(move));
    const opponent = new Opponent("b", "hard", stale.guest, 1, 0);
    stale.host.send({ type: "update", state: before, events: [] });
    for (let time = before.time; time < before.time + 6_000; time += 50) opponent.tick(time);
    expect(moves.length).toBeGreaterThan(1);
  });
});

describe("Opponent firing", () => {
  const shotsBy = (played: Played, id: string) => ofType(played.events, "shotFired").filter((shot) => shot.playerId === id);

  test("Pace on Normal", () => {
    for (const level of ["easy", "normal", "hard"] as const) {
      const played = new Played({ level }).runToPhase("rebuild");
      const times = shotsBy(played, "ash").map(({ time }) => time);
      expect(times.length).toBeGreaterThan(3);
      times.slice(1).forEach((time, i) => expect(time - times[i]!).toBeGreaterThanOrEqual(levels[level].shotMs));
    }
  });

  test("Several rivals", () => {
    const played = new Played({ opponents: 3, level: "hard" }).runToPhase("rebuild");
    expect(new Set(shotsBy(played, "ash").map(({ targetId }) => targetId))).toEqual(new Set([YOU, "elm", "fir"]));
  });

  test.each(["easy", "normal", "hard"] as const)("measured accuracy on %s is close to its value", (level) => {
    let count = 0;
    const random = (limit: number) => randomInt(limit, 9, 9, count++, 0);
    const chosen = { col: 0, row: 7 };
    let hits = 0;
    for (let i = 0; i < 5_000; i++) {
      const shot = aim(chosen, levels[level].accuracy, defaultConfig, random);
      if (shot.col === chosen.col && shot.row === chosen.row) hits += 1;
      expect(shot.col).toBeGreaterThanOrEqual(0);
      expect(Math.max(Math.abs(shot.col - chosen.col), Math.abs(shot.row - chosen.row))).toBeLessThanOrEqual(1);
    }
    expect(Math.abs((hits / 5_000) * 100 - levels[level].accuracy)).toBeLessThan(3);
  });
});

describe("Opponent building", () => {
  test("Opponent patches a hole", () => {
    let seed = 0;
    while (defaultConfig.shapes[shapeAt(matchAt(REBUILD, 2, seed), 0)]!.join("/") !== "#") seed++;
    const start = withPlayer(matchAt(REBUILD, 2, seed), "b", (p) => setGround(p, "rubble", [5, 2]));
    const end = runOpponent(start, "normal", seed, (state) => player(state, "b").piece !== 0);
    expect(player(end, "b").ground[at(5, 2)]).toBe("wall");
    expect(hasCastle(end, "b")).toBe(true);
  });

  test.each(["on", "off"])("Wall with holes, Build on rubble %s", (option) => {
    for (let seed = 0; seed < 20; seed++) {
      const holed = withPlayer(matchAt(REBUILD, 2, seed), "b", (p) => setGround(p, "rubble", [5, 2], [8, 4], [3, 8]));
      const start = option === "on" ? holed : rubbleBlocks(holed);
      expect(hasCastle(start, "b")).toBe(false);
      const end = runOpponent(start, "hard", seed, (state) => state.phase !== "rebuild" || hasCastle(state, "b"));
      expect(end.phase, `seed ${seed}`).toBe("rebuild");
    }
  });

  test("Castle already enclosed", () => {
    const start = matchAt(REBUILD);
    const inside = findEnclosed(defaultConfig, player(start, "b").ground);
    const end = runOpponent(start, "hard", 1, (state) => state.time > REBUILD + 20_000);
    const { ground, piece } = player(end, "b");
    expect(piece).toBeGreaterThan(5);
    inside.forEach((wasInside, i) => {
      if (wasInside) expect(ground[i]).toBe("open");
    });
  });
});

describe("Opponent setup", () => {
  test("First round", () => {
    for (let seed = 0; seed < 20; seed++) {
      const { state } = new Played({ opponents: 3 }, seed).runToPhase("battle").match;
      for (const { id, home, cannons } of state.players) {
        if (id === YOU) continue;
        expect(home).not.toBeNull();
        expect(cannons.map(({ canFire }) => canFire)).toEqual([true, true]);
      }
    }
  });
});

describe("Pausing", () => {
  test("Phone is locked during Battle", () => {
    const played = new Played({ level: "hard" }).runToPhase("battle");
    played.runUntil(() => played.match.state.balls.length > 0);
    const before = played.match.state;
    played.match.clock.pause();
    played.now += 60_000;
    played.match.frame(played.now);
    played.run(1_000);
    expect(played.match.clock.status).toBe("paused");
    expect(played.match.state).toEqual(before);
    expect(played.match.move({ type: "fire", playerId: YOU, targetId: "ash", col: 2, row: 2 })).toBeNull();
    expect(played.match.state).toEqual(before);
  });

  test("Resume", () => {
    const played = new Played().run(2_000);
    played.match.clock.pause();
    played.run(500);
    played.match.clock.resume();
    played.run(2_950);
    expect(played.match.state.time).toBe(2_000);
    expect(played.match.clock.secondsToResume).toBe(1);
    played.run(1_050);
    expect(played.match.state.time).toBe(3_000);
  });
});

describe("Sideways phone", () => {
  test("Phone is turned", () => {
    expect(isSideways(640, 360)).toBe(true);
    expect(isSideways(360, 640)).toBe(false);
    expect(isSideways(1280, 800)).toBe(false);
    for (const screen of [{ hidden: true, sideways: false }, { hidden: false, sideways: true }]) {
      const { match } = new Played();
      match.setScreen(screen);
      expect(match.clock.status).toBe("paused");
    }
    const played = new Played();
    played.match.clock.pause();
    played.match.clock.resume();
    expect(played.match.clock.status).toBe("resuming");
  });
});

describe("Watching after elimination", () => {
  test("Eliminated in a match of four", () => {
    // The player never builds, so opponents soon knock them out.
    let played: Played | null = null;
    for (let seed = 0; !played && seed < 20; seed++) {
      const candidate = new Played({ opponents: 3, level: "normal" }, seed);
      candidate.runUntil(() => !player(candidate.match.state, YOU).active || candidate.match.state.phase === "finished");
      if (candidate.match.state.phase !== "finished") played = candidate;
    }
    const { state } = played!.match;
    expect(viewMatch(state, YOU, null).instruction).toContain("You're out");
    const { time } = state;
    played!.run(5_000);
    expect(played!.match.state.time).toBe(time + 5_000);
    expect(nextFlow({ screen: "match", confirmingLeave: false }, "askToLeave")).toEqual({
      screen: "match",
      confirmingLeave: true,
    });
  });
});

describe("Leaving and replaying", () => {
  test("Leave by accident", () => {
    const asked = nextFlow({ screen: "match", confirmingLeave: false }, "askToLeave");
    expect(nextFlow(asked, "stay")).toEqual({ screen: "match", confirmingLeave: false });
    expect(nextFlow(asked, "leave")).toEqual({ screen: "start" });
    expect(nextFlow({ screen: "match", confirmingLeave: false }, "leave").screen).toBe("match");
  });

  test("Rematch", () => {
    const over = nextFlow({ screen: "match", confirmingLeave: false }, "finish");
    expect(nextFlow(over, "rematch")).toEqual({ screen: "match", confirmingLeave: false });
    const first = new PracticeMatch({ ...defaultChoices, opponents: 2, level: "hard" }, 1);
    const again = new PracticeMatch(first.choices, 2);
    expect(again.state).toMatchObject({ phase: "claim", seed: 2 });
    expect(again.state.players).toHaveLength(3);
    expect(again.choices.level).toBe("hard");
  });
});

test("a new match has nothing left over from createMatch defaults", () => {
  expect(new PracticeMatch(defaultChoices, 1).state).toEqual(createMatch([YOU, "ash"], 1));
});
