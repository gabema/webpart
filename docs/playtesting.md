# Playtesting

How to play the single-phone prototype and what to look for.

## Open it on a phone

The phone and this computer must be on the same Wi-Fi.

1. On the computer, run:

   ```bash
   npm run dev:phone
   ```

2. On the phone, open the address shown next to **Network**, such as `http://192.168.1.20:5173`.

While this runs, anyone on the same network can open the page. Press Ctrl+C to stop it.

To play on the computer instead, run `npm run dev`.

## Play on two phones

Pairing uses the camera, which browsers only allow on secure pages. So two phones use the published game, not the address above:

**https://gabema.github.io/webpart/play/**

To publish the current version, commit everything, then run:

```bash
npm run publish:game
```

Add `-- --dry-run` to see what would change without publishing. GitHub takes a minute or two to show the new version. Both phones need the same one, so reload both.

1. Put both phones on the same Wi-Fi, not a guest network. A computer with a camera can stand in for one of them.
2. One player taps **Host** and the other **Join**. Allow the camera.
3. The guest points their phone at the host's code.
4. The guest's phone shows a new code. The host points their phone at it.
5. The host taps **Start**.

If it does not connect, tap **Try again** on the host and **Start over** on the guest, and write down that the try failed.

What to try:

- [ ] Pair 5 times, with each device as host at least twice. Count the failures.
- [ ] Play a full match. Do both phones always show the same thing?
- [ ] Lock one phone for 10 s, then unlock it. Does play resume by itself?
- [ ] Switch to another app for 10 s and come back.
- [ ] Turn one phone's Wi-Fi off and on, then tap **Scan again** on both. Time it from the pause until play resumes. The limit is 60 s. Do this 3 times.
- [ ] Unplug the router's internet cable after both phones have opened the game. Do pairing and a round still work?

**Copy summary** on each phone includes the connection's round trips.

To try both sides on one computer without cameras, run `npm run dev` and open `http://localhost:5173/dev/two-phones.html`.

## Check the controls

Try these on both an iPhone and an Android phone. Automated tests cannot judge them.

- [ ] Fire quickly with two fingers. Do both shots go where you meant?
- [ ] Tap the same wall fast. Does the page ever zoom, scroll or select text?
- [ ] Drag a piece to every edge. Can you always see it above your finger?
- [ ] Drag to the bottom row, over the buttons. Does the piece get there?
- [ ] Rotate with one hand while dragging with the other.
- [ ] Lock the phone in Battle and unlock it. Is the match paused where you left it?

## Check the balance

Play a few matches on Normal with 1 opponent, then with 3. The result screen shows how each Rebuild went. **Copy summary** copies it with the settings. If copying is blocked, the text is selected for you to copy by hand.

| Question | Where to look |
| --- | --- |
| With **Build on rubble** on, is a 25 s Rebuild too easy? | The seconds left in the Rebuild column, and how often you go out |
| Is the game better with **Build on rubble** on or off? | The same numbers from matches played each way. The copied summary says which it was |
| Is Battle too destructive? | Walls lost per round. The starting wall has 24 tiles |
| Do three opponents gang up too much? | Compare walls lost with 1 and 3 opponents |
| Do matches last long enough? | The round in which players go out |

Change one thing at a time under **Game options** on the start screen. If Rebuild is too easy with **Build on rubble** on, try a shorter Rebuild before turning it off.

Computer opponents never hesitate or misread the board, so treat their numbers as a rough guide.
