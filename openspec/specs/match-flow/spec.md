# match-flow Specification

## Purpose

Runs a match from setup to result: the order and length of phases, which moves are accepted, how players are eliminated, and the guarantee that a match can be repeated and restored.

## Requirements

### Requirement: Match setup
A match SHALL start with 2, 3 or 4 players and a seed, and SHALL begin in the Claim phase.

#### Scenario: Valid player count
- **WHEN** a match is created with 3 players and a seed
- **THEN** the match is in Claim and all 3 players are active

#### Scenario: Invalid player count
- **WHEN** a match is created with 1 or 5 players
- **THEN** creation fails and no match exists

### Requirement: Phase order
After Claim, which happens once, each round SHALL run Arm, Battle, Rebuild and Check in that order. Check SHALL take no time. If the match has not ended after Check, the next round SHALL start with Arm.

#### Scenario: First round begins
- **WHEN** Claim closes
- **THEN** round 1 begins in Arm

#### Scenario: Next round begins
- **WHEN** Check in round 1 leaves 2 or more active players
- **THEN** round 2 begins in Arm at the same moment

### Requirement: Phase length
Claim SHALL last 10 s, Arm 10 s, Battle 15 s and Rebuild 25 s. Each phase SHALL close 250 ms after its length has passed, so that late moves can arrive, except that Battle may wait longer for balls in the air. The next phase SHALL start when the previous one closes.

#### Scenario: Arm closes
- **WHEN** 10.25 s have passed since Arm started
- **THEN** Arm closes and Battle starts

#### Scenario: Everyone finishes early
- **WHEN** every player has chosen a castle 3 s into Claim
- **THEN** Claim still runs for its full length

### Requirement: Battle waits for balls in the air
Battle SHALL close at 15.25 s or when the last ball in the air has landed, whichever is later. No shot SHALL be accepted from 15.25 s onward.

#### Scenario: Ball in the air at the end
- **WHEN** the last ball is fired 15.1 s into Battle
- **THEN** it lands at 17.1 s, its hit counts, and Rebuild starts at 17.1 s

#### Scenario: Shot while waiting for the last ball
- **WHEN** a player fires 16 s into Battle while another ball is in the air
- **THEN** the shot is rejected

### Requirement: Claiming a home castle
During Claim, each player SHALL choose one of the three castles in their own territory and MAY change the choice until Claim closes. When Claim closes, the choice SHALL become the home castle and the starting wall SHALL appear around it.

#### Scenario: Changed choice
- **WHEN** a player chooses the first castle, then the third, before Claim closes
- **THEN** the third castle is their home castle and has the only starting wall

#### Scenario: No choice made
- **WHEN** Claim closes and a player has not chosen
- **THEN** one of their three castles is picked at random from the match seed

### Requirement: Move validation
A move SHALL be accepted only from an active player, during the phase it belongs to, and before that phase closes. A rejected move SHALL leave the match unchanged and SHALL give a reason.

#### Scenario: Move in the late window
- **WHEN** a valid wall placement arrives 25.2 s into Rebuild
- **THEN** it is accepted

#### Scenario: Move at the closing moment
- **WHEN** a wall placement arrives exactly 25.25 s after Rebuild started
- **THEN** it is rejected because Rebuild has closed

#### Scenario: Move in the wrong phase
- **WHEN** a player tries to fire during Arm
- **THEN** the shot is rejected with a wrong-phase reason and nothing changes

#### Scenario: Move from an eliminated player
- **WHEN** an eliminated player tries to place a wall piece
- **THEN** the move is rejected

### Requirement: Elimination at Check
At Check, every active player with no enclosed castle SHALL be eliminated. Any enclosed castle SHALL be enough to survive, whether or not it is the home castle.

#### Scenario: Only another castle is enclosed
- **WHEN** a player's home castle is open but another of their castles is enclosed at Check
- **THEN** the player stays active

#### Scenario: No castle is enclosed
- **WHEN** a player has enclosed empty land but none of their castles at Check
- **THEN** the player is eliminated

### Requirement: Elimination on request
The match SHALL allow one or more active players to be eliminated together at any time, so that players who drop out can be removed.

#### Scenario: One of three players is removed
- **WHEN** one of 3 active players is eliminated during Battle
- **THEN** Battle continues with the other 2

#### Scenario: One player remains
- **WHEN** removing a player leaves 1 active player
- **THEN** the match ends at once and that player wins

### Requirement: Effects of elimination
When a player is eliminated, their walls and cannons SHALL turn to rubble that stays for the rest of the match, and their territory SHALL no longer be a valid target. Balls they already fired SHALL still land and take effect.

#### Scenario: Ball flying toward an eliminated player
- **WHEN** a ball lands in the territory of a player eliminated while it was in the air
- **THEN** it has no effect and scores nothing

#### Scenario: Ball fired before elimination
- **WHEN** a player is eliminated while their ball is flying toward an active player's wall
- **THEN** the ball still destroys that wall tile

### Requirement: Ordered event reporting
Every change to a match SHALL be reported as an event with its match time, in the order it happened. When several things happen at the same time, balls SHALL land first, in the order they were fired. A phase change SHALL follow, and moves SHALL be judged last.

#### Scenario: Ball lands as a move arrives
- **WHEN** a cannon's ball lands at the same moment its owner fires again
- **THEN** the landing is reported first and the new shot is accepted

### Requirement: Repeatable matches
The same players, seed, moves and move times SHALL always produce the same events and result, no matter how often or in what steps match time is advanced.

#### Scenario: Different time steps
- **WHEN** one match is advanced in 16 ms steps and an identical one jumps from move to move
- **THEN** both produce the same events and the same result

#### Scenario: Time stands still
- **WHEN** match time is not advanced for a minute of real time during Battle
- **THEN** the phase, its remaining time and all balls in the air are unchanged

### Requirement: Snapshots
A match SHALL be able to be saved as plain data at any moment and restored from it, and the restored match SHALL continue exactly as the original would have.

#### Scenario: Restore during Battle
- **WHEN** a match is saved with balls in the air, restored, and both copies receive the same later moves
- **THEN** both copies produce the same events and result
