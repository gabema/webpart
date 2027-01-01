import { describe, expect, test } from "vitest";
import { keepAwake } from "../../src/app/keep-awake";

const settle = () => new Promise((done) => setTimeout(done));

function fakePage() {
  const listeners = new Set<() => void>();
  return {
    hidden: false,
    addEventListener: (_: string, listener: () => void) => void listeners.add(listener),
    removeEventListener: (_: string, listener: () => void) => void listeners.delete(listener),
    change(hidden: boolean) {
      this.hidden = hidden;
      for (const listener of listeners) listener();
    },
  };
}
type Page = Parameters<typeof keepAwake>[1];

describe("Screen stays on", () => {
  test("Browser cannot keep the screen on", async () => {
    const page = fakePage() as unknown as Page;
    for (const device of [{}, { wakeLock: { request: () => Promise.reject(new Error("Low battery")) } }]) {
      const stop = keepAwake(device, page);
      await settle();
      expect(stop).not.toThrow();
    }
  });

  test("it is asked for again after the phone was locked, and released at the end", async () => {
    const page = fakePage();
    let on = 0;
    let asked = 0;
    const wakeLock = { request: async () => (asked++, on++, { release: async () => void on-- }) };
    const stop = keepAwake({ wakeLock }, page as unknown as Page);
    await settle();
    on = 0; // The browser turns it off when the page is hidden.
    page.change(true);
    page.change(false);
    await settle();
    expect([asked, on]).toEqual([2, 1]);
    stop();
    page.change(false);
    await settle();
    expect([asked, on]).toEqual([2, 0]);
  });
});
