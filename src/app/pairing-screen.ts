import { createCamera } from "../pairing/camera";
import { Pairing } from "../pairing/pairing";
import { createPeer } from "../pairing/peer";
import { drawQr } from "../pairing/qr";
import type { Link } from "../two-player/link";
import { h } from "./dom";
import { viewPairing } from "./two-phone-views";

const LARGEST_CODE = 300;

export interface PairingScreen {
  readonly element: HTMLElement;
  /** Starts over with a new code and says why. */
  restart(reason: string): void;
  /** Shows a line that changes while pairing, such as the time left. */
  setNote(note: string): void;
  stop(): void;
}

export function createPairingScreen(role: "host" | "guest", onLink: (link: Link) => void, onCancel: () => void): PairingScreen {
  const progress = h("p", { className: "progress" });
  const title = h("h1");
  const text = h("p");
  const code = h("canvas", { className: "qr" });
  code.setAttribute("role", "img");
  code.setAttribute("aria-label", "Code for the other phone to scan");
  const video = h("video", { muted: true, playsInline: true });
  const hint = h("p", { className: "hint" });
  hint.setAttribute("role", "status");
  const note = h("p", { className: "note" });
  const retry = h("button", { type: "button", className: "primary" });
  const cancel = h("button", { type: "button" }, "Cancel");
  const element = h(
    "div",
    { className: "pairing" },
    progress, title, text, note, code, video, hint,
    h("div", { className: "row" }, retry, cancel),
  );

  let drawn: string | null = null;
  let reason = "";
  const draw = (): void => {
    const view = viewPairing(pairing);
    progress.textContent = view.progress;
    title.textContent = view.title;
    text.textContent = view.text;
    video.classList.toggle("off", !view.showCamera);
    video.classList.toggle("small", role === "host");
    const shown = pairing.step === "showOffer" || pairing.step === "showAnswer" ? pairing.code : null;
    code.hidden = shown === null;
    if (shown && shown !== drawn) drawQr(code, shown, LARGEST_CODE);
    drawn = shown;
    hint.textContent = pairing.hint ?? reason;
    retry.hidden = view.retry === null;
    retry.textContent = view.retry ?? "";
  };
  const pairing = new Pairing(
    role,
    {
      camera: () => createCamera(video),
      peer: createPeer,
      randomBytes: (count) => crypto.getRandomValues(new Uint8Array(count)),
    },
    draw,
    onLink,
  );
  retry.onclick = () => {
    reason = "";
    void pairing.start();
  };
  cancel.onclick = onCancel;
  void pairing.start();

  return {
    element,
    restart(why) {
      reason = why;
      void pairing.start();
    },
    setNote(value) {
      note.textContent = value;
    },
    stop: () => pairing.cancel(),
  };
}
