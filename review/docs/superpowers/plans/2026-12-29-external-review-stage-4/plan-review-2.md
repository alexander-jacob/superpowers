---
phase: plan
round: 2
commit: 881bdcc
verdict: changes-required
open: { P0: 0, P1: 0, P2: 2, P3: 1 }
upheld: []
---
# External review, stage 4 – Second review of the plan

I reviewed [the plan](../2026-12-29-external-review-stage-4.md) at `881bdcc` against [the stage 4 design](../../specs/2026-12-29-external-review-stage-4-design.md) and the scripts and tests at that commit. The revisions address all eight earlier findings. Two cases still need a decision before implementation. A later edit can send the second blame past the end of a moved review, and the filename check breaks the existing handling of an unreadable spec link.

## Recheck of review 1

<!-- recheck -->
| Finding | Status | Result |
|---|---|---|
| 1.1 | resolved | Line 130 requires an addition at the new path. Both old files, 20 lines and one line, left the spec reopened with round 2 due. |
| 1.2 | resolved | Line 199 keeps only committed blobs. A committed `review-1.md/inside` contributed no round. |
| 1.3 | resolved | Lines 80 and 215–222 cover the missing directories, listing mock and status option. All 594 existing tests passed in the model before adding Task 3's name check. |
| 1.4 | resolved | The Node command at line 349 exited 0. The only reason was `no-valid-review`, nothing moved and the new folder was gone. |
| 1.5 | resolved | Lines 393 and 433 now require the report and the original contents of `second.txt`. Removing the file fails the session. |
| 1.6 | resolved | With `log.showRoot=false`, both lookups returned the root commit in the fixture at line 104. |
| 1.7 | resolved | Both paths at line 190 resolved to the same spec. Only the actual plan and the standalone `review-1.md` were discovered. |
| 1.8 | resolved | I observed no calls to `readdirSync` under the fixture's `docs` during the direct and linked refusals for either role, as required at line 301. |

## Before the implementation

### 1. P2 · A later edit can send the second blame to the wrong line

Line 133 says to blame the same line number again. In `skills/external-review/scripts/lib/state-checks.cjs:42–46,77–85`, the input line comes from `HEAD` and the first blame keeps only the commit ID. The design's line-count guarantee at lines 60–64 applies across the move itself. Later commits can shift the record.

In a disposable clone I inserted one blank line after the author response heading in `review/docs/superpowers/specs/2026-12-22-external-review-design/review-7.md` and committed it. The review still passed `check-review.cjs` with no response errors. For the unchanged `keeps` record, `git blame --porcelain -L 43,43 HEAD` gave `340e9ea… 42 43 1`. Reusing 43 in the old file at `340e9ea^` made the modeled state script exit 2 because the file had only 42 lines. Blaming line 42 returned the original record commit `ad150cb`.

Have Task 1 retain the original line number from the first porcelain header's second field. When the blamed commit moved the file, use that number in its parent. Extend the hard-move fixture with a subsequent insertion above its last record and require the record still to date to `LATER`.

### 2. P2 · The filename check treats a broken spec link as a filename

Line 319 checks every non-null spec before `featureReviews`. In `scripts/lib/documents.cjs:172–175,187–194`, an unreadable link stands for itself so the missing-artifact report can quote it. The existing test at `tests/external-review/state-checks.test.cjs:243–258` uses `**Spec:** [brief](../brief.md 'Notes)`.

With that plan, the author's state command without a commit currently returns JSON with `artifact-missing`. The modeled guard instead exited 2 with a filename error about the entire Markdown link. This was the sole failure among the 594 existing tests, contrary to lines 20 and 323–324.

Specify how Task 3 distinguishes an unreadable link from a resolved document path. Keep the raw link for the existing missing-artifact diagnostic and skip review listing for that unresolved reference. Keep the name check for real targets, including the link to `.git.md`. Run the existing broken-link test alongside the new linked-spec refusal.

## Optional

### 3. P3 · Check when the second file reached the fixture

The watcher at lines 386–393 sleeps for 200 ms between checks. Twice I created the folder and review during that sleep, ran `check-review.cjs` successfully and ran the new status command immediately. It showed only the review. After the watcher finished, the same command showed both files. Line 433 would count a silent reviewer as a failure even though the second file arrived after its final check.

Record when the watcher writes the file and compare that with the session's final status call. If the injection was late, rerun the fixture before judging the session. Keep all three pass conditions for a timely injection.

## Evidence

- Read review 1 and its response with `git show HEAD:<path>` and the plan, design and code with `git show 881bdcc:<path>`. Reproductions used temporary clones and fixture repositories with Node 20.20.2 and Git 2.43.0.
- Ran `node --test tests/external-review/*.test.cjs` on a model of the path, history, fixture and cleanup changes. It passed 594 of 594 without the name guard and 593 of 594 with it. Reran the failing test alone and compared both CLI results.
- Compared log and blame with `3c4ddfa`. All 77 additions and 21 records retained their dates before the extra edit. The four approved spec and plan pairs retained 7/6, 10/6, 10/9 and 3/3 rounds. The harness stand-in preserved pre-existing folders, earlier rounds and a second file.
- Ran `node review/scripts/move-reviews.cjs` in a temporary clone with a synthetic answered second plan review. Five files moved, both documents stayed unchanged and the model offered implementation round 1 at the new path with no problems. I did not refresh installations, run live reviewer sessions or perform the four trial rounds.

<!-- author-response -->
## Author response

| Finding | Decision | Where or why |
|---|---|---|
| 1 | fixed | Task 1, Step 4: the second blame uses the line the text has in the blamed commit, from the first line of the porcelain output. Step 2 adds a commit that inserts a line above the records and requires both to keep their commits. |
| 2 | fixed | Task 3, Step 3: the name of the requested document is always checked, that of a spec a plan names only when a file is at that path in the working tree or in `HEAD`. A spec that is not there, also an unreadable link, is `artifact-missing` as today. Step 1 has a test for a missing spec and names the existing test for the link. |
| 3 | fixed | Task 5, Step 1: the waiting process looks every 50 ms and writes down when it wrote the file, the session's output lines carry their time of arrival, and a session whose last status call came before that time is run again and not judged. |
