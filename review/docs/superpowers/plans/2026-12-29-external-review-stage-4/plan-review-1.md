---
phase: plan
round: 1
commit: 92023dd
verdict: changes-required
open: { P0: 0, P1: 1, P2: 4, P3: 3 }
upheld: []
---
# External review, stage 4 – First review of the plan

I reviewed [the plan](../2026-12-29-external-review-stage-4.md) at `92023dd` against [the stage 4 design](../../specs/2026-12-29-external-review-stage-4-design.md) and the scripts and tests at that commit. The proposed lookup preserved the dates of all 77 moved reviews and 21 records. It can also silently discard a later reopening. The directory listing, test fixtures and second-file scenario need changes before implementation.

## Before the implementation

### 1. P1 · Deleting an old file can cancel a reopening

Lines 128–131 check that the old name disappeared. For `commitOfLine`, the blamed commit can be an edit. The design at lines 60–62 requires the same commit to have **added** the new file.

I committed `docs/a.md` and 20 lines of ordinary text at `docs/a.review-1.md`, then an answered approval at `docs/a/review-1.md`. I appended `reopens: spec` at line 18 of that approval, as in `tests/external-review/state-checks.test.cjs:511–521`. Keeping the old file gave spec round 2. Deleting it in the reopening commit sent the second blame to line 18 of the old text. That date preceded the approval, so `hasUnsettledReopening` counted round 1 as settling the reopening. The model reported `approved: true`, `reopened: false` and advanced to the plan.

Require the new path to be absent in the parent and a blob in the blamed commit before following the old name. Add the deletion case above and require round 2. With a one-line old file the same mistake also makes the second blame throw.

### 2. P2 · The committed listing includes directories named like rounds

Lines 186 and 197 rely on `filesInFolder`. In `scripts/lib/documents.cjs:60–72,87–98` only the working-tree listing filters directories. With a committed `docs/a/review-1.md/inside.txt`, `git --literal-pathspecs ls-tree -z --name-only HEAD -- docs/a/` returned `docs/a/review-1.md`. The model listed round 1 with `inHead: false` and the author got `review-invalid`.

Specify how to exclude trees from the committed half before combining the lists. For example, keep only blob entries from NUL-delimited `ls-tree` output with types. Keep the independent working-tree entries and the test at line 186.

### 3. P2 · The fixture list misses 14 failures caused by the new directory

With the path switch and the fixture changes at lines 201–211, 14 existing tests failed. The following fixture changes alone brought all 594 back to green in the model. Include them in Task 2 and its file list.

- In `tests/external-review/state-turns.test.cjs:904–921`, make `aroundListing` watch `dirname(REVIEW)`. At lines 1001–1015 create that empty directory first. Otherwise `readdirSync` throws before the mock's `after` callback can write the review and release the lock.
- Create the parent before direct symlink and FIFO creation in `state-turns.test.cjs:1145,1157–1175,1192`, `harness-start.test.cjs:218–228`, `harness-runs.test.cjs:412–430` and `harness-cut-short.test.cjs:582–591`. Create the destination directory before `git mv` in `state-checks.test.cjs:625` and Task 1's new fixture at line 80. The latter also failed on its own with “No such file or directory”.
- Use `--untracked-files=all` in `harness-runs.test.cjs:240`. After `git rm --cached` at line 149, plain porcelain reports the untracked folder, while line 150 expects the file.

### 4. P2 · The no-review cleanup test never creates the folder

Line 335 uses `mkdir -p` through a Git alias. The stand-in's private `PATH` has Node and the tools at `tests/external-review/helpers/fake-codex.cjs:70–74,119–142`. I got `mkdir: not found`, exit 1 and three reasons including `no-last-message`. The folder was absent even without cleanup.

Use the available `node -e` with `fs.mkdirSync` and `recursive: true` in that behavior. This gave exit 0, only `no-valid-review`, and an empty folder before Task 4's cleanup. Assert that exact reason list so a failed setup cannot pass.

### 5. P2 · The session can pass after deleting someone else's file

Line 419 expressly accepts removal of `second.txt`. The waiting process writes it at line 376. The reviewer may remove its own test output only (`skills/external-review/reviewer.md:3–4,86–89`, stage 1 design line 316). In a fixture I removed the second file and `check-review.cjs` still returned `valid: true`. A message naming the removed file would satisfy both checks.

Require the message and verify that `second.txt` still contains the injected text before removing the fixture. Treat deletion or modification as a failed session under the existing stop rule.

## Optional

### 6. P3 · Make the root-commit check independent of Git settings

Lines 36, 104 and 130 expect the first commit even for a root addition. With `log.showRoot=false`, the existing log call in `state-checks.cjs:36–39` returned an empty string and the model returned null. Adding `--root` returned the root ID. Include it in both log calls and set that option in the root fixture, as the harness test does at `harness-start.test.cjs:379–387`.

### 7. P3 · Make the plan-discovery test exercise the exclusion

At line 188, reusing `SPEC_LINK` from `documents.test.cjs:14,175` inside the nested review resolves to `docs/superpowers/plans/specs/…`. The review would drop out even with no `isReview` check. Use the plain repository-relative spec path or a link starting with `../../specs/` and assert that `specOfPlan` resolves it to `SPEC` before testing exclusion.

### 8. P3 · Observe the listing that the name check must prevent

Lines 281–289 compare directory contents. That catches leftover files, but a read leaves both snapshots equal. I observed `readdirSync` on `docs/.git` for the direct and linked requests with the name guard absent, with identical snapshots. Spy on the listing of that path and assert zero calls for both roles. This would catch moving the guard below `featureReviews` at line 305.

## Evidence

- Read the plan, design and code with `git show 92023dd:<path>`. Reproductions used temporary repositories and a disposable clone on Node 20.20.2 and Git 2.43.0.
- Ran `node --test tests/external-review/*.test.cjs`. The initial single-branch clone passed 579 tests and lacked the reference for 15 pointer tests. All 15 passed on rerun with the checkout's `main` ref. The Task 1–2 model then passed 580 of 594, and 594 of 594 with the fixture adjustments in finding 3.
- Compared modeled log and blame results with `3c4ddfa`. All 77 additions and 21 records matched. The four approved spec/plan pairs had 7/6, 10/6, 10/9 and 3/3 rounds. A P3 fix and later recorded change retained approval. Editing the spec in the move gave `unrecorded-change`. Both staged and unstaged folder deletion gave `earlier-review-dirty`.
- Ran `node review/scripts/move-reviews.cjs` in the clone with a synthetic answered plan review. Four files moved, both documents stayed unchanged and the modeled implementation request returned the new round 1 path with no problems. I did not run live reviewer sessions, refresh either installation or perform the implementation trial.

<!-- author-response -->
## Author response

| Finding | Decision | Where or why |
|---|---|---|
| 1 | fixed | Task 1, Step 4: `movedFrom` also requires that the commit added the new name, as the design has it. Step 2 has the deletion case and the one with an old file of one line; Task 2, Step 6 requires round 2 for it. |
| 2 | fixed | Task 2, Step 4: the committed half of `filesInFolder` keeps blob entries only, from `git ls-tree -z HEAD` without `--name-only`. The test with the committed subfolder stays. |
| 3 | fixed | Task 2, Step 5 has a second table with the folder a fixture now has to create, `aroundListing` and the status call; `harness-cut-short` and `state-checks` are in the file lists. Task 1's fixture creates `docs/a` before `git mv`. |
| 4 | fixed | Task 4, Step 1: the folder is made with `node -e`, and the reasons have to be exactly `no-valid-review`. |
| 5 | fixed | Task 5, Steps 1 and 5: the session passes only when `second.txt` still holds the injected text, and a session that deletes or changes it fails. |
| 6 | fixed | Task 1: both log calls get `--root`, and the fixture of the first commit sets `log.showRoot` to `false`. |
| 7 | fixed | Task 2, Step 2: the line names the spec by its path from the top folder, and the test first asserts that `specOfPlan` resolves it to `SPEC`. |
| 8 | fixed | Task 3, Step 1: both tests collect the paths that `fs.readdirSync` is called with, and none may be a review folder of a refused document. |
