import { type Config, defaultConfig } from "../engine";
import type { Level } from "./opponent";

export interface Choices {
  readonly opponents: number;
  readonly level: Level;
  readonly armSeconds: number;
  readonly battleSeconds: number;
  readonly rebuildSeconds: number;
  readonly flightSeconds: number;
}

export const defaultChoices: Choices = {
  opponents: 1,
  level: "normal",
  armSeconds: defaultConfig.armMs / 1000,
  battleSeconds: defaultConfig.battleMs / 1000,
  rebuildSeconds: defaultConfig.rebuildMs / 1000,
  flightSeconds: defaultConfig.flightMs / 1000,
};

export type Timer = "armSeconds" | "battleSeconds" | "rebuildSeconds" | "flightSeconds";

export const timerLimits: Record<Timer, { label: string; min: number; max: number; step: number }> = {
  armSeconds: { label: "Arm", min: 5, max: 30, step: 1 },
  battleSeconds: { label: "Battle", min: 5, max: 30, step: 1 },
  rebuildSeconds: { label: "Rebuild", min: 10, max: 60, step: 1 },
  flightSeconds: { label: "Ball flight", min: 1, max: 4, step: 0.5 },
};

export const timers = Object.keys(timerLimits) as Timer[];

export function resetTimers(choices: Choices): Choices {
  return { ...defaultChoices, opponents: choices.opponents, level: choices.level };
}

export function configFor(choices: Choices): Config {
  return {
    ...defaultConfig,
    armMs: choices.armSeconds * 1000,
    battleMs: choices.battleSeconds * 1000,
    rebuildMs: choices.rebuildSeconds * 1000,
    flightMs: choices.flightSeconds * 1000,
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
    return isChoices(saved) ? saved : defaultChoices;
  } catch {
    return defaultChoices;
  }
}

function isChoices(value: unknown): value is Choices {
  if (typeof value !== "object" || value === null) return false;
  const saved = value as Record<string, unknown>;
  return (
    [1, 2, 3].includes(saved["opponents"] as number) &&
    ["easy", "normal", "hard"].includes(saved["level"] as string) &&
    timers.every((timer) => {
      const { min, max, step } = timerLimits[timer];
      const seconds = saved[timer];
      return typeof seconds === "number" && seconds >= min && seconds <= max && Number.isInteger(seconds / step);
    })
  );
}
