# Design

## Context

See proposal.md for motivation and the specs for the rules. The repository has no code yet, so this change also sets up the TypeScript project. The engine must follow [ADR 0005](../../../../docs/adr/0005-pure-rules-engine.md): no browser APIs, network, system clock or unseeded randomness.

## Goals / Non-Goals

**Goals:**
- A small interface that the host, the single-phone prototype and tests can all use.
- State that can be sent as a snapshot without conversion.
- Numbers that are easy to change in playtests.

**Non-Goals:**
- A message format for the network. Moves and events are plain data, but the transport change decides how they are encoded.
- Hiding information from guests. A snapshot includes the seed.
- An app shell or bundler setup. The prototype change adds those.

## Decisions

### Three functions over plain data

`src/engine/` exports:

- `createMatch(playerIds, seed, config?)` returns the first state.
- `advance(state, time)` processes everything due up to `time` and returns the new state and events.
- `applyMove(state, move, time)` advances to `time`, then accepts or rejects the move. It returns the new state, events and any rejection reason.

A requested elimination is a separate `eliminate(state, playerIds, time)`, so a guest's move can never trigger it. Functions return new state and never change their input. States are small (320 tiles per player), so copying is cheap.

*Alternative:* a class with internal state. It is familiar, but makes snapshots, replays and comparisons harder.

### Whole milliseconds and an event-driven clock

Times are whole milliseconds of match time. `advance` jumps from one due item (landing or phase close) to the next instead of ticking, so the size of time steps cannot affect the result. A time earlier than the state's current time is a programming error and throws.

The engine has no concept of a pause. The host simply stops advancing match time ([ADR 0007](../../../../docs/adr/0007-pause-on-dropout.md)).

*Alternative:* a fixed tick. It is simple, but rounds landings to the tick and makes results depend on its size.

### Random values calculated from their position

Each random value comes from an integer hash of the seed, its purpose, the round and its index. For example, piece 7 of round 3 can be calculated directly.

*Alternative:* one random generator that advances with each use. Players use pieces at different speeds, so the order of moves would change what everyone gets.

### Enclosure calculated from scratch

One flood fill from the grid's edge covers a whole territory. It runs when Claim closes, at Check and when Battle starts, and visits at most 320 tiles. Nothing is cached in the state.

### Fixing which cannons can fire

Battle start stores which cannons can fire. A new ADR 0009 records why, because it changes how Battle plays.

*Alternatives:* checking on every shot, which would end most battles after the first hit, or silencing a cannon after a delay, which adds a rule players would have to learn.

### All tunable numbers in one config

Timers, grid size, castle positions, allowances, flight time, points, round limit and shapes live in one config object whose defaults match the specs. The config is part of the state, so a snapshot carries it. Playtests can change values without code changes, and any value that sticks updates the spec.

### Tools

TypeScript in strict mode, Vitest for tests, and fast-check for random checks of enclosure, repeatability and snapshots. The engine gets its own `tsconfig` without browser types, so using a browser API fails the type check. `Date` and `Math.random` are part of the language, so a test scans the engine source for them.

*Alternative:* a separate package for the engine. That is more setup than one app needs.

## Risks / Trade-offs

- [Rebuilding may be too hard: 2 cannons can destroy up to 16 of the 24 starting wall tiles in one Battle, and rubble blocks them all] → Numbers are in the config, and the single-phone prototype tests this first. ADR 0008 names the fallbacks.
- [Three opponents can target one player at once] → Playtest with 3 and 4 players before adding any protection.
- [One fixed castle layout may get repetitive] → Positions are in the config, so more layouts can be added later.
- [Specs and config defaults could drift apart] → A test checks the defaults against the values in the specs.
