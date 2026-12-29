---
phase: implementation
round: 1
commit: 9b5df65
base: 8593367
verdict: changes-required
open: { P0: 0, P1: 0, P2: 1, P3: 2 }
upheld: []
---
# External review, stage 4 – First review of the implementation

I reviewed all 34 files in `8593367..9b5df65` against the [stage 4 design](../../specs/2026-12-29-external-review-stage-4-design.md) and [implementation plan](../2026-12-29-external-review-stage-4.md) at `9b5df65`. The new paths work for all three phases, and all 84 moved reviews and 21 record lines kept their original commits. Moving only a feature's own reviews still clears its implementation approval.

## Before finishing the branch

### 1. P2 · Moving a feature's own reviews counts as a change to its implementation

The plan's goal at line 5 says approvals survive the move. The design keeps the [stage 1 rule for stale reviews](../../specs/2026-12-22-external-review-design.md#stale-reviews), which excludes the feature's own reviews from the implementation. In `skills/external-review/scripts/lib/documents.cjs:24–30`, `reviewPath` now builds the new name. In the same folder, `inputs.cjs:11–20` asks Git for both sides of each rename and excludes only the new name. The deleted old name reaches `unrecordedChange` at `state-checks.cjs:234–241`.

I isolated the move in a temporary clone at `3c4ddfa`. The original state script reported all three phases of stage 3 approved. I committed only the 11 stage 3 review moves, using the exact destination files from `340e9ea`, including the rewritten links. Running the `9b5df65` state script with `--role author --phase implementation --document review/docs/superpowers/plans/2026-12-28-external-review-stage-3.md` kept the spec and plan approved but returned `unrecorded-change` for the implementation. The message listed precisely the 11 deleted review names. The real branch also has later code changes that warrant that stop. The isolated commit has none.

Use the move history already established by `movedFrom` to exclude the old side of a verified move of this feature's review when comparing commits across that move. Keep counting ordinary files with old-looking names, including the case in `tests/external-review/inputs.test.cjs:111–124`. Add a test with an answered implementation approval and a move alone, then a control with a code edit in the moving commit. The first should stay approved and the second should report only the code edit.

## Optional

### 2. P3 · A move made in a merge commit loses the response date

Both actual transfers used single-parent commits. In a separate fixture I branched after an answered spec approval, committed an unrelated note on the side branch, and ran `git merge --no-ff --no-commit other`. Both parents had the old review and neither had the new one. I moved the review as part of the merge. The log in `skills/external-review/scripts/lib/state-checks.cjs:50–61` returned no addition, so `firstCommit` returned null and the state reported `approval-unverifiable`. Committing the merge first and moving the file one commit later preserved approval.

Consider using `--diff-merges=separate --no-patch` as in `project-changes.cjs:10–15` for the history query. With those flags the query returned the merge ID even with `log.diffMerges=off`. A fixture with identical review paths in both parents would cover the case without having to choose between different histories.

### 3. P3 · The install guide now points to the wrong limit

In `review/docs/install.md:210`, “the last limit above” explains why a Codex session can miss a running harness. The new last entry at line 197 concerns the folder reserved for reviews. Refer directly to the shared process ID assumption at line 196 so the reader can find the explanation even when the list changes again.

## Evidence

- Read the committed documents with `git show 9b5df65:<path>` and the full `git diff 8593367 9b5df65`. `git diff --check 8593367 9b5df65` and the plan's `diff -rq` of the checkout and Codex copy produced no output.
- Ran `node --test tests/external-review/*.test.cjs` on Linux with Node 20.20.2 and Git 2.43.0. All 626 tests passed, none skipped. `node review/scripts/check-pointers.cjs` found all four pointers and `bash tests/skill-size/test-skill-size.sh` passed.
- Compared `firstCommit` and `commitOfLine` with Git log and blame before each move. All 77 earlier reviews, seven stage 4 reviews and 21 records matched. The state script retained the approved spec and plan counts of 7/6, 10/6, 10/9, 3/3 and 3/4. Both roles reported stage 4 implementation round 1 due with no problems.
- Replayed `node review/scripts/move-reviews.cjs` in a temporary clone at `652472b`. It moved seven files, rewrote 16 links and verified 771 links. All seven files matched `9b5df65` byte for byte.
- Repeated finding 1 in a fresh repository with the mover from `652472b`. Three exact renames alone produced the three stale paths. Editing `shop.js` in the same commit added that file to the three paths. I also ran the merge and separate-commit cases in finding 2.
- I reviewed the recorded live trials and second-file sessions. I did not repeat the live CLI sessions or test macOS.

<!-- author-response -->
## Author response

| Finding | Decision | Where or why |
|---|---|---|
| 1 | rejected | Ruling by Alex: rejection accepted, the change would keep no approval in this repository and would add a third place that looks through a move, where the design has two (`firstCommit` and `commitOfLine`) and its check at the switch names spec and plan. With the scripts of `3c4ddfa`, only stage 3's implementation was approved before the first move; stages 1 and 2 and the fingerprint already reported `unrecorded-change`. `340e9ea` changed 134 paths besides stage 3's own reviews: 132 reviews of the other features, `review/scripts/move-reviews.cjs` and `tests/external-review/review-file.test.cjs`. They count as implementation under the stage 1 rule, so that approval was gone with or without the change. No later commit can move a review: the script is deleted, and no other project has reviews under the old names. The finding is true as measured, in a clone that moves one feature's reviews alone. |
| 2 | declined | Both moves of this history are commits with one parent, and no later move can happen (see 1). A move inside a merge commit is outside what the design covers, and Alex ruled on 2026-12-29 that this stage adds nothing to it. |
| 3 | fixed | `review/docs/install.md`: the sentence names the limit about sessions that do not see the same processes, instead of "the last limit above". |
