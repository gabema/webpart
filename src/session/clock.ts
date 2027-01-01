const COUNTDOWN_MS = 3_000;
/** The most a single frame can move the match on, so that a stall cannot swallow a phase. */
const LONGEST_FRAME_MS = 1_000;

export type ClockStatus = "running" | "paused" | "resuming";

/** Turns real time into match time, which stands still while paused. */
export class MatchClock {
  private elapsed = 0;
  private lastFrame: number | null = null;
  private countdown = 0;
  private current: ClockStatus = "running";

  get status(): ClockStatus {
    return this.current;
  }

  /** Whole milliseconds of match time. */
  get time(): number {
    return Math.floor(this.elapsed);
  }

  get secondsToResume(): number {
    return Math.ceil(this.countdown / 1000);
  }

  frame(now: number): void {
    const last = this.lastFrame ?? now;
    // A touch can be timed slightly later than the frame drawn after it.
    if (now < last) return;
    const passed = Math.min(now - last, LONGEST_FRAME_MS);
    this.lastFrame = now;
    if (this.current === "running") this.elapsed += passed;
    if (this.current !== "resuming") return;
    this.countdown -= passed;
    if (this.countdown <= 0) this.current = "running";
  }

  pause(): void {
    this.current = "paused";
  }

  resume(): void {
    if (this.current !== "paused") return;
    this.current = "resuming";
    this.countdown = COUNTDOWN_MS;
  }
}
