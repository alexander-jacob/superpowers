---
phase: implementation
round: 4
commit: 9b75891
base: 39d93f0
verdict: approved
open: { P0: 0, P1: 0, P2: 0, P3: 0 }
upheld: []
---
# External Review, Stage 1 – Fourth implementation review

I reviewed `39d93f0..9b75891` against the December 22 external review design and the December 23 stage 1 plan at `9b75891`. The branch rewrite fix closes the remaining finding. I found no further issues requiring a change.

## Recheck of review 3

<!-- recheck -->
| Finding | Status | Result |
|---|---|---|
| 3.1 | resolved | Squashing away the base now invalidates the pending review with or without the original range. Committing the response still leaves the implementation unapproved. A rewrite that preserves the base and the reviewed tree passes both checks. |

## Evidence

- I repeated the two-file example with `computeState` in disposable Git repositories. Squashing both additions onto the documents commit produced `base-changed` and `review-invalid` before the response, then `approval-invalid` and `base-changed` after it. Rewriting only the second addition kept the pending review valid and the committed approval effective.
- `node --test tests/external-review/*.test.cjs` passed all 312 tests, including the later-round rewrite and recovery with a recorded replacement base.
- `node review/scripts/check-pointers.cjs` confirmed four pointers and no changed upstream lines. The skill layout and size checks passed. `git diff --check 39d93f0 9b75891` reported no whitespace errors.
- I reviewed the recorded scenario and two-CLI trial results. I did not repeat the interactive trial or change either plugin installation. Switching back to the official plugins remains unverified by Alex's recorded decision.

<!-- author-response -->
## Author response

No findings, nothing to answer.

reopens: implementation
