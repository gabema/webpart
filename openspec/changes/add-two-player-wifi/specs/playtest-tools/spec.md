# Spec Delta

## MODIFIED Requirements

### Requirement: Copying the summary
The result screen SHALL let the player copy the round summary as text, together with the timers and seed. For a practice match it SHALL also give the level and number of opponents. For a two-phone match it SHALL also say so, and give whether this phone hosted and the median and slowest round trip.

#### Scenario: Copy
- **WHEN** the player taps Copy
- **THEN** the text is on the clipboard and the screen confirms it

#### Scenario: Clipboard is not available
- **WHEN** the browser does not allow copying
- **THEN** the text is shown selected so that the player can copy it by hand

#### Scenario: Summary of a two-phone match
- **WHEN** the guest copies the summary after a two-phone match
- **THEN** the text says that it was a two-phone match, that this phone was the guest, and the median and slowest round trip in milliseconds
