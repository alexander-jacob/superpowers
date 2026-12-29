---
phase: spec
round: 2
commit: d81447f
verdict: changes-required
open: { P0: 0, P1: 0, P2: 4, P3: 2 }
upheld: []
---
# External review, stage 1 — second design review

**Changes required before planning.** I checked the [revised design](../2026-12-22-external-review-design.md) at `d81447f` against the [brief](../../../prompts/2026-12-22-initial.md) and the [round 1 response](review-1.md#L75-L91). The remaining risks are accepting changes the reviewer never saw and treating a failed P2 fix as resolved.

## Recheck of round 1

The author accepted all ten findings. None was rejected, so `upheld` is empty.

| Round 1 | Result at `d81447f` |
|---|---|
| 1 · Worktree activation | Resolved. [Each pointer checks both roots](../2026-12-22-external-review-design.md#L270), and [an invalid local config stops the author](../2026-12-22-external-review-design.md#L162). |
| 2 · Approving reviews | Resolved. [Every verdict requires a committed response](../2026-12-22-external-review-design.md#L80-L88), including clean and P3-only reviews. |
| 3 · Stale approvals | Partly resolved. [Intervening commits to the artifact](../2026-12-22-external-review-design.md#L231-L243) are covered. Findings 1 and 2 cover pending edits and changed review inputs. |
| 4 · Range identity | Resolved. [The command supplies both endpoints](../2026-12-22-external-review-design.md#L126-L136) and [validation checks both](../2026-12-22-external-review-design.md#L200). |
| 5 · Document discovery | Resolved. [The explicit path and the plan's spec link](../2026-12-22-external-review-design.md#L129-L134) work across branches and dates. |
| 6 · Verdict and recap | Partly resolved. [The verdict rule](../2026-12-22-external-review-design.md#L192-L198) closes the P3-only loophole. Finding 4 covers the remaining recap case. |
| 7 · Reopening and limits | Resolved. [Both targets and their order](../2026-12-22-external-review-design.md#L98) are explicit, with a [budget check before dispatch](../2026-12-22-external-review-design.md#L140). |
| 8 · Invalid retry | Resolved. [Replacement is limited to invalid, uncommitted, unanswered files](../2026-12-22-external-review-design.md#L245-L249) and preserves the round. |
| 9 · Alex's ruling | Partly resolved. [The response records the decision](../2026-12-22-external-review-design.md#L217). Finding 3 covers a ruling that requires a fix. |
| 10 · Small-change opt-out | Resolved. [The marker travels with the spec](../2026-12-22-external-review-design.md#L99) and [applies across phases](../2026-12-22-external-review-design.md#L229). |

## Before approval

### 1. P2 · An unrelated edit can enter the approving commit alongside a P3 fix

The [reviewer checks for uncommitted edits before starting](../2026-12-22-external-review-design.md#L136). At handoff, the [author compares two commits](../2026-12-22-external-review-design.md#L235-L236). Neither check catches an edit made in the working tree between those steps.

I reproduced this in a temporary Git repository. The simulated reviewer approved “Require two checks” with one spelling correction. I changed “two” to “one” before the author's turn. `git diff <reviewed> HEAD -- <spec>` was empty both before and after staging the change. Correcting the spelling and [committing by path](../../../../../skills/brainstorming/SKILL.md#L280-L283) captured **both** edits. The design makes that commit the approved state.

Check the index and working tree for changes to the artifact before applying fixes. Preserve unexpected edits and stop. Before accepting approval, verify that the artifact changes in the response commit match the recorded P3 fixes. Test staged and unstaged edits to the same file.

### 2. P2 · A plan can pass against a superseded spec

The [review table](../2026-12-22-external-review-design.md#L67-L71) makes the spec the reference for a plan. The [stale check](../2026-12-22-external-review-design.md#L235) compares only the plan. In a second Git fixture I set spec review to `off` and plan review to `manual`. The spec and plan agreed on a 5 MiB upload limit. After simulated approval, I committed a spec change to 10 MiB. The plan diff stayed empty, and there was no prior spec approval to invalidate. The approved plan would reject a 6 MiB upload.

At handoff, compare the linked spec for a plan review and both reference documents for an implementation review with their versions at the requested commit. If a requirement changed while the review was pending, repeat the round against the new commit. Test this with the earlier phase disabled and with an unrelated commit that leaves the inputs intact.

### 3. P2 · Siding with the reviewer can suppress verification of the fix

Suppose the author rejects a P2 in round 1. Round 2 upholds it, Alex agrees with the reviewer and the author [records `fixed`](../2026-12-22-external-review-design.md#L217). In round 3 the same reproduction still fails. [Two adjacent rules](../2026-12-22-external-review-design.md#L198-L199) require the reviewer to number a failed fix and forbid numbering a finding Alex ruled on. Applying the latter can produce `approved` despite the failed [confirming round](../2026-12-22-external-review-design.md#L92).

Distinguish a ruling that accepts the rejection from one requiring a correction. For the latter, verify the fix normally. If it fails, number it again and count it in `open` without reopening the dispute in `upheld`. Test both outcomes of the ruling.

### 4. P2 · A recap that explicitly reports a failed fix can still pass validation

Take an earlier P2 marked `fixed`. Round 2 says “1.1 still fails” in its recap, omits the numbered finding, reports zero counts and empty `upheld`, and says `approved`. With matching request fields this passes the [listed validity checks](../2026-12-22-external-review-design.md#L192-L200). The [proposed test](../2026-12-22-external-review-design.md#L297) expects the recap to have no effect on approval, although the reviewer must number unresolved findings.

Give each earlier finding a status in the recap and require an open one to point to a current finding number. Both sides can then recognize a missing heading as invalid and allow a [same-round retry](../2026-12-22-external-review-design.md#L245-L249) without parsing free prose. Test that a successful fix with no new headings can still pass.

## Optional clarifications

### 5. P3 · Give P3 edits to earlier documents one response rule

For a P3 wording fix to the spec during plan review, the [cycle](../2026-12-22-external-review-design.md#L98) preserves approval and [the stale-review rules](../2026-12-22-external-review-design.md#L236-L240) provide `keeps: spec`. The [response instructions](../2026-12-22-external-review-design.md#L219) prescribe `reopens` for any fix changing an approved earlier document. Limit that instruction to changes requiring another round and show the corresponding `keeps` example.

### 6. P3 · Keep finding references distinct when numbers reach ten

The [example for `upheld`](../2026-12-22-external-review-design.md#L194) looks numeric. In Node, parsing `[1.1, 1.10]` as JSON yields two identical numbers. Specify string identifiers such as `["1.1", "1.10"]` or require the parser to preserve each token verbatim. Test that each points to its own earlier response row.

<!-- author-response -->
## Author response

All six findings were verified against the design at `d81447f`. None was rejected.

| Finding | Decision | Where or why |
|---|---|---|
| 1 | fixed | "Stale reviews": before changing anything the author checks the index and the working tree, leaves unexpected edits untouched and stops. Step 4 of "The cycle": the diff is checked against the recorded decisions before the commit. |
| 2 | fixed | "Stale reviews": each phase has reference documents, which count also when their own phase is `off`. A change to them makes a pending review stale and needs a record after approval. |
| 3 | fixed | "The review file": a ruling either accepts the rejection (`ruled`, closed) or requires a fix, which is verified normally and numbered again if it fails. |
| 4 | fixed | "The review file": the recheck is a table with a fixed status per earlier finding. `open: N` must point to a finding heading, and a missing row or heading makes the review invalid. |
| 5 | fixed | "The review file", "Changes to approved phases": `reopens` only for changes that need a round, `keeps` with a reason otherwise, with an example. |
| 6 | fixed | `upheld` holds quoted strings such as `"1.10"`. Test added. |
