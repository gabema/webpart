# Tasks

Every scenario in the specs needs a test with the scenario's name, written in the group that builds the behavior.

## 1. Project setup

- [x] 1.1 Add `package.json`, strict TypeScript config and Vitest with fast-check, and verify `npm test` and `npm run typecheck` succeed on a sample test
- [x] 1.2 Give `src/engine/` its own TypeScript config without browser types, and verify that a temporary use of `window` fails `npm run typecheck`
- [x] 1.3 Add a test that fails if engine source uses `Date` or `Math.random`, and verify it catches a temporary use of each

## 2. Foundations

- [x] 2.1 Define the state, move, event and config types with defaults, and verify a test compares every default with the specs
- [x] 2.2 Add random values calculated from seed, purpose, round and index, and verify tests cover repeatability and an even spread
- [x] 2.3 Write ADR 0009 on fixing which cannons can fire when Battle starts, and verify it is listed in `docs/adr/README.md`

## 3. Territory and enclosure

- [x] 3.1 Add the grid, castles and starting wall, and verify tests pass for the Territory grid, Castles and Starting wall scenarios
- [x] 3.2 Add the enclosure flood fill, and verify tests pass for every Enclosed tiles scenario
- [x] 3.3 Add a random check that compares the fill with a simple, separately written version on random grids, and verify it passes

## 4. Match flow

- [x] 4.1 Add match creation and `advance` with phase order, lengths and the late window, and verify tests pass for the Match setup, Phase order and Phase length scenarios
- [x] 4.2 Add `applyMove` with phase, player and time checks, plus Claim moves, and verify tests pass for the Claiming a home castle scenarios and the Claim cases of Move validation

## 5. Arm and Battle

- [x] 5.1 Add cannon allowance, placement and undo, and verify tests pass for the Cannon allowance, Cannon placement and Undoing a cannon scenarios
- [x] 5.2 Add firing with the set of able cannons fixed at Battle start, and verify tests pass for the Cannons able to fire and Firing scenarios
- [x] 5.3 Add landing, rubble, wall points and the wait for balls in the air, and verify tests pass for the Landing, Cannons are permanent, Points for walls, Battle waits for balls in the air and Ordered event reporting scenarios

## 6. Rebuild

- [x] 6.1 Add the 13 shapes, rotation and the shared sequence, and verify tests pass for the Piece shapes and Shared piece sequence scenarios
- [x] 6.2 Add placement and skipping of pieces that do not fit, and verify tests pass for the Piece placement, Placement names its piece and Pieces that do not fit scenarios
- [x] 6.3 Clear rubble when Rebuild closes, and verify tests pass for the Rubble lifetime scenarios and the remaining Move validation scenarios

## 7. Check and results

- [x] 7.1 Add land points and elimination at Check, and verify tests pass for the Points for land and Elimination at Check scenarios
- [x] 7.2 Add `eliminate` and the effects of elimination, and verify tests pass for the Elimination on request and Effects of elimination scenarios
- [x] 7.3 Add winners, the round limit, ties and the finished state, and verify tests pass for the remaining match-scoring scenarios

## 8. Architecture docs

- [x] 8.1 Add a C4 component diagram to `docs/architecture/README.md` showing the rules engine as built and the other components as planned, and verify it renders

## 9. Whole-match checks

- [x] 9.1 Play full random matches with 2, 3 and 4 players, and verify each ends with a valid result and that the Repeatable matches and Snapshots scenarios hold throughout
- [x] 9.2 Compare scenario names in the specs with test names, and verify none is missing and that `npm test` and `npm run typecheck` pass
