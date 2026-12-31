# Proposal

## Why

Every other part of Bastion depends on the rules, and they have many edge cases that are hard to check by playing. Building them first, with no screen or network, lets them be tested fully while the pairing spike is still open.

## What Changes

- Add a rules engine that runs a complete match for 2 to 4 players: Claim, Arm, Battle, Rebuild and Check, for up to 8 rounds.
- Validate every move and report each accepted change, so a host phone can later relay it to guests.
- Make matches repeatable: the same seed, moves and times always give the same result.
- Add the project's first code, with a TypeScript build and automated tests.

Writing exact rules exposed gaps in the design doc. This change settles them as follows:

| Topic | Design doc | This change |
| --- | --- | --- |
| Firing after a breach | A cannon only fires while enclosed | Cannons enclosed when Battle starts can fire until it ends. Otherwise the first hit, 2 s in, would silence every cannon behind that wall |
| Castle size | Not stated | 1 tile, with a 7 by 7 starting wall. Three 2 by 2 castles with room for cannons do not fit the grid |
| Castle positions | Not stated | The same three positions for every player |
| Water | Blocks building | Rivers lie between territories, so a player's grid has no water |
| Piece shapes | 1 to 5 tiles | A fixed set of 13 shapes |

Out of scope: screens, touch input, aim assist, networking, detecting dropouts, the pause itself, sound, and computer opponents.

**ADRs:** depends on [0004](../../../../docs/adr/0004-host-phone-is-authoritative.md), [0005](../../../../docs/adr/0005-pure-rules-engine.md), [0006](../../../../docs/adr/0006-events-snapshots-and-host-clock.md), [0007](../../../../docs/adr/0007-pause-on-dropout.md) and [0008](../../../../docs/adr/0008-rubble-and-cannons.md), all accepted. It needs one new ADR, 0009, for fixing which cannons can fire when Battle starts. It does not depend on the proposed ADRs 0002 and 0003.

## Capabilities

### New Capabilities

- `match-flow`: match setup, phases and their timing, move handling, elimination, and repeatable matches.
- `territory-enclosure`: each player's grid, castles and starting wall, and what counts as enclosed.
- `cannon-combat`: earning and placing cannons, firing, hits and rubble.
- `wall-building`: the pieces players receive and where they can be placed.
- `match-scoring`: points, winners and ties.

### Modified Capabilities

None.

## Impact

- **Code:** new engine code and tests. There is no existing code to change.
- **Dependencies:** TypeScript, Vitest and fast-check, for development only. The engine has no runtime dependencies.
- **Docs:** a new ADR 0009 and the first C4 component diagram.
