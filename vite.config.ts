import { defineConfig } from "vitest/config";

export default defineConfig({
  test: {
    // Other sessions' worktrees live below this folder, in .claude/worktrees.
    include: ["tests/**/*.test.ts"],
  },
});
