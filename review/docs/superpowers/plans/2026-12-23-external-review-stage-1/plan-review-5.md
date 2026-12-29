---
phase: plan
round: 5
commit: 223f2e1
verdict: changes-required
open: { P0: 0, P1: 0, P2: 2, P3: 0 }
upheld: []
---
# External review, stage 1 — fifth plan review

**Changes required before implementation.** All four [round 4 fixes](plan-review-4.md#L60-L70) cover their original cases. Two other cases can stop a review cycle. A rebase can leave the old base readable but outside the branch’s history. An unclosed fence can hide the response that completes a round.

## Recheck of round 4

<!-- recheck -->
| Finding | Status | Result |
|---|---|---|
| 4.1 | resolved | [Ordinary reopening preserves the fixed base](../2026-12-23-external-review-stage-1.md#L546). In the shortened-approval example, the round 2 response commit now fails the base comparison. After I recorded a replacement and cloned the branch, [the first request](../2026-12-23-external-review-stage-1.md#L595-L598) could distinguish the selected base from a later ancestor. |
| 4.2 | resolved | With [the revised fence rule](../2026-12-23-external-review-stage-1.md#L164), the [quoted response](../2026-12-23-external-review-stage-1.md#L204-L207) stayed inside both the four-backtick and tilde wrappers. I counted both real findings, no response and [no opt-out](../2026-12-23-external-review-stage-1.md#L266). |
| 4.3 | resolved | [Response errors](../2026-12-23-external-review-stage-1.md#L169) stay separate from review validation. [Both tests](../2026-12-23-external-review-stage-1.md#L593-L594) require `unrecorded-change` when a reasonless `keeps` accompanies a spec change. |
| 4.4 | resolved | [Every applicable approval check must pass](../2026-12-23-external-review-stage-1.md#L535-L542). The [recovery tests](../2026-12-23-external-review-stage-1.md#L587-L592) now start from the named clean rebase fixtures. |

I used temporary Git repositories and a small reproduction of the proposed parsing rule. The [external review scripts](../2026-12-23-external-review-stage-1.md#L7) do not exist at this commit.

## Before approval

### 1. P2 · A rewritten base can still resolve and block the next round

[Task 6](../2026-12-23-external-review-stage-1.md#L546) requires the requested base to be both an ancestor of the head and the fixed base. [Task 7, item 12](../2026-12-23-external-review-stage-1.md#L724) lets the author record a replacement only when the old commit no longer exists. Git can retain that commit after a rebase.

I branched `feature` from the plan and spec commit `B` on `docs`, added `upload.js`, then committed a round 1 `changes-required` review and its fix. After an upstream edit on `main`, I rebased `docs` onto `main` and ran `git rebase --onto docs B` on `feature`. The new merge base `X` was the rewritten plan and spec commit. Round 2 was due.

| Requested base in the original checkout | Git result | Task 6 result |
|---|---|---|
| `B` from the review | `git rev-parse --verify B^{commit}` succeeded. `git merge-base --is-ancestor B HEAD` exited 1. | `base-unrelated` |
| `X` from `git merge-base docs feature` | Ancestor of `HEAD`. The range contained the implementation and fix. | `base-changed` |

Neither request can proceed. In a `git clone --no-local` of the same branch, `B` was missing, so [the planned recovery](../2026-12-23-external-review-stage-1.md#L597) was available there.

When the **fixed base itself** is missing or no longer an ancestor, have the author confirm the rewrite and [whole-branch base](../../specs/2026-12-22-external-review-design.md#L139) with Alex, then commit `reopens: implementation (new base <id>)` before dispatch. Keep rejecting a mistaken request while the fixed base is still an ancestor. Test the original checkout alongside the clone and require both to accept only `X` after the record.

### 2. P2 · An unclosed fence can hide the committed response

[Task 2](../2026-12-23-external-review-stage-1.md#L164-L171) treats an unclosed fence as extending to the end of the file. The validity checks allow a review to end inside one. That matters because [the author appends the response to the same file](../../specs/2026-12-22-external-review-design.md#L233-L247).

I used an approved round 1 review with zero findings and put [the design’s response example](../../specs/2026-12-22-external-review-design.md#L235-L244) at the end. I opened the outer block with four backticks and closed it with only three. The proposed parser saw zero findings and no response, as expected for the pending review. After I appended the real marker and a one-line response and committed the file, the same scan of `git show HEAD:<file>` still found no response. Adding the missing fourth backtick to the example made the real marker visible.

That leaves [`answeredInHead` false](../2026-12-23-external-review-stage-1.md#L246), so [the phase cannot advance](../2026-12-23-external-review-stage-1.md#L405-L411). By then [the reviewer cannot replace the committed file](../2026-12-23-external-review-stage-1.md#L533) and [the author cannot edit the reviewer’s text](../../specs/2026-12-22-external-review-design.md#L265).

Have `validateReview` report the opening line of an unclosed fence in the reviewer’s text while the file is still replaceable. Test that [the reviewer’s final check](../2026-12-23-external-review-stage-1.md#L735) fails on the short closing run, then passes after correction, and that appending and committing the response makes `answeredInHead` true. Keep the existing end-of-file behavior for opt-out scans.

<!-- author-response -->
## Author response

Both findings were verified against the plan at `223f2e1`, the design and Git's behavior. Neither was rejected. The design is unchanged, so no earlier phase is affected.

| Finding | Decision | Where or why |
|---|---|---|
| 1 | fixed | Task 6, "Implementation range": a fixed base that no longer exists **or is no longer an ancestor of the head** gives `base-changed` with a message that the branch was rewritten, whatever base the request names. Task 7, `author.md` item 12: in that case, and only then, the author confirms the rewrite with Alex and records `reopens: implementation (new base <id>)` before it asks for the round. While the fixed base is still an ancestor, a different request stays rejected and no new base may be recorded. Tests: the rewritten branch in the original checkout, where the old base still resolves, and after the record in both the original checkout and a clone, each accepting only the recorded base. |
| 2 | fixed | Task 2, parsing rules: a review file that ends inside an open code block gets an error naming the opening line, which `validateReview` returns, so the fault is found while the file is still replaceable. The opt-out scan keeps its end-of-text behavior. Tests: the short closing run fails and passes after correction, the response appended afterwards is seen (`isAnswered`, and `answeredInHead` in Task 3), the command line exits 1, and in Task 6 the pending file is replaceable for the reviewer and `review-invalid` for the author. |
