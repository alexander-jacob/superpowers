---
phase: implementation
round: 6
commit: 86a2208
base: 8593367
verdict: approved
open: { P0: 0, P1: 0, P2: 0, P3: 2 }
upheld: []
---
# External review, stage 4 – Sixth review of the implementation

I reviewed all 50 files in `8593367..86a2208` against the [stage 4 design](../../specs/2026-12-29-external-review-stage-4-design.md) and [implementation plan](../2026-12-29-external-review-stage-4.md) at `86a2208`. All 84 moved reviews kept their original commits, and both harness directions preserved earlier reviews and unrelated files through failures and retries. The changes that reopened the implementation left the state results unchanged in 54 comparisons. Two optional clarifications concern the test helper's timeout and the scenario counts.

## Recheck of review 5

<!-- recheck -->
| Finding | Status | Result |
|---|---|---|

## Optional

### 1. P3 · The stand-in's 30-second timeout can leave the harness waiting for a child of Git

The comment at `tests/external-review/helpers/fake-codex.cjs:18–19` says a hanging Git or state script ends the run. The timeout at line 283 kills Git itself. When Git launches a shell command, as in `tests/external-review/harness-runs.test.cjs:32–33`, the harness still waits for the rest of the process group at `skills/external-review/scripts/lib/reviewer-process.cjs:114–117`.

I ran `fakeCodex` with a Git alias that executed a Node process sleeping for 45 seconds and set the harness's `timeoutMs` to 34400. The stand-in logged `ETIMEDOUT` and exited with code 1, but the harness returned `timed-out` after 34.6 seconds. With the delay in Git itself or the state script, the harness returned `ended` after 30.3 and 30.2 seconds respectively.

Clarify that the 30 seconds apply to direct calls. For tests that need a bound on a shell command and its children, pass an explicit harness timeout through `run` in `tests/external-review/helpers/auto-project.cjs:55–58`. Otherwise the default for the group is 30 minutes.

### 2. P3 · The backlog understates the stage 3 scenario runs

[The backlog](../../../stage-2-backlog.md#scenario-records) at lines 101–104 says the automatic scenarios ran in one variant and one session each. At fingerprint `3ebf4297ebb7`, [auto-lock-stops](../../../../../tests/external-review/scenarios/auto-lock-stops.md#final-result) records two sessions in the same variant. The [scenario README](../../../../../tests/external-review/scenarios/README.md#after-the-live-run) at lines 780, 795, 819 and 846 reports 19, 19, 21 and 19 sessions for the 18 scenarios. The 21 include three runs of `auto-stage-1-stops`.

The extra sessions matter when interpreting how often the same variant passed. Say that stage 3 reran one variant of each of the 18 active scenarios and refer to the README for the repetitions.

## Evidence

- Read all five earlier reviews and responses with `git show HEAD:<path>`, located the reopenings with `git grep`, and read the committed design, plan and full diff. I checked the changes in `86a2208` separately. Both roles reported round 6 due with no problems. The checkout and installed Codex skill matched under `diff -rq` and reported fingerprint `931af4b26add`.
- Ran `node --test tests/external-review/*.test.cjs` on Linux with Node 20.20.2 and Git 2.43.0. All 634 tests passed, none skipped. `node review/scripts/check-pointers.cjs` found all four pointers, `bash tests/skill-size/test-skill-size.sh` passed and `git diff --check 8593367 86a2208` produced no output.
- Compared the state CLI at `1bc8d7d` and `86a2208` in a temporary repository and linked worktree. All 54 pairs matched after substituting each copy's fingerprint. Cases included both roles, all phases, invalid document names, a hidden sibling plan, missing and malformed links, unrelated specs and a mismatched fingerprint. I found no callers of the removed return field or harness export.
- With only Git on the test PATH, four fingerprint tests named the missing `sh` and two state tests named the missing `mkfifo`. With a colon in `TMPDIR`, all four fingerprint tests identified the offending path. With spaces and an apostrophe in it, all 68 helper and fingerprint tests passed.
- Compared `firstCommit` with Git log and `commitOfLine` with Git blame at the parents of `340e9ea` and `0fdd067`. All 77 earlier review additions, seven stage 4 additions and 21 record lines matched, including ten files lost by `git log --follow`. All five spec and plan pairs retained approval with round counts of 7/6, 10/6, 10/9, 3/3 and 3/4.
- Replayed `node review/scripts/move-reviews.cjs` at `652472b` in a temporary clone. It moved seven reviews, rewrote 16 links and verified 771 links. The moved files matched `86a2208`, and the spec and plan stayed unchanged.
- Ran both CLI stand-ins with `design.md` and `plans/café [2].md` through the spec, plan, implementation and a reopened implementation round. All eight failures moved the review and restored the prior folder contents or removed the new empty folder. The Claude stand-in's first error survived a later success. All eight retries passed and all phases were approved after the responses. In separate runs an extra file caused `project-changed` and survived the retry in both directions.
- I inspected the [trial report](../../../stage-4-trial.md) and [second-file scenario](../../../../../tests/external-review/scenarios/reviewer-new-folder-second-file.md). I did not repeat the live CLI sessions or run on macOS or Windows.

<!-- author-response -->
## Author response

| Finding | Decision | Where or why |
|---|---|---|
| 1 | fixed | Reproduced: a deadline of 0.5 s ended Git with `ETIMEDOUT`, and the `sleep` it had started through a shell ran on. The comment at `DEADLINE` in `tests/external-review/helpers/fake-codex.cjs` now says that only the process called is ended, and that a test with such a command sets the harness's own timeout through `run` |
| 2 | fixed | The first point under "Scenario records" of `review/docs/stage-2-backlog.md` says that stage 3 ran one variant of each of the 18 active scenarios again, some more than once, and refers to the README for the repetitions |
