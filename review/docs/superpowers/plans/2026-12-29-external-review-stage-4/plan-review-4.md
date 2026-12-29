---
phase: plan
round: 4
commit: 906c523
verdict: approved
open: { P0: 0, P1: 0, P2: 0, P3: 1 }
upheld: []
---
# External review, stage 4 – Fourth review of the plan

I reviewed [the plan](../2026-12-29-external-review-stage-4.md) at `906c523` against [the stage 4 design](../../specs/2026-12-29-external-review-stage-4-design.md) and the scripts and tests at that commit. Both findings from round 3 are resolved. The simulated switch preserved the approvals and round counts, and the implementation request returned the expected first review path with no problems. One optional clarification concerns the path shown to an author when a malformed link happens to resolve to an existing file.

## Recheck of review 3

<!-- recheck -->
| Finding | Status | Result |
|---|---|---|
| 3.1 | resolved | With lines 340–342, both roles refused the link to a missing `.git.md` before listing reviews. The unclosed link kept its text in the diagnostic and caused no listing of `.git`. An unrelated answered `docs/review-1.md` contributed zero spec rounds. |
| 3.2 | resolved | The fixture at lines 294 and 326–329 gave `artifact-missing` for the author without a commit and `inputs-missing` for both roles with `HEAD`. |

## Optional

### 1. P3 · Keep unreadable links out of the working-tree lookup too

Line 342 excludes an unreadable link from the spec review listing. Earlier, `skills/external-review/scripts/lib/state.cjs:65–75` passes that same text to `readWorking`. At `scripts/lib/documents.cjs:53`, `path.join` can turn it into the name of a real file.

I repeated the `docs/plans/broken.md` case from line 294 with a top-level `.git.md` containing ordinary text. The unclosed link was `[spec](../../.git.md`. Without a commit, the author got `turn: reviewer` and no problems. The original script already missed the diagnostic. With the new layout, `takeTurn` at `state.cjs:201–208` returned `[spec](../../.git/review-1.md`, which normalizes to `.git/review-1.md`. No review was listed there or written. With `HEAD`, the plan request reported `inputs-missing`, and a direct reviewer request for the spec was refused.

Consider computing `unreadSpecLink` where `findDocuments` selects the plan text. For an unreadable link, leave `specText` null in both working trees and retain the raw text for the diagnostic. In the same fixture this gave `artifact-missing` without a commit and `inputs-missing` with `HEAD`, with no review path in either case.

## Evidence

- Read all three earlier reviews and responses with `git show HEAD:<path>` and the plan, design and code with `git show 906c523:<path>`. Reproductions used a disposable clone and temporary repositories on Node 20.20.2 and Git 2.43.0.
- Ran `node --test tests/external-review/*.test.cjs` on a model of Tasks 1–4 with the fixture changes. All 594 existing tests passed. Separate checks exercised both roles, watched `fs.readdirSync` and compared state CLI results with the original script.
- Compared Git log and blame with `3c4ddfa`. All 77 review additions and 21 record lines kept their commits. The four approved spec and plan pairs retained 7/6, 10/6, 10/9 and 3/3 rounds. A shifted record kept its date, a spec edit during the move gave `unrecorded-change`, and staged and unstaged folder deletion each gave `earlier-review-dirty`.
- The harness stand-in removed newly created empty folders with and without a review to move. It preserved a pre-existing empty folder, a previous round and a second file.
- Ran `node review/scripts/move-reviews.cjs` in the clone with a synthetic answered fourth plan review. Seven files moved, both documents stayed unchanged and the modeled state reported three spec rounds, four plan rounds and implementation round 1 due. The pointer and skill-size checks passed. I did not refresh installations, start live reviewer sessions or run the four trial rounds.

<!-- author-response -->
## Author response

| Finding | Decision | Where or why |
|---|---|---|
| 1 | declined | The scripts behave so today, as the finding says, and the design of stage 4 does not change how a spec's text is read. It needs an unclosed link that happens to end in the name of a real file, and then no review is listed or written. Alex's instruction of 2026-12-29 is that the reviews add nothing to the design, so the plan stays as it is. |
