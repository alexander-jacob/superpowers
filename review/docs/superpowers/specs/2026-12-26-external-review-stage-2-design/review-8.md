---
phase: spec
round: 8
commit: 32cf6ed
verdict: changes-required
open: { P0: 0, P1: 0, P2: 2, P3: 0 }
upheld: []
---
# External review, stage 2 – Eighth review of the spec

I reviewed `2026-12-26-external-review-stage-2-design.md` at `32cf6ed` against its intent, `review/docs/prompts/2026-12-22-initial.md`, the stage 1 and fingerprint designs, and the code. Both changes from round 7 address their original cases. Two handoffs still need rules. A wording fix can invalidate a committed approval, and an interrupted author's draft can override the next author's decision.

## Recheck of review 7

<!-- recheck -->
| Finding | Status | Result |
|---|---|---|
| 7.1 | resolved | With one round allowed, I took a committed implementation approval in a linked worktree and declined the code P3 as line 204 directs. State reported approval with zero rounds left. I also reopened for the deferred fix, granted one extra round and reached approval again. |
| 7.2 | resolved | Lines 127 and 271 now put the unchanged-design notice in the message that ends the turn and require checking that message. This covers the omission in both recorded all-auto runs at `tests/external-review/scenarios/small-change-auto.md:96–101`. |

## Before the plan resumes

### 1. P2 · A wording fix needs a record for the phase being answered when the review is already committed

Line 204 refers document fixes to stage 1. Stage 1 lines 252 and 273 require records for phases already approved. A committed review without its response still shows `approved: false` for its own phase. Yet `skills/external-review/scripts/lib/state-checks.cjs:185–207` measures changes from the first addition of the review in **every** phase.

I set the cap to one, ran a clean spec review with one P3 for a typo, committed just the review and opened a linked worktree. Discovery, the check after handoff and the check before appending all passed. I corrected the typo and committed the response with the fix. `check-review.cjs` accepted the response, but state reported `unrecorded-change` and `cap-reached`. On a second branch from the same handoff, adding only `keeps: spec (wording only)` to the response preserved approval. The plan gave the same result with `keeps: plan`.

I also tried the spec typo during a committed implementation approval. The two records in `tests/external-review/scenarios/p3-keeps-at-cap.md:17–21` preserved the spec and plan approvals but left the implementation unapproved. Adding `keeps: implementation (wording only)` preserved all three.

Extend line 204 to every committed, unanswered approval. For a P3 edit to a covered document, include a reasoned `keeps` for the phase being answered as well as any affected earlier approvals. Keep the rule to decline code edits. Test the document cases at the cap through the state check after the response commit.

### 2. P2 · An interrupted response can override the next author’s decision

Lines 200–206 let a new session take a waiting review on Alex's word. Line 202 identifies the risk of two response tables. It can happen with only one session active at a time. The first author appends a response and stops before committing it. The harness checked for a response on delivery (line 150), before that draft existed.

I appended a rejection of a P2 to a clean spec review and left the spec untouched. Author state was identical before and after the append. After a simulated handoff I applied a fix, passed the commits-only check and appended a `fixed` response following stage 1 line 86. The validator returned `valid: true`, `answered: true` and no response errors. Only the rejection was read (`skills/external-review/scripts/lib/review-file.cjs:192–195`).

When round 2 found the fix incomplete, the validator required `upheld: ["1.1"]` and state stopped for a ruling. With the same fix and only the second response, round 2 passed with `upheld: []` and no stop.

Before applying findings on a handoff, check the waiting file for an existing response. `check-review.cjs` already reports `answered`. If true, preserve the draft and ask Alex how to finish that response before editing. Never append a second table. Add a session test interrupted after a rejection and verify that the next round sees the single decision Alex chose.

## Evidence

- Read all seven earlier reviews and responses and the reopening implementation review with `git show HEAD:<path>`. Read the documents, scripts, scenarios and trial report with `git show 32cf6ed:<path>`. Checked `git diff f1898db 32cf6ed` for the spec.
- `node --test tests/external-review/*.test.cjs` passed 528 of 528 on Linux x86_64 with Node 20.20.2 and Git 2.43.0. `node review/scripts/check-pointers.cjs` found all four pointers.
- Inline Node probes used the project's `auto-project.cjs`, `fake-codex.cjs` and `repo.cjs` helpers, the harness, state module, file validator and temporary Git worktrees. I simulated author actions and inspected the recorded sessions. I did not rerun headless sessions, start a live reviewer or test macOS or Windows.

<!-- author-response -->
## Author response

| Finding | Decision | Where or why |
|---|---|---|
| 1 | fixed | The paragraph is now "An approval that is already committed" and covers every phase: a P3 that changes only the spec or the plan is fixed with a `keeps` record for the phase being answered next to those for the earlier approved phases; a P3 about the code is still declined. "Testing", *Sessions*, has the three document cases with no round left, through the state check after the response commit. |
| 2 | fixed | New paragraph "A review that already has a response" in "Who answers a review": before it applies a finding of a review it did not get from its own run, the session runs `check-review.cjs`; with `answered` or a response marker it changes nothing, shows Alex the draft's decisions and asks how that response is to be finished, and never appends a second table. Alex chose a rule over a limit on 2026-12-27. "Testing", *Sessions*, has the interrupted rejection. |
