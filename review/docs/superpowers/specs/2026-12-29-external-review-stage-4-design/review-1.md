---
phase: spec
round: 1
commit: 9eba267
verdict: changes-required
open: { P0: 0, P1: 1, P2: 5, P3: 1 }
upheld: []
---
# External review, stage 4 – First review of the spec

I reviewed [the stage 4 design](../2026-12-29-external-review-stage-4-design.md) at `9eba267` against its intent, the four designs it keeps in force, the scripts and the tests. It lists no additional sources. The proposed names kept the three phases separate in both harness directions. Moving the reviews can invalidate a legitimate approval or silently approve a later edit.

## Before the plan

### 1. P1 · Moving a review changes which commit counts as its response

Lines 24 and 59 require approvals to survive the switch. In `skills/external-review/scripts/lib/state-checks.cjs:36–39,168–178,190–205`, `firstCommit` uses `git log --no-follow --diff-filter=A`. For [stage 3's approving spec review](../2026-12-28-external-review-stage-3-design/review-3.md) that gives the move `340e9ea` instead of the response `a48ee7e`. The check now compares the reviewed text with the parent of the move, after the author fixed two P3s.

I reproduced this with the stage 4 sequence. A P3 fix in either approving response, or a later recorded `keeps` edit, changed the result from implementation due to `approval-invalid`. Conversely, with unchanged responses, an unrecorded spec edit **in the move commit** passed both approvals. The move itself became the approved state.

Require the switch to preserve the original response commits for approval and reopening checks. Git rename history from the new path found `a48ee7e` here. Check that the migration can identify the original commits and stop if it cannot. Test both a recorded fix that must pass and an edit in the move that must stop.

### 2. P2 · Two matching installations can both use the old paths

Line 59 assumes that changing the scripts in the execution worktree changes the scripts both CLIs run. [The install guide](../../../install.md) lines 25 and 85–101 describe a fixed checkout and a cached copy. In a linked worktree after the move, two copies at `f76e623d6b8d` agreed on spec round 1 at `specs/a.review-1.md`, with zero rounds used and no problem. The same tree with the new lookup was due for implementation.

Before the first post-switch request, compare both installed copies with the switched checkout. Require the author state to show the expected spec and plan counts, both approvals and the new implementation path. Matching each other alone misses this case.

### 3. P2 · Deleting the move script at stage end can undo implementation approval

Lines 59 and 80 put deletion in the last commit. Deleting only `review/scripts/move-reviews.cjs` after the approving response produced `unrecorded-change` and cleared implementation approval. Including an unrelated deletion in that response also conflicts with [stage 1](../2026-12-22-external-review-design.md) lines 298–300. Delete the helper after running it in the switch commit, or explicitly before the first implementation review.

### 4. P2 · An occupied folder path can redirect or prevent the first review

Lines 49–53 assume the new folder is available. With a tracked file `specs/a` beside `specs/a.md`, the reviewer got a turn with no problems and the harness hit `ENOTDIR` in `harness.cjs:28–31`. With `specs/a` linked to another directory, a stand-in following the returned path left `other/review-1.md` there. The harness reported `review-not-listed` and could not move it.

Require the derived name to be one ordinary child of the document's parent. Refuse an existing link or non-directory before granting a turn or starting a run. Test both cases and keep the target untouched.

### 5. P2 · Cleanup tied to a successful move misses failed first rounds

Lines 55, 65 and 72 leave cleanup to the move or its caller. A stand-in created the folder and exited 1 before writing. The harness reported `no-valid-review` and `moved: null`. There was still an empty folder. Conversely, an empty directory already present before a run looks identical after a successful move.

Record whether the folder existed before launch. On an unclean run, after attempting the move, remove only a newly created, still-empty directory, even if there was no file to move. Test both cases and retain a directory containing earlier rounds.

### 6. P2 · The manual status check hides extra files in a new folder

Lines 53 and 57 leave the comparison in `reviewer.md:86–87,202` unchanged. With just the first review, `git status --porcelain` showed `?? specs/a/`. Adding `specs/a/stray.txt` gave exactly the same line. The reviewer cannot verify the one-file rule from that output. Use `git status --porcelain --untracked-files=all` for both snapshots, as `project-changes.cjs:23–26` already does.

## Optional

### 7. P3 · Clarify which missing folder means zero rounds

At line 49, specify absence from both the working tree and `HEAD`. With the only answered review's folder deleted locally, retaining the union in `documents.cjs:60–72,83–99` correctly reported one used round and `earlier-review-dirty`, also after staging the deletion. Add that case alongside the fresh folder test at line 63 to guard against an early return on `ENOENT`.

## Evidence

- Read the documents and code with `git show 9eba267:<path>`. `git grep -n '^reopens: ' 9eba267 -- '*review-*.md'` found records under the new paths.
- Ran `node --test tests/external-review/*.test.cjs` in a temporary clone at `9eba267` on Node 20.20.2 and Git 2.43.0. All 594 tests passed, none skipped.
- Compared state at `3c4ddfa` with the moved files at `9eba267`. In temporary copies I modeled only the new stem, listing directory and review-name pattern. I ran `node review/scripts/move-reviews.cjs` in fixture repositories and checked state before and after the move. With unchanged inputs, implementation round 1 remained due.
- Ran the harness with stand-ins in temporary repositories. All six normal runs were clean. Separate failing runs exercised folder handling. I did not run live CLI reviews or the proposed stage 4 trial.

<!-- author-response -->
## Author response

| Finding | Decision | Where or why |
|---|---|---|
| 1 | fixed | Reproduced: for stage 3's `review-3.md` the scripts' log names `340e9ea`, and `git log --follow` does not trace 10 of the 77 moved files. New section "A moved review keeps its history": a fixed rule on the old name for the adding commit and for the blame of a record line, a line-count check in the move script, and tests for a recorded fix that passes, an edit in the move that stops, and the real files. |
| 2 | fixed | New section "Before the first request after the switch": stage 4 is implemented in the checkout Claude Code reads, Codex's copy is compared with it, and the author's state has to show both approvals, their round counts and the new implementation path before a review is asked for. |
| 3 | fixed | "Stage 4's own reviews": the switch commit runs the move script and deletes it. |
| 4 | fixed | Reproduced the `ENOTDIR`. New section "A folder that cannot be used": the problem `review-folder-blocked` for a document without `.md`, and for a file or a link at the folder's path, with tests that the target stays untouched. |
| 5 | fixed | "After a run that was not clean": the harness notes whether the folder existed, and removes only a folder the run created that is empty, also when no review was written. Tests for both cases and for a folder with earlier rounds. |
| 6 | fixed | Reproduced: one line `?? specs/a/` with one file and with two. "The first round": both status commands in `reviewer.md` get `--untracked-files=all`, and a test session checks it. |
| 7 | fixed | "The names" says that the folder has to be missing in the working tree and in `HEAD`; the test for a locally deleted folder is in "Tests". |
