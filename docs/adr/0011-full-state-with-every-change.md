# 0011. Send the full match state with every change

- **Status:** Accepted. Replaces the first two points of [ADR 0006](0006-events-snapshots-and-host-clock.md)
- **Date:** 2027-01-01

## Context

ADR 0006 has the host send events, with a full snapshot only at phase changes and on reconnect. Guests would then need their own code to work out what each event does to the match. That code could drift from the rules engine.

Measured in 6 simulated two-player matches: the state is at most 5.6 kB as JSON, and it changes about 52 times a match.

## Decision

The host sends the full state with every change, together with the events that caused it. Guests draw the state. Events drive banners, vibration and the round summary.

The rest of ADR 0006 stays: the host's clock is the match clock, and the host judges moves by arrival time.

## Alternatives considered

- **Events with snapshots, as in ADR 0006:** less traffic, but a second version of the rules to write and keep right.
- **Full state many times a second:** still wasteful, as ADR 0006 says. Here the state goes out only when something happens.

## Consequences

- Phones cannot drift apart, and reconnecting needs no special message.
- Guests also receive the seed, so a modified app could work out coming pieces. That is acceptable between friends.
- Revisit this if four players on a slow network prove too much.
