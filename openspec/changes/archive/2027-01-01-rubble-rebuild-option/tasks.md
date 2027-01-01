# Tasks

Every scenario in the specs needs a test with the scenario's name.

## 1. Rules engine

- [x] 1.1 Before changing anything, run at least 100 practice matches between computer opponents per level, and record below how often a Rebuild ends with a player out and how many rounds matches last
- [x] 1.2 Add the match setting, on by default, and use it in the check for free tiles. Verify tests pass for Piece placement, Pieces that do not fit and Rubble lifetime, with the option on and off
- [x] 1.3 Verify that tests pass for Opponent building and Showing whether a piece fits, with the option on and off
- [x] 1.4 Repeat the measurement from 1.1 with the option on, and record the comparison below

## 2. Choosing the option

- [x] 2.1 Add the option to the saved choices, and verify tests pass for Remembered choices, including choices saved before the option existed
- [x] 2.2 Add the switch to the start screen under "Game options", and verify tests pass for Build on rubble option
- [x] 2.3 Accept the setting in two-phone messages and state it in the lobby and the copied summary. Verify tests pass for Build on rubble on two phones and Build on rubble in the summary, and that a match state without the setting is refused

## 3. Checks

- [x] 3.1 In the browser at 360 by 640 px, patch a hole with the option on, be blocked with it off, reopen the page, and play one two-phone match on the development page with the option off on the host only. Verify there are no console errors, and record the results below
- [x] 3.2 Update the questions about rubble in `docs/playtesting.md` to compare the option on and off, and verify that its wording matches the screen
- [x] 3.3 Verify that every spec scenario has a passing test, that all tests, the type check, the build and `openspec validate rubble-rebuild-option --strict` pass, and that the C4 diagrams need no change because no element or connection changes

## Results

### Balance, 2027-01-01

200 matches per level between 2 computer players, with the default timers and the same seeds each time. "Out" is the share of players with no enclosed castle during Rebuild who then went out.

| Level | Rubble blocks (before) | Build on rubble on | Rounds, mean and median, before | Rounds, on |
| --- | --- | --- | --- | --- |
| Easy | 18.9% out | 8.4% out | 3.4, 2 | 5.9, 8 |
| Normal | 40.7% out | 11.3% out | 1.6, 1 | 4.5, 4 |
| Hard | 11.4% out | 10.8% out | 4.5, 3 | 4.3, 3 |

- With the option off, the numbers are the same as before the change.
- With the option on, more matches reach the round 8 limit with both players still in: 94 of 200 on Easy, 53 on Normal and 42 on Hard. Before, it was 30, 2 and 40.
- Computer players never hesitate, so these numbers are only a rough guide for people.

### Browser, 2027-01-01

Two copies of the game at 360 by 640 px on the development page, with scripted taps.

- On: pieces over rubble showed as fitting, and Place built on it, on both phones.
- Off on the host only: both lobbies said off, pieces over rubble were marked as blocked, and Place was refused on both phones. The copied summary said off.
- After reopening the page, the option was still off on the phone where it was turned off. Timers saved before the option existed were kept.
- The only console errors were refused vibrations, because browsers don't count scripted taps as touches.

## Workflow follow-up

- Ask Gabe before publishing the new version, and whether the real-device tests of `add-two-player-wifi` should finish first.
- Decide on the default Rebuild time after playtests with the option on.
