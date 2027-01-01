# Spec Delta

## MODIFIED Requirements

### Requirement: Rubble lifetime
Rubble SHALL block building during the Rebuild that follows only when Build on rubble is off. Rubble that is not built on SHALL clear when that Rebuild closes, before Check. Rubble left by an eliminated player SHALL NOT clear.

#### Scenario: Rubble during Rebuild
- **WHEN** a wall tile is destroyed in Battle
- **THEN** a piece can cover that tile in the next Rebuild if Build on rubble is on, and no piece can if it is off

#### Scenario: Rubble has cleared
- **WHEN** the next round starts after a Rebuild in which nothing was built on the rubble
- **THEN** the tile is open land and, if enclosed, can hold a cannon
