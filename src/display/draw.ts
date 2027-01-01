import { cannonTiles, findEnclosed, type Ground, type MatchState, type Player, type Position } from "../engine";
import { ballPosition } from "./match-view";

const colors = {
  open: "#8fb573",
  openEdge: "#83a968",
  enclosed: "#d9cf8f",
  enclosedMark: "#a8994f",
  wall: "#5b6470",
  wallTop: "#8f99a6",
  wallEdge: "#2e343c",
  rubble: "#4a3a2c",
  castle: "#f4efe2",
  castleEdge: "#2b2b2b",
  home: "#c8402f",
  cannon: "#23272e",
  cannonIdle: "#6d7480",
  fits: "#1f7a3d",
  blocked: "#b3261e",
  ball: "#14161a",
  mark: "#ffffff",
};

/** Enclosed land per territory. The engine makes a new list whenever a territory changes. */
const enclosedCache = new WeakMap<readonly Ground[], readonly boolean[]>();

function enclosedLand(state: MatchState, player: Player): readonly boolean[] {
  let enclosed = enclosedCache.get(player.ground);
  if (!enclosed) {
    enclosed = findEnclosed(state.config, player.ground);
    enclosedCache.set(player.ground, enclosed);
  }
  return enclosed;
}

/** Sizes a canvas for the screen's pixel density and returns a context that draws in CSS pixels. */
export function prepareCanvas(canvas: HTMLCanvasElement, width: number, height: number): CanvasRenderingContext2D {
  const density = window.devicePixelRatio || 1;
  const [w, h] = [Math.round(width * density), Math.round(height * density)];
  if (canvas.width !== w || canvas.height !== h) {
    canvas.width = w;
    canvas.height = h;
    canvas.style.width = `${width}px`;
    canvas.style.height = `${height}px`;
  }
  const context = canvas.getContext("2d")!;
  context.setTransform(density, 0, 0, density, 0, 0);
  return context;
}

/** Draws a territory with only flat colors, for the small boards. */
export function drawSmallBoard(ctx: CanvasRenderingContext2D, state: MatchState, player: Player, size: number): void {
  const { cols, castles } = state.config;
  const enclosed = enclosedLand(state, player);
  player.ground.forEach((tile, i) => {
    ctx.fillStyle =
      tile === "wall" ? colors.wallEdge : tile === "rubble" ? colors.rubble : enclosed[i] ? colors.enclosed : colors.open;
    if (tile === "rubble") ctx.fillStyle = "#b07a4a";
    ctx.fillRect((i % cols) * size, Math.floor(i / cols) * size, size + 0.3, size + 0.3);
  });
  for (const { col, row } of player.cannons) {
    ctx.fillStyle = colors.cannonIdle;
    ctx.fillRect(col * size, row * size, size * 2, size * 2);
  }
  castles.forEach(({ col, row }, i) => {
    ctx.fillStyle = i === player.home ? colors.home : colors.castle;
    ctx.fillRect(col * size - 0.5, row * size - 0.5, size + 1, size + 1);
  });
}

export function drawBoard(ctx: CanvasRenderingContext2D, state: MatchState, player: Player, size: number): void {
  const { cols, castles } = state.config;
  const enclosed = enclosedLand(state, player);
  player.ground.forEach((tile, i) => {
    const x = (i % cols) * size;
    const y = Math.floor(i / cols) * size;
    if (tile === "wall") return drawWall(ctx, x, y, size);
    drawLand(ctx, x, y, size, enclosed[i]!);
    if (tile === "rubble") drawRubble(ctx, x, y, size);
  });
  for (const cannon of player.cannons) {
    const works =
      state.phase === "battle"
        ? cannon.canFire
        : cannonTiles(cannon).every(({ col, row }) => enclosed[row * cols + col]);
    drawCannon(ctx, cannon.col * size, cannon.row * size, size, works);
  }
  castles.forEach(({ col, row }, i) => drawCastle(ctx, col * size, row * size, size, i === player.home));
}

function drawLand(ctx: CanvasRenderingContext2D, x: number, y: number, size: number, enclosed: boolean): void {
  ctx.fillStyle = enclosed ? colors.enclosed : colors.openEdge;
  ctx.fillRect(x, y, size + 0.5, size + 0.5);
  if (enclosed) {
    // A dot marks enclosed land for anyone who cannot rely on the color.
    ctx.fillStyle = colors.enclosedMark;
    ctx.beginPath();
    ctx.arc(x + size / 2, y + size / 2, size * 0.1, 0, Math.PI * 2);
    ctx.fill();
  } else {
    ctx.fillStyle = colors.open;
    ctx.fillRect(x + 0.5, y + 0.5, size - 1, size - 1);
  }
}

function drawWall(ctx: CanvasRenderingContext2D, x: number, y: number, size: number): void {
  ctx.fillStyle = colors.wallEdge;
  ctx.fillRect(x, y, size + 0.5, size + 0.5);
  ctx.fillStyle = colors.wall;
  ctx.fillRect(x + 1, y + 1, size - 2, size - 2);
  ctx.fillStyle = colors.wallTop;
  ctx.fillRect(x + 1, y + 1, size - 2, size * 0.38);
}

function drawRubble(ctx: CanvasRenderingContext2D, x: number, y: number, size: number): void {
  ctx.fillStyle = colors.rubble;
  for (const [dx, dy, r] of [[0.28, 0.32, 0.17], [0.7, 0.26, 0.12], [0.62, 0.68, 0.19], [0.24, 0.76, 0.11]] as const) {
    ctx.fillRect(x + (dx - r) * size, y + (dy - r) * size, r * 2 * size, r * 2 * size);
  }
}

function drawCastle(ctx: CanvasRenderingContext2D, x: number, y: number, size: number, home: boolean): void {
  ctx.fillStyle = colors.castleEdge;
  ctx.fillRect(x + size * 0.04, y + size * 0.04, size * 0.92, size * 0.92);
  ctx.fillStyle = colors.castle;
  ctx.fillRect(x + size * 0.14, y + size * 0.34, size * 0.72, size * 0.52);
  for (const dx of [0.14, 0.41, 0.68]) ctx.fillRect(x + dx * size, y + size * 0.14, size * 0.18, size * 0.24);
  if (!home) return;
  // The home castle flies a flag above its tile.
  ctx.fillStyle = colors.castleEdge;
  ctx.fillRect(x + size * 0.46, y - size * 0.6, size * 0.09, size * 0.75);
  ctx.fillStyle = colors.home;
  ctx.beginPath();
  ctx.moveTo(x + size * 0.55, y - size * 0.6);
  ctx.lineTo(x + size * 1.15, y - size * 0.38);
  ctx.lineTo(x + size * 0.55, y - size * 0.16);
  ctx.fill();
}

function drawCannon(ctx: CanvasRenderingContext2D, x: number, y: number, size: number, works: boolean): void {
  const middle = { x: x + size, y: y + size };
  ctx.fillStyle = works ? colors.cannon : colors.cannonIdle;
  ctx.beginPath();
  ctx.arc(middle.x, middle.y + size * 0.15, size * 0.68, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillRect(middle.x - size * 0.24, y + size * 0.1, size * 0.48, size);
  ctx.fillStyle = colors.wallTop;
  ctx.beginPath();
  ctx.arc(middle.x, middle.y + size * 0.15, size * 0.26, 0, Math.PI * 2);
  ctx.fill();
  if (works) return;
  drawCross(ctx, x + size * 0.5, y + size * 0.65, size, colors.blocked);
}

function drawCross(ctx: CanvasRenderingContext2D, x: number, y: number, size: number, color: string): void {
  for (const [width, stroke] of [[size * 0.3, colors.mark], [size * 0.16, color]] as const) {
    ctx.strokeStyle = stroke;
    ctx.lineWidth = width;
    ctx.beginPath();
    ctx.moveTo(x + size * 0.22, y + size * 0.22);
    ctx.lineTo(x + size * 0.78, y + size * 0.78);
    ctx.moveTo(x + size * 0.78, y + size * 0.22);
    ctx.lineTo(x + size * 0.22, y + size * 0.78);
    ctx.stroke();
  }
}

/** Shows where the starting wall will stand around the chosen castle. */
export function drawClaim(ctx: CanvasRenderingContext2D, state: MatchState, castle: Position, size: number): void {
  const d = state.config.wallDistance;
  ctx.strokeStyle = colors.wallEdge;
  ctx.lineWidth = size * 0.7;
  ctx.setLineDash([size * 0.7, size * 0.3]);
  ctx.strokeRect((castle.col - d + 0.5) * size, (castle.row - d + 0.5) * size, d * 2 * size, d * 2 * size);
  ctx.setLineDash([]);
}

/** Draws the hovering piece. Blocked tiles get a cross, and the outline is solid only when it fits. */
export function drawHover(
  ctx: CanvasRenderingContext2D,
  tiles: readonly Position[],
  blocked: readonly Position[],
  size: number,
): void {
  const fits = blocked.length === 0;
  for (const { col, row } of tiles) {
    ctx.fillStyle = colors.mark;
    ctx.fillRect(col * size, row * size, size, size);
    ctx.globalAlpha = fits ? 0.85 : 0.5;
    ctx.fillStyle = fits ? colors.fits : colors.blocked;
    ctx.fillRect(col * size, row * size, size, size);
    ctx.globalAlpha = 1;
    ctx.strokeStyle = colors.mark;
    ctx.lineWidth = 2;
    if (!fits) ctx.setLineDash([3, 3]);
    ctx.strokeRect(col * size + 1, row * size + 1, size - 2, size - 2);
    ctx.setLineDash([]);
  }
  for (const { col, row } of blocked) drawCross(ctx, col * size, row * size, size, colors.blocked);
}

export function drawBalls(
  ctx: CanvasRenderingContext2D,
  state: MatchState,
  targetId: string,
  myId: string,
  size: number,
): void {
  for (const ball of state.balls) {
    if (ball.targetId !== targetId) continue;
    const { col, row, progress } = ballPosition(ball, state, myId);
    const mine = ball.playerId === myId;
    ctx.strokeStyle = mine ? colors.mark : colors.ball;
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc((ball.col + 0.5) * size, (ball.row + 0.5) * size, size * (0.95 - progress * 0.45), 0, Math.PI * 2);
    ctx.stroke();
    // The ball looks bigger halfway, as if it were higher.
    const radius = size * (0.24 + 0.22 * Math.sin(progress * Math.PI));
    ctx.fillStyle = colors.ball;
    ctx.beginPath();
    ctx.arc(col * size, row * size, radius, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = colors.mark;
    ctx.lineWidth = 1.5;
    ctx.stroke();
  }
}
