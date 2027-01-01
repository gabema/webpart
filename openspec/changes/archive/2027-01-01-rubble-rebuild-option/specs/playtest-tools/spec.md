# Spec Delta

## ADDED Requirements

### Requirement: Build on rubble option
The start screen SHALL have a Build on rubble option that is on by default. It SHALL apply to every Rebuild of a match started with it, in practice and on two phones, and SHALL NOT change during a match.

#### Scenario: First visit
- **WHEN** the player opens the app for the first time and taps Start
- **THEN** pieces can cover rubble in that match

#### Scenario: Option is turned off
- **WHEN** the player turns Build on rubble off and starts a match
- **THEN** rubble blocks building in every Rebuild of that match, and of its rematches

#### Scenario: Reset turns it on
- **WHEN** Build on rubble is off and the player taps Reset
- **THEN** it is on and the timers are back to their defaults

### Requirement: Build on rubble on two phones
A two-phone match SHALL use the host's choice of Build on rubble. The lobby SHALL show that choice on both phones.

#### Scenario: Players chose differently
- **WHEN** the host has the option off, the guest has it on, and they connect and start
- **THEN** both lobbies showed it as off, and rubble blocks building for both players

### Requirement: Build on rubble in the summary
The copied summary SHALL state whether Build on rubble was on or off.

#### Scenario: Comparing matches
- **WHEN** the player copies the summary of a match played with the option off
- **THEN** the text says that Build on rubble was off

## MODIFIED Requirements

### Requirement: Remembered choices
The number of opponents, level, timers and Build on rubble SHALL be remembered on the device for the next visit. If they cannot be read, the defaults SHALL be used.

#### Scenario: Page is reopened
- **WHEN** the player starts a match with Rebuild at 35 s and later reopens the page
- **THEN** the start screen shows 35 s

#### Scenario: Option is remembered
- **WHEN** the player starts a match with Build on rubble off and later reopens the page
- **THEN** the option is still off

#### Scenario: Saved choices are damaged
- **WHEN** the saved choices are missing, unreadable or out of range
- **THEN** the start screen shows the defaults

#### Scenario: Choices saved before the option existed
- **WHEN** the saved choices are valid but say nothing about Build on rubble
- **THEN** the option is on and the saved opponents, level and timers are kept
