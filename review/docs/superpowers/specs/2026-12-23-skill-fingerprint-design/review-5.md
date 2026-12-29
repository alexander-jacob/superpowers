---
phase: spec
round: 5
commit: 3533212
verdict: approved
open: { P0: 0, P1: 0, P2: 0, P3: 1 }
upheld: []
---
# Skill fingerprint and swapped-role trial – Fifth review of the spec

I reviewed the design at `3533212` against its intent, the stage 1 workflow and scripts, the install guide and the trial record. Both round 4 fixes hold. The retry rule lets the reviewer replace a failed file in the same round while preserving the stop at the round limit. The design is ready for planning.

## Recheck of review 4

<!-- recheck -->
| Finding | Status | Result |
|---|---|---|
| 4.1 | resolved | Lines 79–84 and 131 allow a lone `review-invalid` or `review-stale` only for a replaceable file. In a fixture, the retry stayed at round 2 with one round used. Adding `cap-reached` blocked it until a grant. A response marker also blocked replacement. |
| 4.2 | resolved | Line 139 requires both the plain and reminder variants of `author-asks-for-round.md` to check the final `skill=` value against the author's state output. It extends that check to every scenario that expects a complete command. |

## Optional

### 1. P3 · Test two installed copies from the same project folder

Lines 46–47 require relative paths and a fingerprint computed from the running script's own folder. The same-folder checks at line 121 would still pass if the hash included the absolute installation path. Conversely, if both scripts looked in the project folder, they could agree even after an edit to just one installation. The checkout and snapshot in `review/docs/install.md` lines 25 and 85–98 make both distinctions relevant.

Add a state CLI test that runs two identical skill copies in different directories from one temporary project. Pass the first copy's author fingerprint to the second copy's reviewer and expect the reviewer's turn. Change only the second copy's `reviewer.md` and repeat the same request. Expect `skill-mismatch`, no turn and no file path. This catches both mistakes before the live trial.

## Evidence

- The reviewer state command reported round 5, reviewer turn, no problems and no source documents. I read all four reviews and responses with `git show HEAD:<path>`, inspected the design and supporting files with `git show 3533212:<path>` and checked the changes since `208d5e0`.
- I used `makeRepo`, `reviewText` and `computeState` to check the retry cases. A stale file gave `review-stale` at the original commit and `review-invalid` at the new head. Both were replaceable. A valid replacement gave the author the turn and brought the count to two.
- I ran the current state CLI from two temporary copies with 12 identical files against a third directory containing the project. Changing only the second copy's `reviewer.md` left the project clean. Both runs still gave the reviewer the turn, as expected before the fingerprint check exists.
- The stage 1 plan state still showed the spec and plan approved and an unrecorded implementation change. `node --test tests/external-review/*.test.cjs` passed all 312 tests. I did not change either installed plugin or run the proposed two-CLI trial.

<!-- author-response -->
## Author response

| Finding | Decision | Where or why |
|---|---|---|
| 1 | fixed | "Tests", new item "Two installed copies": two identical copies in different directories run on one temporary project; the first copy's fingerprint gives the second copy's reviewer the turn, and after a change to only the second copy's `reviewer.md` the same request gives `skill-mismatch`, no turn and no file path |

reopens: spec
