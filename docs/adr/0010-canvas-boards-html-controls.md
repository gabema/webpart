# 0010. Draw boards on Canvas and everything else in plain HTML

- **Status:** Accepted
- **Date:** 2026-12-31

## Context

A match shows up to five boards of 320 tiles with balls moving over them, plus buttons, text, a timer and a few simple screens. It has to stay smooth on phones and load without a network later.

## Decision

- Boards, cannons, balls and the hovering piece are drawn on Canvas.
- Buttons, text, the timer and all other screens are HTML and CSS, created directly without a UI framework.
- Layout and touch decisions are plain functions with no browser calls, so they can be tested without one.

## Alternatives considered

- **Everything on Canvas:** one drawing system, but buttons, text and accessibility would have to be rebuilt.
- **A UI framework:** helps when many screens share changing state. Here it would be a runtime dependency for three screens.
- **A game engine:** adds physics, scenes and asset loading that the game does not need.

## Consequences

- There are no runtime dependencies, and the app stays small.
- The boards themselves are not readable by screen readers.
- If the number of screens grows a lot, revisit the choice against a framework.
