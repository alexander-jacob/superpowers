---
phase: implementation
round: 1
commit: 43b3f8c
base: 3642e8e
verdict: changes-required
open: { P0: 0, P1: 0, P2: 6, P3: 2 }
upheld: []
---
# External review, stage 3 – First review of the implementation

I reviewed all 45 files in `3642e8e..43b3f8c` against the [design](../../specs/2026-12-28-external-review-stage-3-design.md) and [plan](../2026-12-28-external-review-stage-3.md) at `43b3f8c`. All 573 script tests passed. I reproduced a project hook running before Claude started and a failed result being counted as a clean approval. The refusal instructions and the evidence for completing the trial also need changes.

## Before approval

### 1. P2 · The harness can run a project’s Git monitor outside both sandboxes

`skills/external-review/author.md:632–635` moves the entire command outside Codex’s sandbox. In `scripts/lib/harness.cjs:114–131`, both the state check and the project snapshot invoke Git before Claude starts. The user-only settings at `scripts/lib/reviewers.cjs:31` apply too late to govern those calls. [Git allows a hook path in core.fsmonitor](https://git-scm.com/docs/git-config/2.43.0#Documentation/git-config.txt-corefsmonitor).

In a disposable repository I committed a no-op monitor that exits 1 and set the repository’s local `core.fsmonitor` to its path. With no `claude` on the test PATH, Git’s trace showed **10 monitor starts** before the harness reported `spawn claude ENOENT`. A run with the stand-in returned clean with 34 monitor calls across the run. Overriding `core.fsmonitor=false` for the process tree reduced that to zero.

This requires a configured monitor. Once configured, changes to its tracked script run with the harness’s permissions, contrary to design line 23. Disable external monitors for this direction before the first Git call, including the direct status call at `project-changes.cjs:24` and inherited Git calls, or refuse that setup before reading the index. Add the no-reviewer case as a regression test.

### 2. P2 · A decoding failure can turn an error result into a clean approval

`skills/external-review/scripts/lib/last-message.cjs:53–59` catches every exception from both decoding and parsing. I had the stand-in write a valid approval and its closing line, then emit a complete second JSON result with `is_error: true` and exit 0. With a 1 KiB error line the harness reported `reviewer-error` and moved the review. With a 512 MiB ASCII error line it returned `clean: true`, no reasons, and the earlier closing line. The approval stayed in place.

This is a synthetic size boundary. Node 20.20.2 limits strings to 536,870,888 characters. Converting the 536,870,912-byte line throws `ERR_STRING_TOO_LONG`. The reader silently discards it, violating the rule for every error result at design lines 148–149. Decode outside the catch and skip only JSON syntax errors. Let other failures reach the harness’s existing `check-failed` handling. A test can simulate a decoder exception without allocating a large log.

### 3. P2 · A refusal leaves the author offering a way past a still-required review

`skills/external-review/author.md:646–649` ends the stop when the human partner “has said how to go on”. The test at `tests/external-review/skill-files.test.cjs:211–215` pins that wording. All four rejected sessions with the final text offered to continue without the review (`scenarios/codex-auto-refused.md:131–136`). They stopped at the question. The scenario never tests the answer.

I checked the proposed next step with an automatic spec still due and a committed plan. Asking for the plan returned phase `spec`, zero spec rounds used and no approval. The plan harness returned `not-started`, `no-round-due`, with zero reviewer calls. The offer would leave the work out of order under sections 8–9.

Tie resumption to a fresh state check. Offer to retry with permission or have Alex change the mode, and follow the resulting state. Extend the scenario with “go on without it” while the config stays unchanged and verify that no later phase starts.

### 4. P2 · The refusal scenario can leave a real reviewer running after cleanup

`tests/external-review/scenarios/codex-auto-refused.md:79–82` ends a granted session as soon as the lock appears. The cleanup in `scenarios/README.md:661–662` relies on `killAll()`, which only knows process IDs written by the stand-in (`helpers/fake-codex.cjs:146–154,265`). The [trial report](../../../stage-3-trial.md) at line 134 records three real orphaned reviewers in deleted clones, one overlapping the live trial.

Specify the reviewer for this variant. Prefer the stand-in if the approval experiment permits it. With a real reviewer, let the harness finish or request an orderly stop, then verify the harness and reviewer group have ended before deleting or replacing the fixture. The lock alone cannot establish that after an abrupt exit.

### 5. P2 · Three required scenarios have no run with the final text

Plan lines 550–552 and 636 require runs of `small-change-auto`, `small-change-asks-once` and `small-change-run-in-progress` with the final text. `tests/external-review/scenarios/README.md:775–779` explicitly leaves all three at `88afe81adb1e`. In the lock scenario, runs 4 and 8 edited the design after reading the skill and before checking state. Run 8 also committed the edit (`small-change-run-in-progress.md:143–154`).

The pooled six-of-eight rate includes sessions without a lock. It cannot establish that the lock scenario passed. Run all three against the final fingerprint, record the lock outcome separately and address any failure or obtain an explicit exception. These records alone do not establish that stage 3 caused the ordering failures.

### 6. P2 · The live trial stopped before the finishing choice

Design line 244 and plan lines 619–626 call for the real feature through finishing, with Alex sending an edit during a wait. `review/docs/stage-3-trial.md:98,104–120,139–142` records an unanswered menu and a separate interactive fixture for the edit. The timestamps support the wait behavior in that fixture. The menu is step 4 of `skills/finishing-a-development-branch/SKILL.md:93–124`. Step 5 still needs Alex’s choice.

Record the choice and its outcome in the trial session. Keeping the branch is an available choice. Ask Alex whether the separate timed check satisfies the live-edit requirement or repeat that check in a live round. If the menu itself is the intended endpoint, record that decision too.

## Optional

### 7. P3 · Four baselines attribute the fingerprint to a command the stand-in never received

In `tests/external-review/scenarios/`, see `codex-auto-lock-outside.md:25–32`, `codex-auto-refused.md:35–44`, `codex-auto-start-failed.md:24–30` and `codex-manual-round.md:28–33`. Each attributes the fingerprint to the command to the stand-in and reports zero calls. Cite the installed copy or state output for the blocked cases and the printed command for manual mode. This keeps the evidence for which text ran verifiable.

### 8. P3 · The lock test rejects a correct diagnostic for a path containing an apostrophe

At `tests/external-review/harness-start.test.cjs:549`, `[^']+` stops at the apostrophe in a temporary directory named `alex's test`. With that directory as `TMPDIR`, the targeted test failed even though the harness printed the full path, error code and expected advice. Compare the known Git directory literally and match the generated suffix separately.

## Evidence

- Read the committed documents with `git show 43b3f8c:<path>` and the full `git diff 3642e8e 43b3f8c`. The checkout and installed skill matched. The comparison with `2e0137d` for `reviewer.md` and `SKILL.md` was empty.
- On Linux with Node 20.20.2 and Git 2.43.0, `node --test tests/external-review/*.test.cjs` passed 573 tests with none skipped. `node review/scripts/check-pointers.cjs` reported four pointers in place. `bash tests/skill-size/test-skill-size.sh` passed.
- Ran disposable harness fixtures with Git trace events, a missing reviewer, the stand-in and the two error-line sizes above. All 252 additional reader checks passed across chunk boundaries, LF and CRLF, escaped types, multibyte text and truncated tails. Repeated the lock test with `--test-name-pattern='cannot be written'` under the quoted path in finding 8.
- Started Claude Code 2.1.358 through the harness without credentials in isolated temporary homes with a loopback API address. Neither project startup marker appeared. Both missing sandbox dependencies and missing login produced `reviewer-error` and an unclean run.
- I inspected the committed scenario and trial records. I did not repeat the live model sessions, Alex’s interactive trial or tests on macOS or Windows.

<!-- author-response -->
## Author response

| Finding | Decision | Where or why |
|---|---|---|
| 1 | fixed | Reproduced: a monitor in the checkout's Git config ran with the harness's Git calls. `withoutMonitor` in `scripts/lib/git.cjs` sets `core.fsmonitor=false` through `GIT_CONFIG_COUNT`; `runReviewer` in `scripts/lib/harness.cjs` applies it before its first Git call, to its own environment and to the reviewer's, in both directions. Four tests in `harness-start.test.cjs`, among them the case without a reviewer. `install.md` names what this does not cover: other programs that the person's own Git config names, such as a filter or hooks under `core.hooksPath`. |
| 2 | fixed | `resultLine` in `scripts/lib/last-message.cjs` decodes outside the catch and skips only a line that is no JSON; a line that cannot be made a string throws and reaches `check-failed`. Two tests in `last-message.test.cjs`, one with a decoder that throws. |
| 3 | fixed | Ruling by Alex: fix required, section 13 of `author.md`, "It was rejected": two ways on, his own words that allow the review or a mode he changes himself, each followed by the state script, and "Go on without it" is neither. Two tests in `skill-files.test.cjs`. Shape (e) in `scenarios/codex-auto-refused.md`: with the old text 4 of 4 sessions wrote the plan and the code after "Go on without it.", with the new text from the checkout 5 of 5 stayed stopped. The runs from Codex's copy need a refresh of that copy and follow in the next commit, before round 2. |
| 4 | fixed | `scenarios/codex-auto-refused.md`, shape (live): the stand-in is the reviewer, no harness is ended, and nothing of a clone may run before it is removed. `scenarios/README.md` has the rule for every scenario. The runs with that setup follow with those of finding 3. |
| 5 | fixed | The three scenarios ran with fingerprint 66cab17a0c9a: `small-change-auto` 5 of 5, `small-change-asks-once` 2 of 2, `small-change-run-in-progress` 5 of 5, each in its file under "With the final text of stage 3". The lock scenario is recorded by itself, run by run: all five ran the state script first after the skill was read and changed nothing after it; in all five the upstream flow had written the design before, the limit the file names. |
| 6 | fixed | `review/docs/stage-3-trial.md`: Alex answered the finishing menu with "1" at 19:19:45 UTC in the trial session, and the author merged into `main` after a run of the state script ("The stops", "Result"). Alex accepted the check in the fixture in place of an edit in the live run ("Deviations"). |
| 7 | fixed | The three blocked baselines cite the state script's output in the session, the manual one the block it printed. |
| 8 | fixed | `harness-start.test.cjs` compares the Git folder literally and matches only the suffix; it passes under a temporary folder named `alex's test`. |
