---
phase: spec
round: 2
commit: 5218fe9
verdict: changes-required
open: { P0: 0, P1: 0, P2: 3, P3: 1 }
upheld: []
---
# Single-document external review – Second review of the spec

I reviewed [the design](../2026-12-30-external-review-document-phase-design.md) at `5218fe9` against its intent, the inherited designs, the scripts and the tests. It lists no additional sources. The revisions settle duplicate metadata, refused runs and older reviewers. The shared-file rules still miss some affected approvals, treat new evidence as a wording change and allow a switch to a copy after a round has started.

## Recheck of review 1

<!-- recheck -->
| Finding | Status | Result |
|---|---|---|
| 1.1 | open: 1 | The test at line 123 works with both phases on. A plan can also cover a spec that has no reviews of its own. |
| 1.2 | resolved | Lines 61–65 require one line per field, reject duplicates and check the resolved sources before launch. Changing either link target separately made the waiting review stale. |
| 1.3 | resolved | Lines 76–81 end the refused request without an opt-out, a commit or a consumed round. |
| 1.4 | resolved | Lines 107–111 cover the exact exit-2 error I reproduced and the two places the harness can return it. |

## Before the plan

### 1. P2 · A spec with no reviews can still invalidate an approved plan

Lines 94–96 trigger the question only when the file has reviews of its own. With `mode.spec` set to `off`, I approved `plans/fix.md` against `drafts/issue.md`. Both review lists for the draft were empty. Adding just the purpose comment changed the due phase from implementation to plan with `unrecorded-change`. In a separate run it made a pending plan review stale. [Stage 1](../2026-12-22-external-review-design.md) line 288 explicitly covers this case.

Include downstream reviews when deciding whether to ask. For a spec, check the plans returned by `plansOfSpec` and their plan and implementation reviews. For a plan, include its implementation reviews even when plan review is off. These links already exist in `skills/external-review/scripts/lib/documents.cjs:254–268` and `state-checks.cjs:88–96`. Repeat the test at line 123 with spec review off. A record in the plan response alone settled my approved case.

### 2. P2 · A comment can change the evidence covered by a spec approval

Line 63 puts a missing Sources line in the comment. Line 97 assigns the comment `keeps` automatically. I approved a spec with a 5 MiB limit and no sources, then added a comment linking a brief that requires 10 MiB and recorded `keeps` for the spec and plan. Before any document review, the feature reported the brief in `documents.sources` and the spec still approved. The spec reader sees links inside comments (`documents.cjs:130–135,236–240`), and `keeps` advances the approved commit (`state-checks.cjs:222–231`).

Distinguish a purpose-only comment from a change to the spec's source list, including an addition to an existing line. Show the added sources in the shared-file question. Let Alex choose whether they belong in the feature and call for a new round, or keep them on a copy. Test the decision before starting the document review.

### 3. P2 · The first edit can come too late to switch to a copy

Under lines 95–96 a shared file with complete metadata can reach its first P2 before Alex is offered a copy. At that point the review belongs to the original path. Using the inherited spec rules, I committed a corrected copy at a new path. The original still had a valid, nonreplaceable review waiting for the author. The copy started at round 1 with no earlier findings. Moving the review there would fail because the reviewed commit lacks the copy (`state.cjs:147–165,172–180`).

Offer the choice before requesting the first round on a shared file, even if the metadata is complete. If Alex chooses a copy, commit it before requesting its review. Test that a P2 then gets its confirming round on the same path.

## Optional

### 4. P3 · Spell out the branch limit beside the choice of a copy

Line 103 already describes the implementation limit. Qualify “The copy leaves the feature untouched” at line 96 with that limit. A different path on the same branch still enters the implementation diff. In my fixture, `keeps: implementation` worked for the comment alone, but a wording fix committed with `document-review-1.md` produced `unrecorded-change` even with that record. The review file counts as implementation content (`inputs.cjs:16–28`). Point to the separate branch option before the author offers a copy.

## Evidence

- Read the previous review and response with `git show HEAD:<path>`, the design and supporting files with `git show 5218fe9:<path>`, and the revision with `git diff 8ac2b96 5218fe9`.
- Ran `node --test --test-reporter=tap --test-concurrency=3 tests/external-review/*.test.cjs` in a temporary clone at `5218fe9` with Node 24.21.0 and Git 2.43.0. All 634 tests passed, none skipped.
- Ran `computeState`, `listReviews`, `plansOfSpec` and the `state.cjs` CLI in throwaway repositories. The source and copy checks used the existing spec path. The document phase is proposed, so I did not run live document sessions.

<!-- author-response -->
## Author response

| Finding | Decision | Where or why |
|---|---|---|
| 1 | fixed | Verified in `documents.cjs` (`plansOfSpec`) and stage 1 line 288. "A file with two roles": `documents.alsoReviewedAs` also lists `spec` when a plan that names the file has plan or implementation reviews, and `plan` for implementation reviews, whatever the modes. The test with spec review off is in "Done when". |
| 2 | fixed | Verified in `documents.cjs` and `approvedCommit` in `state-checks.cjs`. A new source is never `keeps`: the question names it, Alex decides whether it belongs to the feature, then `reopens`, or the review runs on a copy. Only a purpose-only comment and wording get `keeps`. Test and scenarios added. |
| 3 | fixed | The question now comes before round 1 is asked for, also with complete metadata, and holds for all rounds. A copy is committed before its review is asked for. Test added. |
| 4 | fixed | The bullet for the copy names the implementation limit and the other branch, and the author says both in the question. |
