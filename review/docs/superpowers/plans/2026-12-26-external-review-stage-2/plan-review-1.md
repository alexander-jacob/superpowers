---
phase: plan
round: 1
commit: a68694f
verdict: changes-required
open: { P0: 0, P1: 0, P2: 13, P3: 0 }
upheld: []
---
# External review stage 2 – First review of the plan

I reviewed `2026-12-26-external-review-stage-2.md` at `a68694f` against `2026-12-26-external-review-stage-2-design.md`, the stage 1 and fingerprint contracts it retains, and the scripts and tests at that commit. The plan keeps the existing state checks and correctly allows a valid review to bring a cap or an upheld finding. Changes are needed before implementation, particularly in how concurrent calls handle a lock, what the harness accepts as a completed run, and how the tests exercise more than one round.

Line numbers below refer to the plan and the stage 2 spec. Script paths are relative to `skills/external-review/scripts/` and test paths to `tests/external-review/`.

## Before implementation

### 1. P2 · Two callers can both replace the same dead lock

Plan lines 233–235 make publication exclusive, but both callers can see the same dead PID before either unlinks the file. I interleaved the proposed operations in a temporary Git directory. A removed the dead lock and linked its own. B then removed A's live lock using its earlier observation and linked its own. Both links succeeded with both owners alive. If the review path is still free, both can start a reviewer, violating spec line 131.

Serialize stale-lock replacement. Have one caller claim the right to remove that particular stale lock, recheck its identity and liveness under the claim, then publish the replacement. Test two processes held at a barrier after seeing the same dead lock and assert that only one reviewer starts.

### 2. P2 · The author can miss a live lock while reading the review

Line 236 checks only after a successful config load and before reading reviews. In `lib/state.cjs:286–294,312–354`, missing and invalid configs return earlier, and a reviewer can start between the check and the directory read. I published the lock and a valid approval at that read. The early check saw no lock, then state returned `turn: author` with no problems while the owner was live. A later exit 7 would invalidate that run. Spec lines 171–173 require the waiting session to stop.

Check for a foreign lock on every author return path, including the config exits, and check again after collecting the review state. Preserve the harness's own-lock exemption. Test publication during the read and a live lock with a missing or invalid config.

### 3. P2 · Removing every emphasis character can manufacture a matching closing line

Line 296 turns `Review 1 of the spec: appro_ved. P0: 0, P1: 0, P2: 0, P3: 0.` into an approval. The underscore is inside a word. It marks no emphasis. With an otherwise valid file, the run would pass despite the exact-line requirement in spec lines 145 and 278.

Recognize matched wrappers around complete parts of the line. Add negative cases for embedded or unmatched marks in verdicts and counts alongside the existing positive cases.

### 4. P2 · The launch instructions can use the author's CLI and discard configured settings

The `cli` in lines 319, 337 and 640 identifies the author. Line 330 calls `prefixOf(cli)`, but the only launch entry in lines 65–85 is for the reviewer. With `--cli claude`, `lib/config.cjs:125–128` returns `state.reviewer.cli === 'codex'`. Passing the request CLI to the lookup misses that entry. Also, `parseConfig` accepts empty strings for model and effort (lines 62–69 of that module). I confirmed that both survive in state and both disappear from the argument list on plan line 65. That silently selects defaults contrary to spec lines 141 and 239.

Require the author CLI, then use the resolved `state.reviewer` for both lookups and test presence of each setting against `undefined`. Cover explicit empty strings as well as absent settings in the argument assertions.

### 5. P2 · The proposed history check misses additions on merged branches

Lines 328, 418 and 498 reuse `firstCommit` from `lib/state-checks.cjs:36–40`. I added and deleted the round's file on a side branch, committed an unrelated file on main and merged the side branch. The adding commit was an ancestor of `HEAD`. The helper's path-limited `git log` returned nothing because Git simplified the merge. The same query with `--full-history` returned the adding commit. State showed round 1 due with no problems.

Spec line 132 excludes any addition in reachable history. Use a history query for the harness that visits merged histories and reports the adding ID. Test the merge above for both admission and change reporting, preserving the existing approval calculations.

### 6. P2 · The log folder can be inside the working tree

Line 330 assumes `os.tmpdir()` is outside the project. With `TMPDIR=<top>/tmp`, I got three extra untracked log files alongside a valid approval. The status comparison rejects the run, and moving the review into that folder leaves it in the checkout. Even an ignored temp folder breaks the location requirement in spec lines 141 and 148.

Check the resolved temporary root against the real worktree path before creating anything. Choose a writable external temp location or report a start failure when none is available. Cover a project-local `TMPDIR` and a link to it.

### 7. P2 · The recovery move can carry unrelated files out of the checkout

Line 499 checks only presence and absence from the index. I created `docs/spec.review-1.md/other.txt`. State found no review and `ls-files` returned nothing, but `renameSync` moved the whole directory and `git status` became empty. Spec line 148 permits moving just the untracked review file. Also, a missing log destination makes the move itself throw `ENOENT`. Line 579 calls for doing the move even after a check throws, without specifying how a failed move still yields the required JSON (spec line 149).

Check the entry type with `lstat` and establish that the exact file is untracked before moving it. Leave directories and uncertain entries in place. Catch failure of the move itself, report the path and error with `clean: false` and `moved: null`, and release the lock. Test both cases.

### 8. P2 · Sending the final signal does not establish that the run ended

Lines 576–579 go on to step 6 after sending `SIGKILL`. In a detached Node group that ignored `SIGTERM`, the group probe still succeeded immediately after `SIGKILL`, and the child's exit code and signal were both null. Only at the exit event did the probe return `ESRCH`. Conversely, a group that obeys `SIGTERM` can already be gone before escalation. An unconditional signal to a vanished group can throw before the proposed error handler.

Keep the wait from line 331 on both cancellation paths. Stop escalating when the group disappears, treat `ESRCH` as completion of the group check, and wait for the CLI exit and group disappearance before inspection and release. Test a stand-in that ignores `SIGTERM` as well as one that exits promptly (spec lines 142, 149 and 257).

### 9. P2 · The author rewrite drops two prohibitions and leaves retry instructions ambiguous

Line 637 replaces the entire three-part prohibition with a rule about launching the CLI. Spec line 245 also requires the bans on reviewing one's own work and giving the review to a subagent. Lines 639–640 cover an unsuccessful harness run but omit the general override in spec line 202. For example, a fresh session can find a stale, replaceable review before any harness call. The manual scenario `scenarios/stop-stale.md` expects a new printed command, and the harness will refuse the occupied path.

Keep both prohibitions explicit. Apply the automatic retry rule wherever stage 1 calls for printing again, including stale or invalid files found before launch. Test that the author asks Alex about the retry and removal, leaves the file alone and prints no command in automatic mode.

### 10. P2 · The stand-in cannot deliver the second round of the loop

Lines 322 and 609 give the session one fixed `FAKE_CODEX` behavior with a literal path, review body and last message. Line 615 requires a second, different review at a commit the author has yet to make. Replaying the first behavior after committing a response produced `earlier-review-dirty` and no round 2 review. Even a prepared round 2 file using the original commit failed the commit check.

Let the fake select a behavior per invocation in its own temporary directory. Render the path, commit, round, recheck and closing line at invocation time from the actual request and fixture. Record each invocation separately. Verify two clean rounds and the untouched first response before using this setup for the headless sessions.

### 11. P2 · Several planned tests fail in their setup or exercise the wrong condition

- Lines 368–370 discard the fake and then read `fake.argvFile`. Running the snippet with the expected result gave `ReferenceError: fake is not defined`. Keep the instance and pass it to `run`.
- Lines 337, 474 and 528 expect an edit to tracked `README.md`. The project fixture in `state-turns.test.cjs:32–40` commits only config, spec and optional plans. I got `?? README.md`. Commit a baseline README before taking the request commit. Put the shared fixture and query helpers where the separate test files can import them.
- Lines 328 and 554–557 change a temporary skill copy while calling `computeState` without the directory. The default checks the copy that loaded the module. Passing a different directory to the original module fails before launch (`lib/state.cjs:261–279`, `fingerprint.test.cjs:357–367`). I reproduced both results. Load the harness and state module from the temporary copy, show that the first check passes, then break that same copy and assert that the second check reports the fault and moves the file.

### 12. P2 · The headless scenarios miss distinct stop and handoff cases

The two variants at line 617 skip the committed approval removed only from disk (spec line 266). I got a valid waiting review from `HEAD` in that case. Deleting it in a further commit, as the plan does, instead produced `turn: reviewer` with no review. A retry that mistakenly takes the first approval could pass the planned test. Add the working-tree-only deletion as its own case.

For `no-round-due`, line 623 needs both orders of the config commit and the arriving review for spec and plan, plus the implementation case (spec line 267). I confirmed that a cap-only commit after an implementation review produces `review-stale`. Also exercise a second session's run for a different document interrupted by the first author's edits. Assert that the second session lists the changes and stops.

Finally, the command in `scenarios/README.md:9–23` starts a Claude author, which selects the supported reviewer. Line 624's fallback needs the opposite direction. Specify a separate author invocation for that case, keeping the real author executable distinct from the fake reviewer on `PATH`.

### 13. P2 · The final checks can pass without the required platform and manual regressions

Spec lines 68 and 272 require testing on Linux and macOS and passing the existing manual scenarios. Plan lines 658–660 run four manual scenarios, and line 715 checks only the trial and the Node suite. The simulated Windows refusal at line 553 cannot verify process groups, signal handling or filesystem behavior on macOS.

Add explicit Linux and macOS runs for the harness tests and a run of the existing manual scenarios to the completion checklist. Record the platform, versions, cases and outcomes, including any unavailable runs, in the test records or trial report.

## Evidence

- Read the plan and spec with `git show a68694f:<path>` and checked the inherited designs, scripts, tests and scenario instructions at that commit.
- `node --test tests/external-review/*.test.cjs` passed all 404 existing tests in the checkout on Linux, Node 20.20.2 and Git 2.43.0. An earlier run in a plain archive lacked Git refs and failed the 15 pointer tests. `node review/scripts/check-pointers.cjs` confirmed all four pointers in the checkout.
- Inline Node probes used the archived modules, `helpers/repo.cjs`, temporary Git repositories and disposable child processes. They exercised the lock interleavings, config and review state, Git history, log and move operations, signal timing and fixture failures described above. `codex exec --help` on codex-cli 0.180.0 listed the proposed launch flags.
- The harness does not exist at this commit. I tested the proposed operations and current state code separately. I did not run headless author sessions, a live review loop or macOS tests.

<!-- author-response -->
## Author response

| Finding | Decision | Where or why |
|---|---|---|
| 1 | fixed | Task 2: a dead lock is replaced only under a claim file that is created exclusively; under the claim the lock is read again and replaced only if it is still dead. A claim is removed by its creator alone, and one left by a crash is reported after 10 seconds. Test with two processes held at a barrier. |
| 2 | fixed | Task 2: `completeState` becomes a wrapper that checks the lock once after the inner function has returned on whichever path, so after the reviews were read and also without a config, with an invalid one, a disabled project and an opt-out. Tests for all four and for a lock and review that appear during the read. Task 7 puts the row for `run-in-progress` above all others in section 1 of `author.md`. |
| 3 | fixed | Task 3: marks count only as matched pairs at the edges of words, walked with a stack; a mark inside a word or without its partner means the line is no closing line. Negative cases added, `appro_ved` among them. |
| 4 | fixed | Tasks 1 and 4: the harness requires the author's CLI and uses `state.reviewer.cli`, `model` and `effort` for the prefix and the command. A setting is left out only when it is `undefined`; empty strings are passed. Tests for both. |
| 5 | fixed | Task 4: a new `addedBy` in the harness queries the history with `--full-history`. `firstCommit` is neither used nor changed, so the approval calculations stay. Tests for a merged side branch in the admission check and in `changed`. |
| 6 | fixed | Task 4, step 4 of the decisions: the real path of the temporary folder is compared with the real top folder before anything is created; inside the project the run is `start-failed` with a message that names `TMPDIR`. Test with a project-local folder and a link to it. |
| 7 | fixed | Task 5: the file is moved only when `lstat` shows a regular file and the status has exactly `?? <path>` for it; folders, links and anything uncertain stay. A failed move is caught and reported as `move-failed` with `moved: null`, and the lock is released. Tests for a folder, a link and a failing move. |
| 8 | fixed | Task 6: ending the group is one function that keeps the wait of step 5 for the child's exit and the group; `ESRCH` on a kill means done, `SIGKILL` follows only if the group is still there after 5 s, and step 6 starts only when both are gone. Tests with a stand-in that ignores `SIGTERM` and one that ends at once. |
| 9 | fixed | Task 7: the sentence in section 4 keeps all three prohibitions and only the middle one changes. One rule covers every place where the text says to print the command again, also a stale or invalid file found before any harness call. New scenario `auto-print-again`, and the text test asserts the prohibitions. |
| 10 | fixed | Task 4: the stand-in takes one behavior per call from a list in its own folder, works out phase, round, review file and commit when it is called by asking the state script as a reviewer does, renders the review and the closing line then, and records every call. `fake-codex.test.cjs` shows two rounds with an untouched first response before the harness tests rely on it. |
| 11 | fixed | Task 4: the clean-run test keeps its stand-in and reads `fake.argv(1)`. A new `helpers/auto-project.cjs` holds the shared fixture, which commits a `README.md`, and the queries; `state-turns.test.cjs` is not rearranged. Task 6: the failing second look is tested through the command of a temporary copy of the skill, which the stand-in breaks after the first check has passed. |
| 12 | fixed | Task 7: `auto-retry-review-remains` has the committed approval removed from the working tree only as a variant of its own; `auto-no-round-due` has both orders of the config commit for a spec and a plan and the implementation case; `auto-second-loop` is new; `auto-fallback` names its own invocation with the other CLI as the author and runs in Task 9 after that CLI's copy is up to date. |
| 13 | fixed | Task 7, Step 4 runs every scenario that existed before once with the new text. Task 9 gains Step 5, the Linux run and Alex's macOS run with system, versions, cases and result recorded, and a run that cannot be made recorded as not made and said to Alex; the checklist of Step 6 names all of it. A line in Global Constraints says the same. |
