# Proposal

## Why

Bastion is meant for people sitting together, but so far it only plays against the computer. The pairing spike connected a phone and a Mac with two QR scans and no server, and the practice match has been played through on a phone. The next step is to join the two: one match on two phones.

## What Changes

- Add **Host** and **Join** to the start screen, next to the practice match, and ask for a player name.
- Add pairing inside the game: the guest scans the host's code, then the host scans the guest's.
- Add a lobby where both players see each other and the host starts the match.
- Add a two-player match over the direct connection. The host's phone judges every move, and the guest's own moves show at once.
- Pause both phones when either is locked, switched away, turned sideways or cut off. Resume by itself when both are back, or after scanning again.
- Publish the game at a secure web address, because phones only allow the camera there.
- Name the two-phone setup in the copied summary, with the connection's speed.

These choices go beyond the design doc or change an earlier decision:

| Topic | Choice | Why |
| --- | --- | --- |
| Number of phones | Exactly 2, with no computer opponents mixed in | Proves the connection first. 3 and 4 phones repeat the same pairing |
| What the host sends | The full match state with every change, not only events | Measured at 5.6 kB at most and about 52 changes a match. It removes the code that would rebuild state from events, and the two phones cannot drift apart. This replaces part of [ADR 0006](../../../docs/adr/0006-events-snapshots-and-host-clock.md) |
| Pausing on purpose | Either player can pause, with no time limit while both are connected | They are in the same room |
| Web address | `https://gabema.github.io/webpart/play/` | The pairing test already uses the address above it and keeps working |

Out of scope: 3 or 4 phones, opening the game without internet, hotspots as a supported network, sound, and changes to the rules. The match itself needs no internet once both phones have opened the page. The route hint from playtesting is its own change.

**ADRs:** depends on [0004](../../../docs/adr/0004-host-phone-is-authoritative.md), [0005](../../../docs/adr/0005-pure-rules-engine.md), [0007](../../../docs/adr/0007-pause-on-dropout.md) and [0010](../../../docs/adr/0010-canvas-boards-html-controls.md), all accepted. It needs two new ones: 0011, sending full state, which replaces part of 0006, and 0012, bundling libraries to draw and read QR codes.

It also builds on [0002](../../../docs/adr/0002-web-app-over-webrtc.md) and [0003](../../../docs/adr/0003-offline-qr-pairing.md), which are **still proposed**. No real iPhone or hotspot has been tested, and one of the two complete tries failed for an unknown reason. Only the pairing and connection code depends on them. This change does not accept them.

## Capabilities

### New Capabilities

- `phone-pairing`: connecting two phones with QR codes, and the lobby before a match.
- `two-player-match`: playing one match on two phones, including pauses, dropouts, leaving and rematches.

### Modified Capabilities

- `playtest-tools`: the copied summary describes a two-phone match.

## Impact

- **Code:** new pairing and connection modules, a guest side for the session, and new screens. The match and result screens stop assuming a practice match. The engine and its specs do not change.
- **Dependencies:** the first two runtime dependencies, `jsqr` (Apache-2.0) and `qrcode-generator` (MIT).
- **Publishing:** the game becomes public on GitHub Pages. The first publish needs Gabe's go-ahead.
- **Docs:** ADRs 0011 and 0012, the C4 diagrams, the playtest guide and the spike's publishing command.
