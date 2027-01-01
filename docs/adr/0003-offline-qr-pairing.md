# 0003. Pair by QR code with no server

- **Status:** Proposed, needs the pairing spike
- **Date:** 2026-12-31

## Context

Matches must work with no internet; that requirement is decided. WebRTC still needs the phones to swap an offer and an answer before they can connect.

## Decision

Swap them by QR code. The host shows an offer, the guest scans it and shows an answer, and the host scans that. Repeat for each guest. The first version has no signaling or relay server.

## Alternatives considered

- **Room codes through an online server:** faster to join and could reconnect automatically, but needs internet and hosting.
- **Both from the start:** the best experience, but two pairing paths to build and test.

## Consequences

- There is no backend to run. A static HTTPS host serves the app.
- Each phone must load the app online once, because the camera and service worker need HTTPS.
- Joining takes two scans per guest, and so may reconnecting.
- The connection data must be small enough to scan reliably.

## Evidence so far

From the pairing spike, 2026-12-31 ([results](../../spikes/pairing/RESULTS.md)):

- One pairing took 41.5 s from the first QR code. About 33 s of that went on getting the guest's code in front of the host's camera; connecting then took 0.2 s.
- That is inside 60 s, but not comfortably, and it was timed once.
- The connection data fits in 99 characters when only the local address is sent.
- The second scan was missed at first, so the pairing screen must make it obvious.
- Switching apps on the phone silenced the connection within seconds. Whether it recovers without new scans is not known.

**Accept when** the spike shows two scans fit comfortably inside the pause for a missing phone ([ADR 0007](0007-pause-on-dropout.md)). If not, consider room codes as an optional online path.
