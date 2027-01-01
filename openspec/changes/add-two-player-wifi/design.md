# Design

## Context

See proposal.md for motivation. What exists and shapes the approach:

- `HostSession` already judges every move and sends each player an update through a small transport. Only an in-memory transport exists.
- The match screen and result screen take a `PracticeMatch` and a fixed player ID, `you`.
- The spike in `spikes/pairing/` has working code for packing a connection offer into 99 characters, drawing and reading QR codes, and waiting for a late second scan. It is plain JavaScript written to be thrown away.
- The only devices at hand are one Android phone and a Mac.

## Goals / Non-Goals

**Goals:**
- Test everything except the camera and the real connection without a browser, over the in-memory transport.
- Keep the connection replaceable, since ADRs 0002 and 0003 are still proposed.
- Leave room for more guests in the session, without building their screens.

**Non-Goals:**
- Starting the page without internet. That needs a service worker and its own change.
- Protection against a modified app. Friends are playing together ([ADR 0004](../../../docs/adr/0004-host-phone-is-authoritative.md)).

## Decisions

### Screens work with any match

The match and result screens will use one interface instead of `PracticeMatch`: the player's own ID, names, state, clock status, `move`, `frame`, `pause`, `resume` and `onUpdate`. Three classes provide it: the practice match, the host's match and the guest's match.

*Alternative:* separate two-player screens. They would repeat almost all of the touch and drawing code.

### Full state with every change

Each update from the host carries the events and the full state after them. Events still drive banners, vibration and the round summary. In 6 simulated two-player matches, the state was at most 5.6 kB as JSON, with about 52 updates a match. ADR 0011 records this and replaces the first two points of [ADR 0006](../../../docs/adr/0006-events-snapshots-and-host-clock.md). The clock and late-move rules stay.

*Alternative:* events with a snapshot at each phase change, as ADR 0006 says. Guests would need a second implementation of every rule's effect, which could drift from the engine. The saving does not matter at this size. Revisit it if four players prove too much.

### Showing the guest's moves early

The guest keeps the last confirmed state and a list of moves not yet judged. What it draws is the confirmed state with those moves applied by the engine's own `applyMove`, at the confirmed state's time, so no phase can close early. A shot drawn early gets a landing time based on the guest's clock until the host's arrives.

Every move has a number. The host's answer to it travels in the same message as the update it caused, so a move is never drawn twice. When an answer arrives, the move leaves the list. If it was rejected, its effect disappears with it.

### Match time on the guest

Every heartbeat is also a ping, and the guest sends an extra one on joining, at each phase change and after each pause. Since time last started, it keeps the sample with the shortest round trip and takes the host's match time as the reply's time plus half of that trip. The error is at most half the round trip, which gives the 100 ms in the spec. The guest's time never moves back: if it is ahead, it waits. The guest never runs the engine's `advance`, so only the host changes phases and lands balls.

The host brings the match up to the moment a message arrives before judging it.

### One list of reasons to pause

Match time runs only while no reason to pause exists: a player paused, a phone is hidden, a phone is sideways, or a phone is silent. The host holds this list and sends it on each change. When the last reason goes, the existing 3 s countdown runs. Any new reason cancels it.

Each side sends a heartbeat every 500 ms, including whether its page is hidden or sideways. Silence of 3 s adds the silent reason. Each phone also applies it alone, because a cut-off phone cannot be told. The 60 s limit uses the system clock, because page timers can stop while a phone is locked.

### Seats and scanning again

The host gives the guest a random seat ID on joining. The guest saves it on the device and offers it on every later connection. During a match, only that seat ID is let in, and it gets the state, names, summary so far and pause reasons.

Scanning again makes a new connection beside the old one. The first to work wins, and the other is closed. The same path serves a reloaded guest page, which reaches it through Join.

### Pairing

The spike's packing code is rewritten in TypeScript in `src/pairing/`, with its tests. These findings carry over:

- Ask for the camera before making the code, or browsers may hide the phone's address.
- Send only the local network address when there is one, which keeps the code easy to read.
- Read camera pictures at up to 1280 pixels, without shrinking them further.
- A guest whose connection reports failure can still connect when the host scans late, so it keeps waiting.

The host's code and live camera picture share the screen, since the missed second scan was the spike's main usability problem.

### Two bundled QR libraries

`qrcode-generator` draws codes and `jsqr` reads them, the same ones the spike used. They load with the page, because a later download would fail on Wi-Fi without internet. ADR 0012 records this, as they are the first runtime dependencies.

*Alternative:* the browser's own QR reader. The spike's notes say it is off by default in Safari on iPhone.

### Version check

Each build carries its Git commit as its version, sent in the first message. Any difference stops the match. This is strict, but both phones load the page from the internet for now, so reloading fixes it. Offline use will need a looser check.

### Publishing next to the spike

The game goes in `play/` on the `gh-pages` branch, and the spike's files stay at the top. The spike's offline cache controls `/webpart/` and everything below it, but it answers only for files it stored and passes other requests on. At the top address, phones that opened the spike could keep seeing it instead of the game.

A script builds from a clean commit, replaces only `play/`, and pushes. The spike's own publishing command would no longer work, since the branch would hold more than its files, so its README changes too.

### Testing without two phones

A development-only page shows two copies of the game side by side, each the size of a phone. Each copy's camera is replaced by a live picture of the other's screen code, so the real scanning and a real WebRTC connection run. It is not part of the build. Two browser tabs would not work, because the hidden one pauses.

## Risks / Trade-offs

- **The unexplained failure at 20:21 may return** → The game gives advice and a retry. Real-device tries are counted, and repeated failures stop the change for a decision on a relay server or Bluetooth.
- **Scanning again may take longer than 60 s** → The only timed pairing took 41.5 s. Time three in the game. If any takes over 50 s, ask Gabe about a longer limit, which needs a new ADR to replace [0007](../../../docs/adr/0007-pause-on-dropout.md).
- **No iPhone to test on** → Build to the same web standards, and list iPhone as untested in the results.
- **Slow moments on Wi-Fi** → In the spike, 5% of round trips took over about 380 ms, so a few last-moment moves will miss the 250 ms allowance. The summary shows round trips, so the allowance can be judged from real matches.
- **The guest's phone receives the seed and could work out coming pieces** → Accepted between friends.
- **The game becomes public** → It holds no personal data. Names and moves go only between the two phones.

## Migration Plan

1. Publish to `play/` after Gabe agrees.
2. To undo, publish an earlier commit or delete `play/`. The spike is not affected.
