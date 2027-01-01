import type { Config } from "../engine";
import { isSideways } from "../display/layout";
import type { Match } from "../session/match";
import { GuestRoom } from "../two-player/guest";
import { HostRoom } from "../two-player/host";
import { cleanName } from "../two-player/room";
import { h } from "./dom";
import { keepAwake } from "./keep-awake";
import { createMatchScreen } from "./match-screen";
import { createPairingScreen, type PairingScreen } from "./pairing-screen";
import { createResultScreen } from "./result-screen";
import { loadText, saveText, SEAT } from "./storage";
import { describeProblem, viewLobby, viewNext } from "./two-phone-views";

const TICK_MS = 250;

interface Setup {
  readonly role: "host" | "guest";
  readonly name: string;
  readonly config: Config;
  readonly storage: () => Storage;
  readonly onExit: () => void;
}

/** Takes two phones from pairing through the lobby, matches and rematches. */
export function playOnTwoPhones(app: HTMLElement, { role, name, config, storage, onExit }: Setup): void {
  const times = { now: () => performance.now(), wall: () => Date.now() };
  const host = role === "host"
    ? new HostRoom(cleanName(name), __VERSION__, times, config, {
        seat: () => crypto.randomUUID(),
        seed: () => crypto.getRandomValues(new Uint32Array(1))[0]!,
      })
    : null;
  const room = host ?? new GuestRoom(cleanName(name), __VERSION__, times, {
    load: () => loadText(storage, SEAT) || null,
    save: (seat) => saveText(storage, SEAT, seat),
  });

  let shown: "pairing" | "lobby" | "match" | "result" | "problem" = "pairing";
  let pairing: PairingScreen | null = null;
  let shownMatch: Match | null = null;
  let stopScreen = (): void => {};
  /** Redraws the parts of the lobby or result screen that depend on the other phone. */
  let redraw = (): void => {};

  // Moving between screens

  function show(next: typeof shown, element: HTMLElement, stop = (): void => {}): void {
    stopScreen();
    stopScreen = stop;
    redraw = () => {};
    shown = next;
    window.scrollTo(0, 0);
    app.replaceChildren(element);
  }

  function stopPairing(): void {
    pairing?.stop();
    pairing?.element.remove();
    pairing = null;
  }

  function openPairing(onCancel: () => void): PairingScreen {
    stopPairing();
    pairing = createPairingScreen(role, (link) => room.attach(link), onCancel);
    return pairing;
  }

  function showPairing(): void {
    const { element } = openPairing(exit);
    show("pairing", element);
  }

  /** Pairs again on top of a match that is standing still. */
  function pairOverMatch(): void {
    const { element } = openPairing(stopPairing);
    element.classList.add("over-match");
    app.append(element);
  }

  function showLobby(): void {
    stopPairing();
    const { players, options } = viewLobby(room);
    const next = h("div", { className: "group" });
    show("lobby", h(
      "div",
      { className: "page" },
      h("h1", {}, "Connected"),
      h("ul", { className: "players" }, ...players.map((player) => h("li", {}, player))),
      h("p", {}, options),
      next,
    ));
    redraw = () => fillNext(next, "lobby");
    redraw();
  }

  function showMatch(match: Match): void {
    stopPairing();
    shownMatch = match;
    const screen = createMatchScreen(match, (action) => {
      if (action === "leave") return exit();
      showResult(match);
    }, pairOverMatch);
    show("match", screen.element, () => screen.stop());
  }

  function showResult(match: Match): void {
    stopPairing();
    const next = h("div", { className: "group" });
    show("result", createResultScreen(match, next));
    redraw = () => fillNext(next, "match");
    redraw();
  }

  function fillNext(into: HTMLElement, after: "lobby" | "match"): void {
    const view = viewNext(room, after);
    const button = (label: string, onclick: () => void, primary = false): HTMLElement =>
      h("button", { type: "button", className: primary ? "primary" : "", onclick }, label);
    into.replaceChildren(
      h("p", {}, view.text),
      h(
        "div",
        { className: "row" },
        ...(view.canStart ? [button(after === "lobby" ? "Start" : "Rematch", () => host?.start(), true)] : []),
        ...(view.pair ? [button(view.pair, showPairing, true)] : []),
        button("Leave", exit),
      ),
    );
  }

  function showProblem(text: string): void {
    stopPairing();
    show("problem", h(
      "div",
      { className: "page" },
      h("h1", {}, "Not connected"),
      h("p", {}, text),
      h(
        "div",
        { className: "row" },
        h("button", { type: "button", className: "primary", onclick: showPairing }, "Scan again"),
        h("button", { type: "button", onclick: exit }, "Leave"),
      ),
    ));
  }

  function exit(): void {
    stopPairing();
    stopScreen();
    stopScreen = () => {};
    clearInterval(timer);
    document.removeEventListener("visibilitychange", checkScreen);
    window.removeEventListener("resize", checkScreen);
    letSleep();
    room.leave();
    onExit();
  }

  // Following the connection

  room.onChange(() => {
    const { problem, match } = room;
    if (problem) {
      const text = describeProblem(problem, room.otherName);
      if (pairing && (host || room.playing)) pairing.restart(text);
      else showProblem(text);
      return;
    }
    if (match && !match.over && match !== shownMatch) return showMatch(match);
    if (shown === "pairing" && room.connected) return showLobby();
    if (shown === "match" && pairing && room.connected && !room.other.away) stopPairing();
    redraw();
  });

  const checkScreen = (): void =>
    room.setScreen({ hidden: document.hidden, sideways: isSideways(window.innerWidth, window.innerHeight) });
  document.addEventListener("visibilitychange", checkScreen);
  window.addEventListener("resize", checkScreen);
  const letSleep = keepAwake(navigator, document);
  const timer = setInterval(() => {
    room.tick();
    const waiting = shown === "match" ? shownMatch?.waitingFor : null;
    pairing?.setNote(waiting?.secondsLeft ? `${waiting.secondsLeft} s left before the match ends` : "");
  }, TICK_MS);
  checkScreen();
  showPairing();
}
