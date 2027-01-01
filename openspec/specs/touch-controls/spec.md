# touch-controls Specification

## Purpose

Defines how touches on a small screen become moves, so that players can act quickly and precisely even though tiles are smaller than a fingertip.

## Requirements

### Requirement: Button size
Every button and small board that responds to touch SHALL be at least 44 by 44 px.

#### Scenario: Buttons at the smallest size
- **WHEN** a 4-player match is shown at 360 by 640 px
- **THEN** every button and small board is at least 44 by 44 px and none overlap

### Requirement: Claiming by touch
During Claim, a tap on the main board SHALL choose the castle nearest to it and show where its starting wall will stand.

#### Scenario: Tap near a castle
- **WHEN** the player taps 2 tiles away from the second castle
- **THEN** the second castle is chosen and its wall is previewed

### Requirement: Placing a cannon by touch
During Arm, a tap SHALL place a cannon at the valid 2 by 2 spot that includes the tapped tile. If several do, it SHALL use the one whose center is nearest to the touch.

#### Scenario: Several spots fit
- **WHEN** the player taps the lower right part of a tile surrounded by free enclosed land
- **THEN** the cannon covers that tile and the tiles to its right and below

#### Scenario: Only one spot fits
- **WHEN** only 1 valid spot includes the tapped tile
- **THEN** the cannon is placed there, whichever part of the tile was tapped

#### Scenario: No spot fits
- **WHEN** no valid spot includes the tapped tile
- **THEN** no cannon is placed and the player sees that it does not fit

### Requirement: Removing a cannon by touch
During Arm, a tap on a cannon placed in the same phase SHALL remove it. A tap on an older cannon SHALL do nothing except show that it cannot be moved.

#### Scenario: Tap a new cannon
- **WHEN** the player taps a cannon they placed a moment ago
- **THEN** it is removed and can be placed again

### Requirement: Firing by touch
During Battle, a touch on the main board SHALL fire as soon as the finger comes down. Several fingers SHALL be able to fire independently.

#### Scenario: Two fingers
- **WHEN** 2 cannons are ready and the player touches 2 walls at the same time
- **THEN** 2 shots are fired, one at each wall

#### Scenario: No cannon is ready
- **WHEN** the player touches a wall while all their balls are in the air
- **THEN** nothing is fired and the cannon status shows that none are ready

### Requirement: Aim assist
A shot SHALL go to the touched tile if it is a wall. Otherwise it SHALL go to the wall tile whose center is nearest to the touch, among the 8 tiles around the touched one. If none of those is a wall, it SHALL go to the touched tile.

#### Scenario: Just beside a wall
- **WHEN** the player touches open land 1 tile away from a wall
- **THEN** the shot is aimed at that wall tile

#### Scenario: Far from any wall
- **WHEN** the player touches open land with no wall within 1 tile
- **THEN** the shot is aimed at the touched tile

### Requirement: Choosing an opponent
During Battle, a tap on an active opponent's small board SHALL show them on the main board. If the opponent being shown is eliminated, the next active opponent SHALL be shown instead.

#### Scenario: Switch target
- **WHEN** the player taps another active opponent's small board
- **THEN** that opponent's territory is on the main board and the next touch fires at it

#### Scenario: Opponent shown is eliminated
- **WHEN** the opponent on the main board is eliminated during Battle while others remain
- **THEN** another active opponent is shown

#### Scenario: Next Battle
- **WHEN** a new Battle starts and the opponent chosen last is still active
- **THEN** that opponent is shown first

### Requirement: Dragging a piece
During Rebuild the current piece SHALL hover over the board. Dragging anywhere on the board SHALL move it so that its lowest tiles are 2 tiles above the finger, kept inside the grid. Lifting the finger SHALL leave it hovering and SHALL NOT place it.

#### Scenario: Finger lifted
- **WHEN** the player drags the piece and lifts their finger
- **THEN** the piece stays where it was and nothing is built

#### Scenario: Reaching the bottom row
- **WHEN** the player drags 2 tiles below the bottom of the board
- **THEN** the piece reaches the bottom row, even though the finger is over the controls

#### Scenario: Dragging past the side
- **WHEN** the player drags beyond the side of the board
- **THEN** the piece stops at the edge with all of its tiles in the grid

### Requirement: Rotating a piece
Rotate SHALL turn the hovering piece a quarter turn clockwise about its center, moving it as little as needed to stay in the grid. It SHALL also work while another finger is dragging.

#### Scenario: Rotate at the edge
- **WHEN** a vertical `####` piece in the last column is rotated
- **THEN** it becomes horizontal and shifts left until all 4 tiles are in the grid

### Requirement: Showing whether a piece fits
The hovering piece SHALL show whether it can be placed where it is, using a sign other than color as well as color. Tiles that are blocked SHALL be marked.

#### Scenario: Partly over rubble
- **WHEN** Build on rubble is off and 1 tile of the hovering piece is over rubble
- **THEN** the piece shows that it does not fit and that tile is marked

#### Scenario: Over rubble that can be built on
- **WHEN** Build on rubble is on and 1 tile of the hovering piece is over rubble, with the rest over open land
- **THEN** the piece shows that it fits and no tile is marked

### Requirement: Placing a piece
Place SHALL build the hovering piece where it is. The next piece SHALL then hover unrotated as close as possible to the same position. If the piece does not fit, nothing SHALL be built.

#### Scenario: Valid place
- **WHEN** the player taps Place on a piece that fits
- **THEN** its tiles become walls and the next piece hovers near the same position

#### Scenario: Piece does not fit
- **WHEN** the player taps Place on a piece that does not fit
- **THEN** nothing is built and the piece stays where it is

#### Scenario: Double tap
- **WHEN** the player taps Place twice quickly
- **THEN** the second tap applies only to the next piece, and only builds it if it fits

### Requirement: No accidental page gestures
Touches during a match SHALL NOT scroll, zoom or refresh the page, select text, or open a menu.

#### Scenario: Fast double tap
- **WHEN** the player taps the same wall twice quickly
- **THEN** the page does not zoom

#### Scenario: Drag downward
- **WHEN** the player drags a piece down from the top of the board
- **THEN** the page does not scroll or refresh
