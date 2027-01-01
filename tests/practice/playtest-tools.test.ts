import { describe, expect, test } from "vitest";
import { advance, applyMove, defaultConfig, type MatchState, shapeAt } from "../../src/engine";
import { type Choices, configFor, defaultChoices, loadChoices, resetOptions, saveChoices } from "../../src/practice/choices";
import { copyText, SummaryCollector, summaryText } from "../../src/session/summary";
import { BATTLE, CHECK, matchAt, ofType, player, REBUILD, setGround, withPlayer } from "../helpers";
import { World } from "../two-player/world";
import { viewLobby } from "../../src/app/two-phone-views";
import { PracticeMatch } from "../../src/practice/practice-match";
import { readToGuest } from "../../src/two-player/messages";
import { Played } from "./play";

function fakeStorage(start?: string): () => Storage {
  let value = start ?? null;
  return () =>
    ({
      getItem: () => value,
      setItem: (_: string, next: string) => {
        value = next;
      },
    }) as unknown as Storage;
}

describe("Adjustable timers", () => {
  test("Longer Rebuild", () => {
    const played = new Played({ rebuildSeconds: 35 }).runToPhase("rebuild").run(26_000);
    expect(played.match.state.phase).toBe("rebuild");
    expect(played.match.state.config.rebuildMs).toBe(35_000);
  });

  test("Back to defaults", () => {
    const changed: Choices = { opponents: 3, level: "hard", armSeconds: 6, battleSeconds: 7, rebuildSeconds: 50, flightSeconds: 3.5, buildOnRubble: true };
    expect(resetOptions(changed)).toEqual({
      opponents: 3, level: "hard", armSeconds: 10, battleSeconds: 15, rebuildSeconds: 25, flightSeconds: 2, buildOnRubble: true,
    });
    expect(configFor(defaultChoices)).toEqual(defaultConfig);
  });
});

describe("Build on rubble option", () => {
  test("First visit", () => {
    const { buildOnRubble } = new Played(loadChoices(fakeStorage())).match.state.config;
    expect(buildOnRubble).toBe(true);
  });

  test("Option is turned off", () => {
    const { match } = new Played({ buildOnRubble: false });
    expect(match.state.config.buildOnRubble).toBe(false);
    const rematch = new PracticeMatch(match.choices, 2);
    expect(rematch.state.config.buildOnRubble).toBe(false);
  });

  test("Reset turns it on", () => {
    expect(resetOptions({ ...defaultChoices, buildOnRubble: false, rebuildSeconds: 50 })).toEqual(defaultChoices);
  });
});

describe("Build on rubble on two phones", () => {
  test("Players chose differently", () => {
    // Only the host's choices are sent, so the guest's never reach the match.
    const world = new World({ config: configFor({ ...defaultChoices, buildOnRubble: false }) }).connect().run(200);
    for (const room of [world.host, world.guest]) expect(viewLobby(room).options).toContain("build on rubble off");
    world.host.start();
    world.run(100);
    for (const { state } of [world.h, world.g]) expect(state.config.buildOnRubble).toBe(false);
  });

  test("a match without the setting is refused", () => {
    const { state } = new World().play().h;
    const start = (config: object) => readToGuest(JSON.stringify({ type: "start", state: { ...state, config } }));
    const { buildOnRubble: _, ...older } = state.config;
    expect(start(state.config)).not.toBeNull();
    expect(start(older)).toBeNull();
  });
});

describe("Build on rubble in the summary", () => {
  test("Comparing matches", () => {
    const textFor = (buildOnRubble: boolean) => summaryText([], new Map(), "", configFor({ ...defaultChoices, buildOnRubble }));
    expect(textFor(false)).toContain("build on rubble off");
    expect(textFor(true)).toContain("build on rubble on");
  });
});

describe("Remembered choices", () => {
  test("Option is remembered", () => {
    const storage = fakeStorage();
    saveChoices(storage, { ...defaultChoices, buildOnRubble: false });
    expect(loadChoices(storage).buildOnRubble).toBe(false);
  });

  test("Choices saved before the option existed", () => {
    const { buildOnRubble: _, ...older } = { ...defaultChoices, opponents: 3, battleSeconds: 10, rebuildSeconds: 60 };
    expect(loadChoices(fakeStorage(JSON.stringify(older)))).toEqual({ ...older, buildOnRubble: true });
  });

  test("Page is reopened", () => {
    const storage = fakeStorage();
    saveChoices(storage, { ...defaultChoices, rebuildSeconds: 35 });
    expect(loadChoices(storage)).toEqual({ ...defaultChoices, rebuildSeconds: 35 });
  });

  test("Saved choices are damaged", () => {
    const damaged = [
      undefined, "", "{", "null", "[]", "{}",
      JSON.stringify({ ...defaultChoices, rebuildSeconds: 500 }),
      JSON.stringify({ ...defaultChoices, armSeconds: 7.5 }),
      JSON.stringify({ ...defaultChoices, opponents: 0 }),
      JSON.stringify({ ...defaultChoices, level: "expert" }),
      JSON.stringify({ ...defaultChoices, buildOnRubble: "no" }),
    ];
    for (const saved of damaged) expect(loadChoices(fakeStorage(saved))).toEqual(defaultChoices);
    const blocked = () => {
      throw new Error("Storage is blocked");
    };
    expect(loadChoices(blocked)).toEqual(defaultChoices);
    expect(() => saveChoices(blocked, defaultChoices)).not.toThrow();
  });
});

describe("Round summary", () => {
  /** Collects from round 1's Rebuild, with one hole in the first player's wall. */
  function rebuildWithHole(): { state: MatchState; collector: SummaryCollector; go: (time: number) => void } {
    const collector = new SummaryCollector();
    // Round 1 starts, then Battle ends, with the state changed in between.
    collector.update([{ type: "phaseStarted", phase: "arm", round: 1, time: 0 }], matchAt(BATTLE));
    const holed = withPlayer(matchAt(BATTLE), "a", (p) => setGround(p, "rubble", [5, 2]));
    const update = advance(holed, REBUILD);
    collector.update(update.events, update.state);
    const box = {
      state: update.state,
      collector,
      go(time: number) {
        const next = advance(box.state, time);
        box.state = next.state;
        collector.update(next.events, next.state);
      },
    };
    return box;
  }

  test("Castle enclosed again", () => {
    const box = rebuildWithHole();
    box.go(REBUILD + 19_000);
    // Close the detour except for one tile, then place any piece that covers it.
    box.state = withPlayer(box.state, "a", (p) => setGround(p, "wall", [4, 1], [6, 1]));
    const { piece } = player(box.state, "a");
    let placed = false;
    for (let rotation = 0; rotation < 4 && !placed; rotation++) {
      for (let row = 0; row <= 1 && !placed; row++) {
        for (let col = 0; col < 8 && !placed; col++) {
          const update = applyMove(box.state, { type: "placePiece", playerId: "a", piece: piece!, rotation, col, row }, box.state.time);
          if (!ofType(update.events, "wallsBuilt")[0]?.tiles.some((t) => t.col === 5 && t.row === 1)) continue;
          box.collector.update(update.events, update.state);
          placed = true;
        }
      }
    }
    // Some shapes cannot reach the gap. The seed gives one that can.
    expect(placed, `shape ${shapeAt(box.state, piece!)}`).toBe(true);
    expect(box.collector.rounds[0]!.get("a")).toEqual({
      wallsLost: 0, piecesPlaced: 1, rebuild: { kind: "enclosed", secondsLeft: 6 },
    });
  });

  test("Castle never opened", () => {
    expect(rebuildWithHole().collector.rounds[0]!.get("b")!.rebuild).toEqual({ kind: "neverOpen" });
  });

  test("Too late", () => {
    const { go, collector } = rebuildWithHole();
    go(CHECK);
    expect(collector.rounds[0]!.get("a")!.rebuild).toEqual({ kind: "out" });
    expect(collector.outIn.get("a")).toBe(1);
  });

  test("walls lost add up to the walls destroyed", () => {
    const played = new Played({ opponents: 3, level: "hard" });
    played.runUntil(() => played.match.state.phase === "finished");
    const { summary, state } = played.match;
    const lost = summary.rounds.flatMap((round) => [...round.values()]).reduce((sum, { wallsLost }) => sum + wallsLost, 0);
    expect(lost).toBe(state.players.reduce((sum, { wallsDestroyed }) => sum + wallsDestroyed, 0));
    expect(lost).toBeGreaterThan(0);
    expect(summary.rounds).toHaveLength(state.round);
  });
});

describe("Copying the summary", () => {
  test("Copy", async () => {
    const played = new Played({ rebuildSeconds: 30 }, 42);
    played.runUntil(() => played.match.state.phase === "finished");
    const { summary, names, setup, state } = played.match;
    const text = summaryText(summary.rounds, names, setup, state.config);
    expect(text).toContain("Opponents: 1, level: normal, seed: 42");
    expect(text).toContain("Arm 10 s, Battle 15 s, Rebuild 30 s, ball flight 2 s");
    expect(text).toMatch(/Round 1\nYou: \d+ walls lost, 0 pieces placed, rebuild (never open|out)/);
    let copied = "";
    expect(await copyText(text, { writeText: async (value) => void (copied = value) })).toBe(true);
    expect(copied).toBe(text);
  });

  test("Clipboard is not available", async () => {
    expect(await copyText("text", undefined)).toBe(false);
    expect(await copyText("text", { writeText: () => Promise.reject(new Error("Not allowed")) })).toBe(false);
  });

  test("Summary of a two-phone match", () => {
    const world = new World({ delay: () => 17 }).play().run(5_000);
    const text = summaryText(world.g.summary.rounds, world.g.names, world.g.setup, world.g.state.config);
    expect(text).toMatch(/Two phones, this phone was the guest, seed: 1, round trip: median \d+ ms, slowest \d+ ms/);
    expect(world.h.setup).toContain("this phone hosted");
  });
});
