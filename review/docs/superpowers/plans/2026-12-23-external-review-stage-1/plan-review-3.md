---
phase: plan
round: 3
commit: afa7834
verdict: changes-required
open: { P0: 0, P1: 0, P2: 5, P3: 1 }
upheld: []
---
# External review, stage 1 — third plan review

**Changes required before implementation.** [The revised plan](../2026-12-23-external-review-stage-1.md#L1-L11) resolves eight of the ten [round 2 findings](plan-review-2.md#L91-L107). It now detects the changed brief after a rebase. Two problems remain with approvals. A shortened implementation range can still pass the historical check, and the reviewer cannot start the replacement round promised after a rebase.

## Recheck of round 2

<!-- recheck -->
| Finding | Status | Result |
|---|---|---|
| 2.1 | open: 1 | [The parent comparison](../2026-12-23-external-review-stage-1.md#L526-L529) caught the changed brief and passed an unrelated edit. In both fresh clones the original commit was unavailable. The check on the implementation base still tests only existence. |
| 2.2 | resolved | [Task 5 separates the plans’ histories](../2026-12-23-external-review-stage-1.md#L390-L392). [Both verdicts for A](../2026-12-23-external-review-stage-1.md#L457-L459) now leave B at round 1 without earlier reviews. |
| 2.3 | resolved | I ran [the new NUL-delimited lookup](../2026-12-23-external-review-stage-1.md#L245) and read `HEAD:über.md` successfully after removing the prefix from the returned path. |
| 2.4 | open: 3 | [The main-worktree fallback](../2026-12-23-external-review-stage-1.md#L393) works with the committed marker in [the new fixture](../2026-12-23-external-review-stage-1.md#L460-L461). It misses the decision if the linked worktree already has an earlier copy of the spec. |
| 2.5 | resolved | [The author instructions](../2026-12-23-external-review-stage-1.md#L699) distinguish P2 from P3. [The scenario at the cap](../2026-12-23-external-review-stage-1.md#L656) keeps both approvals for a wording fix. |
| 2.6 | resolved | [Grants now belong to a feature and phase](../2026-12-23-external-review-stage-1.md#L691). [The same-session test](../2026-12-23-external-review-stage-1.md#L655) stops at the plan’s own cap. |
| 2.7 | resolved | [The validator](../2026-12-23-external-review-stage-1.md#L158) and [both roles](../2026-12-23-external-review-stage-1.md#L525) use committed decisions. I checked that `git show` retained `rejected` with the local `fixed` edit both staged and unstaged. |
| 2.8 | resolved | [The reviewer](../2026-12-23-external-review-stage-1.md#L707) now requires its turn, a destination and no problems. [The scenario](../2026-12-23-external-review-stage-1.md#L657) covers both absent and disabled config. |
| 2.9 | resolved | In a fresh clone of `review`, [the revised base selection and diff](../2026-12-23-external-review-stage-1.md#L805-L806) used `origin/main` and exited 0. |
| 2.10 | resolved | [Task 6](../2026-12-23-external-review-stage-1.md#L612-L613) retains the temporary config until both enabled checks finish. |

I tested Git behavior in temporary repositories and ran the existing `sdd-workspace` script. The external review scripts do not exist at this commit. I traced their decisions against the plan.

## Before approval

### 1. P2 · A committed approval can cover only the last implementation fix

In a temporary repository I added `upload.js` in commit A and fixed a limit in response commit B. Round 1 used A’s parent as its base. I committed a round 2 approval using A as base and B as head. Both bases were ancestors of B. The original range covered the whole file. The shortened range covered only the fix.

[The new approval checks](../2026-12-23-external-review-stage-1.md#L526-L529) accept that history. The form check ignores commit equality, the base resolves, and the reviewed head is exactly the response commit’s parent. [The range check](../2026-12-23-external-review-stage-1.md#L534) compares the **current request** to round 1. A resuming author supplying the correct original base passes that check too.

Validate the committed approval’s own range against the [fixed first base](../../specs/2026-12-22-external-review-design.md#L139-L140). Extend [the pending-file case](../2026-12-23-external-review-stage-1.md#L584) through a fresh call with the shortened approval already committed and the correct base in the request. Expect `approval-invalid`.

### 2. P2 · The recovery round after a rebase cannot start

I repeated [both rebase cases](../2026-12-23-external-review-stage-1.md#L573-L575) and cloned each branch with `--no-local`. Each clone had an answered spec round 1, an empty round 2 path and no object for the original reviewed commit. [Task 6](../2026-12-23-external-review-stage-1.md#L514-L515) reports `approval-unverifiable` to **both** roles. Even after Alex requests round 2, the old approval is still the latest file, so [the reviewer must refuse](../2026-12-23-external-review-stage-1.md#L707). The same problem arises locally with `approval-invalid` after the brief changes.

Define how Alex’s decision permits the [promised new round](../2026-12-23-external-review-stage-1.md#L850) while keeping the old approval invalid. For example, record the reopening in the latest response and let that committed decision authorize the next review. Preserve the cap and unrelated stops. Test through a fresh reviewer writing round 2 and the author committing it. If the original implementation base is gone, [`base-changed`](../2026-12-23-external-review-stage-1.md#L534) also needs an explicit resolution before promising recovery.

### 3. P2 · The opt-out needs to reach the short design’s commit

I committed [the short design](../../../../../skills/brainstorming/SKILL.md#L276-L283), then added [the opt-out line](../2026-12-23-external-review-stage-1.md#L693) in the main checkout and left the plan untracked. In the linked worktree, the absolute path to the main plan worked with [upstream’s workspace setup](../../../../../skills/subagent-driven-development/scripts/sdd-repo#L7-L13). But the linked spec already existed without the line. [Task 5](../2026-12-23-external-review-stage-1.md#L393-L395) reads that copy first and never sees Alex’s no. Creating a worktree after committing the marked spec preserved the decision.

Ask on the short path before the normal spec commit and include the answer in that commit. The plan can stay uncommitted. Clarify [the no-commit instruction](../2026-12-23-external-review-stage-1.md#L923) and return once the opt-out is established, before [rule 10](../2026-12-23-external-review-stage-1.md#L407) reports the absent local plan. Run [the linked-worktree scenario](../2026-12-23-external-review-stage-1.md#L772) from the actual short-path prompt and verify the marker in the committed spec.

### 4. P2 · A bare `keeps` line can excuse a changed requirement

I changed a previously approved spec’s limit from 5 to 10 MiB and appended just `keeps: spec` to the approving response in the same commit. [The record pattern](../2026-12-23-external-review-stage-1.md#L167) accepts it. Git blame identified that commit as the source of the line, so [the new baseline](../2026-12-23-external-review-stage-1.md#L533) was already `HEAD` and the comparison returned no paths.

[The design requires a reason](../../specs/2026-12-22-external-review-design.md#L297). Before advancing the baseline, require a nonempty reason for `keeps`. Add missing and empty reasons beside [the recorded and unrecorded cases](../2026-12-23-external-review-stage-1.md#L552-L554). Neither should preserve approval.

### 5. P2 · Quoting a response example can block a legitimate retry

I put [the design’s fenced response example](../../specs/2026-12-22-external-review-design.md#L235-L244) between two P2 findings. Applying [Task 2’s line rules](../2026-12-23-external-review-stage-1.md#L165-L169) counted only the first heading. A header accurately reporting two P2s now fails validation. If the attempt is interrupted, [the replacement rule](../2026-12-23-external-review-stage-1.md#L524) also protects the quoted marker as though the author had responded.

Use the same fence handling as [the opt-out check](../2026-12-23-external-review-stage-1.md#L244) for structural markers, headings and record lines. Test the quoted example with two real findings. Both should count, the review should remain unanswered, and a malformed attempt containing only a quoted marker should be replaceable.

## Optional improvement

### 6. P3 · Test an earlier review edited only in the index

[Task 3’s `dirty` flag](../2026-12-23-external-review-stage-1.md#L239) compares the working copy with `HEAD`. I staged an edit to an answered file, then restored only the working copy to the committed text. `git diff HEAD` listed nothing while both individual diffs listed the review. Extend [the earlier-response test](../2026-12-23-external-review-stage-1.md#L576) with this combination so both roles still report `earlier-review-dirty` even if the implementation reuses that flag.

<!-- author-response -->
## Author response

All six findings were verified against the plan at `afa7834`, the design and Git's behavior. None was rejected. The design is unchanged, so no earlier phase is affected.

| Finding | Decision | Where or why |
|---|---|---|
| 1 | fixed | Task 6, rule "Approval is validated", new check 4: the approving implementation review's own `base` must name the fixed base, otherwise `approval-invalid`. Test "shortened approval, committed", from a new call with the correct base in the request. |
| 2 | fixed | Task 6, new rule "A new round after a failed approval": on Alex's decision the author records `reopens: <phase>` in the latest response of the phase. A phase with an unsettled reopening no longer reports `approval-invalid` or `approval-unverifiable`, so the reviewer can write the next round, while the old approval stays without effect and the cap still holds. "Implementation range": a committed `reopens: implementation` record lets the implementation take a new base, which is how a base lost in a rebase is resolved. Tests: the new round after an unverifiable and after an invalid approval through a new reviewer process and the author's commit, the cap, the reviewer before Alex decides, and the base after a recorded reopening. Task 7, `author.md` item 12 says what the author does. |
| 3 | fixed | Task 7, `author.md` item 3: the question is asked before the short design is committed and the opt-out line goes into that commit, or is committed by path at once if the design is already committed. The plan stays uncommitted. Task 5, rule 2: the script returns as soon as the opt-out is found, before a missing plan can be reported. Task 8: the scenario starts from the real short-path prompt and checks the line in `HEAD`. "Decisions made in this plan" is corrected. |
| 4 | fixed | Task 2: a record carries its `reason`, and `keeps` without one is an error of the response. Task 6: only `keeps` with a reason moves the approved state. Tests: `keeps: spec` and `keeps: spec ()` with a changed limit both give `unrecorded-change`. |
| 5 | fixed | Task 2: lines inside fenced code blocks are never structure, for finding headings, both markers and record lines, with one helper shared with the opt-out check. `isAnswered` uses it, and Task 3's `answeredInHead` uses `isAnswered`. Tests: the design's quoted response example between two findings, a quoted heading, and a committed file with only a quoted marker. |
| 6 | fixed | Task 3: `dirty` compares index with `HEAD` and working copy with index separately. Tests in Tasks 3 and 6 for an edit that is staged and then taken back in the working copy. |
