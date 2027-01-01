import { execSync } from "node:child_process";
import { defineConfig } from "vitest/config";

/** Two phones only play together when this matches, so it must change with the code. */
function version(): string {
  try {
    return execSync("git describe --always --dirty --exclude='*'", { encoding: "utf8" }).trim();
  } catch {
    return "unknown";
  }
}

export default defineConfig({
  // The game is published in a folder, so its files are found relative to the page.
  base: "./",
  define: { __VERSION__: JSON.stringify(version()) },
  test: {
    // Other sessions' worktrees live below this folder, in .claude/worktrees.
    include: ["tests/**/*.test.ts"],
  },
});
