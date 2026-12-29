---
phase: spec
round: 1
commit: b108c88
verdict: changes-required
open: { P0: 0, P1: 0, P2: 8, P3: 2 }
upheld: []
---
# External review, stage 1 — first design review

I reviewed the [design](../2026-12-22-external-review-design.md) at `b108c88` against the [brief](../../../prompts/2026-12-22-initial.md) and the existing skills. **Changes required before planning.** Moving to a linked worktree can silently disable review. An approval can also cover code the reviewer never saw.

I reproduced the Git behavior in findings 1, 2, 4 and 5 in a temporary repository. I traced the review decisions against the proposed rules. The external review skill does not exist in this revision.

## Before approval

### 1. P2 · The activation check can bypass the worktree fallback

The [pointers](../2026-12-22-external-review-design.md#L227-L233) check the project root before invoking the skill that knows about the [main worktree fallback](../2026-12-22-external-review-design.md#L144). I left the config untracked on `main` and created a [linked worktree](../../../../../skills/using-git-worktrees/SKILL.md#L114-L120). Its root had no config. Checking only that root at the finishing step silently skips implementation review.

Make the two-root lookup part of the activation check itself. Test the actual pointer with a main-only config, an invalid local override and neither file present. Expect review, a stop and upstream behavior respectively.

### 2. P2 · The author loses the turn to process an approving review

Give spec round 1 an `approved` verdict and one P3. [Step 4](../2026-12-22-external-review-design.md#L77-L81) ends the phase immediately. [Phase selection](../2026-12-22-external-review-design.md#L203-L204) already returns the plan, although the author still owes a [P3 decision](../2026-12-22-external-review-design.md#L88-L90). Even a clean approval has no commit step. I committed the spec and plan by path and left two simulated clean approvals untracked. The new implementation worktree contained both documents and neither approval.

Keep every incoming review on the author's turn through validation, stop checks, finding decisions and a commit containing the review and response. Record completion even for zero findings. Only then advance to human approval or finishing. Test that a P3-only approval survives a worktree switch without consuming another round.

### 3. P2 · A valid verdict can outlive the code it covers

The reviewer checks implementation commit A. Before the author reads the file, another commit B changes the implementation. The review still names [the requested commit](../2026-12-22-external-review-design.md#L179) and no response reopened the phase, so the [approval rule](../2026-12-22-external-review-design.md#L203-L206) lets B proceed to finishing. A clean working tree at B passes the dirty-file guard.

Check for changes to the reviewed artifact when accepting and reusing approval. Require another round for new implementation changes. Distinguish those from a review-only commit, recorded P3 fixes and [document edits Alex explicitly exempted](../2026-12-22-external-review-design.md#L89-L91). A blanket comparison with the current `HEAD` would also invalidate ordinary spec approval when the plan lands.

### 4. P2 · The implementation verdict identifies only one end of the range

The [artifact is a range](../2026-12-22-external-review-design.md#L67-L71), but the [header and validator](../2026-12-22-external-review-design.md#L169-L179) check only its head. I ran [`review-package`](../../../../../skills/subagent-driven-development/scripts/review-package#L41-L66) twice at the same head. With `main` before both changes the diff contained `first.js` and `second.js`. With a second base branch at the first change it contained only `second.js`. Both ranges passed Git's ancestry and nonempty-range checks.

Carry the intended merge-base commit from the [whole-branch review](../../../../../skills/executing-plans/SKILL.md#L260-L268) into the request, record it in implementation reviews and validate both endpoints. Resolve ambiguity before dispatch. [Finishing asks about the base](../../../../../skills/finishing-a-development-branch/SKILL.md#L85-L90) only after this hook runs.

### 5. P2 · A normal implementation branch can have no candidate documents

[Discovery](../2026-12-22-external-review-design.md#L205) looks for documents touched on the current branch. Both [native](../../../../../skills/executing-plans/SKILL.md#L112-L126) and [subagent-driven](../../../../../skills/subagent-driven-development/references/branch-guard.md#L3-L13) execution can create that branch after planning. In the fixture, `git diff --name-only main...HEAD` listed only the two implementation files. Committing the approvals before branching would still leave no document in that diff. A plan written the day after its spec can also have a different date.

Let the author include the known plan stem in the one-line command even when branch discovery yields zero candidates. Resolve it against tracked plans and follow the [required spec path in the plan](../../../../../skills/writing-plans/SKILL.md#L52-L68). Test a fresh reviewer with inherited documents and different dates.

### 6. P2 · A P3-only review can exhaust the cap without a legal next step

The [validation rule](../2026-12-22-external-review-design.md#L172-L179) permits `changes-required` with one P3, zero P0–P2 and empty `upheld`. On the last round, [strict approval](../2026-12-22-external-review-design.md#L85-L89) forbids finishing, the cap forbids another round and the [rule for asking Alex for more rounds](../2026-12-22-external-review-design.md#L121-L124) requires a P2 or worse.

Require `approved` exactly when no P0–P2 remains and `upheld` is empty. Count unresolved earlier findings under numbered headings too, even if the reviewer also discusses them in the recap. Otherwise an unsuccessful fix mentioned only in the recap can disappear from `open`.

### 7. P2 · One fix can reopen two phases, including one with no rounds left

Suppose spec round 4 of 4 and plan round 2 are approved. An implementation P2 requires changes to both. The [reopening rule](../2026-12-22-external-review-design.md#L91) applies twice, but the [response format](../2026-12-22-external-review-design.md#L194-L197) records one target. The [stop condition at the limit](../2026-12-22-external-review-design.md#L123) also misses this case because spec round 4 was clean.

Allow both targets in one response. Check the budget before dispatching any reopened round and ask Alex for an extension before spec round 5. Test that spec approval leaves the plan pending, then review the plan against the revised spec before resuming implementation at the updated commit.

### 8. P2 · An invalid file blocks the promised same-round retry

Suppose round 2 says `changes-required`, names the wrong commit and has no response. The [retry rule](../2026-12-22-external-review-design.md#L126) sends Alex back to the reviewer for round 2. [Turn selection](../2026-12-22-external-review-design.md#L203-L204) still assigns the file to the author, and the [reviewer](../2026-12-22-external-review-design.md#L210-L215) may only write a new review. The round 2 path is occupied.

Define an explicit retry for that invalid result. Specify who may preserve or replace it, keep the same expected round and budget, and protect valid reviews and author responses. Test a malformed file and a well-formed file naming the wrong commit.

## Optional clarifications

### 9. P3 · Carry Alex's ruling into the next review

If [Alex upholds the author's rejection](../2026-12-22-external-review-design.md#L123-L125), a fresh reviewer seeing only [`rejected` and a reason](../2026-12-22-external-review-design.md#L181-L197) can raise the same dispute again. Record Alex's ruling against the finding and explain how the next reviewer should apply it while still issuing an independent verdict.

### 10. P3 · Preserve a small-change opt-out across handoffs

A [single no covers all phases](../2026-12-22-external-review-design.md#L92). After a session change, the [state inputs](../2026-12-22-external-review-design.md#L199-L205) for that feature look identical to an enabled spec awaiting round 1. Carry the decision with the feature through planning and execution. Check that a fresh author honors it and that the next feature still follows the project config.

<!-- author-response -->
## Author response

All ten findings were verified against the design at `b108c88` and the cited skills. None was rejected.

| Finding | Decision | Where or why |
|---|---|---|
| 1 | fixed | "The config file" (Worktrees) and "Hook points": the two-place lookup is part of the activation check, each pointer names both places, and an invalid local file stops. Tests added. |
| 2 | fixed | "The cycle", step 4 and 5: every review is processed, answered and committed before the phase can end, also with zero findings. "Working out the state" follows. |
| 3 | fixed | New section "Stale reviews": check when the author takes a review, recorded `keeps` or `reopens` for later changes, no `keeps` for code, comparison against the artifact only. |
| 4 | fixed | `base` field in implementation reviews, validated. The command carries `<base>..<head>`, and the author settles the base before round 1. |
| 5 | fixed | The command always states phase, document and commit. The spec is found from the plan's `**Spec:**` line. Branch discovery is dropped. |
| 6 | fixed | `verdict` is `approved` exactly when no P0 to P2 is open and `upheld` is empty. Unresolved earlier findings get a numbered finding. |
| 7 | fixed | `reopens: spec, plan`, the order of the reopened rounds, and one cap rule that applies before any round is requested. |
| 8 | fixed | New section "Retrying an invalid review": only an uncommitted, invalid file may be replaced, with the same round and budget. |
| 9 | fixed | Alex's ruling is recorded in the response row, and a ruled finding is not raised again. |
| 10 | fixed | The opt-out is recorded in the short design document with a fixed marker and read at every later phase end. |
