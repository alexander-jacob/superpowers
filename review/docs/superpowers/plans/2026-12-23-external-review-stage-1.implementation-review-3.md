---
phase: implementation
round: 3
commit: a208529
base: 39d93f0
verdict: changes-required
open: { P0: 0, P1: 0, P2: 1, P3: 0 }
upheld: []
---
# External Review, Stage 1 – Third implementation review

I reviewed `39d93f0..a208529` against the December 22 external review design and December 23 stage 1 plan at `a208529`. Both round 2 reproductions now pass. A separate branch rewrite case still lets an approval cover code outside the reviewed diff.

## Recheck of review 2

<!-- recheck -->
| Finding | Status | Result |
|---|---|---|
| 2.1 | resolved | Empty and unrelated ranges fail pending and committed checks. An invalid first range cannot supply a base for a later approval. |
| 2.2 | resolved | The reference link now stops review with a missing input. The nested label resolves to the brief and an edit makes the review stale. |

## Before finishing the branch

### 1. P2 · An approval survives a rewrite that adds unreviewed code to the branch diff

I committed the documents at D, added file A at B, then added file B at H. With only implementation review enabled, I wrote a pending round 1 approval for B..H. That diff contains only file B. I then squashed both additions into a single commit S on D, leaving the pending file untouched. H and S have identical trees, but D..S contains both files and B is no longer an ancestor of S.

Author state returned `turn: author`, `review.valid: true` and no problems both with the original B..H request and with the range omitted. After committing the approval and response on S, author state reported `phases.implementation.approved: true` even with the new base supplied. File A never appeared in the reviewed diff.

In `skills/external-review/scripts/lib/state-checks.cjs:27-32`, `ownRangeFault` checks ancestry within the old range. The tree comparisons in `lib/state.cjs:154-155` and `lib/state-checks.cjs:145-155` cannot detect the change of base. Task 6 requires a stop when the fixed base drops out of branch history.

Check that the implementation base remains an ancestor of the current branch when taking a pending review and when counting a committed approval. Route a lost base through the branch rewrite handling. Test the squash above with and without the original arguments, and retain a control where the base stays in history and only review files change.

## Evidence

- `node --test tests/external-review/*.test.cjs` passed all 308 tests.
- `node review/scripts/check-pointers.cjs` found four pointers and no changed upstream lines. The skill-size and skill-layout checks passed. `git diff --check 39d93f0 a208529` reported no whitespace errors.
- I ran the squash case with `computeState` in disposable Git repositories using `tests/external-review/helpers/repo.cjs`. I reviewed the recorded trial evidence without repeating the interactive CLI trial or changing plugin installations.

<!-- author-response -->
## Author response

| Finding | Decision | Where or why |
|---|---|---|
| 1 | fixed | Reproduced with the squash case. The implementation base has to be an ancestor of `HEAD`: when a pending review is taken, with and without the range arguments, and when a committed approval is counted (`lib/state.cjs`, `lib/state-checks.cjs`). A lost base goes through the existing rewrite handling: both roles get `base-changed` ("the branch was rewritten: …"), the pending review is not valid, and a committed approval over that base does not count. When only a pending review names the lost base, the message says that no record is needed and the same round is asked for with the base of the whole branch. `author.md`, section 12, covers both and says that `base-changed` is settled before `approval-invalid`. Tests in `state-checks.test.cjs`: the squash pending and committed, with and without arguments, and the control where the base stays in history and only review files change |
