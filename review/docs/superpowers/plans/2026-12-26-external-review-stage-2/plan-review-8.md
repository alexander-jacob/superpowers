---
phase: plan
round: 8
commit: 1bd73a4
verdict: changes-required
open: { P0: 0, P1: 0, P2: 2, P3: 1 }
upheld: []
---
# External review, stage 2 – Eighth review of the plan

I reviewed `2026-12-26-external-review-stage-2.md` at `1bd73a4` against `2026-12-26-external-review-stage-2-design.md`, the stage 1 and fingerprint rules it retains, and the code at that commit. Task 13 now checks the committed response that round 2 reads and the notice for both plan handoffs. Two gaps remain when an approval has been committed, deleted and put back untracked. A document fix can still cost another round, and the proposed history command can miss the earlier addition.

## Recheck of review 7

<!-- recheck -->
| Finding | Status | Result |
|---|---|---|
| 7.1 | open: 2 | Lines 984 and 1007 separate the two questions. The three code cases on line 992 worked from the repository root. From a subfolder the history check missed the same deleted review. |
| 7.2 | resolved | Line 993 requires the response commit and reads it by the id in the round 2 call. I recovered exactly one row for finding 1 at that commit and could distinguish `fixed` from `rejected`. Finding 3 concerns the additional recheck in the stand-in. |
| 7.3 | resolved | Lines 994–996 and 1014 require two runs of each case with the final text. For an unchanged design I got one reviewer call with a manual plan and two with an automatic plan. The scenario checks the message ending the turn in each case. |
| 7.4 | resolved | Line 992 names the approvals due at each response commit. With the specified records I got the spec alone, then the spec and plan, then all three. Asking about the phase just approved gave `wrong-phase` as expected. |

## Before implementation resumes

### 1. P2 · A restored approval needs the current phase's record for a document fix too

Plan line 1007 covers both histories for a code P3, but requires the extra `keeps` for a document P3 only when the review is in `HEAD`. Line 992 tests typos only there. The ordinary rule in `skills/external-review/author.md:260–276` explicitly leaves out the phase being answered. The reason for the exception in spec lines 204–207 applies after a deletion too. `scripts/lib/state-checks.cjs:189–207` still measures from the first addition.

I used the restored review from line 992 with a P3 about a spec typo and a one-round implementation cap. Discovery and the whole-branch range check both gave the author a valid review with no problems. I fixed the typo and committed the response with `keeps: spec` and `keeps: plan`. The validator accepted it, but state reported `unrecorded-change` and `cap-reached` for the implementation. Adding `keeps: implementation` with a reason preserved all three approvals. I reproduced the same loss of the current approval in the spec and plan cases.

Apply the current-phase record rule to both histories. Make it an explicit exception to section 6 and repeat the restored-review case with a document typo at the cap. Check the approvals at the response commit.

### 2. P2 · The history command can look up a different path from the state script

The state script returns paths relative to the worktree root (`scripts/lib/state.cjs:2–4`). The `git log` command on plan line 984 interprets them relative to the caller's directory and allows Git path patterns. Line 1005 puts that command in the author's instructions.

I ran the restored implementation case from `docs/`. State accepted the review and returned `docs/superpowers/plans/2026-12-23-foo.implementation-review-1.md`. Both checks on line 984 came back negative. From the root the log returned the adding commit. Fixing the code on the strength of the two negative results lost approval with `unrecorded-change` and `cap-reached`. In a separate fixture at the root, asking for the history of `foo[1].implementation-review-1.md` found the addition of `foo1.implementation-review-1.md` instead. The actual review path had never been added.

Use the literal history query from plan line 406 at the worktree root, or give that query a quoted `:(top,literal)<reviewFile>` path in place of `--literal-pathspecs`. Keep the separate `HEAD` check. Test the restored case from a subfolder. The full query also found additions on a merged side branch and in a merge itself that the short query omitted.

## Optional

### 3. P3 · Specify how the stand-in carries a finding with an empty upheld list

The direct assertion on the committed row in line 993 works. The extra check using the second behavior needs a fixture detail. In `tests/external-review/helpers/fake-codex.cjs:129–146`, only ids in `upheld` get an open recheck. With a P2, an explicit `open: 1` recheck and `upheld: []` in the behavior, the helper wrote `resolved` and the harness reported a clean run after either decision. A literal review prepared with the original commit failed the round 2 commit check.

Have the runner render the literal `{ path, text }` behavior when the round 2 command arrives, using its commit. The interception described in `tests/external-review/scenarios/README.md:378–381` is one place to do that. With the literal recheck generated at the response commit, I got a clean run after `fixed` and “upheld must list 1.1” after `rejected`. Alternatively, the committed-row assertion alone checks the decision required by spec line 280.

## Evidence

- Read all seven earlier plan reviews and responses, implementation review 1 and spec reviews 7–9 with `git show HEAD:<path>`. Read the documents, scripts, scenarios and trial report at `1bd73a4`. Compared the plan with `3c9f2f1`. Its `git diff --check` passed.
- On Linux x86_64 with Node 20.20.2 and Git 2.43.0, `node --test tests/external-review/*.test.cjs` passed all 528 tests with no skips or todos. `node review/scripts/check-pointers.cjs` found four pointers. `bash tests/skill-size/test-skill-size.sh` passed.
- Used `git archive 1bd73a4` and Node probes in temporary repositories with the project helpers, harness, stand-in, state module, `parseReview` and `check-review.cjs`. A marker alone gave `answered: true` with a missing row. A fenced marker gave `answered: false`, and one response outside it took the fixture to round 2.
- I simulated the author actions and inspected the recorded sessions. I did not rerun headless author sessions, start a live reviewer or test macOS or Windows.

<!-- author-response -->
## Author response

| Finding | Decision | Where or why |
|---|---|---|
| 1 | fixed | Ruling by Alex: fix required, in this form: the rule for an approval that was committed before it was answered is taken out, and the case is a limit. This finding and finding 2 are the third and fourth round in which that rule needed another case, and without the rule the scripts already stop: I committed an approving spec review with one P3, then the response with the fix, and the state script reported `unrecorded-change` and `cap-reached`; a later commit with `keeps: spec` restored the approval. The design has the limit "An approval that was committed before it was answered can cost a step" in place of the paragraph, and a state test for it under "Script tests". Task 13 writes no text for the case, adds that test to `state-checks.test.cjs` and names the limit in `install.md`; the scenario `auto-foreign-review-committed` is gone. |
| 2 | fixed | Ruling by Alex: fix required, in the same form: with the rule gone, the author runs no Git command of its own for it, so no path is looked up from the caller's folder or as a pattern. Task 13, "Interfaces", says so. |
| 3 | fixed | `auto-foreign-review-answered`: the stand-in's second review is a plain clean approval, and the assertion on the committed row at the commit of the round 2 call alone checks the decision that round reads. |

reopens: spec
