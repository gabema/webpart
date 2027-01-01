import { type Config, defaultConfig } from "../engine";
import type { Level } from "./opponent";

export interface Choices {
  readonly opponents: number;
  readonly level: Level;
  readonly armSeconds: number;
  readonly battleSeconds: number;
  readonly rebuildSeconds: number;
  readonly flightSeconds: number;
  readonly buildOnRubble: boolean;
}

export const defaultChoices: Choices = {
  opponents: 1,
  level: "normal",
  armSeconds: defaultConfig.armMs / 1000,
  battleSeconds: defaultConfig.battleMs / 1000,
  rebuildSeconds: defaultConfig.rebuildMs / 1000,
  flightSeconds: defaultConfig.flightMs / 1000,
  buildOnRubble: defaultConfig.buildOnRubble,
};

export type Timer = "armSeconds" | "battleSeconds" | "rebuildSeconds" | "flightSeconds";

export const timerLimits: Record<Timer, { label: string; min: number; max: number; step: number }> = {
  armSeconds: { label: "Arm", min: 5, max: 30, step: 1 },
  battleSeconds: { label: "Battle", min: 5, max: 30, step: 1 },
  rebuildSeconds: { label: "Rebuild", min: 10, max: 60, step: 1 },
  flightSeconds: { label: "Ball flight", min: 1, max: 4, step: 0.5 },
};

export const timers = Object.keys(timerLimits) as Timer[];

/** Puts the timers and rules back to their defaults, and keeps the opponents and level. */
export function resetOptions(choices: Choices): Choices {
  return { ...defaultChoices, opponents: choices.opponents, level: choices.level };
}

export function configFor(choices: Choices): Config {
  return {
    ...defaultConfig,
    armMs: choices.armSeconds * 1000,
    battleMs: choices.battleSeconds * 1000,
    rebuildMs: choices.rebuildSeconds * 1000,
    flightMs: choices.flightSeconds * 1000,
    buildOnRubble: choices.buildOnRubble,
  };
}

const KEY = "bastion.practice";

export function saveChoices(storage: () => Storage, choices: Choices): void {
  try {
    storage().setItem(KEY, JSON.stringify(choices));
  } catch {
    // Storage can be full or blocked. The match works without it.
  }
}

/** The saved choices, or the defaults if anything about them is wrong. */
export function loadChoices(storage: () => Storage): Choices {
  try {
    const saved: unknown = JSON.parse(storage().getItem(KEY) ?? "null");
    if (typeof saved !== "object" || saved === null) return defaultChoices;
    // Choices saved by older versions say nothing about rubble, and are still good.
    const choices = { buildOnRubble: defaultChoices.buildOnRubble, ...saved };
    return isChoices(choices) ? choices : defaultChoices;
  } catch {
    return defaultChoices;
  }
}

function isChoices(value: object): value is Choices {
  const saved = value as Record<string, unknown>;
  return (
    [1, 2, 3].includes(saved["opponents"] as number) &&
    ["easy", "normal", "hard"].includes(saved["level"] as string) &&
    typeof saved["buildOnRubble"] === "boolean" &&
    timers.every((timer) => {
      const { min, max, step } = timerLimits[timer];
      const seconds = saved[timer];
      return typeof seconds === "number" && seconds >= min && seconds <= max && Number.isInteger(seconds / step);
    })
  );
}
