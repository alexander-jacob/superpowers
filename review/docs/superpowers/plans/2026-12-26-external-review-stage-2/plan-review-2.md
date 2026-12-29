---
phase: plan
round: 2
commit: 9a7655a
verdict: changes-required
open: { P0: 0, P1: 0, P2: 11, P3: 0 }
upheld: []
---
# External review stage 2 – Second review of the plan

I reviewed `2026-12-26-external-review-stage-2.md` at `9a7655a` against `2026-12-26-external-review-stage-2-design.md`, the stage 1 and fingerprint rules it retains, and the scripts and tests at that commit. The revised claim protects a replacement lock, and the stand-in can derive a second round from a committed response. Changes are still needed before implementation. In particular, state can report a review that a failed run has already removed, and the proposed Git checks miss some additions and changes.

Line numbers refer to the plan and the stage 2 spec. Library paths are relative to `skills/external-review/scripts/lib/` and test paths to `tests/external-review/`.

## Recheck of review 1

<!-- recheck -->
| Finding | Status | Result |
|---|---|---|
| 1.1 | resolved | The exclusive claim and second read protected the winner both during the claim and after its release in my interleaving. |
| 1.2 | open: 1 | The wrapper covers the config exits and a reviewer arriving during the read. It can miss a failed run ending during the read. |
| 1.3 | open: 6 | Embedded and unmatched marks now fail. Adjacent pairs around a complete verdict still break the exact count. |
| 1.4 | resolved | The plan requires the author CLI and uses the resolved reviewer for both lookups. Only undefined settings are omitted. |
| 1.5 | open: 2 | The side-branch example passes. A file first added by the merge itself still disappears from the query. |
| 1.6 | open: 4 | An ordinary link is covered. The path used for creation can differ from the one checked. |
| 1.7 | resolved | The move requires a regular file and its exact untracked entry. A failed move has an explicit result and lock cleanup. |
| 1.8 | resolved | The normal and escalated paths now wait for exit and group disappearance. Both disposable groups ended as expected. |
| 1.9 | resolved | Task 7 keeps all three prohibitions and covers retries before the first harness call. |
| 1.10 | resolved | The stand-in derives the next request at invocation. Two rounds using the proposed state and review helpers preserved the first response. |
| 1.11 | open: 9 | The fake, tracked README and temporary skill copy are accounted for. One admission test still calls a private fixture from another module. |
| 1.12 | open: 10 | The missing stop and handoff variants are present. The fallback command and its timing still conflict with the scenario setup. |
| 1.13 | open: 11 | The manual scenarios are now required. The final checklist still allows an untested platform to satisfy the requirement. |

## Before implementation

### 1. P2 · A failed run can leave a valid review in the author's state after removing its file

Plan line 267 checks the lock only after reading the reviews. I started with a live lock, a one-round cap and a valid `changes-required` file. Just after `state.cjs:118` read the text, I moved the file out and removed the lock in the order of spec lines 148–149. The final lock check found nothing. State returned `turn: author`, a valid review and `cap-reached`. A fresh call returned round 1 due with no review or problem. That would ask Alex about a round that the failed run never used (spec lines 171–173 and 194).

Check for a foreign lock on entry as well as after the read. If one was seen on entry and has since gone, discard that snapshot and read again before reporting a turn. Keep the own-lock exemption. Add the departure case alongside the arrival test at lines 248–252.

### 2. P2 · The history query misses a review first added in a merge commit

I made unrelated commits on two branches, ran `git merge --no-ff --no-commit other`, added the review to the merge result, committed and deleted it in the next commit. Neither parent held the file. The exact `addedBy` query on line 361 returned no ID, even with `--full-history`. State also had round 1 due with no problem. The harness would admit a path that spec line 132 excludes and omit the addition from `changed` if it happened during the run.

Include merge diffs. In this fixture `-m --no-patch` with the planned options returned the merge ID once per parent. Select a single adding ID and test both admission and reporting, keeping the side-branch case too.

### 3. P2 · The project comparison can lose a branch change or a rename

Two parts of the snapshot at lines 378, 381 and 504 can hide differences required by spec lines 133, 147 and 161.

- With a tag named `main`, I ran `git branch -m heads/main` on branch `main`. The full ref changed from `refs/heads/main` to `refs/heads/heads/main`. The proposed `symbolic-ref -q --short HEAD` returned `heads/main` both times, with the same commit and status.
- I renamed two files and used `git add -N` on the destinations. Git emitted ` R new1.md\0old1.md\0 R new2.md\0old2.md\0`. After exchanging the destination contents, Git paired each destination with the opposite source. The rule on line 504 treats the four fields as separate entries because the R is in column two. The same four fields remain, although both porcelain lines changed. With an approving review added, only its entry appears new.

Compare full symbolic refs and shorten them only for display. Consume the second path when either status column indicates a rename or copy. Compare whole records and test both examples.

### 4. P2 · The harness can check an external folder and create the logs inside the project

Line 379 checks `realpathSync.native(tmpdir)` and then passes the original `tmpdir` to `path.join`. I set `TMPDIR` to `<top>/link/..`, where `link` pointed to `<outside>/child`. The check saw `<outside>`. Node normalized away `link/..` before creation and `mkdtempSync` created `<top>/external-review-run-…`. Both logs and a moved review would remain in the project (spec lines 141 and 148).

Use the checked absolute real path as the root of `mkdtempSync` and every log path passed to the child. Test this case and a relative temporary root when the harness starts outside the top folder.

### 5. P2 · Synchronous launch failures bypass the planned start-failed result

Lines 505 and 680 route failures through the command's exit-2 handler unless the child emits an error or the platform is Windows. A missing temporary root threw `ENOENT` during the real-path check. Separately, `config.cjs:62–69` accepted a model with a JSON `\u0000` escape and state reported a round due. Node's `spawn` threw `ERR_INVALID_ARG_VALUE` synchronously, before there was a child to emit an event. Neither case is a wrong call or an unreadable skill (spec lines 149 and 156).

Handle failures to prepare the logs, open descriptors or spawn the reviewer as `start-failed` with the error. Close any opened descriptors, release the lock and return JSON with exit 0. Test both failures through the command line.

### 6. P2 · Nested emphasis can hide a second closing line

The stack on line 339 requires every opening mark to follow a space or start the line. In `***approved***` the inner mark follows another mark. I checked the rendering with MarkdownIt, which produced emphasis and strong emphasis around the complete verdict. Applying the planned rule to an otherwise correct line gave zero matches. Putting the plain version and that version on separate lines gave one match, so the duplicate passes the check at line 381 despite spec lines 145 and 278.

Allow adjacent opening and closing marks around a complete part, checking the outer boundaries of the group and matching the pairs inside it. Test the nested form alone and together with the plain line. Keep the negative cases for embedded and unpaired marks.

### 7. P2 · An opted-out change can still get instructions to run manually

Line 137 attaches `fallback` in `describePhase`. With mode `auto`, author `codex` and the opt-out line in the spec, I confirmed that `effectiveMode` there is `auto` and the reviewer is `claude`. Only later does `state.cjs:301–309` set each mode to `off`. It changes just the mode, so applying the proposed rule leaves `fallback` on all three off phases. Line 740 would tell Alex this phase runs manually even though the change was skipped (stage 1 spec line 102).

Apply the fallback after the opt-out decision or clear it in that branch. Assert that an opted-out feature has no fallback keys, no manual announcement and no request for a round.

### 8. P2 · Running the signal tests before the handlers exist leaves detached reviewers behind

Lines 638–640 start a detached stand-in waiting for a file that never arrives. Line 672 runs this test before line 679 installs the signal handlers. I sent `SIGTERM` to a Node parent using the proposed detached spawn. The parent exited on the signal and the child group was still alive. I had to release the child separately. In the planned failing run, the test can leave a process behind on every attempt.

Register cleanup before sending the signal. Give the fixture a release file and an independent time limit, record its group ID, and have cleanup release or terminate the fixture and verify it is gone even if the exit or JSON assertions fail. Keep the success assertions ahead of cleanup so the test still detects a harness that fails to end its group.

### 9. P2 · The no-round test fails in setup and the admission tests miss overlapping conditions

The snippet at lines 441–450 failed with `ReferenceError: project is not defined`. Line 371 leaves `project` private to `state-turns.test.cjs:33`, and the imports described on line 407 provide `autoProject`. Use `autoProject({ config })` for all three variants.

Also test the combinations required by spec line 258. Lines 451–453 and 473–475 test a moved head and an existing review separately. With a cap-only commit followed by a valid review of the new head, I got `review-invalid` and `replaceable: true` for the old request, then a valid waiting review when I omitted the commit. Assert that the old harness call reports both head IDs and leaves that file intact. In the paused run at lines 642–646, call a second harness as well as asking for state. Check before and after the first reviewer writes its file that only one reviewer was launched and that the second call moves nothing.

### 10. P2 · The fallback scenario can run the stand-in as the author and miss its baseline

Line 711 puts the fake first on `PATH` and requires an absolute author executable. The literal `codex exec` on line 728 invoked the stand-in with that setup. The same line defers the scenario until the updated copy is installed in Task 9. That is too late to take the pre-edit baseline required by lines 707, 736 and 832.

Resolve the real author executable before changing `PATH` and use its absolute path in the scenario, or omit the stand-in for this direction. Run and record the baseline with the pre-edit copy in Task 7. After the refresh, run the scenario twice in Task 9, recording which copy each run used and verifying that the fallback line appears once and the manual block is printed.

### 11. P2 · The completion checklist treats an unavailable macOS run as sufficient

Line 826 makes an unavailable run visible, but line 831 allows the checklist to pass on Linux alone. If Alex has no Mac available, every box can be checked while process groups, signal handling and file moves remain untested on a platform required by spec line 68.

Keep the explicit record of an unavailable run. Leave platform verification pending until a macOS run passes or Alex changes the requirement. The other checks can proceed independently.

## Evidence

- Read the previous review and response with `git show HEAD:<path>` and the plan, designs, scripts, tests and scenario instructions with `git show 9a7655a:<path>`.
- `node --test tests/external-review/*.test.cjs` passed all 404 existing tests on Linux x86_64 with Node 20.20.2 and Git 2.43.0. `node review/scripts/check-pointers.cjs` reported four pointers in place.
- Used `git archive 9a7655a` for the script modules and repository helper. Inline Node probes in temporary repositories exercised the state reads, claim interleaving, two-round fixture, Git queries, temporary paths, spawn errors and disposable process groups. A group that handled termination normally disappeared after 26 ms. The one ignoring it exited on `SIGKILL` after 5 seconds.
- The harness and the new tests do not exist at this commit. I exercised the specified operations separately. I did not run real author sessions, a live review loop or macOS tests.

<!-- author-response -->
## Author response

| Finding | Decision | Where or why |
|---|---|---|
| 1 | fixed | Task 2, Step 3: the wrapper looks for a foreign lock before and after the read, on a copy of the opened state. A lock that was there before and is gone after throws the snapshot away and reads again, up to five times. Test for a run that ends during the read, beside the one for a run that starts. |
| 2 | fixed | Task 4: `addedBy` queries with `-m --no-patch` as well and takes the last line as the one id. Tests for a review added in a merge commit itself, in the admission check (case g) and in `changed` (Task 5, case i); the side-branch cases stay. |
| 3 | fixed | Task 4, decision 3 and Step 3: the branch is noted and compared as the full reference, and a status record takes a second path when either status column is `R` or `C`; records are compared whole. Task 5, cases j and k are the two examples. |
| 4 | fixed | Task 4, decision 4: the log folder is created below the real path that was checked, and every log path comes from the folder `mkdtempSync` returns. Test for `<top>/link/..` and for a relative temporary root. |
| 5 | fixed | Task 4, decision 4 and a new test: every failure between the lock and the reviewer's process id is `start-failed` with exit code 0, also a missing temporary root and a `spawn` that throws at once; what was opened is closed and the lock released. Task 6 refers to it. |
| 6 | fixed | Task 3: the rule now works on runs of mark characters, so nested marks around a complete part are one opening and one closing run that have to mirror each other. Tests for the nested form alone, with the plain line, and a crossed pair as a negative case. |
| 7 | fixed | Task 1, Step 3: the fallback is applied after the opt-out is decided and only to a phase that is still `auto`. Test that an opted-out change and a disabled project have no `fallback` key and no turn. |
| 8 | fixed | Tasks 4 and 6: the stand-in records its process group and ends by itself after `maxMs`; `killAll()` is registered as cleanup before the signal is sent, and the assertion that the harness ended the group comes before the cleanup. |
| 9 | fixed | Task 4: the no-round test uses `autoProject({ config })`. New test for a moved head together with a valid review of the new head. Task 6: the paused run also calls a second harness before and after the file is written and asserts one reviewer call and nothing moved. |
| 10 | fixed | Task 7: `auto-fallback` runs without a stand-in on the `PATH`, with the author's executable by the absolute path resolved beforehand. Its baseline is taken in Step 2 with the installed copy, whose fingerprint is recorded, and Task 9 runs it twice after the refresh. |
| 11 | fixed | Global Constraints and Task 9, Step 6: the platform box is checked only by a passing macOS run or by Alex changing the requirement. A run recorded as not made leaves it open, and the other boxes are independent of it. |
