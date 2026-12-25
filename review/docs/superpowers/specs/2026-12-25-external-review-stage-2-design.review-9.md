---
phase: spec
round: 9
commit: b561e10
verdict: changes-required
open: { P0: 0, P1: 0, P2: 2, P3: 1 }
upheld: []
---
# External review, stage 2 – Ninth review of the spec

I reviewed `2026-12-25-external-review-stage-2-design.md` at `b561e10` against its intent, `review/docs/prompts/2026-12-22-initial.md`, the retained stage 1 and fingerprint designs, and the existing scripts. The revisions cover the six cases from round 8. Two decisions still matter before the plan. A later phase needs to check the runs behind the approvals it relies on, and an acceptance or retry can start the history check too late.

## Recheck of review 8

<!-- recheck -->
| Finding | Status | Result |
|---|---|---|
| 8.1 | resolved | The two worktrees had distinct Git directories even at the same commit. Line 121 separates their records. Lines 212–219 also check the last attempt and write the acceptance together within one worktree. |
| 8.2 | resolved | Both the original P2 and the manual approval validated for the same round. Their digests differed. Lines 126 and 146–152 now check only the newer acceptance, so restoring the P2 stops the author. |
| 8.3 | resolved | Removing the P2 cleared the cap and put round 1 back on the reviewer’s turn. Lines 163, 243 and 277 now cover a missing accepted file, including an acceptance without an attempt. |
| 8.4 | resolved | After a clean run, committing the unanswered review with a note led to `unrecorded-change` after the P3 fix. The note alone passed. Lines 161 and 242 distinguish those histories. Finding 2 concerns an addition before the commit used for that comparison. |
| 8.5 | resolved | The grant cleared `cap-reached` and left `upheld`, including on the final check. Line 231 now requires the message decision first in both states. |
| 8.6 | resolved | After both exit 0 and a signal, a child in the reviewer’s group changed a tracked file after the CLI exited. Lines 131 and 196 now wait for the group before the snapshot and count a timeout during that wait. |

## Before the plan

### 1. P2 · A fresh plan request can miss a failed run of the reopened spec

Lines 138–144 say to check all rounds of “this phase”. They do not say which other phases to check when the author asks about a plan or implementation. Checking the requested phase and the phase due leaves a gap in the promise at lines 40 and 279, even in the same working tree.

I approved a spec in a fixture and committed a plan review whose P2 fix changed the spec and recorded `reopens: spec`. A plan request correctly selected spec round 2. The stand-in for that round committed an approval with its own response and exited 7. I then started a fresh author process with the plan as its request. It returned `phases.spec.approved: true`, `phase: plan`, round 2, `turn: reviewer` and no problems. The reviewer also got the plan turn. After an approving plan review and response, the implementation was due.

Both the requested and the due phase are now the plan. Only the spec record can expose the failure. The current script assesses approvals across phases before selecting the turn (`scripts/lib/state.cjs:311–322,351–362`). Require the author’s state check to report unsettled runs for every enabled approval it uses to advance this feature, including the linked spec when checking a plan. Identify the affected phase and round so the author can apply line 275 there. Test resuming directly at the plan after both a failed spec run and a genuine spec response.

### 2. P2 · An acceptance or retry can hide the first commit of the review

Line 161 looks only at commits **after** the recorded commit. For a manual fallback, lines 125, 212–217 and 250 let the author record the current `HEAD` after the review has already entered history. There is no earlier attempt to compare with.

I used a Codex author in an `auto` phase and a manual approval with one P3. Before reporting back, I committed a note together with the unanswered review. At the original request the author got a valid review with no problems. The file had no response, its digest matched, and there were no commits after the proposed acceptance. The final `--commits-only` check passed too. Committing the response with the P3 fix then gave `unrecorded-change` at the plan handoff. Committing the note alone passed.

I also committed the deletion of the premature review. Both roles then got the reviewer turn for the same round. A fresh review at that new head and a response with the fix still gave `unrecorded-change`. The scripts measure from the first addition anywhere in the history of `HEAD` (`scripts/lib/state-checks.cjs:36–39,189–204`). A retry can therefore lose the same evidence as an acceptance.

For an unanswered automatic round, check whether the review path already has a first addition in the history of `HEAD` before recording an acceptance or starting a retry, as well as when taking the file. If so, show that commit and use the history stop at line 275. Test the fallback and the add-then-delete case alongside the unrelated note.

## Optional

### 3. P3 · Offer only choices the harness can record

Lines 269–273 offer to take a valid uncommitted review after a failed run. My stand-in included a response marking its own P2 fixed. The checker returned both `valid: true` and `answered: true`, and the author had a valid pending review. Line 214 rightly refuses to accept it. Asking the same question again under line 219 cannot make that choice work.

Similarly, after a timeout I removed the approval, confirmed the reviewer turn and ran a separate successful stand-in for the manual round. It produced byte-for-byte identical text. Line 217 refuses that digest even after the second run. Explain these refusals up front and offer a fresh review when the current file is ineligible. Keep the prohibition on taking the interrupted run’s file.

## Evidence

- Read all eight reviews and responses with `git show HEAD:<path>`, the documents and code with `git show b561e10:<path>`, and the revision with `git diff 65db771 b561e10 -- <spec>`. Unqualified line numbers refer to the stage 2 spec. Script paths are relative to `skills/external-review/`.
- `node --test tests/external-review/*.test.cjs` passed all 404 tests on Linux with Node 20.20.2 and Git 2.43.0.
- Used `tests/external-review/helpers/repo.cjs` in temporary repositories and a linked worktree, Node stand-ins, fresh `state.cjs` processes for both roles and `check-review.cjs`. Compared Git directories, history, file contents, digests and process groups. The stage 2 harness is absent at this commit. I traced its proposed decisions against those observations.
- `codex --version` reported 0.180.0 and `codex exec --help` listed the proposed flags. I did not run live reviewer sessions, headless author scenarios or macOS tests.

<!-- author-response -->
## Author response

| Finding | Decision | Where or why |
|---|---|---|
| 1 | fixed | "The run record", first check: the state script looks at the records of all rounds of all three phases of the feature, whichever phase is asked about and whichever is due, and names the phase and the round of each problem. "What the author does" has a row for a run problem of another phase. Test and scenario for a resume at the plan after a failed and after a genuine spec response added. |
| 2 | fixed | "The same file" now requires that no commit in the history of `HEAD` has added the review file, before or after the recorded commit, also after a deletion. New check "Was the review committed too early?" reports it in an `auto` phase without waiting for a record, so before an acceptance, a first attempt and a retry; `--accept` lists the condition. Tests for the fallback and for add-then-delete added next to the unrelated note. |
| 3 | fixed | "A valid review after a stop", first case: "take it" is offered only for a file the harness can accept. For a file with a response, for the file of a run that was cut short, and for a manual round that reproduced a timed-out run's bytes, the author says so at once and offers only a fresh review. Scenarios added. |
