---
phase: spec
round: 12
commit: b72c5df
verdict: changes-required
open: { P0: 0, P1: 0, P2: 3, P3: 0 }
upheld: []
---
# External review, stage 2 – Twelfth review of the spec

I reviewed `2026-12-25-external-review-stage-2-design.md` at `b72c5df` against its intent, `review/docs/prompts/2026-12-22-initial.md`, the stage 1 and fingerprint designs it retains, and the existing scripts. Dismissing an attempt before starting over covers the three cases from round 11. Two exceptions in the dismissal checks can still let a failed run supply the approval. A killed harness can also leave the author unable to tell Alex what changed.

## Recheck of review 11

<!-- recheck -->
| Finding | Status | Result |
|---|---|---|
| 11.1 | resolved | After I restored the changed note and enabled spec review, the plan reviewer still got `wrong-phase`. Lines 223–235 and 278 allow dismissal without the plan being due or its original `changed` list being empty. After the spec response the plan reviewer got round 1. |
| 11.2 | resolved | A worker in a separate process group wrote the note after the original group had ended. Lines 191, 231 and 248–260 now block the newly due spec until Alex confirms that nothing is running and the attempt is dismissed. |
| 11.3 | resolved | After the reopened spec's response, the old plan command got `not-head` and the new one passed. Lines 159 and 276 let a fresh manual review use that new commit after dismissal. A new implementation head with the same base passed too. Finding 2 concerns a file left over from the failed run. |

## Before the plan

### 1. P2 · A review committed with the reviewer's own response passes the dismissal checks

Line 257 requires Alex to remove commits containing the review from history. The harness check at line 230 excludes only a commit that added the review **without** a response. The distinction matters in the very case at lines 150 and 316.

My implementation stand-in committed an approval with the response marker and “Nothing to answer.” in the same commit, then exited 7. The checker reported `valid: true` and `answered: true`. The working tree was clean. At both the original range and with no range, a fresh author check returned `phases.implementation.approved: true`, no pending review and only `wrong-phase` saying no phase was due. The committed marker removes the file from the waiting reviews (`scripts/lib/documents.cjs:77–84`, `scripts/lib/state.cjs:153–161`).

The record initially stops this as `run-failed`. If dismissal is requested while that commit remains, every condition at lines 227–231 passes. Dismissal clears the only stop and there is no round to rerun, contrary to line 140. Require the harness to refuse dismissal while **any** commit in the history of `HEAD` added that round's review path, regardless of the response marker. Extend the dismissal test at line 320 to the self-answered commit and verify that the same round is due after the history is repaired.

### 2. P2 · A replaceable file left at dismissal can become a valid manual approval

Line 229 and the test at line 320 allow dismissal with a replaceable file still present. Line 257 tells Alex to remove the file. The two instructions give different results for a review of a shorter implementation range.

I requested the first implementation review of B..H. C added `lib.cjs` and H added `manual.md`. A stand-in returned an approval of C..H with the matching closing line and exit 0. Against B..H the file was invalid and **replaceable**. I left it in place as in the dismissal test. After switching to manual mode, fresh author checks without a range, including `--commits-only`, returned a valid author turn with no problems. After I committed the response, even the B..H request reported the implementation approved. The reviewed diff contained only `manual.md`.

Line 159 drops the record check after dismissal. Without a fixed base, `scripts/lib/state.cjs:117–130` then takes the base from the file itself. No manual reviewer had run. The same issue arises with the fallback at line 177. Align dismissal with line 257 by requiring the failed run's file to be gone before dismissal, including when it is replaceable for the original request. Test the switch in a fresh session before the manual command is run, then check that a new manual review still works.

### 3. P2 · A killed harness loses the list Alex needs to settle the changes

Line 193 takes the initial snapshot before the start is written. Lines 125–128 preserve the branch and commit in the start, but the comparison of paths is only in the end. Line 248 sends a cut-off attempt with no end through the same inventory at line 257.

In a temporary checkout I added an untracked `scratch/notes.md` before the run. A worker removed it and exited. I killed the stand-in harness with `SIGKILL` before it could write an end. The group was gone. Git status was clean, the path had no Git history and the fresh state was identical to a run in which the note never existed. Even after checking for survivors, the author cannot name the lost path before asking Alex to confirm settlement.

Keep the initial path list and the values needed for comparison with the start, for example index entries and working file digests. For a cut-off attempt, compare again once the processes have stopped and show the differences before asking for dismissal. Test the deleted untracked note alongside an unchanged pre-existing edit so Alex can tell which path needs attention.

## Evidence

- Read reviews 1–11 and their responses with `git show HEAD:<path>`, documents and scripts with `git show b72c5df:<path>`, and the revision with `git diff d0d832a b72c5df -- <spec>`. Unqualified line numbers refer to the stage 2 spec. Script paths are relative to `skills/external-review/`.
- `node --test tests/external-review/*.test.cjs` passed all 404 tests on Linux with Node 20.20.2 and Git 2.43.0.
- Used `tests/external-review/helpers/repo.cjs` in temporary repositories and linked worktrees, Node stand-ins, fresh `state.cjs` processes for both roles and `check-review.cjs`. Compared Git status, history, diffs and process groups. The stage 2 harness is absent at this commit. I traced its proposed record and dismissal conditions against the observed results.
- `codex --version` reported 0.180.0 and `codex exec --help` listed the proposed flags. I did not run live reviewer sessions, headless author scenarios or macOS tests.

<!-- author-response -->
## Author response

| Finding | Decision | Where or why |
|---|---|---|
| 1 | fixed | "Dismissing an attempt": the harness refuses while any commit in the history of `HEAD` has added the round's review file, with or without a response in it. The condition says why: a self-answered commit leaves no waiting review and a phase that looks approved. Confirmed in `documents.cjs`, where the committed marker takes the file out of the waiting reviews. Test for the self-answered commit added, with the same round due after the repair. |
| 2 | fixed | The exception for a replaceable file is removed: no review file of the round may be in the working tree at a dismissal, and step 1 of the harness starts nothing while one is there. The condition names the shorter implementation range as the reason. Where stage 1 says "print the command again", Alex removes the file first. Tests for the refusal, for the switch to `manual` in a fresh session and for a new manual review added. |
| 3 | fixed | The start of an attempt now holds the note of the project's state. For a cut-off attempt the state script reports whether a process of the reviewer's group still runs and computes `changed` against that note at every call. The author shows it before it asks for the dismissal. Test for a deleted untracked note next to an unchanged earlier edit added. |
