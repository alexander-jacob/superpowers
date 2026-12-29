---
phase: plan
round: 4
commit: c725a8a
verdict: changes-required
open: { P0: 0, P1: 0, P2: 2, P3: 2 }
upheld: []
---
# External review, stage 1 — fourth plan review

**Changes required before implementation.** [The revised plan](../2026-12-23-external-review-stage-1.md#L1-L11) resolves five of the six [round 3 findings](plan-review-3.md#L71-L83). Reopening an implementation now lets the next review omit all the code, even when the original base still exists. Quoted examples can still change review state when Markdown fences are nested.

## Recheck of round 3

<!-- recheck -->
| Finding | Status | Result |
|---|---|---|
| 3.1 | resolved | [Check 4](../2026-12-23-external-review-stage-1.md#L538) rejects the [committed shortened approval](../2026-12-23-external-review-stage-1.md#L592) against the original base. Finding 1 follows that same history through the newly added recovery step. |
| 3.2 | resolved | [A committed reopening](../2026-12-23-external-review-stage-1.md#L541-L542) clears the two approval errors while the phase stays unapproved. I verified the record and descendant review commits in the rebased repository and a fresh clone. [The author still checks the cap](../2026-12-23-external-review-stage-1.md#L587-L590). |
| 3.3 | resolved | [The decision goes into the short design’s commit](../2026-12-23-external-review-stage-1.md#L710). My linked worktree had the marker in `HEAD`, and `sdd-workspace` accepted the absolute path to the untracked main plan. [Task 5](../2026-12-23-external-review-stage-1.md#L400) now returns before the missing-plan check. |
| 3.4 | resolved | [Task 2](../2026-12-23-external-review-stage-1.md#L169) flags missing and empty reasons. [Task 6](../2026-12-23-external-review-stage-1.md#L543) prevents either record from moving the baseline. Finding 3 concerns the expected diagnostic. |
| 3.5 | open: 2 | [The new example](../2026-12-23-external-review-stage-1.md#L204-L205) works with one fence. Quoting the same Markdown source inside a longer fence still exposes the marker under [the specified rule](../2026-12-23-external-review-stage-1.md#L164). |
| 3.6 | resolved | With a staged edit undone only in the working copy, `git diff HEAD` was clean while [both separate comparisons](../2026-12-23-external-review-stage-1.md#L244) exited 1. [The test](../2026-12-23-external-review-stage-1.md#L586) covers both roles. |

I used temporary Git repositories, the existing `review-package` and `sdd-workspace` scripts, and a small reproduction of the proposed parsing rule. The external review scripts do not exist at this commit.

## Before approval

### 1. P2 · Reopening the implementation discards a valid base

[The design fixes the base for every round](../../specs/2026-12-22-external-review-design.md#L139-L140). [The new rule](../2026-12-23-external-review-stage-1.md#L544) clears it on **any** `reopens: implementation` line and accepts any ancestor until the next review is committed. [The author writes exactly that line](../2026-12-23-external-review-stage-1.md#L719) to recover from a shortened approval, even without a rebase.

I extended [the shortened-approval fixture](../2026-12-23-external-review-stage-1.md#L592). After committing the invalid round 2 approval, I committed only the reopening line. I then ran [`review-package`](../../../../../skills/subagent-driven-development/scripts/review-package#L41-L66) at the same head with two bases. Both passed the ancestry and nonempty-range checks.

| Requested base | Paths in the diff |
|---|---|
| Original branch point, still available | `upload.js` and both review files |
| Round 2 response commit | Only `plan.implementation-review-2.md` |

The second range contains no [implementation input](../../specs/2026-12-22-external-review-design.md#L280-L284). Once I committed a round 3 approval using it, that review was the first after the reopening. Its own base would become the value [check 4](../2026-12-23-external-review-stage-1.md#L538) compares it against.

Keep the fixed base on ordinary reopenings. If a rebase really loses it, record the exact replacement Alex selects before dispatch so a fresh reviewer can check it. Extend [the recovery tests](../2026-12-23-external-review-stage-1.md#L592-L593) to reject the second range above and a different ancestor from the one Alex selected, even on the first request after reopening.

### 2. P2 · A shorter inner fence exposes a quoted response or opt-out

I put [the design’s fenced response example](../../specs/2026-12-22-external-review-design.md#L235-L244) between two P2 findings. Applying [Task 2’s rule](../2026-12-23-external-review-stage-1.md#L164) counted both and found no response. Then I wrapped the same example in four backticks to show its Markdown source, as [this repository does](../../../../../skills/writing-plans/SKILL.md#L94-L114). Treating the next line starting with three backticks as a closing fence exposed the response marker, hid the second finding and would [block replacement](../2026-12-23-external-review-stage-1.md#L531). With the opt-out sentence in the inner block, the same helper reported an opt-out.

Track the opener’s character and length. Close only on a matching run at least that long with no trailing content, as [`task-brief` already does](../../../../../skills/subagent-driven-development/scripts/task-brief#L154-L187). That kept both examples inert in the reproduction. Test both the review parser and the opt-out lookup with the outer fence.

## Optional clarifications

### 3. P3 · Specify which error a reasonless record produces

[The test](../2026-12-23-external-review-stage-1.md#L591) appends `keeps: spec ()` to the approving file itself and expects `unrecorded-change`. If [the response error](../2026-12-23-external-review-stage-1.md#L169) reaches [approval validation](../2026-12-23-external-review-stage-1.md#L533-L535), the phase gets `approval-invalid` before [the baseline check for approved phases](../2026-12-23-external-review-stage-1.md#L543). Specify which error to expect there. Also test a reasonless line in a later plan response, where the original spec approval still parses and the spec change must remain unrecorded.

### 4. P3 · Correct two references in Task 6

[The approval rule](../2026-12-23-external-review-stage-1.md#L533-L540) introduces three checks and lists four. Say that failure of any applicable check prevents approval. [The recovery fixture](../2026-12-23-external-review-stage-1.md#L585-L587) refers to the previous row, which now edits an earlier review. Name the fresh-clone fixture explicitly so `earlier-review-dirty` does not interfere with the expected empty problem list.

<!-- author-response -->
## Author response

All four findings were verified against the plan at `c725a8a`, the design and Git's behavior. None was rejected. The design is unchanged, so no earlier phase is affected.

| Finding | Decision | Where or why |
|---|---|---|
| 1 | fixed | Task 6, "Implementation range": an ordinary `reopens: implementation` keeps the fixed base. Only a committed record of the exact form `reopens: implementation (new base <id>)` replaces it, and it holds from the first request after it, so a new reviewer session can check the request. Task 7, `author.md` item 12: a new round after a failed approval keeps round 1's base, and the new-base record is written only when the base no longer exists, with the id Alex names. Tests: the ordinary reopening rejects the round 2 response commit as base for both roles; with a recorded base `X`, another ancestor `Y` is rejected on the first request; an approval with base `Y` is `approval-invalid`. |
| 2 | fixed | Task 2, parsing rules: a fence closes only on a run of the same character, at least as long as the opening run, with nothing after it. Tests in Task 2 (the response example inside a four-backtick fence, a tilde fence with a backtick line) and in Task 3 (the opt-out line inside a three-backtick block wrapped in four backticks). |
| 3 | fixed | Task 2: faults of the response are kept in `responseErrors`, apart from `errors`, and `validateReview` does not return them. Task 6: a reasonless `keeps` in the approving file itself gives `unrecorded-change` and no `approval-invalid`. A second test puts the reasonless line in a later response. |
| 4 | fixed | Task 6: the approval rule says "every one of these checks that applies" and "if any of them fails". The two recovery tests name the fixture "approval in a fresh clone after a rebase" and require a clean working tree. |
