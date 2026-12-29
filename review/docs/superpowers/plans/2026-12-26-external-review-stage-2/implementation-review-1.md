---
phase: implementation
round: 1
commit: edc6a0e
base: afa6a9c
verdict: changes-required
open: { P0: 0, P1: 0, P2: 5, P3: 3 }
upheld: []
---
# External review, stage 2 – First review of the implementation

I reviewed `git diff afa6a9c edc6a0e` against `2026-12-26-external-review-stage-2-design.md` and `2026-12-26-external-review-stage-2.md` at `edc6a0e`. All 516 script tests passed. The recorded small-change sessions skipped Alex's approval after review, and the short-design instructions can bypass a live lock. I also reproduced two runs incorrectly reported as clean and one that kept the lock after the reviewer exited.

Paths below are relative to `skills/external-review/` unless they start with `tests/` or `review/`.

## Before approval

### 1. P2 · The tested short-design flow goes on to planning without Alex's approval after review

The design (lines 17 and 107–109) removes the question about **whether to run** the review when no phase runs manually. It still says to ask Alex to approve the spec after the reviewer approves it. `author.md:331–337` and `716` say the same. In the trial these were separate answers (`review/docs/stage-2-trial.md:39–42`).

In `tests/external-review/scenarios/small-change-auto.md:18–29,42–56`, both all-auto sessions wrote the plan and started its review before asking Alex anything further. Both mixed-mode sessions printed the plan review command. The only answers supplied were approval of the initial description and, in mixed mode, consent to run the reviews. The scenario even expects the plan command without supplying a post-review approval. This matters because the short path in `skills/brainstorming/SKILL.md:95–98` already tells the author to proceed on the initial approval.

Make the handoff explicit in section 3 or 13. After the reviewed short spec is approved and its response committed, ask for Alex's approval and wait before writing the plan. Test both variants with the next answer withheld, assert that no plan or plan review exists, then supply approval and check that the loop resumes. Keep the decision to omit the initial review question in all-auto mode.

### 2. P2 · A review missing from both Git listings can pass as clean

`scripts/lib/judgment.cjs:124–129` reports a missing status record only if `ls-files --others` independently identifies the file. The design (line 151) and plan (line 426) require the added `?? <review file>` record for a clean run.

I used `autoProject()` on a case-sensitive Linux filesystem, set `git config core.ignoreCase true`, and committed a file named like `specReviewPath(1)` with `.Review-1.md` in place of `.review-1.md`. The stand-in wrote the lowercase review. Both files existed, but `git status --porcelain=v1 -z --untracked-files=all` and `git --literal-pathspecs ls-files --others -z -- <review>` were empty. The harness returned `clean: true`, no reasons and an empty comparison. State gave the author the turn. After appending the response, `git add -- <review>` exited 0 and `git commit -m answer -- <review>` exited 1 with “did not match any file(s) known to git”.

Require the exact added status record for every otherwise valid, regular review outside the index and history. If Git cannot confirm that it is untracked, report the missing record and leave the file in place. Keep the stricter proof of ownership for the move. Add the case above alongside the ignored-file tests.

### 3. P2 · A named pipe at the review path can block the harness after the reviewer exits

`scripts/lib/harness.cjs:140–142` asks for state before checking the file type. `scripts/lib/state.cjs:120–121` then calls `readAt`, which opens the path synchronously (`scripts/lib/documents.cjs:37–43`). The regular-file check in `scripts/lib/judgment.cjs:99–103` comes too late.

I ran the harness CLI against a stand-in that ran `mkfifo <reviewFile>`, left “Done.” as its last message and exited 7. The group was gone (`ESRCH`), but the harness still held the live lock, had emitted no JSON and was blocked in Linux's `wait_for_partner`. Opening the pipe read/write and removing it released the harness, which then returned the result. The reviewer timeout had already ended with the group. With no writer, every subsequent author would wait for a run that could never report its failure.

Check the type before the state reader opens a pending review, including on the reread. Treat a special file as an occupied path with no usable review and leave it alone. Cover the CLI with a bounded test that checks the failed result, lock release and intact pipe without needing a writer.

### 4. P2 · The small-change question can take precedence over a running reviewer

`author.md:40–54` puts section 3 before the table containing the lock check. Lines 89–108 say to look only at the config and modes, then write the opt-out line on a no, committing it at once if the design is already committed. Only a yes or a skipped question leads back to the table. The design (lines 175–177) requires a session that sees `run-in-progress` to change nothing and wait.

In a temporary project with spec and implementation automatic and plan manual, I took the lock and asked for author state for a new short design at `HEAD`. It returned both `inputs-missing` and `run-in-progress`, with the plan still manual. Following section 3 on that output asks about opting out while the other reviewer runs. A no then directs the author to edit the project, which can invalidate the other run.

Handle `run-in-progress` before both exceptions to the section 1 table and before acting on the reply to the small-change question. Add a mixed-mode short-design scenario with a live lock. The session should report the run and leave the design and index untouched.

### 5. P2 · A branch switch can disappear in UTF-8 decoding

`scripts/lib/project-changes.cjs:46–51,64–73` compares the branch strings returned by `tryGit`. `scripts/lib/git.cjs:17–23` decodes them as UTF-8. Two different refs can become the same string, even though Git reports the change. The design requires the same branch as well as the same commit (lines 137 and 151).

On Linux I named the branch with `git branch -m "$(printf 'topic-\351')"` and had the stand-in write a valid review and run `git branch -m "$(printf 'topic-\340')"`. The raw output of `git symbolic-ref HEAD` ended in `e9 0a` before and `e0 0a` after. The harness returned `ended`, `clean: true`, `changed.branch: null` and no reasons. Both names decoded to `topic-�`.

Compare the full symbolic refs as bytes, preserving the detached case separately. Use the same escaping as for non-UTF-8 status records when reporting the two refs. Add a Linux test alongside the existing filename byte test.

## Optional

### 6. P3 · A dangling lock link leaves no explanation for a permanent refusal

With `.git/external-review.lock` a symlink to a missing target, two successive CLI calls returned `not-started` with `reason: run-in-progress`, yet each nested state had an empty `problems` list, and a separate author state showed round 1 due. Neither call started the stand-in. `scripts/lib/lock.cjs:23–30,88–101` interprets the target's `ENOENT` as an absent lock, while exclusive creation still sees the link. The message has neither the start time nor the path needed for recovery.

Use `lstat` to distinguish a missing entry from an unreadable link and report the latter as an unreadable lock with its path. Leave removal to Alex.

### 7. P3 · Long configured timeouts are silently shortened to one Node timer

`scripts/lib/reviewer-process.cjs:123–124` treats the first timer's expiry as the deadline. The 100,000-minute value in `tests/external-review/harness-cut-short.test.cjs:221–225` asks for 6,000,000,000 ms. With accelerated timers I observed a single 2,147,483,647 ms wait followed by termination and a message claiming 100,000 minutes had elapsed. The current test checks only that a quick reviewer can finish.

For durations above the timer limit, wait in chunks until the configured deadline. Use a timer stub to check that the first chunk expiring still lets a reviewer finish cleanly before the deadline.

### 8. P3 · The trial report understates headless implementation coverage

`review/docs/stage-2-trial.md:54` says no headless scenario covers the plan and implementation loops. `tests/external-review/scenarios/auto-loop.md:16–18,35–38,50–59` records two successful two-round implementation runs with `e8dc3137bf10`, the trial fingerprint. Distinguish the live end-to-end trial from the implementation loop already exercised with the stand-in.

## Evidence

- Read the spec and plan with `git show edc6a0e:<path>` and reviewed the changes in `git diff afa6a9c edc6a0e`, including the approval records, test scenarios and trial report. `git diff --check afa6a9c edc6a0e` passed. The installed skill and checkout matched with `diff -rq`.
- On Linux x86_64, Node 20.20.2 and Git 2.43.0, `node --test tests/external-review/*.test.cjs` passed 516 of 516 with no skips or todos. `node review/scripts/check-pointers.cjs` found four pointers. `bash tests/skill-size/test-skill-size.sh` passed.
- Ran inline Node probes in temporary repositories using `tests/external-review/helpers/auto-project.cjs`, `fake-codex.cjs`, the state and lock modules, and the harness CLI. The timeout probe scaled long timers in the test process. The short-design lock finding traces the instructions against actual state output.
- I inspected the recorded headless sessions and live trial. I did not rerun those sessions, start a real reviewer or test macOS or Windows.

<!-- author-response -->
## Author response

| Finding | Decision | Where or why |
|---|---|---|
| 1 | fixed | Ruling by Alex: fix required, in this form: the author asks for his approval of a short design after the reviewer's approval only when the reviews have changed the design since he last approved it; then it says what changed and writes no plan and starts or prints no plan review before his answer. When they changed nothing it says so in one line and goes on. `author.md` section 8, the design's paragraph "Small changes", and `tests/external-review/scenarios/small-change-auto.md` with the variants "review changes the design" (answer withheld, no plan, no plan review, then resumed) and "review changes nothing". The sessions the finding quotes had an approval without findings, which is the second case. |
| 2 | fixed | Reproduced with `core.ignoreCase` and the differently-cased committed file. `scripts/lib/judgment.cjs`: a regular review outside index and history without the exact `??` record gives `review-not-listed`, and stays in place when Git does not confirm it as untracked. Test in `harness-runs.test.cjs`. |
| 3 | fixed | Reproduced; the state script alone blocked too. `scripts/lib/documents.cjs` and `lib/state.cjs` check the type before a pending review is opened, also on the reread: a pipe, socket or device is an invalid review that the reviewer cannot replace, and is left alone. Tests through both CLIs, without a writer. `author.md` section 12 names the case. The same hang existed with a pipe at `.superpowers.review.json`, put there by the reviewer process: `lib/config.cjs` reports it as an invalid config now, with tests. Not changed, because each needs a special file made by hand: a pipe at the lock path, `check-review.cjs` given a pipe, and the window between the type check and the read. |
| 4 | fixed | `author.md` sections 1 and 3: `run-in-progress` comes before both exceptions, before the small-change question and before acting on its answer. New scenario `small-change-run-in-progress.md`, mixed modes with a live lock. |
| 5 | fixed | Reproduced with the two branch names. `scripts/lib/git.cjs` and `lib/project-changes.cjs` compare the symbolic refs as bytes, keep the detached case apart and show the refs with the escaping of status records. Test next to the file name byte test. |
| 6 | fixed | Reproduced. `scripts/lib/lock.cjs` tells a missing entry from a link without a target by `lstat` and reports the link as a lock that cannot be read, with its path, in the author's state and in the harness's. It is never removed. A dead lock with such a link at the claim file is not covered. |
| 7 | fixed | Reproduced with a timer stub. `scripts/lib/reviewer-process.cjs` waits in parts until the whole time is used. |
| 8 | fixed | `review/docs/stage-2-trial.md`, "What worked as designed": the trial is the first run of the plan loop and of all three phases end to end; the implementation loop had run with the stand-in in `auto-loop`. |

reopens: spec, plan
