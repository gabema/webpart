# match-scoring Specification

## Purpose

Defines how points are earned and how the winner is decided, including the round limit, simultaneous elimination and ties.

## Requirements

### Requirement: Points for land
At each Check, every active player SHALL score 1 point for each enclosed tile in their territory, including tiles holding castles and cannons. Points SHALL be added before anyone is eliminated.

#### Scenario: Intact starting wall
- **WHEN** a player reaches Check with only an intact starting wall
- **THEN** they score 25 points

#### Scenario: Land enclosed without a castle
- **WHEN** a player has 6 enclosed tiles but no enclosed castle at Check
- **THEN** they score 6 points and are then eliminated

### Requirement: Points for walls
A player SHALL score 2 points for each wall tile their shots destroy, when the ball lands. Points SHALL add up over the whole match.

#### Scenario: Two players hit the same tile
- **WHEN** balls from two players are aimed at the same wall tile
- **THEN** only the player whose ball lands first scores 2 points

### Requirement: Last player standing
If exactly 1 player is active after Check or after a requested elimination, the match SHALL end and that player SHALL win, whatever the scores.

#### Scenario: Survivor has fewer points
- **WHEN** 2 players remain, and the one with more points is eliminated at Check
- **THEN** the other player wins

### Requirement: Round limit
If 2 or more players are active after Check in round 8, the match SHALL end and the active player with the highest score SHALL win.

#### Scenario: Eliminated player has the highest score
- **WHEN** the match ends after round 8 and an eliminated player has more points than both survivors
- **THEN** the survivor with the higher score wins

### Requirement: Everyone eliminated together
If all remaining players are eliminated at the same moment, the match SHALL end and the one with the highest score among them SHALL win.

#### Scenario: Last two fail together
- **WHEN** the last 2 players both have no enclosed castle at Check, with 80 and 64 points
- **THEN** the player with 80 points wins

#### Scenario: Last two are removed together
- **WHEN** the last 2 active players are eliminated in one request
- **THEN** the one with the higher score wins

### Requirement: Ties
When the highest score is shared, the tied player who destroyed the most wall tiles over the match SHALL win. If that is also equal, the match SHALL be a draw between those players.

#### Scenario: Tie decided by walls
- **WHEN** 2 players finish with 100 points, having destroyed 20 and 15 wall tiles
- **THEN** the player who destroyed 20 wins

#### Scenario: Draw
- **WHEN** 2 players finish with the same score and the same number of destroyed wall tiles
- **THEN** the match is a draw between them

### Requirement: Finished match
Once a match has ended, its result SHALL NOT change, and all further moves SHALL be rejected.

#### Scenario: Shot after the match ends
- **WHEN** a move arrives after the match has ended
- **THEN** it is rejected and the result is unchanged
