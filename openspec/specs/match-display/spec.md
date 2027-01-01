# match-display Specification

## Purpose

Defines what a player sees during a match, so that the state of every territory and the time left are clear at a glance on a phone held upright.

## Requirements

### Requirement: Fitting the screen
On a phone held upright, the main board, small boards, phase, time and controls SHALL all be visible without scrolling. On screens of 360 by 640 px or larger, each tile of the main board SHALL be at least 20 px wide.

#### Scenario: Smallest supported size
- **WHEN** a match is shown at 360 by 640 px
- **THEN** all 16 columns and 20 rows of the main board are visible, tiles are at least 20 px wide, and nothing needs scrolling

#### Scenario: Shorter screen
- **WHEN** browser bars leave less than 640 px of height
- **THEN** the board shrinks so that everything still fits

### Requirement: Sideways phone
When a phone is held sideways during a match, the match SHALL pause and ask the player to turn it upright.

#### Scenario: Phone is turned
- **WHEN** the player turns the phone sideways and back upright
- **THEN** the match is paused and can be resumed

### Requirement: Main board per phase
During Claim, Arm and Rebuild the main board SHALL show the player's own territory. During Battle it SHALL show the selected opponent's territory.

#### Scenario: Battle starts
- **WHEN** Arm closes and Battle starts
- **THEN** the main board changes to an active opponent's territory

#### Scenario: Rebuild starts
- **WHEN** Battle closes
- **THEN** the main board changes back to the player's own territory

### Requirement: Telling tiles apart
The main board SHALL show open land, enclosed land, walls, rubble, castles, the home castle and cannons differently, and SHALL NOT rely on color alone to tell walls from rubble or enclosed land from open land.

#### Scenario: Wall is closed
- **WHEN** a placed piece closes a gap around a castle
- **THEN** the land inside is shown as enclosed at once

#### Scenario: Screen without color
- **WHEN** the board is viewed in grayscale
- **THEN** walls, rubble, enclosed land and open land can still be told apart

### Requirement: Small boards
A small board for every player SHALL always be visible, with their name, score and whether they are out. The player's own SHALL be marked.

#### Scenario: Own wall is hit
- **WHEN** an opponent's ball destroys one of the player's walls during Battle
- **THEN** the player's small board shows the damage

#### Scenario: Opponent is eliminated
- **WHEN** an opponent is eliminated
- **THEN** their small board is marked as out

### Requirement: Phase and time
The screen SHALL show the round, the phase, a short instruction and the whole seconds left. The time SHALL reach 0 at the phase's stated length and stay there during the 250 ms late window or while Battle waits for balls to land.

#### Scenario: Time left in Arm
- **WHEN** 4 s of the 10 s Arm phase have passed
- **THEN** the screen shows 6 s left

#### Scenario: Waiting for the last ball
- **WHEN** 15 s of Battle have passed and a ball is still in the air
- **THEN** the screen shows 0 s

### Requirement: Marking phase changes
Each phase change SHALL show a banner for 1 s that does not block touches. Phones that support vibration SHALL also vibrate briefly.

#### Scenario: Phone without vibration
- **WHEN** Battle starts on a phone that does not support vibration
- **THEN** the banner is shown and play continues normally

### Requirement: Balls in the air
Every ball flying toward the territory on the main board SHALL be shown moving to its target, which SHALL be marked, and SHALL arrive when it lands in the match.

#### Scenario: Ball halfway
- **WHEN** 1 s has passed since a ball was fired
- **THEN** the ball is shown halfway along its path

#### Scenario: Switching to a board under fire
- **WHEN** the player selects an opponent who already has balls flying toward them
- **THEN** those balls are shown at their current positions

### Requirement: Cannon status
During Battle the screen SHALL show how many of the player's cannons are ready and how many can fire in total. During Arm it SHALL show how many cannons are left to place.

#### Scenario: One ball in the air
- **WHEN** the player has 2 cannons able to fire and has just fired one
- **THEN** the screen shows 1 of 2 ready

### Requirement: Result screen
When the match ends, the screen SHALL show who won or drew, and each player's score, walls destroyed and the round they went out in, if any.

#### Scenario: Draw
- **WHEN** the match ends in a draw between 2 players
- **THEN** the result names both of them

#### Scenario: Player wins
- **WHEN** the player is the winner
- **THEN** the result says they won and lists every player's numbers
