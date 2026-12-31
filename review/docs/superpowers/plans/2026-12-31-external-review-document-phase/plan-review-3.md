---
phase: plan
round: 3
commit: 213e84c
verdict: changes-required
open: { P0: 0, P1: 0, P2: 2, P3: 0 }
upheld: []
---
# Single-document external review – Third review of the plan

I reviewed [the plan](../2026-12-31-external-review-document-phase.md) at `213e84c` against [the approved design](../../specs/2026-12-30-external-review-document-phase-design.md), its inherited rules and the scripts and tests at that commit. The revision resolves all four findings from round 2. Two cases still need changes. An edit recorded in an older response can retain an approval, and a valid record in a shared file's document review can break the test suite.

## Recheck of review 2

<!-- recheck -->
| Finding | Status | Result |
|---|---|---|
| 2.1 | resolved | Lines 389–390, 401–403 and 415 cover both readers. With both stand-ins, the generated closing line passed. A change to the verdict alone or the counts alone gave `closing-line-differs` and moved the file. |
| 2.2 | resolved | Lines 472 and 492 cover both CLIs, the installed copy and the same round in a fresh session. I reproduced the three-phase error, then `skill-mismatch` with different copies, then a clean request for the original round with matching copies. |
| 2.3 | resolved | Lines 150, 369 and 382 include the missing tests in the focused runs and the name test in the Task 4 commit. The mixed records left the spec with `unrecorded-change`. Both roles refused the inferred plan before listing either folder. |
| 2.4 | resolved | Line 475 now directs the reviewer to the document's own latest answered review. That is where I found the record on a normal reopening. Finding 1 concerns which records the state script accepts. |

## Before the implementation

### 1. P2 · A record in an older response can preserve a later approval

The design places the record in the latest document review (line 87). Task 3, line 270 passes the records naming `document` in the reviews to `assessPhase`. In `skills/external-review/scripts/lib/state-checks.cjs:109–120`, `readRecords` reads every answered review. Lines 222–231 compare the date of the record with the approval, so a new line in an older file still counts.

In a temporary reproduction I committed a P2 and its fix in round 1, then an approval with the recheck in round 2. I edited the draft and appended `keeps: document (wording only)` to **document-review-1.md** in the same commit, leaving round 2 untouched. Both roles reported the document approved and no phase due. With `reopens: document` there instead, the reviewer got round 3 with no problem and no reopening record in the file line 475 says to check.

In `assessDocument`, take records only from the latest review answered in HEAD. Keep the full list of reviews for round and approval checks. Extend line 301 with both histories. With that restriction both misplaced records produced `unrecorded-change`, while the same lines in round 2 preserved approval or reopened round 3 respectively.

### 2. P2 · The real-file test rejects a valid document record on a shared spec

Task 1, lines 159 and 166–170 leave out an existing reader. `tests/external-review/review-file.test.cjs:568–576` recursively checks files ending in `review-N.md` under the specs and plans folders. It calls `parseReview(text)` with the feature default even for `document-review-1.md`.

I approved `review/docs/superpowers/specs/shared.md` in both roles in a fixture, then committed a wording edit with a separate `keeps` in each response. Both approvals held and both responses passed with their own phase lists. With those files in the temporary checkout, `real files have no response errors` failed on `shared/document-review-1.md` with `"keeps: document (wording only)" must name spec, plan, implementation`. A valid use of the shared-file workflow would leave this repository's suite failing.

Name that test in Task 1. Select `[DOCUMENT_PHASE]` for a `document-review-N.md` basename and keep the feature default for the other reviews. That made the same fixture pass. Exercise the selection with a document record so the test still catches a mixed list.

## Evidence

- Read both earlier reviews and responses with `git show HEAD:<path>`, the plan, design and supporting files with `git show 213e84c:<path>`, and the revision with `git diff d08fbdb 213e84c`.
- Ran `node --test --test-reporter=tap --test-concurrency=3 tests/external-review/*.test.cjs` in a temporary clone at `213e84c` with Node 24.21.0 and Git 2.43.0. All 634 passed, none skipped.
- Used a separate temporary export to simulate the proposed phase, parser, state and harness changes. The seven existing test files in the focused runs of Tasks 1 and 4 passed 323 of 323 with the revised config expectations, before adding the shared review fixture. Ran `node --test --test-name-pattern='real files have no response errors' tests/external-review/review-file.test.cjs` with that fixture before and after changing the reader.
- Used throwaway repositories for the record histories, name checks and CLI retries. Ran `runReviewer` with `fakeCodex` and `fakeClaude`, including a P2 followed by approval in both directions. The document phase is proposed. I did not run live document sessions or the trial.

<!-- author-response -->
## Author response

| Finding | Decision | Where or why |
|---|---|---|
| 1 | fixed | Verified in `readRecords` and `approvedCommit` of `state-checks.cjs`. Task 3: `assessDocument` takes its records only from the latest review that is answered in `HEAD` and keeps all reviews for rounds and approval. A new test row has both histories, with the line in round 1 and in round 2. |
| 2 | fixed | Verified in `review-file.test.cjs`. Task 1, Step 4 names the test: it chooses the phase names by the file's base name, and a test of that choice has a document record and a mixed list. |
