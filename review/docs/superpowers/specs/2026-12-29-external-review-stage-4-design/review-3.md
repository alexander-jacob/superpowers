---
phase: spec
round: 3
commit: 919169e
verdict: approved
open: { P0: 0, P1: 0, P2: 0, P3: 2 }
upheld: []
---
# External review, stage 4 – Third review of the spec

I reviewed [the stage 4 design](../2026-12-29-external-review-stage-4-design.md) at `919169e` against its intent, the four designs it keeps in force, the scripts and the tests. It lists no additional sources. The proposed lookup preserved all four pairs of spec and plan approvals in my reproduction. The two rulings settle the folder conflicts, and the remaining suggestions concern test coverage and wording.

## Recheck of review 2

<!-- recheck -->
| Finding | Status | Result |
|---|---|---|
| 2.1 | ruled | Alex accepted the rejection. Lines 31 and 70 reserve the folder for reviews and put the limit on index and tree checks in the install guide. |
| 2.2 | resolved | The basename rule at line 68 rejects the empty stem, dot components and `.git.md`. Both roles returned exit code 2 with no JSON for all four requests at line 107 in my model. |
| 2.3 | ruled | Alex accepted the rejection. Line 31 explicitly excludes checking for another checkout at the folder path. |
| 2.4 | resolved | Lines 106 and 112 keep the fixture in the suite and put the check that needs the original commits in the trial report. The counts matched here. |
| 2.5 | resolved | Line 89 calls for plain text and a check of both approved documents before committing. A fixture with a link changed the plan and failed that check. The plain path left both documents unchanged. |

## Optional

### 1. P3 · Test the filename rule through a plan's spec link

Line 68 covers a document's name. The direct requests at line 107 also pass with a narrower check on `--document` alone. In `skills/external-review/scripts/lib/state.cjs:65–80,413–415`, a plan supplies a second name before the script lists reviews.

With just the argument check in my model, asking for `.git.md` directly failed, but asking for `plans/a.md` containing `**Spec:** [spec](../.git.md)` returned `.git/review-1.md` to the author with no problems. Applying the same rule to the resolved documents before `featureReviews` gave exit code 2 for both roles. Add that plan request to the tests to pin down where the rule applies. This needs only the name of the linked spec.

### 2. P3 · Describe zero rounds in terms of matching files

Line 52 says a document has no rounds only when its folder is absent in both places. Line 74 assumes the folder is absent before the first review. An empty folder retained under line 80 had zero rounds in my fixture. A committed `plans/a/plan-review-1.md` also left the implementation at zero rounds with its folder already present.

Say that each phase counts matching files in the union of the working tree and `HEAD`. The reviewer creates the folder if it is missing. That covers both the retained folder and the first implementation review.

## Evidence

- Read both earlier reviews and responses with `git show HEAD:<path>` and the design and code with `git show 919169e:<path>`. Ran `node --test tests/external-review/*.test.cjs` in a temporary clone at that commit on Node 20.20.2 and Git 2.43.0. All 594 tests passed, none skipped.
- Modeled the proposed paths, history lookup, filename checks and cleanup outside the project. Compared Git log and blame with `3c4ddfa`. All 77 additions and 21 record lines kept their commits. Two lines needed the second blame. The spec and plan counts matched line 112 for all four pairs.
- Ran `node review/scripts/move-reviews.cjs` in the clone and in fixtures. It moved the two existing stage 4 reviews, rewrote seven links and left the spec unchanged. In fixtures, a P3 fix and a later recorded edit kept approval. A spec edit in the move produced `unrecorded-change`.
- Ran the modeled harness with the repository's stand-ins. All six phase and direction combinations were clean. Failed runs kept existing folders and removed newly created empty ones, with or without a review to move. A stray file was reported and stayed in place. I did not run live CLI reviews or the stage 4 trial.

<!-- author-response -->
## Author response

| Finding | Decision | Where or why |
|---|---|---|
| 1 | fixed | "The document's name": the rule holds for every document whose reviews the script lists, so also for the spec a plan names. "Tests" has the request for a plan whose `**Spec:**` line names `.git.md`. |
| 2 | fixed | "The names" counts the matching files in the working tree or in `HEAD`, whether the folder is there or not. "The first round": the reviewer creates the folder when it is missing. |
