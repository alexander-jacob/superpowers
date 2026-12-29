---
phase: spec
round: 6
commit: ed10f1f
verdict: changes-required
open: { P0: 0, P1: 0, P2: 1, P3: 1 }
upheld: []
---
# External review, stage 1 — sixth design review

**Changes required before planning.** The [revised design](../2026-12-22-external-review-design.md) addresses all three [round 5 findings](review-5.md#L53-L62). One new option at handoff lets Alex keep a local config edit that later blocks implementation review.

## Recheck of round 5

<!-- recheck -->
| Finding | Status | Result |
|---|---|---|
| 5.1 | resolved | [The handoff check](../2026-12-22-external-review-design.md#L106) detects both reversals of `enabled` before the plan commit decision. I repeated both linked-worktree cases and confirmed that [a config present only in the main checkout](../2026-12-22-external-review-design.md#L171) remains available through the fallback. Finding 1 concerns execution in the original checkout. |
| 5.2 | resolved | [The author rechecks after every wait and before appending the response](../2026-12-22-external-review-design.md#L288-L296). In temporary repositories the comparison caught the changed brief, ignored an unrelated commit and still detected the brief change with a local spec fix in progress. |
| 5.3 | resolved | [A yes follows the configured phases](../2026-12-22-external-review-design.md#L100). The tests cover [implementation alone](../2026-12-22-external-review-design.md#L370) and [no question when disabled](../2026-12-22-external-review-design.md#L378-L379). |

## Before approval

### 1. P2 · Staying in the same checkout leaves the config edit blocking review

The [new handoff rule](../2026-12-22-external-review-design.md#L106) lets Alex settle a config difference by keeping execution in this checkout. The [implementation artifact](../2026-12-22-external-review-design.md#L280-L284) includes the tracked config. The [reviewer must refuse uncommitted changes](../2026-12-22-external-review-design.md#L140), and the [author must stop on staged or unstaged edits](../2026-12-22-external-review-design.md#L288-L290).

I committed `enabled: false` with only implementation review set to `manual`, changed it locally to `true` and chose to stay. I committed the approved plan by path, ran [`git switch -c feature`](../../../../../skills/executing-plans/SKILL.md#L119-L126) and committed `upload.js` by path. Upstream’s [review package](../../../../../skills/subagent-driven-development/scripts/review-package#L56-L67) succeeded. The branch diff contained only `upload.js`. After the design’s exclusions, `git diff --name-only HEAD` still listed `.superpowers.review.json` as the sole local change. I got the same result with the edit staged. Alex would have to revisit the decision before the first review could start.

Allow the agreed local config edit in both sides’ checks for uncommitted implementation changes. Keep committed config changes in the reviewed range and keep Alex’s local edit out of the response commit. Extend the [handoff tests](../2026-12-22-external-review-design.md#L354) through review and response. In both fixtures, excluding only the local config edit still caught a subsequent edit to `upload.js`, and committing the review by path preserved the config’s staged or unstaged state.

## Optional clarification

### 2. P3 · Keep confirming rounds explicit in the small-change example

The [example](../2026-12-22-external-review-design.md#L100) says a yes leads to “one external review.” The [cycle rules](../2026-12-22-external-review-design.md#L93-L94) count each round as one review. If the first implementation review finds a P2, its fix needs a second round. “Only the implementation phase is reviewed” would match the [test](../2026-12-22-external-review-design.md#L370) and leave the round count open.

<!-- author-response -->
## Author response

Both findings were verified against the design at `ed10f1f`. Finding 1 holds: the option "execution stays in this checkout" leaves a tracked config file with an uncommitted edit, the file is part of the implementation artifact, and both the reviewer's request check and the author's check for staged and unstaged changes then stop the first implementation review.

The fix differs from the one the review proposes. The option was added in the round 5 fix and Alex had not asked for it, so it is removed instead of being supported. Allowing an "agreed local edit" on both sides would need a place where the agreement is recorded so that a fresh author session and the reviewer can find it, and two checks would get an exception. With the option gone, the config in the working tree and in `HEAD` agree before execution starts, the config file stays an ordinary part of the reviewed range, and no check changes.

| Finding | Decision | Where or why |
|---|---|---|
| 1 | fixed | "The cycle", rule "Config edits are settled before execution starts": Alex commits or reverts his edit, and the author goes on only when working tree and `HEAD` agree. Staying in the checkout with the edit uncommitted is no longer offered, and the rule says why. "Testing": the handoff goes on after a commit and after a revert, and the removed answer is not accepted. |
| 2 | fixed | "The cycle", rule "Small changes: ask once": the example now says that only the implementation phase is reviewed. |
