import {
  cannonTiles, findEnclosed, findFree, type MatchState, type Move, type Player, type Position, shapeAt, shapeTiles,
} from "../engine";
import { randomInt } from "../engine/random";
import type { ToGuest, ToHost, Transport } from "../session/transport";
import { findCheapestWall, type WallPlan } from "./wall-search";

export type Level = "easy" | "normal" | "hard";

export const levels: Record<Level, { shotMs: number; accuracy: number; buildMs: number }> = {
  easy: { shotMs: 3_000, accuracy: 50, buildMs: 3_500 },
  normal: { shotMs: 1_500, accuracy: 75, buildMs: 2_500 },
  hard: { shotMs: 500, accuracy: 95, buildMs: 1_500 },
};

const CANNON_MS = 700;

/** Gives a random whole number from 0 up to but not including the limit. */
export type Random = (limit: number) => number;

/** A computer player. It sees only what the host sends and acts only by sending moves. */
export class Opponent {
  private state: MatchState | null = null;
  private phaseKey = "";
  private nextActionAt = 0;
  private readonly random: Random;

  constructor(
    private readonly id: string,
    private readonly level: Level,
    private readonly transport: Transport<ToHost, ToGuest>,
    seed: number,
    index: number,
  ) {
    let count = 0;
    this.random = (limit) => randomInt(limit, seed, 100 + index, count++, 0);
    transport.onMessage(({ state }) => {
      this.state = state;
    });
  }

  /** Lets the opponent act if it is due. `time` is match time. */
  tick(time: number): void {
    const { state } = this;
    const me = state?.players.find(({ id }) => id === this.id);
    if (!state || !me?.active || state.phase === "finished") return;

    const phaseKey = `${state.round} ${state.phase}`;
    if (phaseKey !== this.phaseKey) {
      this.phaseKey = phaseKey;
      this.nextActionAt = time + 300 + this.random(900);
    }
    if (time < this.nextActionAt) return;

    const { shotMs, buildMs, accuracy } = levels[this.level];
    switch (state.phase) {
      case "claim":
        if (me.home === null) this.send({ type: "claim", playerId: this.id, castle: this.random(state.config.castles.length) });
        return;
      case "arm":
        this.nextActionAt = time + CANNON_MS;
        return this.send(chooseCannon(state, me, this.random));
      case "battle": {
        if (!hasReadyCannon(state, me)) return;
        this.nextActionAt = time + shotMs + this.random(shotMs / 4);
        return this.send(chooseShot(state, me, accuracy, this.random));
      }
      case "rebuild":
        this.nextActionAt = time + buildMs + this.random(buildMs / 4);
        return this.send(choosePlacement(state, me, this.random));
    }
  }

  private send(move: Move | null): void {
    if (move) this.transport.send({ type: "move", move });
  }
}

function hasReadyCannon(state: MatchState, me: Player): boolean {
  return me.cannons.some(({ id, canFire }) => canFire && !state.balls.some((ball) => ball.cannonId === id));
}

function positionOf(state: MatchState, index: number): Position {
  return { col: index % state.config.cols, row: Math.floor(index / state.config.cols) };
}

function chooseCannon(state: MatchState, me: Player, random: Random): Move | null {
  if (me.cannonsToPlace === 0) return null;
  const free = findFree(state.config, me);
  const enclosed = findEnclosed(state.config, me.ground);
  const { cols, rows } = state.config;
  const spots = me.ground.flatMap((_, index) => {
    const at = positionOf(state, index);
    if (at.col > cols - 2 || at.row > rows - 2) return [];
    return cannonTiles(at).every(({ col, row }) => free[row * cols + col] && enclosed[row * cols + col]) ? [at] : [];
  });
  const spot = spots[random(Math.max(spots.length, 1))];
  return spot ? { type: "placeCannon", playerId: me.id, ...spot } : null;
}

function chooseShot(state: MatchState, me: Player, accuracy: number, random: Random): Move | null {
  const rivals = state.players.filter((player) => player !== me && player.active && player.ground.includes("wall"));
  const rival = rivals[random(Math.max(rivals.length, 1))];
  if (!rival) return null;
  const walls = rival.ground.flatMap((tile, index) => (tile === "wall" ? [positionOf(state, index)] : []));
  const target = aim(walls[random(walls.length)]!, accuracy, state.config, random);
  return { type: "fire", playerId: me.id, targetId: rival.id, ...target };
}

/** The chosen tile, or a tile next to it when the shot is off. `accuracy` is a percentage. */
export function aim(chosen: Position, accuracy: number, grid: { cols: number; rows: number }, random: Random): Position {
  if (random(100) < accuracy) return chosen;
  const around: Position[] = [];
  for (let row = chosen.row - 1; row <= chosen.row + 1; row++) {
    for (let col = chosen.col - 1; col <= chosen.col + 1; col++) {
      const same = row === chosen.row && col === chosen.col;
      if (!same && row >= 0 && col >= 0 && row < grid.rows && col < grid.cols) around.push({ col, row });
    }
  }
  return around[random(around.length)]!;
}

/** Places the current piece where it helps most to close a wall around a castle that is still open. */
function choosePlacement(state: MatchState, me: Player, random: Random): Move | null {
  const { config } = state;
  if (me.piece === null) return null;
  const enclosed = findEnclosed(config, me.ground);
  const free = findFree(config, me).map((isFree, index) => isFree && !enclosed[index]);

  let plan: WallPlan | null = null;
  for (const castle of config.castles) {
    if (enclosed[castle.row * config.cols + castle.col]) continue;
    const found = findCheapestWall(config, me.ground, free, castle);
    if (found && (!plan || found.cost < plan.cost)) plan = found;
  }
  if (!plan) return null;

  const missing = new Set(plan.missing);
  const crowdsCastle = ({ col, row }: Position): boolean =>
    config.castles.some((castle) => Math.max(Math.abs(castle.col - col), Math.abs(castle.row - row)) <= 2);
  const shape = config.shapes[shapeAt(state, me.piece)]!;
  let best: Move | null = null;
  let bestValue = -Infinity;
  for (let rotation = 0; rotation < 4; rotation++) {
    for (let index = 0; index < me.ground.length; index++) {
      const at = positionOf(state, index);
      const tiles = shapeTiles(shape, rotation, at);
      if (!tiles.every(({ col, row }) => col < config.cols && free[row * config.cols + col])) continue;
      let value = random(1000) / 1000;
      for (const tile of tiles) {
        if (missing.has(tile.row * config.cols + tile.col)) value += 10;
        else if (crowdsCastle(tile)) value -= 3;
      }
      if (value <= bestValue) continue;
      bestValue = value;
      best = { type: "placePiece", playerId: me.id, piece: me.piece, rotation, ...at };
    }
  }
  return best;
}
