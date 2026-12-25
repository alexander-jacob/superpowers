---
phase: spec
round: 10
commit: 66fd55d
verdict: changes-required
open: { P0: 0, P1: 0, P2: 2, P3: 0 }
upheld: []
---
# External review, stage 2 – Tenth review of the spec

I reviewed `2026-12-25-external-review-stage-2-design.md` at `66fd55d` against its intent, `review/docs/prompts/2026-12-22-initial.md`, the stage 1 and fingerprint designs it retains, and the existing scripts. The revisions cover all three cases from round 9. Two recovery rules still need work. A failed plan run can block the spec that must precede its retry, and a fresh session can be offered an approval that omits part of the implementation.

## Recheck of review 9

<!-- recheck -->
| Finding | Status | Result |
|---|---|---|
| 9.1 | resolved | After the spec was reopened, both the stand-in's self-answered approval at exit 7 and a genuine response put the plan back on round 2. Lines 138–144 and 246 now require the failed spec attempt to be reported on the plan request. Finding 1 concerns the reverse dependency. |
| 9.2 | resolved | Committing an unanswered review with a note, even with a later deletion, led to `unrecorded-change` after the P3 fix. The note alone passed. Lines 161–163 and 216 now check the first addition before a start or acceptance. |
| 9.3 | resolved | The checker reported both `valid` and `answered` for the extra response. A fresh manual run reproduced a timed-out approval byte for byte. Line 275 rules out offering either file. |

## Before the plan

### 1. P2 · A failed plan run can block the spec required for its own retry

Lines 138–144 and 246 require the author to settle a failure in any phase before working on another. Line 185 allows a retry only when the failed phase is due. These rules conflict when an earlier phase becomes due, including the config change already in the tests at line 322.

I started with spec review off and plan review automatic in a linked worktree using the main worktree's config. The plan reviewer got its turn. A stand-in exited 7 without a file. After I enabled automatic spec review, both author requests selected spec round 1. The plan reviewer got `wrong-phase`. I also reproduced this with the config unchanged by committing a spec change with `reopens: spec` after the failure. Both requests then selected spec round 2.

The plan's `run-failed` blocks starting the spec. Even if Alex runs the spec manually, line 169 blocks committing its response. There is no plan file to accept and `--close` only ends an open attempt. This leaves no way through the documented recovery steps while keeping the new phase order.

Allow Alex to defer an ended failure with no review left and no outstanding history or process problem. Record the decision against that attempt. Permit only the prerequisite phases to proceed, keeping the failed phase blocked until its own retry or manual takeover. Test a fresh session before and after the spec response, including that the failed plan still needs a decision to retry.

### 2. P2 · A fresh session can offer to take a review of a shorter implementation range

Line 123 records the requested commits. Lines 214–219 and 275 rely on a valid waiting file for acceptance, but do not require a fresh session to validate the file left by the attempt against those recorded commits. This matters before a first implementation review has fixed the base in Git. With no range in the author request, `scripts/lib/state.cjs:117–130` uses the file's own base and head.

I made two commits after base B. C added `lib.cjs` and H added `docs.md`. The request was B..H. The stand-in wrote an unanswered approval for C..H and exited 0. Both `check-review.cjs` and the author check with B..H rejected the base. A fresh `state.cjs --role author --cli claude --phase implementation --document <plan>` and its `--commits-only` check returned a valid author turn. The bytes, branch and head had stayed the same.

The record would still report the failed attempt. The gap is the choice after that stop. If Alex takes the file on the fresh check, all the other acceptance conditions pass. After I committed the response in the fixture, even a request with the original B..H showed `phases.implementation.approved: true`. The reviewed diff contained only `docs.md`, contrary to the whole-branch base required by stage 1 line 141.

For the file left by an attempt, use the request in its start when checking eligibility and again in `--accept`, even when the new session omits the range. Show the mismatch and offer a retry. For a replacement from a manual takeover, check against the command issued for that replacement. Test the shorter range alongside a correct first review recovered without the original conversation.

## Evidence

- Read reviews 1–9 and their responses with `git show HEAD:<path>`, documents and scripts with `git show 66fd55d:<path>`, and the revision with `git diff b561e10 66fd55d -- <spec>`. Unqualified line numbers refer to the stage 2 spec. Script paths are relative to `skills/external-review/`.
- `node --test tests/external-review/*.test.cjs` passed all 404 tests on Linux with Node 20.20.2 and Git 2.43.0.
- Used `tests/external-review/helpers/repo.cjs`, temporary Git repositories and a linked worktree, Node stand-ins, fresh state processes for both roles and `check-review.cjs`. Compared Git history, diffs, status, branch and review digests. The stage 2 harness does not exist at this commit. I traced its proposed decisions against those results.
- `codex --version` reported 0.180.0 and `codex exec --help` listed the proposed flags. I did not run live reviewer sessions, headless author scenarios or macOS tests.

<!-- author-response -->
## Author response

| Finding | Decision | Where or why |
|---|---|---|
| 1 | fixed | "The run record", new rule "A failed run of a later phase does not block an earlier one that has become due": the state script marks such a `run-failed` as set aside when the attempt has ended, its `changed` is empty and no review file of the round is there. The author and the harness go on with the earlier phase, and the same problem is back without the mark when the later phase is due. The conditions are the ones the finding names. No recorded decision of Alex is asked for the setting aside itself, because such a run has left nothing behind and the order of the phases leaves no other choice; his decision is still needed for the retry. Tests and a session scenario before and after the spec response added. |
| 2 | fixed | New rule "A recorded review is measured by the recorded request": for a waiting review whose round has a record, the state script validates against the commits in the start of the last attempt, also when the call names none. `--accept` uses the same request, and with `--over none` requires the commits of the command printed for the manual round. Confirmed in `readPending`, which falls back to the commits the review names. Tests for the shorter range and for a correct first review without a range added. |
