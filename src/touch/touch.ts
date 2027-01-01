import {
  cannonTiles, type Config, findEnclosed, findFree, type MatchState, type Move, type Player, type Position, shapeAt, shapeTiles,
} from "../engine";

/** A place on the board in tiles, with fractions. The middle of the first tile is 0.5, 0.5. */
export type BoardPoint = Position;

/** A touch either makes a move or tells the player why it cannot. */
export type TouchResult = { readonly move: Move } | { readonly notice: string };

/** How far above the finger the lowest tiles of a dragged piece are. */
const LIFT = 2;

export function tileAt(point: BoardPoint): Position {
  return { col: Math.floor(point.col), row: Math.floor(point.row) };
}

function distance(point: BoardPoint, col: number, row: number): number {
  return Math.hypot(point.col - col, point.row - row);
}

function nearest<T>(items: readonly T[], measure: (item: T) => number): T | undefined {
  return items.reduce<T | undefined>(
    (best, item) => (best === undefined || measure(item) < measure(best) ? item : best),
    undefined,
  );
}

export function claimAt({ config }: MatchState, playerId: string, point: BoardPoint): TouchResult {
  const castle = nearest([...config.castles.keys()], (index) => {
    const { col, row } = config.castles[index]!;
    return distance(point, col + 0.5, row + 0.5);
  });
  return { move: { type: "claim", playerId, castle: castle! } };
}

export function cannonAt(state: MatchState, me: Player, point: BoardPoint): TouchResult {
  const { config } = state;
  const tile = tileAt(point);
  const tapped = me.cannons.find((cannon) =>
    cannonTiles(cannon).some(({ col, row }) => col === tile.col && row === tile.row),
  );
  if (tapped) {
    if (tapped.placedInRound !== state.round) return { notice: "Older cannons can't be moved" };
    return { move: { type: "removeCannon", playerId: me.id, cannonId: tapped.id } };
  }
  if (me.cannonsToPlace === 0) return { notice: "No cannons left to place" };

  const free = findFree(config, me);
  const enclosed = findEnclosed(config, me.ground);
  const spots = [-1, 0].flatMap((rows) => [-1, 0].map((cols) => ({ col: tile.col + cols, row: tile.row + rows })));
  const fitting = spots.filter((spot) =>
    cannonTiles(spot).every(({ col, row }) => {
      if (col < 0 || row < 0 || col >= config.cols || row >= config.rows) return false;
      return free[row * config.cols + col] && enclosed[row * config.cols + col];
    }),
  );
  const spot = nearest(fitting, ({ col, row }) => distance(point, col + 1, row + 1));
  if (!spot) return { notice: "A cannon doesn't fit there" };
  return { move: { type: "placeCannon", playerId: me.id, ...spot } };
}

/** The tile a shot goes to: the touched wall, the nearest wall around it, or the touched tile. */
export function aimAt(config: Config, target: Player, point: BoardPoint): Position {
  const tile = tileAt(point);
  const isWall = ({ col, row }: Position): boolean =>
    col >= 0 && row >= 0 && col < config.cols && row < config.rows && target.ground[row * config.cols + col] === "wall";
  if (isWall(tile)) return tile;
  const around = [-1, 0, 1].flatMap((rows) => [-1, 0, 1].map((cols) => ({ col: tile.col + cols, row: tile.row + rows })));
  return nearest(around.filter(isWall), ({ col, row }) => distance(point, col + 0.5, row + 0.5)) ?? tile;
}

export function fireAt(state: MatchState, me: Player, targetId: string, point: BoardPoint): TouchResult {
  const target = state.players.find(({ id }) => id === targetId);
  if (!target || readyCannons(state, me).ready === 0) return { notice: "No cannon is ready" };
  return { move: { type: "fire", playerId: me.id, targetId, ...aimAt(state.config, target, point) } };
}

export function readyCannons(state: MatchState, me: Player): { ready: number; total: number } {
  const able = me.cannons.filter(({ canFire }) => canFire);
  const ready = able.filter(({ id }) => !state.balls.some((ball) => ball.cannonId === id));
  return { ready: ready.length, total: able.length };
}

/** The opponent to show: the last one chosen while active, otherwise the next active one after them. */
export function opponentToShow(state: MatchState, myId: string, chosenId: string | null): string | null {
  const start = Math.max(state.players.findIndex(({ id }) => id === chosenId), 0);
  const inOrder = [...state.players.slice(start), ...state.players.slice(0, start)];
  return inOrder.find(({ id, active }) => active && id !== myId)?.id ?? null;
}

/** A piece hovering over the board. */
export interface Hover {
  /** Position in the piece sequence. */
  readonly piece: number;
  readonly rotation: number;
  /** Top-left of the turned piece. */
  readonly col: number;
  readonly row: number;
}

export function hoverTiles(state: MatchState, { piece, rotation, col, row }: Hover): Position[] {
  return shapeTiles(state.config.shapes[shapeAt(state, piece)]!, rotation, { col, row });
}

function sizeOf(state: MatchState, hover: Hover): { width: number; height: number } {
  const tiles = hoverTiles(state, { ...hover, col: 0, row: 0 });
  return {
    width: Math.max(...tiles.map(({ col }) => col)) + 1,
    height: Math.max(...tiles.map(({ row }) => row)) + 1,
  };
}

function keepInGrid(state: MatchState, hover: Hover): Hover {
  const { width, height } = sizeOf(state, hover);
  return {
    ...hover,
    col: Math.min(Math.max(hover.col, 0), state.config.cols - width),
    row: Math.min(Math.max(hover.row, 0), state.config.rows - height),
  };
}

/** The current piece, unrotated and as close as possible to where the last one was. */
export function hoverNext(state: MatchState, me: Player, last: Hover | null): Hover | null {
  if (me.piece === null) return null;
  const { col, row } = last ?? { col: Math.floor(state.config.cols / 2) - 1, row: Math.floor(state.config.rows / 2) - 1 };
  return keepInGrid(state, { piece: me.piece, rotation: 0, col, row });
}

export function dragTo(state: MatchState, hover: Hover, point: BoardPoint): Hover {
  const { width, height } = sizeOf(state, hover);
  const lowestRow = Math.floor(point.row) - LIFT;
  return keepInGrid(state, { ...hover, col: Math.round(point.col - width / 2), row: lowestRow - height + 1 });
}

export function rotate(state: MatchState, hover: Hover): Hover {
  const { width, height } = sizeOf(state, hover);
  // Rounding toward zero brings the piece back to where it was after four turns.
  const shift = Math.trunc((width - height) / 2);
  return keepInGrid(state, {
    ...hover,
    rotation: (hover.rotation + 1) % 4,
    col: hover.col + shift,
    row: hover.row - shift,
  });
}

/** The tiles of the hovering piece that cannot be built on. It fits when there are none. */
export function blockedTiles(state: MatchState, me: Player, hover: Hover): Position[] {
  const free = findFree(state.config, me);
  return hoverTiles(state, hover).filter(({ col, row }) => !free[row * state.config.cols + col]);
}

export function placeHover(state: MatchState, me: Player, hover: Hover): TouchResult {
  if (blockedTiles(state, me, hover).length > 0) return { notice: "The piece doesn't fit there" };
  return { move: { type: "placePiece", playerId: me.id, ...hover } };
}
