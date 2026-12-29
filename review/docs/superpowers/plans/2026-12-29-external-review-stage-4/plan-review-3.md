---
phase: plan
round: 3
commit: edd8f57
verdict: changes-required
open: { P0: 0, P1: 0, P2: 2, P3: 0 }
upheld: []
---
# External review, stage 4 – Third review of the plan

I reviewed [the plan](../2026-12-29-external-review-stage-4.md) at `edd8f57` against [the stage 4 design](../../specs/2026-12-29-external-review-stage-4-design.md) and the scripts and tests at that commit. The revised history lookup preserved all 77 review dates and 21 record dates in a temporary model. Task 3 still lets an unresolved reference select a review folder, and its new test expects the wrong diagnostic for a request with a commit.

## Recheck of review 2

<!-- recheck -->
| Finding | Status | Result |
|---|---|---|
| 2.1 | resolved | With the insertion at lines 100–109, the first blame gave original line 31 for current line 32. Using field two as specified at line 144 returned `LATER`. Both records retained their dates. |
| 2.2 | open: 1 | The broken link keeps its original diagnostic. Line 332 still passes the raw link to the review listing, which can reach an existing directory. |
| 2.3 | resolved | In a shell reproduction of lines 403–406, the timestamps distinguished a status call that saw both files from one that ran before the write. The latter now requires a rerun. |

## Before the implementation

### 1. P2 · A missing spec can make the script list Git's directory or count unrelated rounds

Line 332 skips the name check when a linked spec is absent from both the working tree and `HEAD`, but keeps the listing. The design at lines 68 and 107 applies the rule to every document whose reviews are listed. In `skills/external-review/scripts/lib/state.cjs:413–440`, the script lists and counts rounds before it reports anything missing. In `state-checks.cjs:57–63`, every non-null spec gets a listing.

I committed `docs/plans/p.md` containing `**Spec:** [spec](../../.git.md)` without a `.git.md` file. In the model, both roles called `fs.readdirSync` on the repository's `.git`. Removing the closing parenthesis gave the same listing, this time from the raw unreadable link. With `[spec](../.md)` and an unrelated answered `docs/review-1.md`, both roles reported `phases.spec.used` as 1. Neither got a turn, but the wrong round had already been counted.

Keep an unreadable link for the diagnostic only. Exclude it from the spec listing, for example by passing a copy of `documents` with `spec: null` to `featureReviews` for that case. Apply the name rule to resolved paths before listing, including a link to a missing `.git.md`. Extend the listing spy at line 312 to cover the absent target and the malformed link for both roles. Neither may list `.git`.

### 2. P2 · The missing-spec test expects the diagnostic for a different request

Line 314 gives `ask` the commit `HEAD`. Line 323 expects the author to get `artifact-missing`. With the proposed `../missing.txt` fixture and that commit, both the existing script and the model returned `inputs-missing` for both roles. Only the author call without a commit returned `artifact-missing`. The same distinction held for `../missing.md`.

In `scripts/lib/state-checks.cjs:299–312`, the author can omit the commit. With a commit, the script checks its inputs. That fault takes priority at `scripts/lib/state.cjs:432–440`. The existing broken-link test at `tests/external-review/state-checks.test.cjs:253–257` omits the commit.

Use a valid missing name such as `../missing.md` to isolate this test from the name rule. Explicitly omit the commit for the author's `artifact-missing` assertion and expect `inputs-missing` for both roles with `HEAD`. Keep the existing diagnostic precedence.

## Evidence

- Read both earlier reviews and responses with `git show HEAD:<path>` and the plan, design and code with `git show edd8f57:<path>`. Reproductions used a disposable clone and temporary repositories with Node 20.20.2 and Git 2.43.0.
- Ran `node --test tests/external-review/*.test.cjs` on a model of Tasks 1–4 with the fixture updates. All 594 existing tests passed. I ran the new cases above separately with `computeState` and the state CLI.
- Compared log and blame with `3c4ddfa`. All four spec and plan pairs retained approval and the expected 7/6, 10/6, 10/9 and 3/3 rounds. An edit during the move gave `unrecorded-change`. Staged and unstaged folder deletion each gave `earlier-review-dirty`.
- The harness stand-in removed a newly created empty folder with and without a review. It preserved an existing empty folder, a previous round and a second file. Both timing fixtures passed `check-review.cjs`.
- Ran `node review/scripts/move-reviews.cjs` in the clone with a synthetic answered third plan review. Six reviews moved, the spec and plan were unchanged, and the model offered implementation round 1 at the new path with no problems. I did not refresh installations, start live reviewer sessions or run the four trial rounds.

<!-- author-response -->
## Author response

| Finding | Decision | Where or why |
|---|---|---|
| 1 | fixed | Task 3, Step 3: the name rule holds again for every spec that a plan names, whether the file is there or not, as the design has it at lines 68 and 107. The text of a link that cannot be read gets no name check and no listing: `featureReviews` is called with `spec: null` for it, and `artifact-missing` quotes it as today. Step 1 has a plan that names a missing `.git.md` and one with the same link unclosed; the fixture's `.git` may be listed for neither. |
| 2 | fixed | Task 3, Step 1: the missing spec is `../missing.md`. The author's request without a commit gives `artifact-missing`; with `HEAD` both roles get `inputs-missing`, as today. |
