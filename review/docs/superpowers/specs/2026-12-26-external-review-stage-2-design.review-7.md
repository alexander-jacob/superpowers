---
phase: spec
round: 7
commit: f1898db
verdict: changes-required
open: { P0: 0, P1: 0, P2: 1, P3: 1 }
upheld: []
---
# External review, stage 2 – Seventh review of the spec

I reviewed `2026-12-26-external-review-stage-2-design.md` at `f1898db` against its intent, `review/docs/prompts/2026-12-22-initial.md`, the stage 1 and fingerprint designs, and the code. Line 109 follows Alex's ruling on implementation finding 1.1. In all four recorded sessions where the review changed the short design, the author waited for approval before planning. One handoff still needs a rule because fixing an optional finding can cost another implementation round.

## Recheck of review 6

<!-- recheck -->
| Finding | Status | Result |
|---|---|---|
| 6.1 | resolved | Line 202 uses the round number even when the file is committed. Checking the whole-branch base caught the shorter range in both cases. I got `review-invalid` for the untracked file and both `base-changed` and `review-invalid` for the committed one. Matching ranges passed. |

## Before the plan resumes

### 1. P2 · Fixing a P3 during handoff of a committed approval can force another round

Lines 200–204 and 221–224 allow a new session to take a valid, unanswered review on Alex's word, including one already committed. Line 198 explains why the first addition of the path matters on a retry. The same issue arises on a handoff without any failed run or retry.

I set the implementation cap to one. The harness delivered a clean approval of `56fc90a..61a3036` with one P3 for a typo in a comment in `first.js`. I committed just the review at `8c3596c` to carry it into a linked worktree. Discovery, the whole-branch range check and the check just before the response all gave the author the turn with a valid review and no problems. I then committed the response and the typo fix together at `f3dfe92`. State returned `approved: false`, `unrecorded-change` for `first.js` and `cap-reached`. Both controls reached approval in one round, one with the same fix and the review first added in the response commit, the other with the earlier addition and the P3 declined.

`skills/external-review/scripts/lib/state-checks.cjs:185–207` measures changes from `8c3596c`. A `keeps` record cannot cover the code edit. A `reopens` record left the cap stop in place. This contradicts the stage 1 rule that a P3 fixed in the response needs no confirming round (lines 99 and 299–300).

Specify how to handle an approval already in `HEAD` before applying a P3. One option with the current scripts is to decline a P3 that would change the covered code and record why. If Alex wants the fix included in that round, explain that the review must first be available uncommitted with no earlier addition in the branch history. Leave any history changes to Alex. Extend the matching-base handoff on line 271 through the response commit at the cap and assert that the phase is approved.

## Optional

### 2. P3 · Check that Alex sees the unchanged-design notice when planning starts immediately

Line 109 calls for a line saying the short design was approved unchanged. In both all-auto runs the line fell between commands and was absent from the message announcing the plan review (`tests/external-review/scenarios/small-change-auto.md:96–101`). The scenario README at lines 410–415 explains why only the message ending the turn is sure to reach Alex.

Extend line 127 to cover this transition between phases. Include the notice in the next message that ends the turn, above the plan review announcement or manual block, and check that message in the scenario. This keeps the immediate move to planning that Alex chose.

## Evidence

- Read the six spec reviews and responses and the reopening implementation review with `git show HEAD:<path>`. Read the documents, scripts, trial and scenarios with `git show f1898db:<path>`. Compared the spec with `1d1089d` and `edc6a0e`.
- `node --test tests/external-review/*.test.cjs` passed 528 of 528 on Linux x86_64, Node 20.20.2 and Git 2.43.0. `node review/scripts/check-pointers.cjs` found all four pointers.
- Inline Node probes in temporary repositories used the project's `auto-project.cjs`, `fake-codex.cjs` and `repo.cjs` helpers, the harness, state and lock modules, and Git worktrees. I checked the ranges and handoffs above, a live lock before a short design exists, and unchanged, P3 and two-round P2 responses in automatic, mixed and manual configurations.
- I inspected the recorded author sessions and trial. I simulated the author actions in the probes and did not rerun headless sessions, launch a live reviewer or test macOS or Windows.

<!-- author-response -->
## Author response

| Finding | Decision | Where or why |
|---|---|---|
| 1 | fixed | Confirmed in `approvedCommit` and `unrecordedChange` of `scripts/lib/state-checks.cjs`: changes count from the commit that first added the review, and no record covers code. New paragraph "An approval of the implementation that is already committed" in "Who answers a review": the session declines a P3 whose fix would change the code, tells Alex which fixes wait and the two ways to get them, and leaves the history to him. "Testing", *Sessions*, has the handoff through the response commit with no round left and the phase approved. |
| 2 | fixed | The paragraph on the start line: the line about a short design that was approved unchanged stands in the next message that ends the turn, above the start line or the block of the plan's first round. "Testing", *The loop*, checks that message. |
