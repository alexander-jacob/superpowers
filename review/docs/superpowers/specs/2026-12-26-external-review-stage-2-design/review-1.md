---
phase: spec
round: 1
commit: 8d0bdcf
verdict: changes-required
open: { P0: 0, P1: 1, P2: 4, P3: 2 }
upheld: []
---
# External review, stage 2 – First review of the spec

I reviewed `2026-12-26-external-review-stage-2-design.md` at `8d0bdcf` against its intent, `review/docs/prompts/2026-12-22-initial.md`, the stage 1 and fingerprint designs, and the existing scripts and tests. The fresh reviewer, background command and human approval steps fit the brief. The main blocker is that another author can commit an approval before the harness knows whether the run succeeded. The fixes below need no persistent run history.

## Before the plan

### 1. P1 · A second author can take an approval while its reviewer is still running

Lines 125 and 239 require the author to wait and a second call to report `run-in-progress`. But once the reviewer writes a valid file, step 1 returns `no-round-due` before step 2 looks at the lock. Lines 173 and 184 then direct an author to act on the state, and a new session can take the review without calling the harness at all. The state script reads no lock (line 222).

I held a live PID lock in the Git directory and had a child write an approval and wait. A second author query returned `turn: author`, `review.valid: true` and no problems. After a simulated response commit, `phases.spec.approved` was true **before the child exited 7**. The first harness can only report the commit at that point. Both processes were still alive when the approval was taken.

Give a live lock precedence over `no-round-due`. Require an author entering an automatic phase, including one that sees a waiting review, to check for a live run before acting. Re-read state after the run ends. Test with a reviewer paused between writing a valid file and exiting 7. The second session must leave the file alone through cleanup.

### 2. P2 · A delayed caller can move the previous run’s clean review

Steps 1–3 and 7 (lines 131–148) rely on a file absence checked before acquiring the lock. Suppose B passes step 1 while A is reviewing. A then writes a clean review and releases the lock before B reaches step 2. B acquires the lock and its initial status already contains the review. I checked this state with the reviewer request and got `author-turn`. The refusal makes B unclean, and step 7 moves A’s untracked review away.

Make the decision to launch, including the absence check, under the acquired lock. If the file is already there, release the lock and return without launching or moving anything. Test this ordering as well as a call that finds the lock occupied.

### 3. P2 · A retry can return a known failed review to the same author

Lines 148 and 179 leave a staged or committed review in place. On Alex’s instruction to retry (line 182), step 1 returns `no-round-due` and line 173 sends the author back to stage 1. A valid approval left by a failed run already gives `turn: author`, no problems and one round used. I got that result even after deleting the working copy of a committed review, because `scripts/lib/state.cjs:117–119` falls back to `HEAD`. This is the session that saw the failure, outside the later-session limit on line 201.

For that session, require the failed round to be due again with no remaining review at its path before retrying. While state still counts the failed file, keep the stop, tell Alex where it remains and take no findings from it. Test a retry request after a staged approval and after a committed approval removed only from disk.

### 4. P2 · Switching a tracked config to manual can leave no eligible implementation head

Lines 188 and 192 require Alex to change the mode and require a later implementation round to review the response commit. In round 2 I edited a tracked config from `auto` to `manual`. The reviewer refused with `uncommitted-artifact`. After committing the switch, the same request failed with `not-head`. The author state reported no problems in both cases. The original base and the new head passed. See `scripts/lib/inputs.cjs:26–28` and `scripts/lib/state-checks.cjs:288–300`.

Extend the manual-switch scenario on line 246 to a tracked implementation config. Have Alex settle the edit and specify how to refresh the requested head while keeping the base and round. For round 1, ensure the whole-branch review covers that head. For later rounds, allow the intervening config commit explicitly.

### 5. P2 · The second state check can fail after a reviewer has already run

Line 149 assigns an unreadable skill folder exit 2 and says nothing started. Step 6 also needs the skill. In a temporary skill copy, the initial author check passed. After a valid file appeared, a dangling link in the copy made the second check exit 2. Restoring the copy showed a valid waiting approval. Applying the exit-2 path at that point skips the result and cleanup required by lines 143–148.

Reserve that exit for failures before launch. If the second check fails, keep the actual run outcome, report the error with `clean: false`, and still apply step 7 using the original review path and Git status. Test the failure between the two checks.

## Optional

### 6. P3 · The state JSON cannot distinguish a review with a response

For line 146, I got identical author JSON before and after adding a response to an untracked approval. `scripts/lib/state.cjs:145–148` exposes no response flag. Point the builder to `isAnswered` in `scripts/lib/review-file.cjs:37` for the separate file check. This preserves the output contract on line 222.

### 7. P3 · Specify when the timeout appears in manual mode

Lines 218–222 give a default timeout and say state reports it. Line 240 requires the existing manual tests to pass unchanged. `tests/external-review/state-turns.test.cjs:740–769` compares the entire default author result, so adding `timeoutMinutes: 30` there fails the assertion. Specify that an all-manual project with no explicit timeout keeps its existing JSON shape.

## Evidence

- `git show 8d0bdcf:<path>` for the spec, source, inherited designs, scripts and tests. The script paths above are relative to `skills/external-review/`.
- `node --test tests/external-review/*.test.cjs` passed all 404 tests at the requested commit.
- Inline Node probes used `tests/external-review/helpers/repo.cjs`, `state.cjs`, `computeState` and `git status --porcelain --untracked-files=all` in throwaway repositories. The probes exercised the existing state transitions. The launch and cleanup ordering is a walkthrough of the proposed harness.
- `codex --version` reported 0.180.0 and `codex exec --help` listed the proposed flags. I did not run a live reviewer, headless author scenarios or a macOS trial. The stage 2 harness is absent at this commit.

<!-- author-response -->
## Author response

| Finding | Decision | Where or why |
|---|---|---|
| 1 | fixed | The harness takes the lock before anything else, and a live lock is `run-in-progress` whatever the state of the round is (step 1 of "The harness"). The state script reads the lock for the author and reports the problem `run-in-progress` while its process runs; the author then takes no review and starts nothing, and runs the state script again after the run (new section "A run in progress"). The lock remains the only thing stored, and it says nothing about how a run ended. Test with a stand-in that waits between a valid approval and exit 7. |
| 2 | fixed | The check whether the round is due, with the absence of the review file, is now step 2 and made while the lock is held. When it fails the harness removes the lock, starts nothing and moves nothing. Test for a call that gets the lock just after a clean review was left. |
| 3 | fixed | Confirmed: the state script falls back to the copy in `HEAD` (`scripts/lib/state.cjs` line 119). On Alex's word to retry, the author runs the state script and starts only when the same round is due with no review of it; otherwise it stays stopped, says where the review remains and takes nothing from it (step 4 of "After a run that was not clean"). Step 2 of the harness also refuses while the review path is an entry in the index. Headless tests for a staged approval and for a committed one removed from disk only. |
| 4 | fixed | New paragraph in "What the author does": a change to a tracked config during the implementation phase is committed by Alex, and the author asks for the round at the `HEAD` that results, with the base and the round unchanged. A commit that changes only the config file needs no new whole-branch review. Scenario for round 2 of the implementation. |
| 5 | fixed | Exit 2 is now only for failures before the reviewer is started. After that the harness always ends with a result: a failure of the second look makes the run not clean with the error as a reason, and step 7 is applied with the review path of step 2 (step 8). Test for a skill folder that becomes unreadable between the two checks. |
| 6 | fixed | Step 6 says that the state does not report a response and that the harness reads the file for the marker as the scripts do, with `isAnswered` in `scripts/lib/review-file.cjs` named. |
| 7 | fixed | The timeout and the fallback note are reported only when the config sets `auto` for at least one phase; otherwise the output keeps today's form key for key ("The config file"). |
