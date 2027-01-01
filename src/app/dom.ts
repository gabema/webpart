type Child = Node | string;

/** Creates an element with properties and children. */
export function h<K extends keyof HTMLElementTagNameMap>(
  tag: K,
  props: Partial<Omit<HTMLElementTagNameMap[K], "children">> = {},
  ...children: Child[]
): HTMLElementTagNameMap[K] {
  const element = Object.assign(document.createElement(tag), props);
  element.append(...children);
  return element;
}

/**
 * Runs `action` as soon as a finger comes down. Clicks are not enough during a
 * match, because browsers send none for a second finger. Keyboards still work.
 */
export function onPress(button: HTMLButtonElement, action: () => void): void {
  button.addEventListener("pointerdown", (event) => {
    if (event.button === 0) action();
  });
  button.addEventListener("click", (event) => {
    if (event.detail === 0) action();
  });
}
