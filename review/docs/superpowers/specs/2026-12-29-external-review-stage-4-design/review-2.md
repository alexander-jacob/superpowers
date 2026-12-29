---
phase: spec
round: 2
commit: 73f2818
verdict: changes-required
open: { P0: 0, P1: 1, P2: 2, P3: 2 }
upheld: []
---
# External review, stage 4 – Second review of the spec

I reviewed [the stage 4 design](../2026-12-29-external-review-stage-4-design.md) at `73f2818` against its intent, the four designs it keeps in force, the scripts and the tests. It lists no additional sources. The proposed history rule preserved all 77 original additions and all 21 record commits in my reproduction. The folder check still permits a review whose addition displaces staged work, and paths that belong to Git or another repository.

## Recheck of review 1

<!-- recheck -->
| Finding | Status | Result |
|---|---|---|
| 1.1 | resolved | Lines 59–63 recovered the response and record commits. A P3 fix and a later recorded edit kept approval. An edit in the move itself stopped it. |
| 1.2 | resolved | Lines 98–103 require agreement with the checkout and the expected state. The old copy saw zero rounds in my moved fixture and failed that check. |
| 1.3 | resolved | Line 92 puts deletion in the switch commit, before implementation review. |
| 1.4 | open: 2 | Lines 67–72 block the file and link from round 1. The derived name can still fail to name an ordinary child of the document's parent. |
| 1.5 | resolved | Line 82 handled all four combinations of a new or existing folder and a failed run with or without a file to move. A nonempty folder stays. |
| 1.6 | resolved | With the option at line 78, adding a stray file produced a separate status line. |
| 1.7 | resolved | Lines 51 and 108 kept the answered round visible and reported `earlier-review-dirty` for both staged and unstaged folder deletion. |

## Before the plan

### 1. P1 · Staging the first review can discard a file from the index

Lines 67–72 check the working tree alone. With a committed `specs/a.md`, I staged a new, unrelated file `specs/a` and removed only its working copy. Git showed `AD specs/a`. The modeled reviewer got round 1 and the harness reported a clean run. The author's state accepted the review.

`git add -- specs/a/review-1.md` then removed `specs/a` from the index. Its only staged copy was gone and the diff showed just the added review. With a tracked file locally deleted instead, even `git commit --only -- specs/a/review-1.md` after that add included deletion of `specs/a`. This breaks [stage 1's response commit rule](../2026-12-22-external-review-design.md#stale-reviews).

Require `review-folder-blocked` when the exact folder path is a non-tree entry in `HEAD` or a file, link, gitlink or conflicted entry in the index. Check exact names so tracked children of an ordinary directory still work. Test both cases above for both roles and the harness, with the index unchanged.

### 2. P2 · An empty stem or a Git metadata directory is still allowed

Line 69 names `.` and `..`. Stripping the suffix from `specs/.md` leaves an empty component. With the new separator in `documents.cjs:24–26`, the result was `specs//review-1.md`. Git listed `specs/review-1.md` and the next state still offered round 1. Normalizing the path would put the review beside the document again.

For `.git.md` the proposed folder is an existing directory in a main checkout. The stand-in wrote `.git/review-1.md`. Git status showed nothing, the harness reported `review-not-listed` and the file stayed there. The same happened at `specs/.git.md` with no folder beforehand.

Require a nonempty basename after stripping the suffix and reject Git's reserved `.git` component before listing or creating anything. Add both cases to line 111 and check that no review is left behind.

### 3. P2 · A nested checkout can make its tracked document look replaceable

An ordinary directory passes line 70 even when it is the root of another working tree. I placed a local Git checkout at `specs/a`, with a committed `review-1.md` containing ordinary notes, beside the outer project's `specs/a.md`. I repeated this with a submodule. In both cases the outer state gave the reviewer the turn, no problems and `review.replaceable: true`.

The directory listing finds the notes, but the outer `HEAD` has no blob at that path (`documents.cjs:60–96`). That makes the notes eligible for replacement under `state.cjs:161`, and `reviewer.md:54–56` then instructs the reviewer to overwrite them completely. I stopped at the state result.

Block a review folder that is itself another checkout before reading rounds there. Include a nested repository without a gitlink as well as a submodule. Verify that neither role offers the file for replacement and that the inner file stays unchanged.

## Optional

### 4. P3 · Separate the migration check from tests that must survive a rebase

Line 110 depends on the current history. I rebased the stage 3 commits and their successors onto an empty commit and made a fresh single-branch clone. The tree ID was identical, both round counts were still three, and both stage 3 approvals were `approval-unverifiable`. Neither `340e9ea` nor `3c4ddfa` existed there.

[The rebase guide](../../../rebase.md#afterwards) runs the full suite afterwards and explicitly allows old IDs to disappear. Mark line 110 as a one-time check to record at the switch. Keep the fixture in line 109 as the repeatable regression test.

### 5. P3 · Keep links to moving reviews out of the approved stage 4 plan

The mover rewrites incoming links too (`review/scripts/move-reviews.cjs:61–73`). With a link from an approved plan to `../specs/a.review-1.md`, the switch rewrote the plan and the check at line 101 correctly stopped on `unrecorded-change`. The same move without the link reached implementation round 1.

Mention at line 92 that the stage 4 plan should use plain text for paths of reviews that will move, or check before committing the switch that the mover left both approved documents unchanged.

## Evidence

- Read the first review and response with `git show HEAD:<path>` and the design and code with `git show 73f2818:<path>`. Ran `node --test tests/external-review/*.test.cjs` in a temporary clone at that commit on Node 20.20.2 and Git 2.43.0. All 594 tests passed, none skipped.
- Modeled the new paths, history lookup, folder checks and cleanup in a temporary copy outside the project. Compared additions and record lines against `3c4ddfa` with Git log and blame. Two record lines needed the second blame. The four spec/plan pairs retained approval and the counts in line 110.
- Ran `node review/scripts/move-reviews.cjs` in fixture repositories. Checked state before and after the move, including a reopened plan. Ran the modeled harness with the repository's stand-ins. All six ordinary phase and direction combinations were clean. Separate runs exercised blocked paths, failures and cleanup.
- These checks exercise a model of the design. I did not run live CLI sessions or the planned stage 4 trial.

<!-- author-response -->
## Author response

| Finding | Decision | Where or why |
|---|---|---|
| 1 | rejected | Ruling by Alex: rejection accepted, a check of what else is at the folder's path is outside this stage. I reproduced the case (`AD specs/a`, and the add drops the entry). With the same ruling the check that round 1 added for a file or a link at that path is taken out again, and with it the problem `review-folder-blocked` and its row in `author.md`. "Non-goals" records the ruling, and `review/docs/install.md` gets the limit. |
| 2 | fixed | "The document's name": a document whose file name does not end in `.md` or starts with a dot is refused as an error of the request. That covers `.md`, `..md` and `.git.md` by the name alone, and is tested for both roles. Nothing else about the path is checked, by the ruling in row 1. |
| 3 | rejected | Ruling by Alex: rejection accepted, another checkout at the folder's path is outside this stage, as in row 1. |
| 4 | fixed | "Tests": the check on the real files is made once, at the switch, and recorded in the trial report. The test with the repository built for it is the one that stays in the suite. |
| 5 | fixed | "Stage 4's own reviews": the plan names the reviews that will move in plain text, and the author checks before the switch is committed that the script left the spec and the plan as they were. |
