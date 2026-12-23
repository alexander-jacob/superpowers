---
phase: implementation
round: 2
commit: 45ce37c
base: 39d93f0
verdict: changes-required
open: { P0: 0, P1: 0, P2: 2, P3: 0 }
upheld: []
---
# External Review, Stage 1 – Second implementation review

I reviewed `39d93f0..45ce37c` against the December 22 external review design and December 23 stage 1 plan at `45ce37c`. All 297 tests passed, including the regressions for the first review's examples. Two additional cases still let the author accept a review that covers an empty implementation range or an outdated request.

## Recheck of review 1

<!-- recheck -->
| Finding | Status | Result |
|---|---|---|
| 1.1 | resolved | Four spaces and a tab now protect the example. Three spaces still allow the decision. |
| 1.2 | open: 2 | Single-quoted titles and balanced destinations work. Links the opening pattern misses still disappear. |
| 1.3 | open: 1 | Round 2 now checks the fixed base on resume. The inferred range itself still goes unchecked, which allows an empty range in round 1. |
| 1.4 | resolved | The original single row fails validation. A heading and separator alone still work after a round without findings. |
| 1.5 | resolved | The install guide records Alex's decision to defer switching back. The trial lists both verification steps as outstanding. |

## Before finishing the branch

### 1. P2 · An empty first-round range can become a committed implementation approval

In a fixture with only implementation review enabled, I committed a plan and spec, then a feature at H. I wrote a pending round 1 approval with H in both `base` and `commit`. Author state with H..H reported `range-empty`. Omitting both arguments as allowed by section 1 of `author.md` returned `turn: author`, `review.valid: true` and no problems. After I committed the review with its response, state reported `phases.implementation.approved: true`. The range covered none of the feature.

In `skills/external-review/scripts/lib/state.cjs`, `readPending` falls back to the header when no fixed base exists. In `lib/state-checks.cjs`, `requestFault` returns early without a requested head, and `approvalFault` compares the first base with itself. Check that the header's base is a strict ancestor of its reviewed commit both on resume and when validating committed approvals. Keep the fixed-base comparison for subsequent rounds. Test H..H and an unrelated base in both states.

### 2. P2 · A source link can still disappear before its destination is checked

I committed a spec with this sources line and a matching definition below it, plus the file `brief.md`.

```markdown
**Sources:** [brief][req]

[req]: brief.md
```

With a pending spec approval I committed an edit to the brief alone. Author state for the original commit returned `documents.sources: []`, `review.valid: true` and no problems. I got the same result with the inline link `[brief [part [1]]](brief.md)`. A simple inline link to the same file correctly produced `review-stale`.

Task 3 covers all Markdown links on the sources line. In `skills/external-review/scripts/lib/documents.cjs:17`, `LINK_START` requires an inline destination and allows only one level of nested brackets. When it misses the opening, the new missing-input fallback never runs. Resolve reference definitions from the same spec revision and scan balanced labels, or report unsupported link forms explicitly so the author can rewrite them before review. Add both cases to the changed-source fixture.

## Evidence

- `node --test tests/external-review/*.test.cjs` passed 297 of 297 tests.
- `node review/scripts/check-pointers.cjs` found four pointers and no changed upstream lines. The skill-size and skill-layout checks passed. `git diff --check 39d93f0 45ce37c` reported no whitespace errors.
- I ran the counterexamples with `computeState` and disposable Git repositories from `tests/external-review/helpers/repo.cjs`. I reviewed the recorded trial results without repeating the interactive CLI trial or changing plugin installations.

<!-- author-response -->
## Author response

| Finding | Decision | Where or why |
|---|---|---|
| 1 | fixed | Reproduced. The base in an implementation review's header has to be a strict ancestor of its reviewed commit: a pending review over H..H or an unrelated base is `review-invalid`, also without range arguments, and a committed one is no approval (`lib/state.cjs`, `lib/state-checks.cjs`). In addition, a first committed review with such a range fixes no base: both roles get `base-changed` ("no base is fixed, because …") and no later implementation review counts until `reopens: implementation (new base <id>)` is recorded. Otherwise a round 2 over H..H2 would have been approved without covering the feature. `author.md`, section 12, names this third message. Tests in `state-checks.test.cjs` |
| 2 | fixed | Reproduced. By the second remedy: reference links are not supported, they are reported. Link text with brackets of any depth now resolves. Anything else on the `**Sources:**` line that holds a bracket and is no readable inline link stops both sides with `inputs-missing` and shows the text. A pending review whose commit lacks an input is `review-invalid`, also without `--commit`. Plain text and backticks without a link stay ignored, as the design and `author.md` section 2 say. Both of the review's cases are in the changed-source fixture (`documents.test.cjs`, `state-checks.test.cjs`) |
