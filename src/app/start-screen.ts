import { type Choices, resetOptions, type Timer, timerLimits, timers } from "../practice/choices";
import type { Level } from "../practice/opponent";
import { h } from "./dom";

const levelNames: Record<Level, string> = { easy: "Easy", normal: "Normal", hard: "Hard" };

export interface TwoPhones {
  readonly name: string;
  /** Why two phones cannot be connected here, or null if they can. */
  readonly problem: string | null;
  readonly onPlay: (role: "host" | "guest", name: string, choices: Choices) => void;
}

export function createStartScreen(saved: Choices, onStart: (choices: Choices) => void, twoPhones: TwoPhones): HTMLElement {
  let choices = saved;

  const nameInput = h("input", { type: "text", id: "name", value: twoPhones.name, maxLength: 12, autocomplete: "off", placeholder: "Player" });
  const playButton = (role: "host" | "guest", label: string): HTMLElement =>
    h("button", {
      type: "button",
      className: "primary",
      disabled: twoPhones.problem !== null,
      onclick: () => twoPhones.onPlay(role, nameInput.value, choices),
    }, label);

  const outputs = new Map<Timer, HTMLOutputElement>();
  const rubbleSwitch = h("input", {
    type: "checkbox",
    onchange: () => {
      choices = { ...choices, buildOnRubble: rubbleSwitch.checked };
    },
  });
  rubbleSwitch.setAttribute("role", "switch");
  const showGameOptions = (): void => {
    rubbleSwitch.checked = choices.buildOnRubble;
    for (const [timer, output] of outputs) output.value = `${choices[timer]} s`;
  };
  const timerRow = (timer: Timer): HTMLElement => {
    const { label, min, max, step } = timerLimits[timer];
    const change = (by: number) => () => {
      choices = { ...choices, [timer]: Math.min(Math.max(choices[timer] + by, min), max) };
      showGameOptions();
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
    h(
      "section",
      { className: "group" },
      h("h2", {}, "Two phones"),
      h("p", {}, twoPhones.problem ?? "Both on the same Wi-Fi. One taps Host and the other taps Join."),
      h("label", { className: "name", htmlFor: "name" }, h("span", {}, "Your name"), nameInput),
      h("div", { className: "row" }, playButton("host", "Host"), playButton("guest", "Join")),
    ),
    h("h2", {}, "Practice against the computer"),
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
      h("h2", {}, "Game options"),
      h("p", {}, "For practice and for matches you host."),
      h("label", { className: "switch" }, h("span", {}, "Build on rubble"), rubbleSwitch),
      ...timers.map(timerRow),
      h(
        "button",
        {
          type: "button",
          onclick: () => {
            choices = resetOptions(choices);
            showGameOptions();
          },
        },
        "Reset",
      ),
    ),
  );
  showGameOptions();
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
