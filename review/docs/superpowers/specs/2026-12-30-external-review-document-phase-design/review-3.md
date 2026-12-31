---
phase: spec
round: 3
commit: ae1f469
verdict: approved
open: { P0: 0, P1: 0, P2: 0, P3: 1 }
upheld: []
---
# Single-document external review – Third review of the spec

I reviewed [the design](../2026-12-30-external-review-document-phase-design.md) at `ae1f469` against its intent, the designs it inherits and the existing scripts and tests. It lists no additional sources. The revised rules settle all four findings from round 2. The plan can proceed, with one optional test for how the scripts distinguish reviews from plans.

## Recheck of review 2

<!-- recheck -->
| Finding | Status | Result |
|---|---|---|
| 2.1 | resolved | Lines 94–95 and 127 cover downstream reviews. With spec review off, I found the approved plan through its spec link and verified that a record in the plan response alone preserved its approval. With only implementation review on, the proposed lookup identified both roles on their respective files. |
| 2.2 | resolved | Lines 63, 95 and 100 put new sources to Alex before the first round. I added a source in a comment and, separately, to an existing line. In both cases the feature listed the source and the prescribed records reopened the spec and plan. |
| 2.3 | resolved | Lines 95–97 and 129 fix the path before round 1 even with complete metadata. A copy committed first carried its P2 into round 2 and received approval there. The original had no waiting review. |
| 2.4 | resolved | Line 97 puts the branch warning in the question. Committing a copy on a separate branch affected the implementation state there and left the original branch's approval intact. |

## Optional

### 1. P3 · Test a document review and a real plan with the same filename

Line 88 requires plan discovery to ignore a document review even when it quotes a `**Spec:**` line. In a fixture at this commit, `plansOfSpec` returned both `drafts/issue/document-review-1.md` and `plans/document-review-1.md` for `drafts/issue.md`. The first was a review quoting the link. The second was a real plan, with no `plans.md` beside its folder.

Extend `tests/external-review/documents.test.cjs:183–193` with that pair and assert that only the real plan survives. This catches both a missed review name and a filter that excludes every matching basename (`skills/external-review/scripts/lib/documents.cjs:246–267`).

## Evidence

- Read both earlier reviews and responses with `git show HEAD:<path>`, inspected the committed design and supporting files with `git show ae1f469:<path>`, and compared the revisions with `git diff 5218fe9 ae1f469`.
- Ran `node --test --test-reporter=tap --test-concurrency=3 tests/external-review/*.test.cjs` in a temporary clone at `ae1f469` with Node 24.21.0 and Git 2.43.0. All 634 tests passed, none skipped.
- Used throwaway repositories to exercise `computeState`, `plansOfSpec`, `listReviews` and the older reviewer's exact exit-2 error. I evaluated the proposed role lookup with the existing helpers and used the inherited spec rules for the copy's rounds. The document phase is still a design. I did not run live document sessions.

<!-- author-response -->
## Author response

| Finding | Decision | Where or why |
|---|---|---|
| 1 | fixed | "Done when" names the test with this pair of files: the document review is dropped, the real plan of the same name stays. |
