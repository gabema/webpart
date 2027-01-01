import type { Phase, Player } from "../engine";
import { drawBalls, drawBoard, drawClaim, drawHover, drawSmallBoard, prepareCanvas } from "../display/draw";
import { isSideways, layoutFor, mustPause } from "../display/layout";
import { phaseNames, vibrate, viewMatch } from "../display/match-view";
import { type PracticeMatch, YOU } from "../practice/practice-match";
import {
  blockedTiles, type BoardPoint, cannonAt, claimAt, dragTo, fireAt, type Hover, hoverNext, hoverTiles, placeHover, rotate, type TouchResult,
} from "../touch/touch";
import { h, onPress } from "./dom";
import { type FlowAction, nextFlow } from "./flow";

const SMALL_TILE = 2.5;
const BANNER_MS = 1_000;
const NOTICE_MS = 1_500;

/** Shows a match and turns touches into moves until the match ends or the player leaves. */
export function createMatchScreen(
  match: PracticeMatch,
  onDone: (action: Extract<FlowAction, "finish" | "leave">) => void,
): { element: HTMLElement; stop: () => void } {
  const { cols, rows } = match.state.config;
  let flow = nextFlow({ screen: "start" }, "start");
  let chosenOpponent: string | null = null;
  let hover: Hover | null = null;
  /** The finger moving the piece, if any. */
  let dragPointer: number | null = null;
  let tile = 1;
  let bannerUntil = 0;
  let notice = { text: "", until: 0 };

  // Elements

  const title = h("div", { className: "title" });
  const instruction = h("div", { className: "instruction" });
  const time = h("div", { className: "time" });
  time.setAttribute("role", "timer");
  const pauseButton = h("button", { type: "button", ariaLabel: "Pause" }, "❚❚");
  const board = h("canvas", { className: "board" });
  const banner = h("div", { className: "banner", hidden: true });
  banner.setAttribute("role", "status");
  const rotateButton = h("button", { type: "button" }, "Rotate");
  const placeButton = h("button", { type: "button", className: "primary" }, "Place");
  const leaveButton = h("button", { type: "button" }, "Leave");
  const status = h("div");
  const controls = h("div", { className: "controls" }, status, rotateButton, placeButton, leaveButton);

  const smallBoards = match.state.players.map((player) => {
    const canvas = h("canvas");
    const score = h("span", { textContent: "0" });
    const button = h(
      "button",
      { type: "button", className: "small-board" },
      canvas,
      h("span", {}, h("b", {}, match.names.get(player.id)!), score),
    );
    onPress(button, () => {
      if (player.id !== YOU && match.state.phase === "battle") chosenOpponent = player.id;
    });
    return { id: player.id, button, canvas, score, drawn: null as readonly unknown[] | null };
  });

  const coverTitle = h("div", { className: "big" });
  const coverText = h("p");
  const resumeButton = h("button", { type: "button", className: "primary" }, "Resume");
  const coverLeave = h("button", { type: "button" }, "Leave");
  const cover = h("div", { className: "cover", hidden: true }, coverTitle, coverText, h("div", { className: "row" }, resumeButton, coverLeave));

  const element = h(
    "div",
    { className: "match" },
    h("div", { className: "header" }, h("div", { className: "words" }, title, instruction), time, pauseButton),
    h("div", { className: "small-boards" }, ...smallBoards.map(({ button }) => button)),
    board,
    controls,
    banner,
    cover,
  );

  // Moves

  const me = (): Player => match.state.players.find(({ id }) => id === YOU)!;
  const running = (): boolean => match.clock.status === "running";

  function act(result: TouchResult): boolean {
    const rejected = "move" in result && match.move(result.move) !== null;
    if ("move" in result && !rejected) return true;
    notice = { text: "notice" in result ? result.notice : "Too late for that", until: performance.now() + NOTICE_MS };
    return false;
  }

  function pointAt(event: PointerEvent): BoardPoint {
    const { left, top } = board.getBoundingClientRect();
    return { col: (event.clientX - left) / tile, row: (event.clientY - top) / tile };
  }

  board.addEventListener("pointerdown", (event) => {
    if (event.button !== 0 || !running() || !me().active) return;
    // Bring the match up to the moment of the touch before judging it.
    match.frame(performance.now());
    const point = pointAt(event);
    const { state } = match;
    switch (state.phase) {
      case "claim":
        act(claimAt(state, YOU, point));
        break;
      case "arm":
        act(cannonAt(state, me(), point));
        break;
      case "battle":
        act(fireAt(state, me(), viewMatch(state, YOU, chosenOpponent).mainBoard, point));
        break;
      case "rebuild":
        if (dragPointer !== null) break;
        dragPointer = event.pointerId;
        board.setPointerCapture(event.pointerId);
        if (hover) hover = dragTo(state, hover, point);
        break;
    }
  });
  board.addEventListener("pointermove", (event) => {
    if (event.pointerId === dragPointer && hover && running()) hover = dragTo(match.state, hover, pointAt(event));
  });
  const endDrag = (event: PointerEvent): void => {
    if (event.pointerId === dragPointer) dragPointer = null;
  };
  board.addEventListener("pointerup", endDrag);
  board.addEventListener("pointercancel", endDrag);

  onPress(rotateButton, () => {
    if (hover && running()) hover = rotate(match.state, hover);
  });
  onPress(placeButton, () => {
    if (!hover || !running()) return;
    match.frame(performance.now());
    if (match.state.phase === "rebuild" && act(placeHover(match.state, me(), hover))) {
      hover = hoverNext(match.state, me(), hover);
    }
  });

  // Pausing and leaving

  const askToLeave = (): void => {
    match.clock.pause();
    flow = nextFlow(flow, "askToLeave");
  };
  pauseButton.onclick = () => match.clock.pause();
  leaveButton.onclick = askToLeave;
  coverLeave.onclick = () => {
    if (flow.screen === "match" && flow.confirmingLeave) onDone("leave");
    else askToLeave();
  };
  resumeButton.onclick = () => {
    flow = nextFlow(flow, "stay");
    match.clock.resume();
  };

  const screenSize = () => ({ hidden: document.hidden, width: window.innerWidth, height: window.innerHeight });
  const checkScreen = (): void => {
    const size = screenSize();
    if (mustPause(size)) match.clock.pause();
    const layout = layoutFor(size.width, size.height, cols, rows, match.state.players.length);
    tile = layout.tile;
  };
  const stopGesture = (event: Event): void => event.preventDefault();
  element.addEventListener("touchmove", stopGesture, { passive: false });
  element.addEventListener("contextmenu", stopGesture);
  document.addEventListener("visibilitychange", checkScreen);
  window.addEventListener("resize", checkScreen);
  checkScreen();

  // Drawing

  match.onUpdate((events) => {
    for (const event of events) {
      if (event.type !== "phaseStarted") continue;
      showBanner(event.phase);
      dragPointer = null;
      hover = event.phase === "rebuild" ? hoverNext(match.state, me(), null) : null;
    }
  });

  function showBanner(phase: Phase): void {
    banner.textContent = phaseNames[phase];
    bannerUntil = performance.now() + BANNER_MS;
    vibrate(navigator);
  }

  function draw(now: number): void {
    const { state, clock } = match;
    const view = viewMatch(state, YOU, chosenOpponent);
    if (state.phase === "battle") chosenOpponent = view.mainBoard;

    title.textContent = view.title;
    const noticing = now < notice.until;
    instruction.textContent = noticing ? notice.text : view.instruction;
    instruction.classList.toggle("notice", noticing);
    time.textContent = String(view.secondsLeft);
    time.classList.toggle("short", view.secondsLeft <= 5);
    status.textContent = view.cannonStatus ?? "";
    status.hidden = view.cannonStatus === null;
    const building = state.phase === "rebuild" && me().active;
    rotateButton.hidden = placeButton.hidden = !building;
    leaveButton.hidden = me().active;
    banner.hidden = now >= bannerUntil;

    const shown = state.players.find(({ id }) => id === view.mainBoard)!;
    const ctx = prepareCanvas(board, tile * cols, tile * rows);
    drawBoard(ctx, state, shown, tile);
    if (state.phase === "claim" && shown.home !== null) drawClaim(ctx, state, state.config.castles[shown.home]!, tile);
    if (building && hover) drawHover(ctx, hoverTiles(state, hover), blockedTiles(state, me(), hover), tile);
    drawBalls(ctx, state, shown.id, YOU, tile);

    view.smallBoards.forEach((small, index) => {
      const parts = smallBoards[index]!;
      const player = state.players[index]!;
      parts.score.textContent = small.isOut ? "Out" : String(small.score);
      parts.button.classList.toggle("you", small.isYou);
      parts.button.classList.toggle("out", small.isOut);
      parts.button.classList.toggle("shown", small.isShown);
      if (parts.drawn?.[0] === player.ground && parts.drawn[1] === player.home) return;
      parts.drawn = [player.ground, player.home];
      drawSmallBoard(prepareCanvas(parts.canvas, SMALL_TILE * cols, SMALL_TILE * rows), state, player, SMALL_TILE);
    });

    const leaving = flow.screen === "match" && flow.confirmingLeave;
    const { width, height } = screenSize();
    const sideways = isSideways(width, height);
    cover.hidden = clock.status === "running";
    const counting = clock.status === "resuming";
    coverTitle.textContent = counting ? String(clock.secondsToResume) : leaving ? "Leave this match?" : "Paused";
    coverText.textContent = counting ? "Get ready" : sideways ? "Turn your phone upright to play" : leaving ? "It will be lost." : "";
    resumeButton.textContent = leaving ? "Stay" : "Resume";
    resumeButton.hidden = counting || sideways;
    coverLeave.hidden = counting;
  }

  let request = requestAnimationFrame(function loop(now) {
    match.frame(now);
    draw(now);
    if (match.state.phase === "finished") return onDone("finish");
    request = requestAnimationFrame(loop);
  });

  return {
    element,
    stop() {
      cancelAnimationFrame(request);
      document.removeEventListener("visibilitychange", checkScreen);
      window.removeEventListener("resize", checkScreen);
    },
  };
}
