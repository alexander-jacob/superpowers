---
phase: document
round: 2
commit: 42f0fdb
verdict: approved
open: { P0: 0, P1: 0, P2: 0, P3: 1 }
upheld: []
---
# An issue draft on a feature branch – Second review of the document

I checked [the draft](../2026-12-31-document-phase-trial.md) at `42f0fdb` against its purpose, the [document phase design](../../superpowers/specs/2026-12-30-external-review-document-phase-design.md) and the implementation state checks at that commit.

The steps reproduce the warning before the first document review. The revised explanation correctly identifies which files count, and option 2 now makes its timing and cost clear. One optional clarification concerns recovery after step 3.

## Recheck of review 1

<!-- recheck -->
| Finding | Status | Result |
|---|---|---|
| 1.1 | resolved | Line 28 matches the path filter. Editing the spec or plan triggered an implementation warning. Editing only the prose in each of the three feature review files preserved approval. |
| 1.2 | resolved | The title and lines 10 and 24 match the state after the draft commit. Both `approved` and `reopened` were false. |
| 1.3 | resolved | Line 33 explains why step 3 would still trigger the warning, includes the document reviews in the exemption and identifies the risk to a spec or plan reviewed as a document. |

## Before it is used

No blocking findings.

## Optional

### 1. P3 · Qualify “only when” in the recovery instructions

Line 24 gives the procedure in `skills/external-review/author.md` lines 378–384. Its “only when” is broader than the state check. I reverted just the draft commit after step 3, and the implementation returned to `approved: true` without another round. The check compares the approved tree with `HEAD` (`skills/external-review/scripts/lib/state-checks.cjs` lines 237–244). With the draft still present, the script also accepted a reopening record in the same plan’s review response (lines 273–286).

A maintainer moving the draft to another branch under option 1 could infer that a new round is still needed after restoring the approved tree. Scope the advice to keeping the draft on the feature branch. Committing `reopens: implementation` in the latest implementation response clears the warning and sets `reopened: true`. Approval then requires a successful new round.

## Evidence

I read the first review and response with `git show HEAD:<path>` and the draft and design with `git show 42f0fdb:<path>`. I used `git archive 42f0fdb` and `tests/external-review/helpers/repo.cjs` to build a temporary repository with `{}` as the config and answered approvals for all three feature phases.

I ran `node <skill>/scripts/state.cjs --role author --phase implementation --document plans/a.md` without a range after each change. Each of two document reviews added its own path to the warning. A `keeps` record left it in place. A reopening record cleared it before the second implementation review, and that review restored approval.

The three suites passed with `node --test --test-reporter=dot tests/external-review/{inputs,document-shared,state-checks}.test.cjs`. I used fixture reviews and did not run another CLI or implement the proposed options.

<!-- author-response -->
## Author response

| Finding | Decision | Where or why |
|---|---|---|
| 1 | fixed | "Actual" scopes the record to a draft that stays on the feature branch, and says that taking the commit off the branch restores the approval without a round. |
