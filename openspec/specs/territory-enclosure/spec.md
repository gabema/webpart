# territory-enclosure Specification

## Purpose

Defines each player's land, castles and starting wall, and decides which tiles are enclosed. Survival, cannon placement, firing and scoring all depend on this answer.

## Requirements

### Requirement: Territory grid
Each player SHALL have their own territory 16 columns wide and 20 rows tall, numbered from column 0 and row 0. Every tile SHALL be land. The rivers between territories SHALL NOT be part of any player's grid.

#### Scenario: Grid limits
- **WHEN** a move uses column 16 or row 20
- **THEN** it is outside the territory and is rejected

### Requirement: Castles
Each territory SHALL have three castles, each covering 1 tile, at column 5 row 5, column 10 row 10, and column 5 row 14. Castles SHALL NOT be moved, destroyed or built on.

#### Scenario: Same layout for everyone
- **WHEN** a match starts with 4 players
- **THEN** all 4 territories have castles in the same three positions

### Requirement: Starting wall
The starting wall SHALL be a closed square ring, 7 tiles on each side and 1 tile thick, centered on the home castle.

#### Scenario: Wall around the first castle
- **WHEN** Claim closes with the castle at column 5 row 5 as home
- **THEN** 24 wall tiles form a ring from column 2 to 8 and row 2 to 8, and the 25 tiles inside it are enclosed

#### Scenario: Room for a detour
- **WHEN** a starting wall appears around any of the three castles
- **THEN** at least 2 tiles of the territory lie beyond it on every side

### Requirement: Enclosed tiles
A tile SHALL be enclosed when it is not a wall and cannot be reached from the edge of its territory by moving between non-wall tiles in all 8 directions. Only walls SHALL stop this movement. Rubble, cannons and castles SHALL NOT.

#### Scenario: Missing corner
- **WHEN** only a corner tile is missing from a ring around a castle
- **THEN** the castle is not enclosed, because the gap can be crossed diagonally

#### Scenario: Wall does not cover the territory edge
- **WHEN** walls and the edge of the territory together surround a castle, but tiles on that edge are open
- **THEN** the castle is not enclosed

#### Scenario: Wall built along the territory edge
- **WHEN** a closed ring includes wall tiles on the edge of the territory
- **THEN** the tiles inside the ring are enclosed

#### Scenario: Detour around a hole
- **WHEN** the starting wall around column 5 row 5 has rubble at column 5 row 2, and walls are added at columns 4, 5 and 6 of row 1
- **THEN** the castle is enclosed and so is the tile at column 5 row 2

#### Scenario: Cannon in a gap
- **WHEN** a gap in a wall is filled only by a cannon or rubble
- **THEN** the land behind it is not enclosed
