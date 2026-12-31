---
phase: plan
round: 4
commit: ec9a6ec
verdict: approved
open: { P0: 0, P1: 0, P2: 0, P3: 2 }
upheld: []
---
# Single-document external review – Fourth review of the plan

I reviewed [the plan](../2026-12-31-external-review-document-phase.md) at `ec9a6ec` against [the approved design](../../specs/2026-12-30-external-review-document-phase-design.md), its inherited rules and the scripts and tests at that commit. Both round 3 findings are resolved. The plan can proceed with two optional clarifications about a blocked round and a draft that moves after approval.

## Recheck of review 3

<!-- recheck -->
| Finding | Status | Result |
|---|---|---|
| 3.1 | resolved | Lines 271 and 303 restrict records to the latest answered review in HEAD. With either record in round 1, both roles got `unrecorded-change`. In round 2, `keeps` preserved approval and `reopens` allowed round 3. |
| 3.2 | resolved | Line 170 selects the phase names by basename. The real-file test passed with separate records for the shared spec and document. The new selection test rejected a mixed record and a document record in a spec response. |

## Optional

### 1. P3 · Distinguish the next round number from permission to start it

Line 303 says “no round 3 is due” for a misplaced `reopens` record. With the order at line 281, both roles still saw `phase: 'document'`, `round: 3` and `turn: 'reviewer'`. The approval fault leaves the phase open, so the state script selects its next round (`skills/external-review/scripts/lib/state.cjs` lines 201 and 468–478). The harness checked `problems` and returned `not-started` with `no-round-due`, with zero calls to either stand-in.

Make the state test expect round 3 with `reopened: false` and `unrecorded-change` for both roles. That spells out what blocks the request and avoids an assertion that the round number is null.

### 2. P3 · Clarify how long the review folder identifies a document review

Lines 99–106 and 157 use the [stage 4 rule](../2026-12-29-external-review-stage-4.md#task-2-the-switch) that identifies a review by its name and the presence of the adjacent document in HEAD (`skills/external-review/scripts/lib/documents.cjs` lines 246–267). The design's “never counts as a plan” at line 88 reads more broadly.

I committed an answered `drafts/other/document-review-1.md` quoting `**Spec:** [link](../issue.md)`. Initially the spec's `documents.plans` contained just the real `plans/document-review-1.md`. After I renamed only `drafts/other.md` to `drafts/archive.md`, the list included the retained review too. The review still passed `check-review.cjs` at its original commit. The spec's approval and the phase due stayed the same.

Mention the original-path assumption in Task 6's install guide alongside the folder limit. If retained reviews should stay excluded after a rename, add that case beside line 105. In the reproduction, checking for a document review header and the original draft at the reviewed commit kept just the real plan.

## Evidence

- Read all three earlier reviews and responses with `git show HEAD:<path>`, the plan, design and supporting files with `git show ec9a6ec:<path>`, and the revision with `git diff 213e84c ec9a6ec`.
- Ran `node --test --test-reporter=tap --test-concurrency=3 tests/external-review/*.test.cjs` in a temporary clone at `ec9a6ec` with Node 24.21.0 and Git 2.43.0. All 634 passed, none skipped.
- In a separate temporary export I simulated the proposed script changes and test adjustments. The shared-file fixture failed the original real-file check on `keeps: document (wording only)`. After the basename change, all 354 tests in the config, documents, review-file, closing-line, state-turns, state-checks, document-name and inputs suites passed, including the added selection test.
- Used throwaway repositories for the record histories, shared spec with its review on and off, changes to each source, and the rename. Ran `runReviewer` with `fakeCodex` and `fakeClaude`. Both rejected mismatched verdicts and counts, completed a P2 and its confirming round, blocked the misplaced reopening and ran round 3 with the record in the latest response. I did not run live document sessions or the trial.

<!-- author-response -->
## Author response

| Finding | Decision | Where or why |
|---|---|---|
| 1 | fixed | Task 3, the row "a record in an older response": it expects round 3 with `turn: 'reviewer'`, `reopened: false` and `unrecorded-change` for both sides. |
| 2 | fixed | Task 6, the install guide names the assumption and what to do when a draft is renamed. The lookup stays as stage 4 has it: a rule for retained reviews after a rename is not in the design. |
