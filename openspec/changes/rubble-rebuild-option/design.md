# Design

## Context

See [proposal.md](proposal.md) for the reasons. Three facts shape the approach:

- One function in the rules engine, `findFree`, decides where anything can be built. Judging moves, skipping pieces that do not fit, the hovering piece and the computer opponents all use it.
- Match settings are part of the match state. On two phones the host sends that state to the guest, so a new setting reaches the guest without a new message.
- No ball lands during Rebuild, so a patched tile cannot be hit until the next Battle. Rubble clears before Arm, so the option cannot affect cannons.

## Goals / Non-Goals

**Goals:**

- One rule switch in the engine, with no separate handling in the controls or the opponents.
- Saved timers survive the update.

**Non-Goals:**

- Changing the timers, scoring or piece shapes. Playtests come first.
- Changing the option during a match, or letting each player have their own.
- A new look for rubble. The hovering piece already shows whether it fits.

## Decisions

### A yes-or-no match setting

The match settings get `buildOnRubble`, `true` by default, and `findFree` counts rubble as free when it is on. Destroyed walls still become rubble, so players see where they were hit, and the events stay the same.

*Alternative:* turn destroyed walls straight into open land. That hides the damage during Rebuild and makes the two rules differ in more places.

### The option sits with the timers

The start screen's "Playtest timers" section becomes "Game options", with a labelled on/off switch above the timers. Like the timers, it applies to both kinds of match, and Reset covers all of it. The line in the lobby and the copied summary that lists the timers also states the option, so that both always agree.

### Missing is not damaged

Saved choices without the option are read as having it on. Treating them as damaged would reset the timers of everyone who has played before. Any value other than yes or no still counts as damaged.

### New requirements instead of editing shared ones

`add-two-player-wifi` is not archived yet. It also changes Copying the summary, and it adds the lobby. Changing those same requirements here would make the result depend on which change is archived first. So this change adds its own requirements for the lobby and the summary, and the two can be archived in either order.

## Risks / Trade-offs

- **Rebuild becomes too easy and matches drag on** → Matches end after 8 rounds at most. Compare copied summaries with the option on and off, then adjust Rebuild time.
- **Opponents recover faster, because patching needs fewer pieces** → They follow the same rule as the player. Measure how often each level goes out, before and after, and report it. Changing their pace would be a separate decision.
- **Existing tests assume that rubble blocks** → Those that check the old rule turn the option off explicitly. The others run with the new default.
- **The real-device tests of `add-two-player-wifi` are still open** → The published version stays as it is until Gabe agrees to publish again, so those tests can go ahead unchanged.
