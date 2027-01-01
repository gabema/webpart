# Design

## Context

See proposal.md for motivation. The rules engine in `src/engine/` is finished: it takes moves and match time, and returns new state and events. Nothing draws it, feeds it time or reads touches yet. The page only needs to run on a development server for now, reachable from a phone on the same Wi-Fi.

## Goals / Non-Goals

**Goals:**
- Keep the parts that two-phone play will reuse (session, display, touch) apart from the parts it will not (opponents, playtest tools).
- Test touch and layout decisions as plain functions, without a browser.

**Non-Goals:**
- Final art. Shapes and flat colors are enough.
- Clock offsets, predicted moves or reconnecting. They belong to the two-phone change.
- Opponents that are clever or feel human.

## Decisions

### A session that treats every player alike

`src/session/` holds a host session that owns the match state, turns real time into whole milliseconds of match time, and applies moves. It talks to every other player through a small transport interface, as [ADR 0005](../../../../docs/adr/0005-pure-rules-engine.md) requires. Here the transport is in memory, and each opponent sits at the far end of one. Messages are copied as JSON on the way, so nothing can depend on shared objects.

There are two kinds of message: a move toward the host, and an update with events and full state toward the guest. The two-phone change will replace full state in every update with the events and snapshots of [ADR 0006](../../../../docs/adr/0006-events-snapshots-and-host-clock.md).

*Alternative:* opponents that read the host's state directly. That is less code, but nothing would test the path that real guests use.

### Time comes from one place

A frame callback asks the session to advance to the current match time. Pausing stops match time and shifts the start point on resume. Opponents schedule their actions in match time, so they pause too. If a frame arrives more than 1 s late while the page is visible, match time moves on by 1 s at most, so a stall cannot swallow a phase.

### Canvas for boards, plain HTML for the rest

Boards are drawn on Canvas. Buttons, the phase, scores and screens are HTML with no UI framework. ADR 0010 records this. Canvas suits 320 tiles and moving balls, while HTML gives buttons, text and accessibility for free.

*Alternatives:* everything on Canvas, which means rebuilding buttons and text layout, or a framework, which is a runtime dependency for about four screens.

### Touch handling split into two steps

Pointer events are first turned into board positions in tiles, with fractions. Pure functions then turn a position and the current state into a move or a new hover position. Aim assist, cannon snapping, dragging, rotation and clamping are all in that second step, so tests cover them without a browser. Dragging captures the pointer, so the finger can leave the board.

### Layout from one calculation

A pure function takes the screen size and returns the tile size and the height of each area. The fixed areas take 164 px: 48 for phase and time, 60 for the small boards and 56 for buttons. At 360 by 640 px that leaves 476 px, and the width limits tiles to 22.5 px. The bottom rows of the board stay reachable because the buttons below it are taller than 2 tiles.

### How opponents build

An opponent finds the cheapest closed wall around each of its castles and picks the lowest cost. A loop surrounds a castle exactly when it crosses a line from the castle to the grid's edge an odd number of times. So the search runs over pairs of tile and odd or even crossings, moving edge to edge. Existing walls cost 0 and free tiles cost 1, or 2 to 3 within 2 tiles of the castle so that cannons still have room. Rubble, cannons and castles are blocked. The opponent then places the current piece where it covers most of the missing tiles.

Once a castle is enclosed, it repeats this for a second castle, and never places a piece on enclosed land.

*Alternative:* repairing a fixed square. It is simpler, but fails as soon as rubble blocks one side, and would make rebuilding look harder than it is.

Random choices come from the match seed, so a match against opponents can be repeated in tests.

### Round summary from events

The summary is built only from engine events and state, in its own module. It needs no changes to the engine.

### Tests stay inside the project

Vitest currently finds tests in any folder below the root, including other sessions' worktrees in `.claude/worktrees/`. A config limits it to `tests/`.

## Risks / Trade-offs

- [Opponents may be too weak or too strong to say much about balance] → Three levels, and the summary also covers the player's own rounds. Conclusions should come from people playing.
- [Copying needs HTTPS in most browsers, and a phone reaches the development server over HTTP] → The specs include the fallback of selected text.
- [Touch behaves differently on iPhone and Android] → Check both on real phones before calling the controls done. A simulator cannot show how a finger covers the piece.
- [The full state in every message is not how two phones will work] → It is limited to the in-memory transport and called out in the code.

## Open Questions

- Which look and colors the final game should have. Drawing is kept in one module, so this can wait.
