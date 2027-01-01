export const NAME = "bastion.name";
export const SEAT = "bastion.seat";

/** Saved text, or an empty string when there is none or storage is blocked. */
export function loadText(storage: () => Storage, key: string): string {
  try {
    return storage().getItem(key) ?? "";
  } catch {
    return "";
  }
}

export function saveText(storage: () => Storage, key: string, text: string): void {
  try {
    storage().setItem(key, text);
  } catch {
    // Storage can be full or blocked. The game works without it.
  }
}
