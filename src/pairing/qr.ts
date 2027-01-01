import jsQR from "jsqr";
import qrcode from "qrcode-generator";

/** The empty border a code needs, in modules. */
const QUIET = 4;

/** Rows of dark modules, with the empty border included. */
export function qrModules(text: string): boolean[][] {
  const code = qrcode(0, "M");
  code.addData(text, "Byte");
  code.make();
  const count = code.getModuleCount();
  const inside = (index: number): boolean => index >= QUIET && index < count + QUIET;
  return Array.from({ length: count + 2 * QUIET }, (_, row) =>
    Array.from({ length: count + 2 * QUIET }, (_, col) => inside(row) && inside(col) && code.isDark(row - QUIET, col - QUIET)),
  );
}

/** Draws a code as large as fits in `size` pixels, in whole pixels per module. */
export function drawQr(canvas: HTMLCanvasElement, text: string, size: number): void {
  const modules = qrModules(text);
  const scale = Math.max(Math.floor((size * window.devicePixelRatio) / modules.length), 1);
  canvas.width = canvas.height = modules.length * scale;
  const ctx = canvas.getContext("2d")!;
  ctx.fillStyle = "#fff";
  ctx.fillRect(0, 0, canvas.width, canvas.height);
  ctx.fillStyle = "#000";
  modules.forEach((cells, row) =>
    cells.forEach((dark, col) => {
      if (dark) ctx.fillRect(col * scale, row * scale, scale, scale);
    }),
  );
}

/** The text of a code in a picture, or null if there is none. */
export function readQr({ data, width, height }: Pick<ImageData, "data" | "width" | "height">): string | null {
  return jsQR(data, width, height, { inversionAttempts: "dontInvert" })?.data || null;
}
