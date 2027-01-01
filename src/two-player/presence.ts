export const SILENT_MS = 3_000;
export const LIMIT_MS = 60_000;

/** Keeps track of whether the other phone is there. Times are from the phone's clock. */
export class Presence {
  connected = false;
  sideways = false;
  deaf = false;
  private hidden = false;
  private lastHeard = 0;
  private awaySince: number | null = null;

  /** Starts over with a new connection. */
  connect(wall: number): void {
    this.connected = true;
    this.hidden = this.sideways = this.deaf = false;
    this.lastHeard = wall;
    this.awaySince = null;
  }

  heard(wall: number): void {
    this.lastHeard = wall;
  }

  screen(beat: { hidden: boolean; sideways: boolean; deaf: boolean }): void {
    this.hidden = beat.hidden;
    this.sideways = beat.sideways;
    this.deaf = beat.deaf;
  }

  review(wall: number): void {
    if (this.hidden || this.isSilent(wall)) this.awaySince ??= wall;
    else this.awaySince = null;
  }

  isSilent(wall: number): boolean {
    return !this.connected || wall - this.lastHeard >= SILENT_MS;
  }

  get away(): boolean {
    return this.awaySince !== null;
  }

  msLeft(wall: number): number {
    return this.awaySince === null ? LIMIT_MS : Math.max(this.awaySince + LIMIT_MS - wall, 0);
  }
}
