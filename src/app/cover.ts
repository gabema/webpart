import type { Match } from "../session/match";

/** What covers the match while it stands still, and which buttons that offers. */
export interface Cover {
  readonly title: string;
  readonly text: string;
  readonly resume: boolean;
  readonly scan: boolean;
  readonly leave: boolean;
}

export function coverFor(
  match: Pick<Match, "clock" | "pausedBy" | "waitingFor" | "leaveText">,
  { leaving, sideways }: { leaving: boolean; sideways: boolean },
): Cover | null {
  const { clock, pausedBy, waitingFor, leaveText } = match;
  const none = { text: "", resume: false, scan: false, leave: false };
  if (leaving) return { ...none, title: "Leave this match?", text: leaveText, resume: true, leave: true };
  if (clock.status === "running") return null;
  if (clock.status === "resuming") return { ...none, title: String(clock.secondsToResume), text: "Get ready" };
  if (sideways) return { ...none, title: "Paused", text: "Turn your phone upright to play", leave: true };
  if (waitingFor) {
    const { name, secondsLeft } = waitingFor;
    const title = `Waiting for ${name}`;
    if (secondsLeft === null) return { ...none, title, text: "Their phone is sideways", leave: true };
    return { ...none, title, text: `${secondsLeft} s left to come back`, scan: true, leave: true };
  }
  return { ...none, title: "Paused", text: pausedBy ? `${pausedBy} paused the match` : "", resume: true, leave: true };
}
