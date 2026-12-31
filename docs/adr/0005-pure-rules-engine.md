# 0005. Keep the rules engine pure and the transport swappable

- **Status:** Accepted
- **Date:** 2026-12-31

## Context

The rules have many edge cases, and pairing is the riskiest part of the project. Neither should hold up the other.

## Decision

- The rules engine is plain TypeScript with no browser APIs, network, system clock or unseeded randomness. Time and the random seed are inputs.
- The same state and inputs always give the same result.
- The rest of the app reaches other phones only through a small transport interface, with an in-memory version for tests and the single-phone prototype.

## Alternatives considered

- **A game framework that combines rules, rendering and timing:** quicker to a first screen, but the rules are harder to test and to run without a display.

## Consequences

- Rules can be built and tested before the pairing spike finishes.
- Bugs can be replayed from a seed and a list of moves.
- Replacing WebRTC changes only the transport.
- Timers and input need a thin layer to feed the engine.
