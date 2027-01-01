# 0007. Pause on dropout, with no host migration

- **Status:** Accepted
- **Date:** 2026-12-31

## Context

Phones lock, take calls and lose Wi-Fi. Without a server, reconnecting may need the QR scans again.

## Decision

- The match pauses while a phone is missing, up to a limit. Phones notice by missing heartbeats.
- A returning guest reclaims their seat with a saved player ID and continues from the host's state.
- The host role never moves to another phone. If the host does not return, the match cannot go on.

The time limits and what happens when they run out are game rules, kept in the `two-player-match` spec.

## Alternatives considered

- **Keep playing:** a brief dropout could cost someone the match.
- **Move the host role to another phone:** most robust, but guests would need connections to each other.

## Consequences

- Short interruptions are forgiven, but one player can hold everyone up until the limit.
- The match state exists only on the host, so losing the host loses the match.
