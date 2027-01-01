import "./style.css";
import { type Choices, configFor, loadChoices, saveChoices } from "../practice/choices";
import { PracticeMatch } from "../practice/practice-match";
import { h } from "./dom";
import { type Flow, nextFlow } from "./flow";
import { createMatchScreen } from "./match-screen";
import { createResultScreen } from "./result-screen";
import { createStartScreen } from "./start-screen";
import { loadText, NAME, saveText } from "./storage";
import { pairingProblem } from "./two-phone-views";
import { playOnTwoPhones } from "./two-phones";

const app = document.querySelector<HTMLElement>("#app")!;
const storage = (): Storage => window.localStorage;
let flow: Flow = { screen: "start" };

function showStart(): void {
  app.replaceChildren(createStartScreen(loadChoices(storage), (choices) => {
    saveChoices(storage, choices);
    flow = nextFlow(flow, "start");
    play(choices);
  }, {
    name: loadText(storage, NAME),
    problem: pairingProblem(window),
    onPlay(role, name, choices) {
      saveChoices(storage, choices);
      saveText(storage, NAME, name.trim());
      playOnTwoPhones(app, { role, name, config: configFor(choices), storage, onExit: showStart });
    },
  }));
}

function play(choices: Choices): void {
  const match = new PracticeMatch(choices, crypto.getRandomValues(new Uint32Array(1))[0]!);
  const screen = createMatchScreen(match, (action) => {
    screen.stop();
    if (action === "leave") flow = nextFlow(flow, "askToLeave");
    flow = nextFlow(flow, action);
    if (flow.screen === "result") showResult(match);
    else showStart();
  });
  app.replaceChildren(screen.element);
}

function showResult(match: PracticeMatch): void {
  window.scrollTo(0, 0);
  const rematch = (): void => {
    flow = nextFlow(flow, "rematch");
    play(match.choices);
  };
  const leave = (): void => {
    flow = nextFlow(flow, "leave");
    showStart();
  };
  app.replaceChildren(createResultScreen(match, h(
    "div",
    { className: "row" },
    h("button", { type: "button", className: "primary", onclick: rematch }, "Rematch"),
    h("button", { type: "button", onclick: leave }, "Change settings"),
  )));
}

showStart();
