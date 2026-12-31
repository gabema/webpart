# 0004. Make the host phone the authority

- **Status:** Accepted
- **Date:** 2026-12-31

## Context

Players act at the same time, so phones could disagree about a wall, a hit or a deadline. There is no server to settle it.

## Decision

The host phone runs the rules and timers, validates every move and generates the pieces. Guests send moves, preview them locally and draw the state the host confirms. The host's own moves go through the same validation.

## Alternatives considered

- **Lockstep on every phone:** needs identical simulation everywhere, and one slow phone delays everyone.
- **Each phone owns its own land:** hits and deadlines would still need a tie-breaker.

## Consequences

- There is one source of truth, and guests only connect to the host.
- The host has no network delay, which is a small advantage.
- The host is a single point of failure. See [ADR 0007](0007-pause-on-dropout.md).
- A modified host could cheat. That is acceptable for friends playing together.
