# Tasks

Every scenario in the specs needs a test with the scenario's name, written in the group that builds the behavior. Scenarios that depend on a real browser are checked in group 8 instead and are listed there.

## 1. Project setup

- [x] 1.1 Limit Vitest to `tests/`, and verify that a failing test placed under `.claude/worktrees/` is not run
- [x] 1.2 Add Vite, `index.html`, and `dev` and `build` scripts, with browser types for the app but not the engine, and verify that `npm run build` and `npm run typecheck` succeed and the page opens
- [x] 1.3 Write ADR 0010 on Canvas for boards and plain HTML for the rest, and verify it is listed in `docs/adr/README.md`

## 2. Session

- [x] 2.1 Add the transport interface and its in-memory version, and verify tests show that messages arrive in order and share no objects
- [x] 2.2 Add the host session with match time, moves and updates to every player, and verify a full match runs in a test with a fake clock
- [x] 2.3 Add pause and resume with the 3 s countdown and the 1 s limit on late frames, and verify tests pass for the Pausing scenarios

## 3. Opponents

- [x] 3.1 Add claiming and cannon placement, and verify tests pass for the Opponent setup and Opponents follow the rules scenarios
- [x] 3.2 Add firing at three levels, and verify tests pass for the Opponent firing scenarios and that measured accuracy is close to each level's value
- [x] 3.3 Add the search for the cheapest closed wall, and verify on random territories that every wall it returns encloses the castle and uses no blocked tile
- [x] 3.4 Add building, and verify tests pass for the Opponent building scenarios

## 4. Touch logic

- [x] 4.1 Add claiming, cannon snapping and removal, and verify tests pass for the Claiming, Placing a cannon and Removing a cannon by touch scenarios
- [x] 4.2 Add aim assist and opponent choice, and verify tests pass for the Aim assist, Firing by touch and Choosing an opponent scenarios
- [x] 4.3 Add dragging, rotating, fit checks and placing, and verify tests pass for the Dragging, Rotating, Showing whether a piece fits and Placing a piece scenarios

## 5. Display

- [x] 5.1 Add the layout calculation, and verify tests pass for the Fitting the screen and Button size scenarios at 360 by 640, 375 by 553 and 430 by 932 px
- [x] 5.2 Draw boards with tiles, enclosed land, cannons, balls and the hovering piece, and verify tests pass for the Balls in the air scenarios and screenshots show the Telling tiles apart scenarios, including in grayscale
- [x] 5.3 Add the match screen with phase, time, small boards, cannon status and banners, and verify tests pass for the Main board per phase, Small boards, Phase and time, Marking phase changes and Cannon status scenarios
- [x] 5.4 Connect touches to the board and buttons, block page gestures as in No accidental page gestures, and verify a full round can be played in the browser

## 6. Start and result screens

- [x] 6.1 Add the start screen with opponents, level, timers and remembered choices, and verify tests pass for the Starting a practice match, Adjustable timers and Remembered choices scenarios
- [x] 6.2 Add the round summary from events, and verify tests pass for the Round summary scenarios
- [x] 6.3 Add the result screen with Rematch and Copy, and verify tests pass for the Result screen, Rematch and Copying the summary scenarios
- [x] 6.4 Add Leave with confirmation, watching after elimination and the sideways pause, and verify tests pass for the Leaving, Watching after elimination and Sideways phone scenarios

## 7. Architecture docs

- [x] 7.1 Update the C4 component diagram with the session, transport, renderer, input and opponents as built, and verify it renders

## 8. Whole-app checks

- [x] 8.1 Play complete matches with 1 and 3 opponents in a phone-sized browser, and verify there are no console errors and that every phase and screen works by touch
- [x] 8.2 Check in the browser: Phone is locked during Battle (by hiding the page), Two fingers, Fast double tap, Drag downward, Reaching the bottom row, and Phone without vibration. Record each result
- [x] 8.3 Compare scenario names in the specs with test names, and verify that the only ones missing are checked in 8.2 or by the screenshots in 5.2, and that all tests, the type check and the build pass
- [x] 8.4 Add a short guide to `docs/playtesting.md` for opening the game on a phone and what to look for, and verify its commands work as written

Results of 8.2, using scripted touches in a desktop browser at 360 by 640 px:

- Phone is locked during Battle: paused with the time unchanged, then resumed after the countdown. Checked in Rebuild by simulating a hidden page. A test covers Battle.
- Two fingers: two touches fired two shots, and the status went from 2 to 0 ready.
- Fast double tap, Drag downward: the match screen turns off browser gestures (`touch-action: none`) and cancels touch scrolling. Real gestures still need a phone.
- Reaching the bottom row: the piece reached it with the finger over the buttons.
- Phone without vibration: covered by a test. The match also ran without errors.
- Screen without color: walls, rubble and pieces stay distinct in a grayscale screenshot. Enclosed land is marked with dots.

## Workflow follow-up

- Play on a real iPhone and a real Android phone, following `docs/playtesting.md`. This needs the user's phones.
- Decide from the results whether Rebuild time or the rubble rule should change, as its own change.
