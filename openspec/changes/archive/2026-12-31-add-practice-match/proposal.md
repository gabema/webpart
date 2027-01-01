# Proposal

## Why

The rules engine works as written, but nobody has played it. Before building two-phone play, we need to know whether the game is fun, whether the touch controls work on a real phone, and whether 25 s is enough to rebuild around rubble.

## What Changes

- Add a web page that plays a complete match on one phone against 1 to 3 computer opponents.
- Add the match screens: your land, the opponent you are attacking, small views of every player, and the result.
- Add touch controls for claiming, placing cannons, firing with aim assist, and dragging and rotating wall pieces.
- Add simple opponents at three levels that fire and rebuild under the same rules as the player.
- Add playtest tools: adjustable timers and a summary of each round, to answer the balance questions with numbers.

These choices go beyond the design doc:

| Topic | Choice | Why |
| --- | --- | --- |
| Opponents | They shoot and rebuild, instead of standing still | A passive opponent cannot show whether rebuilding is too hard |
| Solo mode | This is a playtest tool, not the solo mode that was left out of the first version | Opponents only need to be good enough to test the rules |
| Leaving the app | Time stops while the page is hidden | There is nobody else to wait for |

Out of scope: connecting phones, pairing, the lobby, offline install, sound, final art, and changes to the rules. If playtests call for a rule change, such as rubble that does not block building, that is its own change.

**ADRs:** depends on [0004](../../../../docs/adr/0004-host-phone-is-authoritative.md), [0005](../../../../docs/adr/0005-pure-rules-engine.md), [0008](../../../../docs/adr/0008-rubble-and-cannons.md) and [0009](../../../../docs/adr/0009-cannons-fire-for-the-whole-battle.md), all accepted. It needs one new ADR, 0010, for drawing the boards on Canvas and everything else with plain HTML. [ADR 0002](../../../../docs/adr/0002-web-app-over-webrtc.md) is still proposed, but this work holds either way: its alternative wraps the same web app.

## Capabilities

### New Capabilities

- `practice-match`: starting, pausing, leaving and replaying a match against computer opponents, and how those opponents behave.
- `match-display`: what players see during each phase and at the end.
- `touch-controls`: how touches become moves.
- `playtest-tools`: adjustable timers and per-round numbers for tuning the rules.

### Modified Capabilities

None.

## Impact

- **Code:** a new app next to the engine. The engine and its specs do not change.
- **Dependencies:** Vite, for development only. There are still no runtime dependencies.
- **Docs:** a new ADR 0010 and an updated C4 component diagram.
- **Parallel work:** the pairing spike stays in `spikes/pairing/` and shares no files with this change.
