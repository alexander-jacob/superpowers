---
phase: implementation
round: 3
commit: 8e6077f
base: 7c1dbb5
verdict: changes-required
open: { P0: 0, P1: 0, P2: 1, P3: 1 }
upheld: []
---
# Single-document external review – Third review of the implementation

I reviewed all 43 files in `7c1dbb5..8e6077f` against the [design](../../specs/2026-12-30-external-review-document-phase-design.md) and [plan](../2026-12-31-external-review-document-phase.md) at `8e6077f`. Both automatic review loops stopped after approval. The response parser now handles incomplete reasons, but a literal parenthesis in a Markdown code span can still hide a second phase or invalidate an existing feature approval.

## Recheck of review 2

<!-- recheck -->
| Finding | Status | Result |
|---|---|---|
| 2.1 | open: 1 | The original two-reason examples now give a response error and no record. A quoted opening parenthesis in one reason and a quoted closing parenthesis in the other still hide the second phase. |
| 2.2 | resolved | For both record kinds in both phases, the checker returned JSON with the line of the unfinished reason. Both roles reported `unrecorded-change` for the edit. A valid record on the next line still counted. |
| 2.3 | resolved | With a regular file named `drafts`, both roles returned `artifact-missing` for `drafts/issue.md`. |

## Before approval

### 1. P2 · Literal parentheses in code spans change which approvals count

In `skills/external-review/scripts/lib/review-file.cjs:232–243`, `splitRecord` counts parentheses inside backticks when it looks for the end of the reason. I committed an answered spec approval, corrected “See step 2).” to “See step 2.” and appended the following line to the response in the correction commit.

```text
keeps: spec (removed the stray `)` in the reference to step 2)
```

At `7c1dbb5` the checker returned no response errors and the author saw the spec approved with the plan due. At `8e6077f` the checker reported “nothing may follow the reason” and the same history produced `unrecorded-change` with the spec due. Quoting an opening parenthesis instead produced “the reason has no closing parenthesis”. A plain wording reason kept the approval in both versions.

The same counting rule also lets a mixed record through. After an answered document approval I changed the draft and appended this line in the same commit.

```text
keeps: document (removed `(`), spec (removed `)`)
```

The checker returned `responseErrors: []` and both roles reported `approved: true`. With `reopens` they reported `reopened: true`. Swapping the phase names in a spec review gave the same results. This conflicts with both the feature compatibility rule and the mixed-record rule at plan lines 16–17.

Skip matched inline code spans when counting parentheses in the reason, retaining their text. Keep the end-of-line check after the outer closing parenthesis. Test the one-phase and mixed examples in the parser and in committed histories, alongside the existing nested and unfinished reasons.

## Optional

### 2. P3 · The link check can inspect a different Git path

With a regular file named `:report.md` and a symlink named `report.md`, both roles refused the regular file as a link. At `skills/external-review/scripts/lib/state.cjs:65`, `git ls-tree HEAD -- :report.md` returned mode `120000` for `report.md`. Git interpreted the leading colon as pathspec syntax. The same command with `git --literal-pathspecs ls-tree` returned mode `100644` for `:report.md`. Pass `--literal-pathspecs` before `ls-tree`, as `filesInFolder` already does, and cover the two names together.

## Evidence

- Read both earlier reviews and responses with `git show HEAD:<path>`, and the design and plan with `git show 8e6077f:<path>`. Inspected `git diff 7c1dbb5 8e6077f` and the changes since `f92f4c1`. The full range passed `git diff --check`.
- Ran `node --test tests/external-review/*.test.cjs` on Node 24.21.0 and Git 2.43.0. All 708 passed, none skipped. `node review/scripts/check-pointers.cjs` found all four pointers and `bash tests/skill-size/test-skill-size.sh` passed.
- Ran `check-review.cjs` and `state.cjs` in throwaway Git repositories for the cases above. In a separate comparison against `git archive 7c1dbb5`, 120 author and reviewer states matched apart from the fingerprint across the three feature phases, four mode settings, successive approvals and a source edit. The base CLI refused `--phase document` with exit 2 and the documented three-phase message.
- Ran `runReviewer` with `fakeClaude` and `fakeCodex`. Each completed a P2 round and a confirming approval, then refused a third start. Both committed trial reviews validated with answers and no response errors. The trial state showed approval with no phase due.
- I inspected the recorded scenario results. I did not repeat the live sessions, change any installation or run on Node 20.

<!-- author-response -->
## Author response

| Finding | Decision | Where or why |
|---|---|---|
| 1 | fixed | Confirmed. `splitRecord` in `scripts/lib/review-file.cjs` passes over a code span when it counts, and the span stays in the reason; the check for the end of the line is as before. Tests for one phase and for mixed lines in `review-file.test.cjs`, and in committed histories for both roles in `document-state.test.cjs`. |
| 2 | fixed | The mode is read with `--literal-pathspecs`. Test with `:report.md` beside a link `report.md`. |
