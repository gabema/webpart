# Spec Delta

## Purpose

Plays one match on two phones that stay in step, and keeps it fair and recoverable when a phone is locked, switched away or cut off.

## ADDED Requirements

### Requirement: One match on two phones
Both phones SHALL show the same match under the same rules as a practice match, each from its own player's side. The host's phone SHALL judge every move from both players.

#### Scenario: Whole match
- **WHEN** two players play until the match ends
- **THEN** both phones show the same scores, walls and result

#### Scenario: Move for the other player
- **WHEN** the guest's phone sends a move in the host's name
- **THEN** it is not applied to the host's land

### Requirement: Guest's moves show at once
The guest's phone SHALL show the guest's own claim, cannon, shot or wall piece at once, before the host confirms it. If the host rejects the move, the phone SHALL undo it and say that it did not count.

#### Scenario: Two quick pieces
- **WHEN** the guest places two wall pieces before the host has confirmed the first
- **THEN** both show at once, and both stay once confirmed

#### Scenario: Piece arrives too late
- **WHEN** the guest places a piece that reaches the host after Rebuild has closed
- **THEN** the piece disappears and the guest sees Too late for that

#### Scenario: Cannon already used
- **WHEN** the guest has one ready cannon and taps twice before the host confirms
- **THEN** one shot is fired and the second tap says that no cannon is ready

### Requirement: Matching time
When the best measured round trip between the phones is under 200 ms, their countdowns SHALL be at most 100 ms apart. Time SHALL never appear to run backward on the guest's phone.

#### Scenario: Phone clocks differ
- **WHEN** the two phones' own clocks are 5 minutes apart
- **THEN** their countdowns still match

#### Scenario: Estimate is corrected
- **WHEN** a new measurement shows that the guest's time is 80 ms ahead
- **THEN** the guest's countdown waits instead of jumping back

### Requirement: Judging by arrival
A guest's move SHALL be judged by when it reaches the host, including the 250 ms allowance at the end of a phase. Balls SHALL land at the time the host set.

#### Scenario: Last-moment piece
- **WHEN** the guest places a piece at 0 s left and it reaches the host 150 ms after the displayed end
- **THEN** it counts

### Requirement: Pausing together
Either player SHALL be able to pause, and either SHALL be able to resume. Match time SHALL stop on both phones, moves SHALL be ignored, and play SHALL continue after a 3 s countdown on both. A pause made this way SHALL have no time limit while both phones are connected.

#### Scenario: Guest pauses
- **WHEN** the guest taps Pause during Battle with a ball in the air
- **THEN** both phones show the match as paused with the guest's name, and the ball stops

#### Scenario: Move sent during a pause
- **WHEN** a guest's move reaches the host after the host has paused
- **THEN** it does not count and the guest's phone undoes it

### Requirement: Absent phone
The match SHALL pause on both phones when either phone hides the page, is turned sideways, or has not been heard from for 3 s. The other phone SHALL say whom it is waiting for. When both are back, play SHALL resume by itself after the 3 s countdown, unless a player had paused it.

#### Scenario: Guest's phone is locked
- **WHEN** the guest's phone is locked for 10 s and the connection recovers by itself
- **THEN** the match continues from the same moment after the countdown, with no scan

#### Scenario: Wi-Fi drops
- **WHEN** the connection goes silent for 3 s without warning
- **THEN** each phone pauses and says that it is waiting for the other player

#### Scenario: Gone again during the countdown
- **WHEN** a phone is locked during the 3 s countdown
- **THEN** the match stays paused at the same moment

### Requirement: Limit on waiting
A phone that is hidden or silent SHALL have 60 s from the start of the pause to return, and the waiting phone SHALL show the seconds left. After that, a missing guest SHALL be eliminated, and a missing host SHALL end the match with no winner. Being sideways SHALL NOT count toward the limit.

#### Scenario: Guest does not return
- **WHEN** the guest has been gone for 60 s
- **THEN** the guest is eliminated and the host wins

#### Scenario: Host does not return
- **WHEN** the host has been gone for 60 s
- **THEN** the guest's phone says that the match ended with no winner because the host left

#### Scenario: Returning too late
- **WHEN** a phone returns after the limit
- **THEN** it shows that the match has ended

### Requirement: Scanning again
While a phone is missing, both SHALL offer to pair again with the same two scans. The guest SHALL get their own seat back, even if their page was reloaded, and the match SHALL continue from where it paused.

#### Scenario: Guest pairs again
- **WHEN** the guest scans again and connects 50 s into the pause
- **THEN** both phones show the same match as before the pause, and it resumes after the countdown

#### Scenario: Guest's page was reloaded
- **WHEN** the guest's page reloads during a match and the guest joins again within the limit
- **THEN** they have the same land, cannons and score, and the result lists every round

#### Scenario: Someone else scans
- **WHEN** a third phone scans the host's code during a pause
- **THEN** it is told that the match is full, and the guest's seat stays free

### Requirement: Leaving a two-player match
Leaving SHALL ask for confirmation and say what it means for the other player. A guest who leaves SHALL be eliminated at once. A host who leaves SHALL end the match with no winner.

#### Scenario: Guest leaves
- **WHEN** the guest confirms leaving
- **THEN** the host wins at once and is told that the guest left

#### Scenario: Host leaves
- **WHEN** the host confirms leaving
- **THEN** the guest sees at once that the match ended with no winner

### Requirement: Rematch on two phones
After a match, the host SHALL be able to start a rematch over the same connection with the same timers and a new seed. The guest's phone SHALL say that it is waiting for the host.

#### Scenario: Host starts a rematch
- **WHEN** the host taps Rematch while the guest is still connected
- **THEN** both phones begin a new match in Claim, with no scan

#### Scenario: Guest has gone
- **WHEN** the guest left or lost the connection on the result screen
- **THEN** the host is told, and is offered pairing instead of Rematch

### Requirement: Screen stays on
The phone SHALL keep its screen on while pairing and during a match, where the browser allows it.

#### Scenario: Browser cannot keep the screen on
- **WHEN** the browser does not allow it
- **THEN** pairing and the match work as usual

### Requirement: Damaged messages
A message from the other phone that is not valid SHALL be ignored and SHALL NOT change the match or stop it.

#### Scenario: Nonsense move
- **WHEN** the host receives a move with a missing or impossible position
- **THEN** the match is unchanged and continues
