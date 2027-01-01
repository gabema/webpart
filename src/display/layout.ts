export const HEADER = 48;
export const SMALL_BOARDS = 60;
export const BUTTONS = 56;
export const GAP = 4;

export interface Layout {
  readonly tile: number;
  readonly boardWidth: number;
  readonly boardHeight: number;
  /** Width of each player's small board button. */
  readonly smallWidth: number;
}

/** Fits the whole match on a screen without scrolling. */
export function layoutFor(width: number, height: number, cols: number, rows: number, players: number): Layout {
  const free = height - HEADER - SMALL_BOARDS - BUTTONS;
  const tile = Math.max(Math.min(width / cols, free / rows), 1);
  return {
    tile,
    boardWidth: tile * cols,
    boardHeight: tile * rows,
    smallWidth: (width - GAP * (players + 1)) / players,
  };
}

/** Whether a phone is held sideways. Wide but tall windows, such as on a computer, are fine. */
export function isSideways(width: number, height: number): boolean {
  return width > height && height < 500;
}

export function mustPause(screen: { hidden: boolean; width: number; height: number }): boolean {
  return screen.hidden || isSideways(screen.width, screen.height);
}
