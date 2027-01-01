import { resultTitle } from "../display/match-view";
import { type PracticeMatch, YOU } from "../practice/practice-match";
import { copyText, describeRebuild, summaryText } from "../practice/summary";
import { h } from "./dom";

export function createResultScreen(match: PracticeMatch, onRematch: () => void, onLeave: () => void): HTMLElement {
  const { state, names, summary, choices, seed } = match;
  const text = summaryText(summary.rounds, names, choices, seed);
  const copied = h("p");
  copied.setAttribute("role", "status");
  const byHand = h("textarea", { readOnly: true, value: text, hidden: true });
  byHand.setAttribute("aria-label", "Round summary");

  const copy = async (): Promise<void> => {
    if (await copyText(text, navigator.clipboard)) {
      copied.textContent = "Copied";
      return;
    }
    copied.textContent = "This browser can't copy from here. Copy the selected text instead.";
    byHand.hidden = false;
    byHand.focus();
    byHand.select();
  };

  const headings = (...labels: string[]) => h("thead", {}, h("tr", {}, ...labels.map((label) => h("th", { scope: "col" }, label))));
  const row = (...cells: (string | number)[]) => h("tr", {}, ...cells.map((cell) => h("td", {}, String(cell))));

  return h(
    "div",
    { className: "page" },
    h("h1", {}, resultTitle(state.result?.winners ?? [], names, YOU)),
    h(
      "table",
      {},
      headings("Player", "Score", "Walls hit", "Out in"),
      h(
        "tbody",
        {},
        ...state.players.map(({ id, score, wallsDestroyed }) => {
          const round = summary.outIn.get(id);
          return row(names.get(id)!, score, wallsDestroyed, round === undefined ? "-" : `Round ${round}`);
        }),
      ),
    ),
    h(
      "div",
      { className: "row" },
      h("button", { type: "button", className: "primary", onclick: onRematch }, "Rematch"),
      h("button", { type: "button", onclick: onLeave }, "Change settings"),
    ),
    h("h2", {}, "Round summary"),
    h("p", {}, "Rebuild shows the time left when a castle was enclosed again."),
    h(
      "table",
      {},
      headings("Player", "Walls lost", "Pieces", "Rebuild"),
      h(
        "tbody",
        {},
        ...summary.rounds.flatMap((round, index) => [
          h("tr", { className: "round" }, h("th", { colSpan: 4, scope: "rowgroup" }, `Round ${index + 1}`)),
          ...[...round].map(([id, entry]) =>
            row(names.get(id)!, entry.wallsLost, entry.piecesPlaced, describeRebuild(entry.rebuild)),
          ),
        ]),
      ),
    ),
    h("button", { type: "button", onclick: () => void copy() }, "Copy summary"),
    copied,
    byHand,
  );
}
