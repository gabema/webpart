import type { Pairing } from "../pairing/pairing";
import { describeOptions } from "../session/summary";
import type { GuestRoom } from "../two-player/guest";
import type { HostRoom } from "../two-player/host";

// What the two-phone screens say and offer, apart from how they are drawn.

export function pairingProblem(page: { readonly isSecureContext: boolean }): string | null {
  return page.isSecureContext ? null : "Two-phone play needs the game's secure address, which starts with https. Practice works here.";
}

export interface PairingView {
  /** Which of the two scans this is. */
  readonly progress: string;
  readonly title: string;
  readonly text: string;
  readonly showCamera: boolean;
  /** The button that starts over, if there is one. */
  readonly retry: string | null;
}

export function viewPairing({ role, step }: Pick<Pairing, "role" | "step">): PairingView {
  const none = { progress: "", text: "", showCamera: false, retry: null };
  const again = "Try again";
  switch (step) {
    case "starting":
      return { ...none, title: "Getting ready", text: "Allow the camera if your phone asks." };
    case "showOffer":
      return {
        ...none,
        progress: "Two scans: theirs, then yours",
        title: "Let the other phone scan this",
        text: "Then point this camera at their new code.",
        showCamera: true,
      };
    case "scanOffer":
      return {
        ...none,
        progress: "Scan 1 of 2",
        title: "Scan the host's code",
        text: "Point this phone at the code on their screen.",
        showCamera: true,
      };
    case "showAnswer":
      return {
        ...none,
        progress: "Scan 2 of 2",
        title: "Not connected yet",
        text: "Hold this code in front of the host's camera.",
        retry: "Start over",
      };
    case "connecting":
      return { ...none, title: "Connecting", text: "Both codes are scanned." };
    case "connected":
      return { ...none, title: "Connected" };
    case "cannotConnect":
      return {
        ...none,
        title: "The phones can't reach each other",
        text: `Check that both are on the same Wi-Fi, and not on a guest network. Then tap ${again} here and Start over on the other phone.`,
        retry: role === "host" ? again : "Start over",
      };
    case "cameraRefused":
      return {
        ...none,
        title: "Pairing needs the camera",
        text: "It is only used to scan the other phone's code. Allow it for this page in your browser's settings.",
        retry: again,
      };
    case "noCamera":
      return { ...none, title: "The camera didn't start", text: "Close other apps that use it.", retry: again };
    case "noAddress":
      return { ...none, title: "This phone isn't on Wi-Fi", text: "Connect both phones to the same Wi-Fi.", retry: again };
  }
}

export function describeProblem(problem: "version" | "full" | "left", otherName: string): string {
  switch (problem) {
    case "version":
      return "The phones have different versions of the game. Reload the page on both.";
    case "full":
      return "That match is full.";
    case "left":
      return `${otherName} left.`;
  }
}

type AnyRoom = Pick<HostRoom, "role" | "connected" | "otherName" | "name" | "config"> & { readonly other: { readonly away: boolean } };
export type RoomToShow = AnyRoom | (Omit<AnyRoom, "role" | "config"> & Pick<GuestRoom, "role" | "config">);

export interface NextView {
  readonly text: string;
  /** Start or Rematch. Only the host has it. */
  readonly canStart: boolean;
  /** Offered when the other phone is gone. */
  readonly pair: string | null;
}

/** What can happen next between matches, in the lobby and on the result screen. */
export function viewNext(room: RoomToShow, after: "lobby" | "match"): NextView {
  const { otherName } = room;
  const pair = room.role === "host" ? "Pair again" : "Scan again";
  if (!room.connected) return { text: `${otherName} is no longer connected.`, canStart: false, pair };
  if (room.other.away) return { text: `Waiting for ${otherName} to come back.`, canStart: false, pair: null };
  if (room.role === "host") return { text: after === "lobby" ? "Ready to start." : "", canStart: true, pair: null };
  return { text: `Waiting for ${otherName} to start${after === "match" ? " a rematch" : ""}.`, canStart: false, pair: null };
}

export function viewLobby(room: RoomToShow): { players: readonly string[]; options: string } {
  const you = `${room.name} (you)`;
  return {
    players: room.role === "host" ? [you, room.otherName] : [room.otherName, you],
    options: room.config ? describeOptions(room.config) : "",
  };
}
