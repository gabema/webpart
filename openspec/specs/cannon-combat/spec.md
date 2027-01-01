# cannon-combat Specification

## Purpose

Covers how players earn, place and fire cannons, and what a hit does, so that Battle rewards both strong walls and good aim.

## Requirements

### Requirement: Cannon allowance
When Arm starts, each active player SHALL receive 2 cannons if their home castle is enclosed, plus 1 for each other enclosed castle. Cannons not placed when Arm closes SHALL be lost.

#### Scenario: First round
- **WHEN** round 1 starts with only the home castle enclosed
- **THEN** the player can place 2 cannons

#### Scenario: Home and another castle
- **WHEN** Arm starts with the home castle and 1 other castle enclosed
- **THEN** the player can place 3 cannons

#### Scenario: Home castle is open
- **WHEN** Arm starts with only 1 castle enclosed and it is not the home castle
- **THEN** the player can place 1 cannon

#### Scenario: Unused cannons
- **WHEN** a player places 1 of 2 cannons before Arm closes
- **THEN** the other cannon is lost and does not carry into the next round

### Requirement: Cannon placement
A cannon SHALL cover 2 by 2 tiles. It SHALL be accepted only when all four tiles are enclosed and none holds a castle or another cannon, and only while the player has cannons left to place.

#### Scenario: Valid cannon placement
- **WHEN** a player places a cannon on 4 free enclosed tiles
- **THEN** the cannon appears and their remaining allowance drops by 1

#### Scenario: Partly blocked placement
- **WHEN** one of the four tiles is a wall, a castle, another cannon or not enclosed
- **THEN** the placement is rejected and the allowance is unchanged

#### Scenario: Allowance used up
- **WHEN** a player with no cannons left tries to place one
- **THEN** the placement is rejected

### Requirement: Undoing a cannon
During Arm, a player SHALL be able to remove a cannon placed in that same phase and get the allowance back. Cannons from earlier rounds SHALL NOT be removable.

#### Scenario: Remove a new cannon
- **WHEN** a player removes a cannon placed earlier in the same Arm phase
- **THEN** its tiles are free and the player can place 1 more cannon

#### Scenario: Remove an old cannon
- **WHEN** a player tries to remove a cannon from an earlier round
- **THEN** the removal is rejected

### Requirement: Cannons are permanent
Cannons SHALL remain between rounds and SHALL NOT be destroyed by shots. Only their owner's elimination SHALL remove them.

#### Scenario: Shot at a cannon
- **WHEN** a ball lands on a cannon
- **THEN** the cannon is unharmed and nothing is scored

### Requirement: Cannons able to fire
A cannon SHALL be able to fire during a Battle only if all four of its tiles are enclosed when that Battle starts. Walls lost during the Battle SHALL NOT change this until the next Battle.

#### Scenario: Wall breached during Battle
- **WHEN** a cannon was enclosed at the start of Battle and its wall is then breached
- **THEN** it can keep firing until Battle ends

#### Scenario: Cannon left outside
- **WHEN** Battle starts with one of a cannon's tiles not enclosed
- **THEN** that cannon cannot fire during that Battle

### Requirement: Firing
A player SHALL fire by naming a tile in another active player's territory. A cannon SHALL have at most 1 ball in the air. If several cannons are ready, the one placed earliest SHALL fire. The match time at which a shot is accepted SHALL be its fire time.

#### Scenario: All cannons are busy
- **WHEN** a player with 2 cannons able to fire has 2 balls in the air and fires again
- **THEN** the shot is rejected

#### Scenario: Invalid target
- **WHEN** a player targets their own territory, an eliminated player's territory or a tile outside the grid
- **THEN** the shot is rejected and no cannon is used

#### Scenario: Target without a wall
- **WHEN** a player targets an open tile in an active opponent's territory
- **THEN** the shot is accepted

### Requirement: Landing
Every ball SHALL land 2 s after it is fired, whatever the distance. If the target tile is a wall at that moment, the wall SHALL be destroyed and become rubble. Otherwise the ball SHALL have no effect.

#### Scenario: Hit
- **WHEN** a ball lands on a wall tile
- **THEN** that one tile becomes rubble and neighboring tiles are unchanged

#### Scenario: Two balls on the same tile
- **WHEN** two balls aimed at the same wall tile land one after the other
- **THEN** the first destroys it and the second has no effect

### Requirement: Rubble lifetime
Rubble SHALL block building during the Rebuild that follows only when Build on rubble is off. Rubble that is not built on SHALL clear when that Rebuild closes, before Check. Rubble left by an eliminated player SHALL NOT clear.

#### Scenario: Rubble during Rebuild
- **WHEN** a wall tile is destroyed in Battle
- **THEN** a piece can cover that tile in the next Rebuild if Build on rubble is on, and no piece can if it is off

#### Scenario: Rubble has cleared
- **WHEN** the next round starts after a Rebuild in which nothing was built on the rubble
- **THEN** the tile is open land and, if enclosed, can hold a cannon
