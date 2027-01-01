# practice-match Specification

## Purpose

Lets one person play a complete match on one phone against computer opponents, so that the rules and controls can be tried before phones are connected.

## Requirements

### Requirement: Starting a practice match
The start screen SHALL let the player choose 1, 2 or 3 opponents and a level of Easy, Normal or Hard, and SHALL start with 1 opponent on Normal selected. Starting SHALL begin a new match with a new random seed.

#### Scenario: Default match
- **WHEN** the player opens the app for the first time and taps Start
- **THEN** a match with 2 players begins in Claim against a Normal opponent

#### Scenario: Four players
- **WHEN** the player chooses 3 opponents and taps Start
- **THEN** a match with 4 players begins

### Requirement: Opponents follow the rules
Opponents SHALL act only through the same moves as the player, and every move SHALL be judged by the same rules and timers. They SHALL NOT use information that a player could not see, such as upcoming pieces.

#### Scenario: Opponent move is not allowed
- **WHEN** an opponent makes a move that the rules reject
- **THEN** nothing changes, and the opponent tries a different move later

### Requirement: Opponent firing
During Battle, each opponent SHALL fire at a random wall tile of a random active rival, at least 3 s apart on Easy, 1.5 s on Normal and 0.5 s on Hard, when a cannon is ready. The chance of aiming at the chosen tile SHALL be 50% on Easy, 75% on Normal and 95% on Hard. Otherwise the shot SHALL go to a tile next to it.

#### Scenario: Pace on Normal
- **WHEN** a Normal opponent with several ready cannons has just fired
- **THEN** its next shot comes at least 1.5 s later

#### Scenario: Several rivals
- **WHEN** an opponent has 2 or more active rivals
- **THEN** over a match it fires at each of them, not only at the player

### Requirement: Opponent building
During Rebuild, each opponent SHALL place pieces to enclose one of its castles, at least 3.5 s apart on Easy, 2.5 s on Normal and 1.5 s on Hard. It SHALL route around cannons and castles. It SHALL be able to build on rubble when Build on rubble is on, and SHALL route around it when it is off.

#### Scenario: Wall with holes
- **WHEN** an opponent's wall has 3 holes filled with rubble and there is open land around it
- **THEN** a Hard opponent encloses a castle again before Rebuild closes, with Build on rubble on or off

#### Scenario: Opponent patches a hole
- **WHEN** Build on rubble is on, an opponent's wall has 1 hole filled with rubble, and its current piece is `#`
- **THEN** it places the piece on that hole

#### Scenario: Castle already enclosed
- **WHEN** an opponent already has an enclosed castle during Rebuild
- **THEN** it keeps building, but never on its own enclosed land, so its cannons still have room

### Requirement: Opponent setup
Each opponent SHALL claim a castle during Claim and SHALL place its cannons during Arm wherever they fit.

#### Scenario: First round
- **WHEN** round 1 reaches Battle
- **THEN** every opponent has a home castle and 2 cannons able to fire

### Requirement: Pausing
Match time SHALL stop while the page is hidden or the player has paused. When the player taps Resume, play SHALL continue from the same moment after a 3 s countdown.

#### Scenario: Phone is locked during Battle
- **WHEN** the phone is locked with balls in the air and unlocked a minute later
- **THEN** the match shows as paused with the same time left and the same balls in the air

#### Scenario: Resume
- **WHEN** the player taps Resume
- **THEN** a 3 s countdown runs, and then match time and opponents continue

### Requirement: Watching after elimination
When the player is eliminated while 2 or more opponents remain, the match SHALL continue and the player SHALL be able to watch or leave.

#### Scenario: Eliminated in a match of four
- **WHEN** the player is eliminated in round 2 and 3 opponents remain
- **THEN** the screen says the player is out, the match goes on, and Leave is available

### Requirement: Leaving and replaying
The player SHALL be able to leave a match at any time after confirming. After a match ends, Rematch SHALL start a new match with the same choices and a new seed.

#### Scenario: Leave by accident
- **WHEN** the player taps Leave during a match and then cancels
- **THEN** the match continues

#### Scenario: Rematch
- **WHEN** the player taps Rematch on the result screen
- **THEN** a new match begins in Claim with the same number of opponents and the same level
