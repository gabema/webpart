import type { Config, Position, Shape } from "./config";
import type { Cannon, Ground, Player } from "./types";

export function indexOf(config: Config, { col, row }: Position): number {
  return row * config.cols + col;
}

export function inGrid(config: Config, { col, row }: Position): boolean {
  return (
    Number.isInteger(col) && Number.isInteger(row) && col >= 0 && row >= 0 && col < config.cols && row < config.rows
  );
}

export function startingGround(config: Config, castle: Position): Ground[] {
  const ground = new Array<Ground>(config.cols * config.rows).fill("open");
  const d = config.wallDistance;
  for (let row = castle.row - d; row <= castle.row + d; row++) {
    for (let col = castle.col - d; col <= castle.col + d; col++) {
      if (Math.max(Math.abs(col - castle.col), Math.abs(row - castle.row)) === d) {
        ground[indexOf(config, { col, row })] = "wall";
      }
    }
  }
  return ground;
}

/** For each tile, whether it is a non-wall tile cut off from the grid's edge in all 8 directions. */
export function findEnclosed(config: Config, ground: readonly Ground[]): boolean[] {
  const { cols, rows } = config;
  const enclosed = ground.map((tile) => tile !== "wall");
  const queue: Position[] = [];
  const visit = (col: number, row: number): void => {
    if (col < 0 || row < 0 || col >= cols || row >= rows) return;
    const index = row * cols + col;
    if (!enclosed[index]) return;
    enclosed[index] = false;
    queue.push({ col, row });
  };

  for (let col = 0; col < cols; col++) {
    visit(col, 0);
    visit(col, rows - 1);
  }
  for (let row = 0; row < rows; row++) {
    visit(0, row);
    visit(cols - 1, row);
  }
  for (let next = queue.pop(); next; next = queue.pop()) {
    for (let row = next.row - 1; row <= next.row + 1; row++) {
      for (let col = next.col - 1; col <= next.col + 1; col++) visit(col, row);
    }
  }
  return enclosed;
}

export function cannonTiles({ col, row }: Position): Position[] {
  return [
    { col, row },
    { col: col + 1, row },
    { col, row: row + 1 },
    { col: col + 1, row: row + 1 },
  ];
}

export function isCannonEnclosed(config: Config, cannon: Cannon, enclosed: readonly boolean[]): boolean {
  return cannonTiles(cannon).every((tile) => enclosed[indexOf(config, tile)]);
}

/** For each tile, whether something can be built there. */
export function findFree(config: Config, player: Player): boolean[] {
  const free = player.ground.map((tile) => tile === "open" || (tile === "rubble" && config.buildOnRubble));
  for (const castle of config.castles) free[indexOf(config, castle)] = false;
  for (const cannon of player.cannons) {
    for (const tile of cannonTiles(cannon)) free[indexOf(config, tile)] = false;
  }
  return free;
}

/** The tiles of a shape after clockwise quarter turns, with its top-left corner at `at`. */
export function shapeTiles(shape: Shape, rotation: number, at: Position): Position[] {
  let rows = shape;
  for (let turn = 0; turn < rotation; turn++) rows = rotate(rows);
  const tiles: Position[] = [];
  rows.forEach((cells, row) => {
    [...cells].forEach((cell, col) => {
      if (cell === "#") tiles.push({ col: at.col + col, row: at.row + row });
    });
  });
  return tiles;
}

function rotate(shape: Shape): Shape {
  const width = shape[0]?.length ?? 0;
  return Array.from({ length: width }, (_, col) =>
    shape
      .map((cells) => cells.charAt(col))
      .reverse()
      .join(""),
  );
}

export function canBuild(config: Config, free: readonly boolean[], tiles: readonly Position[]): boolean {
  return tiles.every((tile) => inGrid(config, tile) && free[indexOf(config, tile)]);
}

export function fitsAnywhere(config: Config, free: readonly boolean[], shape: Shape): boolean {
  for (let rotation = 0; rotation < 4; rotation++) {
    const offsets = shapeTiles(shape, rotation, { col: 0, row: 0 });
    for (let row = 0; row < config.rows; row++) {
      for (let col = 0; col < config.cols; col++) {
        const tiles = offsets.map((o) => ({ col: o.col + col, row: o.row + row }));
        if (canBuild(config, free, tiles)) return true;
      }
    }
  }
  return false;
}
