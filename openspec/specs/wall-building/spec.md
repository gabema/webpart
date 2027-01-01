# wall-building Specification

## Purpose

Covers the wall pieces players receive during Rebuild and where they may be placed, so that everyone repairs their walls under the same conditions.

## Requirements

### Requirement: Piece shapes
Pieces SHALL come from this set, where `/` separates rows, `#` is a wall tile and `.` is empty: `#`, `##`, `###`, `##/#.`, `####`, `###/#..`, `###/..#`, `###/.#.`, `.##/##.`, `##./.##`, `###/#../#..`, `#.#/###`, `###/.#./.#.`. Each draw SHALL give every shape the same chance.

#### Scenario: Valid shapes only
- **WHEN** 1,000 pieces are drawn
- **THEN** every piece is one of the 13 shapes and every shape appears

### Requirement: Shared piece sequence
Each Rebuild SHALL have its own random sequence of pieces taken from the match seed. Every player SHALL start at its first piece and move through it at their own pace.

#### Scenario: Players at different speeds
- **WHEN** one player has placed 5 pieces and another has placed 2, with none replaced
- **THEN** the first player's third piece was the same shape as the second player's current piece

#### Scenario: New sequence each round
- **WHEN** a new Rebuild starts
- **THEN** every player starts at the first piece of a new sequence, and unplaced pieces from the last Rebuild are gone

### Requirement: Piece placement
A player SHALL place their current piece in their own territory in any of four quarter-turn rotations, without mirroring. Every tile of the piece SHALL be inside the grid and free of walls, cannons and castles. Rubble SHALL count as free when Build on rubble is on, and as blocked when it is off. On success the tiles SHALL become walls and the next piece SHALL become current.

#### Scenario: Valid piece placement
- **WHEN** a player places their current piece on free tiles
- **THEN** all its tiles become walls and the player receives the next piece

#### Scenario: Blocked placement
- **WHEN** any tile of the piece would cover a wall, a cannon or a castle, or fall outside the grid
- **THEN** the placement is rejected, nothing is built and the piece stays current

#### Scenario: Placement not touching other walls
- **WHEN** a player places a piece on free tiles far from any wall, enclosed or not
- **THEN** the placement is accepted

#### Scenario: Hole is patched
- **WHEN** Build on rubble is on, a hit left rubble in the only ring around a castle, and the player places a `#` piece on that tile
- **THEN** the tile becomes a wall and the castle is enclosed again at once

#### Scenario: Piece covers rubble and open land
- **WHEN** Build on rubble is on and a piece covers 1 rubble tile and open land
- **THEN** all its tiles become walls

#### Scenario: Rubble blocks a piece
- **WHEN** Build on rubble is off and any tile of the piece would cover rubble
- **THEN** the placement is rejected, nothing is built and the piece stays current

### Requirement: Placement names its piece
A placement SHALL state which piece in the sequence it is for, and SHALL be rejected if that is not the player's current piece. This SHALL prevent a repeated or delayed move from placing the wrong piece.

#### Scenario: Same placement sent twice
- **WHEN** the same placement arrives twice
- **THEN** the first is accepted and the second is rejected

### Requirement: Pieces that do not fit
If a player's current piece fits nowhere in their territory in any rotation, it SHALL be skipped at once for the next piece in the sequence that fits. If the territory has no free tile, the player SHALL have no current piece for the rest of that Rebuild.

#### Scenario: Large piece with no room
- **WHEN** a player's next piece is `####` and only single free tiles remain
- **THEN** pieces are skipped until one that fits is current

#### Scenario: No free tile
- **WHEN** a player fills the last free tile in their territory
- **THEN** they have no current piece and any placement is rejected

#### Scenario: Only rubble is left
- **WHEN** the only tile without a wall, cannon or castle is 1 rubble tile
- **THEN** the player is given a `#` piece if Build on rubble is on, and no piece if it is off
