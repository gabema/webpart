import type { Config, Ground, Position } from "../engine";

export interface WallPlan {
  readonly cost: number;
  /** Every tile of the closed wall, as grid indexes. */
  readonly tiles: readonly number[];
  /** The tiles that still need to be built. */
  readonly missing: readonly number[];
}

/**
 * Finds the cheapest closed wall around a castle, using existing walls for
 * free and building only on tiles marked `buildable`. Tiles close to the
 * castle cost more, so that there is room for cannons.
 *
 * A closed path surrounds the castle exactly when it crosses a line from the
 * castle to the top edge an odd number of times. So the search runs over pairs
 * of tile and odd or even crossings, looking for the cheapest way from a tile
 * on that line back to itself with an odd number.
 */
export function findCheapestWall(
  config: Config,
  ground: readonly Ground[],
  buildable: readonly boolean[],
  castle: Position,
): WallPlan | null {
  const { cols, rows } = config;
  const castleIndex = castle.row * cols + castle.col;
  const costs = ground.map((tile, index) => {
    if (index === castleIndex) return Infinity;
    if (tile === "wall") return 0;
    if (!buildable[index]) return Infinity;
    const distance = Math.max(Math.abs((index % cols) - castle.col), Math.abs(Math.floor(index / cols) - castle.row));
    return distance === 1 ? 3 : distance === 2 ? 2 : 1;
  });

  let best: { cost: number; tiles: number[] } | null = null;
  for (let row = 0; row < castle.row; row++) {
    const start = row * cols + castle.col;
    if (costs[start] === Infinity) continue;
    const found = search(start, best?.cost ?? Infinity);
    if (found) best = found;
  }
  if (!best) return null;
  const tiles = [...new Set(best.tiles)];
  return { cost: best.cost, tiles, missing: tiles.filter((index) => ground[index] !== "wall") };

  /** The cheapest path from (start, even) to (start, odd) that costs less than `limit`. */
  function search(start: number, limit: number): { cost: number; tiles: number[] } | null {
    const total = new Array<number>(cols * rows * 2).fill(Infinity);
    const previous = new Array<number>(cols * rows * 2).fill(-1);
    const goal = start * 2 + 1;
    // Costs are small whole numbers, so nodes can be kept in one list per total cost.
    const byCost: number[][] = [[start * 2]];
    total[start * 2] = 0;
    for (let cost = 0; cost < Math.min(byCost.length, limit); cost++) {
      const nodes = byCost[cost] ?? [];
      for (const node of nodes) {
        if (total[node] !== cost) continue;
        if (node === goal) {
          const tiles: number[] = [];
          for (let step = previous[node]!; step !== -1; step = previous[step]!) tiles.push(step >> 1);
          return { cost, tiles };
        }
        const index = node >> 1;
        const col = index % cols;
        const row = (index - col) / cols;
        const above = row < castle.row;
        if (row > 0) visit(node, index - cols, false);
        if (row < rows - 1) visit(node, index + cols, false);
        if (col > 0) visit(node, index - 1, above && col === castle.col + 1);
        if (col < cols - 1) visit(node, index + 1, above && col === castle.col);
      }
    }
    return null;

    function visit(from: number, index: number, crosses: boolean): void {
      const node = index * 2 + ((from & 1) ^ (crosses ? 1 : 0));
      const next = total[from]! + costs[index]!;
      if (next >= total[node]!) return;
      total[node] = next;
      previous[node] = from;
      (byCost[next] ??= []).push(node);
    }
  }
}
