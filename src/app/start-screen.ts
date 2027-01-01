import { type Choices, resetTimers, type Timer, timerLimits, timers } from "../practice/choices";
import type { Level } from "../practice/opponent";
import { h } from "./dom";

const levelNames: Record<Level, string> = { easy: "Easy", normal: "Normal", hard: "Hard" };

export function createStartScreen(saved: Choices, onStart: (choices: Choices) => void): HTMLElement {
  let choices = saved;

  const outputs = new Map<Timer, HTMLOutputElement>();
  const showTimers = (): void => {
    for (const [timer, output] of outputs) output.value = `${choices[timer]} s`;
  };
  const timerRow = (timer: Timer): HTMLElement => {
    const { label, min, max, step } = timerLimits[timer];
    const change = (by: number) => () => {
      choices = { ...choices, [timer]: Math.min(Math.max(choices[timer] + by, min), max) };
      showTimers();
    };
    const output = h("output");
    output.setAttribute("aria-label", `${label} time`);
    outputs.set(timer, output);
    return h(
      "div",
      { className: "timer" },
      h("span", {}, label),
      h("button", { type: "button", ariaLabel: `Less ${label} time`, onclick: change(-step) }, "−"),
      output,
      h("button", { type: "button", ariaLabel: `More ${label} time`, onclick: change(step) }, "+"),
    );
  };

  const screen = h(
    "div",
    { className: "page" },
    h("h1", {}, "Bastion"),
    h("p", {}, "Fire at your rivals' walls, then rebuild your own before time runs out. Stay in by keeping a castle enclosed."),
    options("Opponents", [1, 2, 3].map((n) => [n, String(n)]), choices.opponents, (opponents) => {
      choices = { ...choices, opponents };
    }),
    options("Level", Object.entries(levelNames) as [Level, string][], choices.level, (level) => {
      choices = { ...choices, level };
    }),
    h("button", { type: "button", className: "primary", onclick: () => onStart(choices) }, "Start"),
    h(
      "section",
      { className: "timers" },
      h("h2", {}, "Playtest timers"),
      ...timers.map(timerRow),
      h(
        "button",
        {
          type: "button",
          onclick: () => {
            choices = resetTimers(choices);
            showTimers();
          },
        },
        "Reset",
      ),
    ),
  );
  showTimers();
  return screen;
}

function options<T extends string | number>(
  label: string,
  values: readonly (readonly [T, string])[],
  current: T,
  onChange: (value: T) => void,
): HTMLElement {
  return h(
    "fieldset",
    { className: "options" },
    h("legend", {}, label),
    ...values.map(([value, text]) =>
      h(
        "label",
        {},
        h("input", { type: "radio", name: label, checked: value === current, onchange: () => onChange(value) }),
        h("span", {}, text),
      ),
    ),
  );
}
