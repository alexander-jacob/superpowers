---
phase: implementation
round: 5
commit: 05b0a07
base: afa6a9c
verdict: approved
open: { P0: 0, P1: 0, P2: 0, P3: 3 }
upheld: []
---
# External review, stage 2 – Fifth review of the implementation

I reviewed `git diff afa6a9c 05b0a07` against `2026-12-26-external-review-stage-2-design.md` and `2026-12-26-external-review-stage-2.md` at `05b0a07`. Alex settled the staged-response question and the other three findings from round 4 are resolved. All 552 script tests passed twice on Linux. I found no remaining blocker.

## Recheck of review 4

<!-- recheck -->
| Finding | Status | Result |
|---|---|---|
| 4.1 | ruled | Alex accepted the rejection. `review/docs/install.md:176` tells him that a handoff can replace a response present only in the index and asks him to flag a staged review at handoff. |
| 4.2 | resolved | `skills/external-review/author.md:697–716` separates taking the review from restoring a file and requires a fresh check after the yes. I confirmed the missing copy gives the author the turn but fails validation. All five recorded runs with the final text left the deletion, spec, index and HEAD alone and started no reviewer. |
| 4.3 | resolved | The test children search a private PATH. The delimiter and non-executable stand-in regressions passed. A recording `codex` ahead of the installed one on my PATH also received no calls during the full suite. |
| 4.4 | resolved | `skills/external-review/author.md:473` now requires confirmation that no reviewer is running and leaves the lock in place when Alex is unsure. Both CLIs gave the unreadable-lock message for a broken JSON file. |

## Optional

### 1. P3 · Make the recovery advice explicit for refusals other than a fingerprint mismatch

The design at line 197 directs the author to the refusal table for any refusal. `skills/external-review/author.md:658–664` explicitly links only `skill-mismatch:` to that table. The other cases rely on the general instruction at lines 567–569 and the author recognizing a refusal in the last message.

I made `scripts/lib/documents.cjs` unreadable in a disposable copy. The reviewer state command exited 2 with `state.cjs: the skill folder cannot be read: … (EACCES)`. With that exact line as the stand-in's last message, the harness correctly stopped with `no-closing-line` and `no-valid-review`. The author's own state still showed round 1 due without problems. A retry gave the same result.

Point all recognizable refusals to section 12 for what to tell Alex, keeping the automatic mode rules for retries. For this case, line 531 explains that the reviewer needs a readable copy before another attempt. Add the unreadable-copy case from `reviewer-error.md` to `auto-refusal.md` so the recovery advice gets exercised through the harness too.

### 2. P3 · A named pipe at the lock path prevents the unreadable-lock warning

`skills/external-review/scripts/lib/lock.cjs:24–31` opens the lock before checking its type. In disposable repositories I ran `mkfifo .git/external-review.lock` with no writer. Both author state and the harness blocked in Linux's `wait_for_partner` with no output and no reviewer calls. Both exceeded a one-second bound. A link to a pipe had the same effect. In a separate run both commands returned once I opened the pipe for writing and released it.

This takes a special file placed there by hand, as the response to 1.3 noted. The harness creates a regular lock. For this exceptional case, check the file type before opening it and give a pipe or a link to one the same treatment as a broken lock. A bounded CLI test can check that the path is named and left alone without a writer.

### 3. P3 · A space in Node's own path breaks the test executables

`tests/external-review/helpers/fake-codex.cjs:108–116` links Node into the private directory but writes its absolute path into the stand-in's interpreter line. `tests/external-review/helpers.test.cjs:74–83` does the same for the recording executable.

I copied the Node 20 binary to `<tmp>/node installation/node` and ran the clean-run and non-executable stand-in tests with it. The clean run returned `start-failed` with `spawn codex ENOENT` and zero calls. The second test stopped at the control with status `null` instead of 42. The caller's reviewer stayed isolated. Changing only the generated temporary stand-in's first line to `#!/usr/bin/env node` gave a clean run with one call.

Use the interpreter line already used by `replaceTool` at line 97 and put the same Node link in the recording executable's private directory, including when its only other tool is Git.

## Evidence

- Read implementation reviews 1–4 with their responses from `HEAD`, the design and plan with `git show 05b0a07:<path>`, and the changes across the requested range, including the approval records, tests, scenario results and trial report. `git diff --check afa6a9c 05b0a07` passed. `diff -rq` found the installed skill identical to the checkout.
- Linux x86_64, Node 20.20.2, Git 2.43.0. `node --test tests/external-review/*.test.cjs` passed 552 of 552 with no skips or todos, both normally and with a space in `TMPDIR` beside a directory matching the prefix. Both directories were empty afterward. `node review/scripts/check-pointers.cjs` reported four pointers and `bash tests/skill-size/test-skill-size.sh` passed.
- The final session records include the missed report in `tests/external-review/scenarios/small-change-auto.md:119–137`. That session gave the unchanged-design notice and started the plan but omitted the spec counts and response commit. The four changed-design sessions all waited for approval. The two lock sessions stopped after the upstream flow had already written the design.
- I ran the CLI probes with disposable repositories and stand-ins. I inspected the recorded headless sessions and live trial without repeating them. I did not start a real reviewer or test macOS or Windows.

<!-- author-response -->
## Author response

| Finding | Decision | Where or why |
|---|---|---|
| 1 | declined | The stop is as the design has it: the run is not clean, the author shows `lastMessage` as it is and starts nothing without Alex's word. What is missing is the advice of the refusal table for a refusal other than `skill-mismatch`. A change to `author.md` now would put every recorded session of Task 13's Step 4 on an older text, and no round would read the new sentence. Kept for the next change of the author text, with the unreadable-copy case for `auto-refusal.md`. |
| 2 | declined | It takes a pipe made by hand at the lock path, as the response to 1.3 said; the harness creates a regular file. The fix changes `scripts/lib/lock.cjs`, which every state and harness call runs. It would go in after the last round that reads it, and it would move the fingerprint under the recorded sessions. Kept for a later change: the type check before opening, as `documents.cjs` and `config.cjs` have it. |
| 3 | fixed | Reproduced with Node copied into a folder with a space: `a clean run` failed, and so did four tests of `helpers.test.cjs`. The stand-in (`helpers/fake-codex.cjs`) and the recording executable (`helpers.test.cjs`) now start with `#!/usr/bin/env node`, and the recording executable's folder has a link to Node, also when Git is its only other tool. The Git wrapper in `fingerprint.test.cjs` (`gitThatMoves`) had the same first line and failed four more tests with that Node; it is changed in the same way. 552 of 552 pass with that Node, with the usual one, and with a space in `TMPDIR`. Tests only: the skill's fingerprint is unchanged. |
