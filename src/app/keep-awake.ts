interface Devices {
  readonly wakeLock?: { request(type: "screen"): Promise<{ release(): Promise<void> }> };
}

/** Keeps the screen on, where the browser can, until the returned function is called. */
export function keepAwake(device: Devices, page: Pick<Document, "hidden" | "addEventListener" | "removeEventListener">): () => void {
  let stopped = false;
  let release = (): void => {};
  const request = async (): Promise<void> => {
    if (stopped || page.hidden) return;
    try {
      const lock = await device.wakeLock?.request("screen");
      release = () => void lock?.release().catch(() => {});
      if (stopped) release();
    } catch {
      // The browser may refuse, such as when the battery is low. The game works without it.
    }
  };
  // Browsers turn it off whenever the page is hidden.
  const again = (): void => void request();
  page.addEventListener("visibilitychange", again);
  void request();
  return () => {
    stopped = true;
    page.removeEventListener("visibilitychange", again);
    release();
  };
}
