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
| Is 25 s enough to rebuild around rubble? | The seconds left in the Rebuild column, and how often you go out |
| Is Battle too destructive? | Walls lost per round. The starting wall has 24 tiles |
| Do three opponents gang up too much? | Compare walls lost with 1 and 3 opponents |
| Do matches last long enough? | The round in which players go out |

Change one timer at a time on the start screen. If Rebuild is still too hard at 35 s, the rubble rule may be the problem rather than the time. [ADR 0008](adr/0008-rubble-and-cannons.md) names the alternative.

Computer opponents never hesitate or misread the board, so treat their numbers as a rough guide.
