# Architecture and design decisions

One file per technical decision that outlasts a single change. Game rules are not recorded here: they are kept in the [OpenSpec specs](../../openspec/specs/), so changing a rule needs no ADR. Choices local to one change stay in that change's OpenSpec `design.md`.

| ADR | Decision | Status |
| --- | --- | --- |
| [0001](0001-openspec-adrs-and-c4.md) | Use OpenSpec, ADRs and C4 together | Accepted |
| [0002](0002-web-app-over-webrtc.md) | Build a web app that connects phones over WebRTC | Proposed, needs the pairing spike |
| [0003](0003-offline-qr-pairing.md) | Pair by QR code with no server | Proposed, needs the pairing spike |
| [0004](0004-host-phone-is-authoritative.md) | Make the host phone the authority | Accepted |
| [0005](0005-pure-rules-engine.md) | Keep the rules engine pure and the transport swappable | Accepted |
| [0006](0006-events-snapshots-and-host-clock.md) | Sync with events, snapshots and the host clock | Accepted, partly replaced by 0011 |
| [0007](0007-pause-on-dropout.md) | Pause on dropout, with no host migration | Accepted |
| [0008](0008-rubble-and-cannons.md) | Rubble blocks one Rebuild and cannons cannot be destroyed | Retired, now in the specs |
| [0009](0009-cannons-fire-for-the-whole-battle.md) | Fix which cannons can fire when Battle starts | Retired, now in the specs |
| [0010](0010-canvas-boards-html-controls.md) | Draw boards on Canvas and everything else in plain HTML | Accepted |
| [0011](0011-full-state-with-every-change.md) | Send the full match state with every change | Accepted |
| [0012](0012-bundled-qr-libraries.md) | Draw and read QR codes with bundled libraries | Accepted |

**Statuses:** Proposed, Accepted, Rejected, Superseded by a later ADR, or Retired when it no longer belongs here. Once an ADR is accepted, change the decision by writing a new ADR and marking the old one superseded.

To add one, copy [template.md](template.md) to the next number and add a row here.
