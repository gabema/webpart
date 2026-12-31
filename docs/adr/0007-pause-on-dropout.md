# 0007. Pause on dropout, with no host migration

- **Status:** Accepted
- **Date:** 2026-12-31

## Context

Phones lock, take calls and lose Wi-Fi. Without a server, reconnecting may need the QR scans again.

## Decision

- After 3 s without a heartbeat, the match pauses for up to 60 s. Timers and balls in the air freeze.
- A returning guest reclaims their seat with a saved player ID. Play resumes from a snapshot after a 3 s countdown.
- After 60 s, a missing guest is eliminated. A missing host ends the match with no winner.

## Alternatives considered

- **Keep playing:** a brief dropout could cost someone the match.
- **Move the host role to another phone:** most robust, but guests would need connections to each other.

## Consequences

- Short interruptions are forgiven, but one player can hold everyone up for a minute.
- The match state exists only on the host, so losing the host loses the match.
- If the spike shows 60 s is too short to rescan, supersede this with a longer limit.
