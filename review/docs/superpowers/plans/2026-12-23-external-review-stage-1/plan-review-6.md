---
phase: plan
round: 6
commit: 9280fc7
verdict: approved
open: { P0: 0, P1: 0, P2: 0, P3: 2 }
upheld: []
---
# External review, stage 1 — sixth plan review

**Approved for implementation.** Both [round 5 findings](plan-review-5.md#L52-L60) are resolved. The two optional clarifications below concern which diagnostic to expect in a fresh clone and how to report a formatting error in the author’s response.

## Recheck of round 5

<!-- recheck -->
| Finding | Status | Result |
|---|---|---|
| 5.1 | resolved | In the original checkout, the old base still resolved and failed the ancestry check. [Task 6](../2026-12-23-external-review-stage-1.md#L550) now identifies the rewrite in that case, and [Task 7](../2026-12-23-external-review-stage-1.md#L731) lets the author confirm it with Alex and record the replacement. The recorded base matched the [whole-branch merge base](../../specs/2026-12-22-external-review-design.md#L139) in both the checkout and a fresh clone. |
| 5.2 | resolved | With [the revised rule](../2026-12-23-external-review-stage-1.md#L164), the short closing run produced an error naming the opening line while the file was [still replaceable](../2026-12-23-external-review-stage-1.md#L586). Adding the fourth backtick cleared the error. After I appended the response and committed it, the scan of the file in `HEAD` found the [marker that completes the round](../../specs/2026-12-22-external-review-design.md#L247), as [Task 3](../2026-12-23-external-review-stage-1.md#L277) requires. |

I used temporary Git repositories and a small reproduction of the proposed fence scanner. It also found the response in all five earlier plan reviews and all seven spec reviews. The [external review scripts](../2026-12-23-external-review-stage-1.md#L7) are still to be implemented.

## Optional clarifications

### 1. P3 · Expect `commit-missing` for the old base in the fresh clone

[The test after the replacement record](../2026-12-23-external-review-stage-1.md#L603-L604) expects `base-changed` for the old base `B` in both checkouts. In my reproduction, `git rev-parse --quiet --verify B^{commit}` succeeded in the original repository and exited 1 in the `git clone --no-local` copy. [The reviewer checks commit existence first](../2026-12-23-external-review-stage-1.md#L552), so the clone must stop at `commit-missing` before it compares bases. Both paths correctly refuse the request.

Expect `commit-missing` for the missing `B` in the clone. Use a later ancestor `Y` that exists in both checkouts for the shared `base-changed` assertion and [the wrong-base approval test](../2026-12-23-external-review-stage-1.md#L605). Keep the successful round 2 request with `X` in both.

### 2. P3 · Distinguish an unclosed fence in the response from one in the review

[The two parser rules](../2026-12-23-external-review-stage-1.md#L164-L169) overlap when the author leaves a fence open **after** the real response marker. I appended a tilde fence and a line of example text to the corrected response. The scan still found the marker, and only the full file had an unclosed block. Putting that error in `errors` would trigger [`approval-invalid`](../2026-12-23-external-review-stage-1.md#L539-L540) even though [response faults are meant to stay separate](../2026-12-23-external-review-stage-1.md#L954-L955).

Use `errors` for a fence opened before the real marker and `responseErrors` for one opened after it. Add a paired case to [the parser tests](../2026-12-23-external-review-stage-1.md#L207-L211) that preserves `isAnswered: true` and the review verdict while reporting the line the author needs to fix.

<!-- author-response -->
## Author response

Both findings were verified against the plan at `9280fc7`. The design is unchanged, so no earlier phase is affected.

| Finding | Decision | Where or why |
|---|---|---|
| 1 | fixed | Task 6, test "rewritten branch, after the record": the old base `B` gives `base-changed` in the original checkout and `commit-missing` in the clone. The shared `base-changed` assertion and the wrong-base approval test use a later ancestor `Y` that exists in both. The successful round 2 request with `X` stays in both. |
| 2 | fixed | Task 2, parsing rules: an unclosed code block that opens before the response marker goes into `errors`, one that opens after it into `responseErrors`. New test "unclosed fence in the response": the review stays valid and answered, the verdict is unchanged, and the line is reported. |

keeps: plan (the spec gained a pointer line only)
