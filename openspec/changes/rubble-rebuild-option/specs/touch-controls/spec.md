# Spec Delta

## MODIFIED Requirements

### Requirement: Showing whether a piece fits
The hovering piece SHALL show whether it can be placed where it is, using a sign other than color as well as color. Tiles that are blocked SHALL be marked.

#### Scenario: Partly over rubble
- **WHEN** Build on rubble is off and 1 tile of the hovering piece is over rubble
- **THEN** the piece shows that it does not fit and that tile is marked

#### Scenario: Over rubble that can be built on
- **WHEN** Build on rubble is on and 1 tile of the hovering piece is over rubble, with the rest over open land
- **THEN** the piece shows that it fits and no tile is marked
