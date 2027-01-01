# 0006. Sync with events, snapshots and the host clock

- **Status:** Accepted. The first two points of the decision are replaced by [ADR 0011](0011-full-state-with-every-change.md)
- **Date:** 2026-12-31

## Context

Guests need smooth animation and matching countdowns, but phone clocks differ and moves take time to arrive.

## Decision

- The host sends accepted events, not frames. Each phone animates them.
- The host sends a full snapshot at each phase change and on reconnect.
- The host's clock is the match clock. Guests estimate their offset with pings on joining and at each phase change, keeping the sample with the shortest round trip.
- The host judges moves by arrival time, accepts them up to 250 ms after a phase's displayed end, and sets the official fire time.

## Alternatives considered

- **Full state many times a second:** simple, but wasteful and still needs smoothing.
- **Trusting guest timestamps:** fairer on slow links, but depends on every clock estimate being right.

## Consequences

- Traffic is small, and any drift is corrected at the next phase change.
- Guests must undo a local preview when the host rejects a move.
- The 250 ms allowance is a starting value to check on real devices.
