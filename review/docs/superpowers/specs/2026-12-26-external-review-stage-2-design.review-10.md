---
phase: spec
round: 10
commit: fac5477
verdict: approved
open: { P0: 0, P1: 0, P2: 0, P3: 1 }
upheld: []
---
# External review, stage 2 – Tenth review of the spec

I reviewed `2026-12-26-external-review-stage-2-design.md` at `fac5477` against its intent, `review/docs/prompts/2026-12-22-initial.md`, the stage 1 and fingerprint designs, and the code. The revised handoff distinguishes a quoted example from a draft response. The existing state checks stopped each of the committed approval cases that reopened the spec in plan review 8. Planning can resume.

## Recheck of review 9

<!-- recheck -->
| Finding | Status | Result |
|---|---|---|
| 9.1 | resolved | Lines 204 and 275 use the validator's `answered` result. A fenced marker between two P2 findings gave `false`. I left the example intact, appended one response outside it and verified that round 2 read both decisions. A marker alone, a partial table and a complete rejection each gave `true`. |

## Reopening from plan review 8

Lines 227 and 268 follow Alex's ruling on findings 8.1 and 8.2. The author leaves the history check to the scripts. I tried both a review carried into a linked worktree in `HEAD` and the same review restored untracked after a deletion commit. With a one-round cap, fixing a covered document in the response produced `unrecorded-change` and `cap-reached` in all three phases. A later reasoned `keeps` for the phase being answered restored approval in each case. For a code fix, reopening the implementation and granting one more round led to approval on round 2 in both histories.

## Optional

### 1. P3 · Qualify when a `keeps` record restores approval

Line 227 describes the case where the parent of the commit that first added the review already contained the reviewed inputs. A squash merge can bring the revised spec and the unanswered approval into another worktree together. In that case the parent still has the old spec.

I reviewed the revised spec at `739201e` and used `git merge --squash` in a linked worktree to carry the revision and its review into `21b3e52`. The waiting review passed validation and the check before the response. After the typo fix and response, state reported `approval-invalid` and `cap-reached`. Adding `keeps: spec (wording only)` left both problems in place. Reopening and granting another round worked.

`skills/external-review/scripts/lib/state-checks.cjs:167–177,232–233` checks the parent before it considers records for later changes. The stop still works. In the description of the limit, tie the recovery with `keeps` to a report of `unrecorded-change`. Other approval faults still follow stage 1. This needs no additional check by the author.

## Evidence

- Read all nine earlier spec reviews and responses, implementation review 1 and plan review 8 with `git show HEAD:<path>`. Read the documents, scripts, scenarios and trial report at `fac5477`. The spec diff from `3730862` passed `git diff --check`.
- In the checkout, `node --test tests/external-review/*.test.cjs` passed all 528 tests on Linux x86_64, Node 20.20.2 and Git 2.43.0. An initial run from a Git archive lacked the repository and `origin/main` required by the 15 pointer tests. In the checkout, `node review/scripts/check-pointers.cjs` confirmed all four pointers and `bash tests/skill-size/test-skill-size.sh` passed.
- Ran the proposed state test from plan task 13 with the repository's helpers in a temporary directory. It passed. Separate Node probes used the harness, the stand-in reviewer, `check-review.cjs`, `parseReview` and author state in temporary repositories and linked worktrees.
- I simulated the author actions and inspected the recorded sessions. I did not rerun headless author sessions, launch a live reviewer or test macOS or Windows.

<!-- author-response -->
## Author response

| Finding | Decision | Where or why |
|---|---|---|
| 1 | fixed | Confirmed in `approvalFault` of `scripts/lib/state-checks.cjs`, which compares the reviewed commit with the parent of the commit that added the review before any record counts. The limit now ties the `keeps` record to a report of `unrecorded-change` and says that another fault of the approval, such as `approval-invalid` after a squash merge, follows stage 1's row for that code and gets a new round. |
