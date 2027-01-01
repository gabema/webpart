import "./style.css";
import { type Choices, loadChoices, saveChoices } from "../practice/choices";
import { PracticeMatch } from "../practice/practice-match";
import { type Flow, nextFlow } from "./flow";
import { createMatchScreen } from "./match-screen";
import { createResultScreen } from "./result-screen";
import { createStartScreen } from "./start-screen";

const app = document.querySelector<HTMLElement>("#app")!;
const storage = (): Storage => window.localStorage;
let flow: Flow = { screen: "start" };

function showStart(): void {
  app.replaceChildren(createStartScreen(loadChoices(storage), (choices) => {
    saveChoices(storage, choices);
    flow = nextFlow(flow, "start");
    play(choices);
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
  app.replaceChildren(createResultScreen(
    match,
    () => {
      flow = nextFlow(flow, "rematch");
      play(match.choices);
    },
    () => {
      flow = nextFlow(flow, "leave");
      showStart();
    },
  ));
}

showStart();
