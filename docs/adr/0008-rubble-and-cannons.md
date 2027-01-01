# 0008. Rubble blocks one Rebuild and cannons cannot be destroyed

- **Status:** Retired. These are game rules, which are kept in the [cannon-combat](../../openspec/specs/cannon-combat/spec.md) and [wall-building](../../openspec/specs/wall-building/spec.md) specs. The text below is history and may not match the current rules
- **Date:** 2026-12-31

## Context

These two rules set how punishing Battle is, and they shape the map, the scoring and the rules engine.

## Decision

- A destroyed wall tile leaves rubble that blocks building in the next Rebuild, then clears before Check.
- Shots only destroy walls. A cannon is silenced by breaking its enclosure.

## Alternatives considered

- **Cosmetic rubble:** more forgiving, but holes are simply patched where they were hit.
- **Permanent rubble:** land gets steadily more cramped, which is harshest on players who are behind.
- **Destructible cannons:** adds a choice of targets, but needs damage rules and makes comebacks harder.

## Consequences

- Players must route around holes, so starting walls need at least 2 buildable tiles outside them on all sides.
- A piece can end up fitting nowhere, so the engine must detect that and replace it.
- Rebuilding may be too hard in 25 s. Test this first in the single-phone prototype. If it is, lengthen Rebuild or supersede this with cosmetic rubble.
