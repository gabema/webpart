# Proposal

## Why

In the first playtest, working around rubble made the first Rebuild slow. Letting players patch holes is the simplest remedy. Making it an option, on by default, makes the game more forgiving and lets testers compare both rules.

## What Changes

- **BREAKING (rules):** by default, wall pieces can cover rubble in the Rebuild right after the hit. Until now, rubble always blocked building until the next round.
- A new **Build on rubble** option on the start screen, on by default. Turning it off brings back today's rule.
- The option applies to practice and two-phone matches. On two phones the host's choice counts, and the lobby shows it on both.
- The option is remembered with the other choices, Reset turns it back on, and the copied summary states it. Timers already saved on a phone are kept.
- Computer opponents follow the same rule, so they patch holes when it is on.
- Rubble still shows where walls were hit, never counts as a wall, and clears before Check.

Timers stay as they are. Rebuild may feel long with the option on, which is for playtests to show.

## Capabilities

### New Capabilities

None.

### Modified Capabilities

- `wall-building`: whether a piece may cover rubble depends on the option.
- `cannon-combat`: rubble blocks building only when the option is off.
- `practice-match`: opponents patch holes or route around them, depending on the option.
- `touch-controls`: a piece over rubble shows that it fits when the option is on.
- `playtest-tools`: the option itself, remembering it, showing it in the lobby, and stating it in the copied summary.

## Impact

- **Decisions:** needs no new ADR, because this is a game rule and those are kept in the specs. Depends on ADRs [0004](../../../../docs/adr/0004-host-phone-is-authoritative.md), [0005](../../../../docs/adr/0005-pure-rules-engine.md) and [0011](../../../../docs/adr/0011-full-state-with-every-change.md).
- **Code:** the match settings and the check for free tiles in `src/engine`, saved choices in `src/practice`, the start screen and lobby in `src/app`, the summary in `src/session`, and the message checks in `src/two-player`.
- **Other changes:** builds on `add-two-player-wifi`, which is still open. Phones with the published version must reload to play with a newer one, as with any update.
- **Dependencies:** none added.
