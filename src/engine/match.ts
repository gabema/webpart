import { type Config, defaultConfig, type Position } from "./config";
import { Purpose, randomInt } from "./random";
import {
  canBuild,
  cannonTiles,
  findEnclosed,
  findFree,
  fitsAnywhere,
  indexOf,
  inGrid,
  isCannonEnclosed,
  shapeTiles,
  startingGround,
} from "./territory";
import type {
  Ball,
  EventBody,
  MatchEvent,
  MatchState,
  Move,
  MoveUpdate,
  Phase,
  Player,
  Rejection,
  Update,
} from "./types";

/** Creates a match at time 0, in Claim. Times are whole milliseconds of match time. */
export function createMatch(playerIds: readonly string[], seed: number, config: Config = defaultConfig): MatchState {
  if (playerIds.length < 2 || playerIds.length > 4) throw new RangeError("A match needs 2 to 4 players");
  if (new Set(playerIds).size !== playerIds.length) throw new RangeError("Player IDs must be different");
  if (!Number.isInteger(seed) || seed < 0 || seed > 0xffff_ffff) {
    throw new RangeError("The seed must be a whole number from 0 to 4294967295");
  }
  return {
    config,
    seed,
    time: 0,
    phase: "claim",
    phaseStartedAt: 0,
    round: 0,
    players: playerIds.map((id) => ({
      id,
      active: true,
      home: null,
      ground: new Array(config.cols * config.rows).fill("open"),
      cannons: [],
      cannonsToPlace: 0,
      piece: null,
      score: 0,
      wallsDestroyed: 0,
    })),
    balls: [],
    nextCannonId: 1,
    result: null,
  };
}

/** Lands every ball and closes every phase that is due by `time`. */
export function advance(state: MatchState, time: number): Update {
  if (!Number.isInteger(time)) throw new RangeError("Match time must be a whole number");
  if (time < state.time) throw new RangeError("Match time cannot go backward");
  if (nextDue(state) > time) return { state: { ...state, time }, events: [] };

  const draft = new Draft(state);
  draft.advanceTo(time);
  return draft.finish();
}

/** Advances to `time`, then accepts the move or gives a reason for rejecting it. */
export function applyMove(state: MatchState, move: Move, time: number): MoveUpdate {
  const before = advance(state, time);
  const draft = new Draft(before.state);
  const rejection = draft.judge(move);
  if (rejection) return { ...before, rejection };
  const after = draft.finish();
  return { state: after.state, events: [...before.events, ...after.events], rejection: null };
}

/** Advances to `time`, then eliminates players together. Players already out are ignored. */
export function eliminate(state: MatchState, playerIds: readonly string[], time: number): Update {
  const before = advance(state, time);
  const draft = new Draft(before.state);
  draft.eliminateOnRequest(playerIds);
  const after = draft.finish();
  return { state: after.state, events: [...before.events, ...after.events] };
}

/** The shape at a position in the current Rebuild's sequence, as an index into the shape list. */
export function shapeAt(state: MatchState, piece: number): number {
  return randomInt(state.config.shapes.length, state.seed, Purpose.piece, state.round, piece);
}

function phaseLength({ config, phase }: MatchState): number {
  switch (phase) {
    case "claim":
      return config.claimMs;
    case "arm":
      return config.armMs;
    case "battle":
      return config.battleMs;
    case "rebuild":
      return config.rebuildMs;
    case "finished":
      return Infinity;
  }
}

/** When moves stop being accepted. Battle can stay open longer for balls in the air. */
function lastMoveAt(state: MatchState): number {
  return state.phaseStartedAt + phaseLength(state) + state.config.lateMs;
}

function nextDue(state: MatchState): number {
  return state.balls[0]?.landsAt ?? lastMoveAt(state);
}

function phaseFor(move: Move): Phase {
  switch (move.type) {
    case "claim":
      return "claim";
    case "placeCannon":
    case "removeCannon":
      return "arm";
    case "fire":
      return "battle";
    case "placePiece":
      return "rebuild";
  }
}

/** A private copy of a match that can be changed freely, plus the events so far. */
class Draft {
  private readonly state: MatchState;
  private readonly events: MatchEvent[] = [];

  constructor(state: MatchState) {
    this.state = {
      ...state,
      players: state.players.map((player) => ({
        ...player,
        ground: [...player.ground],
        cannons: player.cannons.map((cannon) => ({ ...cannon })),
      })),
      balls: [...state.balls],
    };
  }

  finish(): Update {
    return { state: this.state, events: this.events };
  }

  advanceTo(time: number): void {
    for (let due = nextDue(this.state); due <= time; due = nextDue(this.state)) {
      this.state.time = due;
      const ball = this.state.balls.shift();
      if (ball) this.land(ball);
      // A phase closes at its last-move time, or when the last ball lands if that is later.
      if (this.state.balls.length === 0 && due >= lastMoveAt(this.state)) this.closePhase();
    }
    this.state.time = time;
  }

  judge(move: Move): Rejection | null {
    const { state } = this;
    if (state.phase === "finished") return "match-finished";
    const player = this.find(move.playerId);
    if (!player) return "unknown-player";
    if (!player.active) return "eliminated";
    if (phaseFor(move) !== state.phase) return "wrong-phase";
    if (state.time >= lastMoveAt(state)) return "phase-closed";

    switch (move.type) {
      case "claim":
        return this.claim(player, move.castle);
      case "placeCannon":
        return this.placeCannon(player, { col: move.col, row: move.row });
      case "removeCannon":
        return this.removeCannon(player, move.cannonId);
      case "fire":
        return this.fire(player, move.targetId, { col: move.col, row: move.row });
      case "placePiece":
        return this.placePiece(player, move.piece, move.rotation, { col: move.col, row: move.row });
    }
  }

  eliminateOnRequest(playerIds: readonly string[]): void {
    if (this.state.phase === "finished") return;
    this.eliminateTogether(this.active().filter((player) => playerIds.includes(player.id)));
  }

  private emit(event: EventBody): void {
    this.events.push({ ...event, time: this.state.time });
  }

  private active(): Player[] {
    return this.state.players.filter((player) => player.active);
  }

  private find(id: string): Player | undefined {
    return this.state.players.find((player) => player.id === id);
  }

  private startPhase(phase: Phase): void {
    this.state.phase = phase;
    this.state.phaseStartedAt = this.state.time;
    this.emit({ type: "phaseStarted", phase, round: this.state.round });
  }

  private closePhase(): void {
    switch (this.state.phase) {
      case "claim":
        this.fixHomes();
        return this.startRound();
      case "arm":
        return this.startBattle();
      case "battle":
        return this.startRebuild();
      case "rebuild":
        return this.check();
    }
  }

  private fixHomes(): void {
    const { config, seed, players } = this.state;
    players.forEach((player, index) => {
      if (!player.active) return;
      const home = player.home ?? randomInt(config.castles.length, seed, Purpose.home, index, 0);
      player.home = home;
      player.ground = startingGround(config, config.castles[home]!);
      this.emit({ type: "homeFixed", playerId: player.id, castle: home });
    });
  }

  private startRound(): void {
    const { config } = this.state;
    this.state.round += 1;
    this.startPhase("arm");
    for (const player of this.active()) {
      const enclosed = findEnclosed(config, player.ground);
      let count = 0;
      config.castles.forEach((castle, index) => {
        if (!enclosed[indexOf(config, castle)]) return;
        count += index === player.home ? config.homeCannons : config.otherCannons;
      });
      player.cannonsToPlace = count;
      this.emit({ type: "cannonsEarned", playerId: player.id, count });
    }
  }

  private startBattle(): void {
    for (const player of this.active()) {
      player.cannonsToPlace = 0;
      const enclosed = findEnclosed(this.state.config, player.ground);
      for (const cannon of player.cannons) {
        cannon.canFire = isCannonEnclosed(this.state.config, cannon, enclosed);
      }
    }
    this.startPhase("battle");
  }

  private startRebuild(): void {
    this.startPhase("rebuild");
    for (const player of this.active()) this.givePiece(player, 0);
  }

  /** Gives the first piece from position `from` onward that fits, or none if nothing can. */
  private givePiece(player: Player, from: number): void {
    const { config } = this.state;
    const free = findFree(config, player);
    const fits = config.shapes.map((shape) => fitsAnywhere(config, free, shape));
    if (!fits.includes(true)) {
      player.piece = null;
      this.emit({ type: "pieceReady", playerId: player.id, piece: null, shape: null });
      return;
    }
    let piece = from;
    while (!fits[shapeAt(this.state, piece)]) piece += 1;
    player.piece = piece;
    this.emit({ type: "pieceReady", playerId: player.id, piece, shape: shapeAt(this.state, piece) });
  }

  private check(): void {
    const { config } = this.state;
    const failed: Player[] = [];
    for (const player of this.active()) {
      player.piece = null;
      player.ground = player.ground.map((tile) => (tile === "rubble" ? "open" : tile));
      this.emit({ type: "rubbleCleared", playerId: player.id });

      const enclosed = findEnclosed(config, player.ground);
      const points = enclosed.filter(Boolean).length * config.landPoints;
      player.score += points;
      this.emit({ type: "landScored", playerId: player.id, points });
      if (!config.castles.some((castle) => enclosed[indexOf(config, castle)])) failed.push(player);
    }
    this.eliminateTogether(failed);
    if (this.state.result) return;
    if (this.state.round >= config.maxRounds) this.end(this.active());
    else this.startRound();
  }

  private eliminateTogether(players: readonly Player[]): void {
    if (players.length === 0) return;
    const { config } = this.state;
    for (const player of players) {
      player.active = false;
      player.piece = null;
      player.cannonsToPlace = 0;
      player.ground = player.ground.map((tile) => (tile === "wall" ? "rubble" : tile));
      for (const cannon of player.cannons) {
        for (const tile of cannonTiles(cannon)) player.ground[indexOf(config, tile)] = "rubble";
      }
      player.cannons = [];
      this.emit({ type: "playerEliminated", playerId: player.id });
    }
    const survivors = this.active();
    if (survivors.length === 0) this.end(players);
    else if (survivors.length === 1) this.end(survivors);
  }

  private end(candidates: readonly Player[]): void {
    const topScore = Math.max(...candidates.map((player) => player.score));
    const leaders = candidates.filter((player) => player.score === topScore);
    const mostWalls = Math.max(...leaders.map((player) => player.wallsDestroyed));
    const winners = leaders.filter((player) => player.wallsDestroyed === mostWalls).map((player) => player.id);
    this.state.phase = "finished";
    this.state.phaseStartedAt = this.state.time;
    this.state.balls = [];
    this.state.result = { winners };
    this.emit({ type: "matchFinished", winners });
  }

  private land(ball: Ball): void {
    const target = this.find(ball.targetId);
    const index = indexOf(this.state.config, ball);
    const destroyedWall = target?.ground[index] === "wall";
    if (destroyedWall) {
      target.ground[index] = "rubble";
      const shooter = this.find(ball.playerId);
      if (shooter) {
        shooter.score += this.state.config.wallPoints;
        shooter.wallsDestroyed += 1;
      }
    }
    this.emit({ type: "ballLanded", ...ball, destroyedWall });
  }

  private claim(player: Player, castle: number): Rejection | null {
    if (!Number.isInteger(castle) || !this.state.config.castles[castle]) return "invalid-castle";
    player.home = castle;
    this.emit({ type: "castleChosen", playerId: player.id, castle });
    return null;
  }

  private placeCannon(player: Player, at: Position): Rejection | null {
    const { config, round } = this.state;
    if (player.cannonsToPlace === 0) return "no-cannons-left";
    const tiles = cannonTiles(at);
    if (!canBuild(config, findFree(config, player), tiles)) return "blocked";
    const enclosed = findEnclosed(config, player.ground);
    if (!tiles.every((tile) => enclosed[indexOf(config, tile)])) return "blocked";

    const id = this.state.nextCannonId++;
    player.cannons.push({ id, ...at, placedInRound: round, canFire: false });
    player.cannonsToPlace -= 1;
    this.emit({ type: "cannonPlaced", playerId: player.id, cannonId: id, ...at });
    return null;
  }

  private removeCannon(player: Player, cannonId: number): Rejection | null {
    const cannon = player.cannons.find(({ id }) => id === cannonId);
    if (!cannon) return "unknown-cannon";
    if (cannon.placedInRound !== this.state.round) return "cannon-from-earlier-round";
    player.cannons = player.cannons.filter((other) => other !== cannon);
    player.cannonsToPlace += 1;
    this.emit({ type: "cannonRemoved", playerId: player.id, cannonId });
    return null;
  }

  private fire(player: Player, targetId: string, at: Position): Rejection | null {
    const { state } = this;
    const target = this.find(targetId);
    if (!target?.active || target === player || !inGrid(state.config, at)) return "invalid-target";
    const cannon = player.cannons.find(
      ({ id, canFire }) => canFire && !state.balls.some((ball) => ball.cannonId === id),
    );
    if (!cannon) return "no-cannon-ready";

    const ball: Ball = {
      playerId: player.id,
      cannonId: cannon.id,
      targetId,
      ...at,
      landsAt: state.time + state.config.flightMs,
    };
    state.balls.push(ball);
    this.emit({ type: "shotFired", ...ball });
    return null;
  }

  private placePiece(player: Player, piece: number, rotation: number, at: Position): Rejection | null {
    const { config } = this.state;
    if (player.piece === null || piece !== player.piece) return "not-current-piece";
    if (!Number.isInteger(rotation) || rotation < 0 || rotation > 3) return "invalid-rotation";
    const tiles = shapeTiles(config.shapes[shapeAt(this.state, piece)]!, rotation, at);
    if (!canBuild(config, findFree(config, player), tiles)) return "blocked";

    for (const tile of tiles) player.ground[indexOf(config, tile)] = "wall";
    this.emit({ type: "wallsBuilt", playerId: player.id, tiles });
    this.givePiece(player, piece + 1);
    return null;
  }
}
