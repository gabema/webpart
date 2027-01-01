# playtest-tools Specification

## Purpose

Gives testers adjustable timers and per-round numbers, so that decisions about timers and rules rest on what happened in real matches.

## Requirements

### Requirement: Adjustable timers
The start screen SHALL have a playtest section for setting Arm from 5 to 30 s, Battle from 5 to 30 s, Rebuild from 10 to 60 s, and ball flight time from 1 to 4 s in steps of 0.5 s. Other values SHALL move in steps of 1 s. The defaults SHALL be the values in the rules.

#### Scenario: Longer Rebuild
- **WHEN** the player sets Rebuild to 35 s and starts a match
- **THEN** every Rebuild in that match lasts 35 s

#### Scenario: Back to defaults
- **WHEN** the player taps Reset
- **THEN** Arm is 10 s, Battle 15 s, Rebuild 25 s and flight time 2 s

### Requirement: Remembered choices
The number of opponents, level and timers SHALL be remembered on the device for the next visit. If they cannot be read, the defaults SHALL be used.

#### Scenario: Page is reopened
- **WHEN** the player starts a match with Rebuild at 35 s and later reopens the page
- **THEN** the start screen shows 35 s

#### Scenario: Saved choices are damaged
- **WHEN** the saved choices are missing, unreadable or out of range
- **THEN** the start screen shows the defaults

### Requirement: Round summary
The result screen SHALL list, for each round and player: walls lost in Battle, pieces placed in Rebuild, and how the player's Rebuild went. That SHALL be one of: never open, the seconds left when a castle was enclosed again, or out.

#### Scenario: Castle enclosed again
- **WHEN** a player starts Rebuild with no enclosed castle and encloses one with 6 s left
- **THEN** that round shows 6 s left for them

#### Scenario: Castle never opened
- **WHEN** a player has an enclosed castle when Rebuild starts
- **THEN** that round shows that they were never open

#### Scenario: Too late
- **WHEN** a player does not enclose a castle before Rebuild closes
- **THEN** that round shows that they went out

### Requirement: Copying the summary
The result screen SHALL let the player copy the round summary as text, together with the timers, level, number of opponents and seed.

#### Scenario: Copy
- **WHEN** the player taps Copy
- **THEN** the text is on the clipboard and the screen confirms it

#### Scenario: Clipboard is not available
- **WHEN** the browser does not allow copying
- **THEN** the text is shown selected so that the player can copy it by hand
