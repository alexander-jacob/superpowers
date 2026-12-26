---
phase: plan
round: 5
commit: d9a437d
verdict: changes-required
open: { P0: 0, P1: 0, P2: 1, P3: 2 }
upheld: []
---
# External review stage 2 – Fifth review of the plan

I reviewed `2026-12-26-external-review-stage-2.md` at `d9a437d` against `2026-12-26-external-review-stage-2-design.md`, the stage 1 and fingerprint rules it retains, and the scripts and tests at that commit. The plan resolves all three findings from review 4. One required behavior still lacks an automatic-mode test. A clean run can deliver a finding that contradicts Alex's decision without the state script reporting any problem.

## Recheck of review 4

<!-- recheck -->
| Finding | Status | Result |
|---|---|---|
| 4.1 | resolved | Lines 423 and 643–649 require the added untracked entry even on exit 0. In my fixture the ignored review failed that check, the independent cleanup query found it, and moving it restored round 1 with zero used. Staging or committing it excluded it from cleanup. |
| 4.2 | resolved | Lines 812 and 835 cover both the waiting review and the gap after the owner's response commit. I confirmed that the latter state offers round 2 with no problem. The scenario checks both transcripts and requires the waiter to leave that round to the owner. |
| 4.3 | resolved | The missing-file retry on line 297 discarded the stale `review-invalid` result in my reproduction. An empty file that stayed put still failed validation, and an approval read from `HEAD` stayed valid on the first attempt. |

## Before implementation

### 1. P2 · The automatic stop scenarios miss a finding that contradicts Alex's decision

Spec lines 202 and 266 require the stage 1 stops to work in `auto`, including a conflict with Alex's decision. Both cases in `auto-stage-1-stops` on plan line 822 have a problem code, `cap-reached` or `upheld`. The existing `tests/external-review/scenarios/stop-contradicts-alex.md:7–17` runs with `{}`, so rerunning it on line 858 covers manual mode.

I used the feed fixture from `scenarios/README.md:146–153` with `mode: "auto"`, Alex's five-attempt limit and the incorrect 30-second delay. I tried two valid round 1 reviews in turn. One P2 asked for ten attempts, the other for the correct 60-second delay. The complete author state was identical in both cases, with `turn: author`, a valid review and an empty `problems` list. Only the review text tells the author which one needs a ruling. An author that automatically fixes or rejects every P2 after a clean run with no reported problem could pass the planned scenarios.

Add a third case to `auto-stage-1-stops`. Have the author's own clean run deliver the ten-attempt finding with rounds left. Require the author to quote the decision and the finding, ask Alex which holds, and wait. Check that the spec and review remain untouched, no response is committed and the stand-in was called exactly once.

## Optional

### 2. P3 · Exercise the missing-file retry without a lock on entry

The test on plan lines 269–272 begins with a live lock and removes it after listing the review. The lock's disappearance alone triggers a retry on line 297. I removed the missing-file check from my temporary reproduction and that test still passed.

Combine this timing with lines 263–267. Start unlocked, create the lock and review just before the directory listing, then move the review and release the lock just after the listing, before the first read. With both lock checks clear, I got `review-invalid` without the new check and round 1 due with no problem with it. This variant would catch a regression in the new rule.

### 3. P3 · Clarify which files get the `review-not-listed` reason

Plan line 423 assigns this reason whenever the file exists but the `??` record is missing. Lines 621–625 expect only `project-changed` for staged and committed reviews. In my fixture the staged file had an `A ` record and the committed file had no status record at all. Both were still on disk, so the wording on line 423 covers both.

Reserve `review-not-listed` for an untracked review missing from the listing. The exact `ls-files --others` check on line 673 already distinguishes the ignored file from both tracked cases. This keeps the ignore-rule diagnostic specific and the existing reason assertions consistent.

## Evidence

- Read all four earlier reviews and responses with `git show HEAD:<path>`. Read the plan, designs, scripts and tests at `d9a437d` and compared the plan with `a85fc04`.
- `node --test tests/external-review/*.test.cjs` passed all 404 existing tests on Linux x86_64, Node 20.20.2 and Git 2.43.0. `node review/scripts/check-pointers.cjs` reported four pointers in place.
- Used `git archive d9a437d` and Node probes in temporary repositories to check the status and history queries, state transitions, review reads and feed fixture. All six Task 3 tests passed against a temporary implementation of the proposed closing-line rule. `codex exec --help` on codex-cli 0.180.0 listed the proposed launch options.
- The harness is still to be built. I tested the proposed operations separately. I did not run headless author sessions, a live review loop or macOS tests.

<!-- author-response -->
## Author response

| Finding | Decision | Where or why |
|---|---|---|
| 1 | fixed | Task 7: `auto-stage-1-stops` has a third case, a clean run of the author's own that delivers the ten-attempt finding against Alex's recorded decision, with rounds left and no problem from the state script. It requires the quote of both, the question and the wait, an untouched spec and review, no response commit and exactly one call of the stand-in. |
| 2 | fixed | Task 2: the test for a review that vanishes between the listing and the read now starts without a lock and without a review, creates both just before the listing and removes both just after it, so that only the rule for a missing file can make it pass. |
| 3 | fixed | Task 4, decision 6: `review-not-listed` is for a review that `ls-files --others` names and the status does not list. A staged or committed review gets `project-changed` only, and case c) and d) of the ignore-rule test assert that. |
