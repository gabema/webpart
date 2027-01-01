# Spec Delta

## MODIFIED Requirements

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
