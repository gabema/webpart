# 0009. Fix which cannons can fire when Battle starts

- **Status:** Retired. This is a game rule, which is kept in the [cannon-combat](../../openspec/specs/cannon-combat/spec.md) spec. The text below is history and may not match the current rules
- **Date:** 2026-12-31

## Context

The design doc said cannons only fire while enclosed. Enclosure counts diagonal gaps, so destroying any one tile of a simple wall opens everything behind it. Balls land 2 s after firing, so the first hit would silence every cannon behind that wall 2 s into a 15 s Battle.

## Decision

A cannon can fire during a Battle if all four of its tiles are enclosed when that Battle starts. Walls lost during the Battle change nothing until the next one.

## Alternatives considered

- **Check on every shot:** most battles would be decided by the first hit.
- **Silence a cannon some seconds after a breach:** keeps some pressure on defense, but adds a hidden timer players would have to learn.

## Consequences

- Both players get to fire for the full Battle.
- Breaching a wall pays off in Rebuild and in the next Battle, not at once.
- Every cannon that starts a Battle enclosed is useful, so battles get more destructive as cannons add up. Watch this in playtests together with [ADR 0008](0008-rubble-and-cannons.md).
