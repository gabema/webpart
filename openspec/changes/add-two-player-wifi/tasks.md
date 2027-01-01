# Tasks

Every scenario in the specs needs a test with the scenario's name, written in the group that builds the behavior. Scenarios that need a real browser or two devices are listed in groups 7 and 8.

## 1. Decisions and setup

- [x] 1.1 Write ADR 0011 on sending full state, mark the parts of ADR 0006 it replaces, and verify both are listed correctly in `docs/adr/README.md`
- [x] 1.2 Add `jsqr` and `qrcode-generator`, write ADR 0012 on bundling them, and verify that `npm run build` and `npm run typecheck` succeed and the new page size is recorded in the ADR

## 2. Screens that work with any match

- [x] 2.1 Move the match and result screens to a shared match interface without the fixed player ID, and verify that all existing tests pass and a practice match plays as before in the browser

## 3. Two-player session

- [x] 3.1 Add the message types, with a check that ignores anything not valid, and verify tests pass for Damaged messages, including randomly damaged messages
- [x] 3.2 Extend the host session with numbered moves, judging by arrival and seats, and verify tests pass for One match on two phones and Judging by arrival
- [x] 3.3 Add the guest session with early display of moves, and verify tests pass for Guest's moves show at once, and that in random matches with random delays both sides end in the same state
- [x] 3.4 Add match time on the guest, and verify tests pass for Matching time with uneven delays up to a 200 ms round trip

## 4. Pausing, dropouts and leaving

- [x] 4.1 Add pause reasons, heartbeats and automatic resume, and verify tests pass for Pausing together and Absent phone
- [x] 4.2 Add the 60 s limit, and verify tests pass for Limit on waiting
- [x] 4.3 Add seat reclaiming on a new connection, and verify tests pass for Scanning again
- [x] 4.4 Add leaving and rematch, and verify tests pass for Leaving a two-player match and Rematch on two phones

## 5. Pairing

- [x] 5.1 Write the packing code in TypeScript with the spike's checks as tests, and verify that damaged, unrelated and old codes are refused as in Wrong codes
- [x] 5.2 Add drawing and reading QR codes, and verify in a test that every drawn code is read back correctly
- [x] 5.3 Add the WebRTC transport and the pairing steps as a state machine, and verify tests pass for Pairing with two scans, Phones that cannot connect, Same version and Camera access, with the browser parts replaced by stand-ins

## 6. Screens

- [x] 6.1 Add Host, Join and the name to the start screen, and verify tests pass for Hosting or joining and Player names
- [x] 6.2 Add the pairing screens and lobby, and verify tests pass for Making the second scan clear and Lobby, and that everything fits without scrolling at 360 by 640 px
- [x] 6.3 Add waiting, scan again, match full, leaving and no-winner messages to the match and result screens, and keep the screen on, and verify tests pass for Screen stays on
- [x] 6.4 Add the two-phone details to the copied summary, and verify tests pass for Copying the summary

## 7. Check in the browser

- [x] 7.1 Add the development-only page with two copies of the game, and verify that it is missing from the build
- [x] 7.2 On that page, pair by scanning, play a full match, pause, cut the connection, scan again, reload the guest, leave and rematch. Verify there are no console errors, and record the results below
- [x] 7.3 Update the C4 container and component diagrams, and verify that they render

## 8. Real devices

- [x] 8.1 Add the publishing script, update the spike's publishing command, and verify with a dry run that only `play/` would change
- [x] 8.2 After Gabe agrees to publish, publish the game, and verify that it opens at the new address, also in a browser that opened the spike before, and that the spike's page still works
- [x] 8.3 Add a two-phone section to `docs/playtesting.md` covering the steps below, and verify its commands and addresses
- [ ] 8.4 With Gabe, pair the Android phone and the Mac 5 times, with each as host at least twice. Record every try below. If 2 or more fail, stop and decide with Gabe before going on
- [ ] 8.5 With Gabe, play a full match, lock the Android phone for 10 s, switch apps for 10 s, and time scanning again 3 times. Record the results below. If any scan again takes over 50 s, ask Gabe about the 60 s limit
- [ ] 8.6 With Gabe, pair and play one round with the router's internet cable unplugged, and verify the No internet scenario
- [ ] 8.7 Verify that every spec scenario has a passing test or a recorded result, that all tests, the type check, the build and `openspec validate add-two-player-wifi --strict` pass, and that ADRs 0002 and 0003 list the new evidence with their status unchanged

## Results

### Browser, 2027-01-01

Two copies of the game at 360 by 640 px on the development page, on one Mac. The QR scanning and the WebRTC connection were real. The camera picture, the lock and the Wi-Fi cut were simulated, and taps came from a script.

- Pairing: connected by itself about 0.4 s after the guest tapped Join. The names and the host's timers showed on both.
- Playing: both boards and timers agreed in every comparison. A match with short timers (one round) ran to its result on both, with the same scores.
- Pausing: a 4 s lock paused both phones, and play resumed by itself after the countdown. Pausing by hand named who paused.
- Cut connection: both showed the 60 s limit. Scanning again on both resumed the match.
- Reloaded guest: joining again returned it to the same match, with the same scores.
- Leaving and rematch: a rematch started on both. Leaving gave the other phone the win and offered to pair again.
- Blocked connection: the host said so after 15 s.
- Practice: a one-round match played to its result.
- All pairing screens fitted without scrolling.
- The only console errors were refused vibrations, because browsers don't count scripted taps as touches.

### Published, 2027-01-01

Version `0c67e48`, at `https://gabema.github.io/webpart/play/`. Checked in Chrome on the Mac with a new profile: the game opened and a practice match started while the spike's service worker was active, and the spike's page still worked. The published script matched the build.

### Real devices

Not tested yet.

## Workflow follow-up

- Test with a real iPhone and between two phones when one can be borrowed.
- Decide on ADRs 0002 and 0003 once their conditions are met.
- Next changes: opening without internet, then 3 and 4 phones.
