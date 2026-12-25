---
phase: spec
round: 11
commit: d0d832a
verdict: changes-required
open: { P0: 0, P1: 0, P2: 3, P3: 0 }
upheld: []
---
# External review, stage 2 – Eleventh review of the spec

I reviewed `2026-12-25-external-review-stage-2-design.md` at `d0d832a` against its intent, `review/docs/prompts/2026-12-22-initial.md`, the stage 1 and fingerprint designs it retains, and the existing scripts. The recorded request catches the shorter implementation range from round 10. The rules for setting a failure aside still block a repaired checkout and allow work to proceed after a timeout while a process can still write. A manual takeover after a reopening also needs a way to identify its new request.

## Recheck of review 10

<!-- recheck -->
| Finding | Status | Result |
|---|---|---|
| 10.1 | open: 1 | With exit 7, no changes and no file, lines 171–178 now let the spec proceed in both original cases. After a change is undone, the same circular dependency remains. |
| 10.2 | resolved | With two commits after B, only the check against B..H rejected the shorter C..H approval. Both checks passed the correct file. Lines 180 and 227 now require B..H for the attempt's file even in a fresh session. Finding 3 concerns a replacement from a new manual command. |

## Before the plan

### 1. P2 · A repaired checkout can still leave the spec and plan waiting on each other

Line 175 requires the attempt's `changed` list to be empty. That list describes the end of the run (lines 124 and 223). It cannot change when Alex settles the reported edits.

In a linked worktree with spec review off, my plan stand-in changed tracked `notes.txt`, left no review and exited 7. I restored the file in the fixture and enabled spec review in the main worktree's config. The branch, commit and clean Git status matched the start. Both author requests selected spec round 1. The plan reviewer got `wrong-phase`.

The recorded change still blocks the spec under lines 178 and 257. Line 196 prevents retrying the plan, there is no file to accept and `--close` only works on open attempts. Even a manual spec review cannot be answered under line 169.

Keep the initial stop for changed paths. Once Alex has settled them, let the harness record his decision to defer that specific ended attempt after checking that no review or unresolved history problem remains. Permit the prerequisite phase to proceed and keep the original failure for the plan's retry decision. Test a fresh session before and after the repair and again after the spec response.

### 2. P2 · A timed-out plan run can be set aside before Alex checks for surviving processes

Lines 173–176 also match a `timed-out` attempt with an end, an empty `changed` list and no review. Line 258 lets the author start the spec immediately. Line 283 requires confirmation only before starting the interrupted round again.

I enabled spec review in the main worktree while a plan stand-in ran in a linked worktree. At the timeout I ended the reviewer's process group and verified that it was gone. A worker in a separate group was still alive. The checkout matched the starting snapshot and there was no plan review. The spec reviewer got its turn, wrote an approval and exited. I then let the worker write tracked `notes.txt`. The write came after both snapshots. The spec approval still passed the author's state check.

Require the warning and confirmation in lines 280–283 before proceeding with **any** phase after a cut-short run. The decision in finding 1 can also record that confirmation. Test the detached worker from line 333 with a newly due spec and verify that no spec run starts before confirmation.

### 3. P2 · A manual takeover after reopening cannot satisfy the old request

I followed the new recovery path with a plan attempt at `ccf8cf8` that exited 7 without changing anything. A commit reopened the spec and its round 2 response moved `HEAD` to `0926c54`. Plan round 1 was due again. For the manual takeover at line 276 the reviewer refused the old commit with `not-head` and accepted the new one. The new review passed both `check-review.cjs` and the author check at `0926c54`. Both rejected it at `ccf8cf8` with a commit mismatch.

Lines 180 and 227 require the old request for both checks because the last attempt is still the failed one. Passing `--over none` fails line 229. A second reviewer at the current commit now gets `author-turn`. I reproduced the same mismatch with a new implementation head and an unchanged base.

When handing the round to Alex, record the replacement command's commit or range against the last attempt id. Use that request for the replacement's validation, acceptance and subsequent state checks. Keep the original request for a file left by the attempt itself. Extend the reopening scenario through a manual plan takeover and a fresh author session, retaining the shorter-range rejection from round 10.

## Evidence

- Read reviews 1–10 and their responses with `git show HEAD:<path>`, documents and scripts with `git show d0d832a:<path>`, and the revision with `git diff 66fd55d d0d832a -- <spec>`. Line numbers refer to the stage 2 spec.
- `node --test tests/external-review/*.test.cjs` passed all 404 tests on Linux with Node 20.20.2 and Git 2.43.0.
- Used `tests/external-review/helpers/repo.cjs` in temporary Git repositories and linked worktrees, Node stand-ins, fresh `state.cjs` processes for both roles and `check-review.cjs`. Compared Git status, branches, commits, diffs and process groups. The stage 2 harness is absent at this commit. I traced its proposed record and decisions against the observed results.
- `codex --version` reported 0.180.0 and `codex exec --help` listed the proposed flags. I did not run live reviews, headless author scenarios or macOS tests.

<!-- author-response -->
## Author response

All three findings are in the ways to go on without a clean run: setting a failure aside, and taking a round over by hand. About half of the findings of rounds 7 to 11 were of this kind. Alex decided on 2026-12-25 to cut these ways instead of adding to them. After a run that was not clean, he settles what it left, the attempt is dismissed, and the round runs again. `--accept`, `--close`, `--retry`, the acceptance, the choice to take a file that a failed run left, the takeover inside an `auto` phase and the automatic setting aside are gone. "The run record", "The harness", "What the author does" and "Testing" are rewritten for this, and "Approaches" and "Non-goals" name the decision.

| Finding | Decision | Where or why |
|---|---|---|
| 1 | fixed | The automatic setting aside is removed. "Dismissing an attempt" records Alex's decision about one specific attempt, after the harness has checked that no review and no unsettled history of that round is left; the paths in `changed` are his to settle, and the dismissal records that he has. "When an earlier phase becomes due after a later one's run failed" says that the earlier phase goes on after the dismissal and that the later round then starts as a new attempt. Tests under "Dismissal". |
| 2 | fixed | No phase goes on past a run problem of any phase: step 1 of the harness and the author's table. A cut-short attempt is dismissed only with `--nothing-running`, which the author passes after Alex's confirmation, so no spec run starts before it. Test with the detached worker and a spec that became due added under "Dismissal" and "Cut short". |
| 3 | fixed | There is no takeover inside an `auto` phase and no acceptance any more, so no replacement has to be measured by an old request. "A round that Alex wants to run by hand" is a round in `manual` mode after the dismissal, and its review counts as in stage 1, at the commit of the command the author prints then. The rejection of a shorter range from round 10 stays, in "The same file" and in the tests. |
