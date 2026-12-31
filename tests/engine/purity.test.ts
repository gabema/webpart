import { readdirSync, readFileSync } from "node:fs";
import { expect, test } from "vitest";

const engineDir = new URL("../../src/engine/", import.meta.url);

test("engine source does not use the system clock or unseeded randomness", () => {
  const files = readdirSync(engineDir).filter((name) => name.endsWith(".ts"));
  expect(files.length).toBeGreaterThan(0);
  for (const name of files) {
    const source = readFileSync(new URL(name, engineDir), "utf8");
    expect(source, name).not.toMatch(/\bDate\b|\bMath\s*\.\s*random\b/);
  }
});
