---
phase: spec
round: 5
commit: 5c880f6
verdict: changes-required
open: { P0: 0, P1: 0, P2: 2, P3: 1 }
upheld: []
---
# External review, stage 1 — fifth design review

**Changes required before planning.** A new execution worktree can reverse the project’s review switch. An approval can also cover a change to the request made while the author waits for Alex’s decision.

## Recheck of round 4

<!-- recheck -->
| Finding | Status | Result |
|---|---|---|
| 4.1 | resolved | [The handoff rule](../2026-12-22-external-review-design.md#L104) requires the exact plan Alex approved. [The session test](../2026-12-22-external-review-design.md#L372) includes his edit, checks the revision in the execution worktree and consumes no plan review round. |

[Alex reopened the spec and granted round 5](review-4.md#L47-L58). I parsed and compared the JSON examples in the [brief](../../../prompts/2026-12-22-initial.md#L65-L83) and the [design at `5c880f6`](../2026-12-22-external-review-design.md#L148-L169). They match. The [manual reminder](../2026-12-22-external-review-design.md#L126) and [tests for both author CLIs](../2026-12-22-external-review-design.md#L349) select the other CLI’s settings. No earlier finding was rejected.

## Before approval

### 1. P2 · A linked worktree can reverse an uncommitted change to `enabled`

The [main-worktree fallback](../2026-12-22-external-review-design.md#L169) covers a missing local file. When the config is tracked, [creating the worktree](../../../../../skills/using-git-worktrees/SKILL.md#L112-L120) gives it a local copy with the **committed** value. That copy wins even when Alex just changed the switch in the main checkout.

I tested both directions in temporary repositories with only implementation review configured as `manual`. I changed `enabled` in the main checkout, followed the [plan commit rule](../2026-12-22-external-review-design.md#L103-L104) and created the worktree from `HEAD`.

| Committed `enabled` | At plan handoff | In the new worktree | Result under the design |
|---|---|---|---|
| `false` | `true` | `false` | The approved plan is present. The author announces that review is disabled and skips the only requested review. |
| `true` | `false` | `true` | The plan stays in the main checkout. Review turns back on and stops because the implementation commit lacks the plan. |

Upstream’s [review package](../../../../../skills/subagent-driven-development/scripts/review-package#L26-L47) succeeded in both cases with the main checkout’s plan path. It gives no warning about the switch.

At handoff, check whether creating a linked worktree from `HEAD` would change the effective implementation mode. If it would, show Alex the two settings and resolve the difference before deciding whether to commit the plan. Preserve intentional worktree overrides and leave Alex’s config edits untouched. Test both rows alongside the [main-only config case](../2026-12-22-external-review-design.md#L347).

### 2. P2 · A change during a required pause can enter the approved state

The author [checks for stale inputs before checking stop conditions](../2026-12-22-external-review-design.md#L80-L86). A [conflict with Alex’s decision](../2026-12-22-external-review-design.md#L144) can then pause the turn. The final diff checks only what the author is about to commit. [Approval takes its baseline from that commit](../2026-12-22-external-review-design.md#L291-L292), including changes already in its parent.

I simulated a spec approval with one P3 about the unit label. The spec and linked request both said 5 MiB, and the initial Git checks were clean. While waiting for Alex to confirm the label, I committed a change to 10 MiB in the request alone. After declining the P3, both the staged diff and the response commit showed only the review file. The approved baseline now pairs a 5 MiB spec with a 10 MiB request.

After a pause, repeat the input checks before applying fixes or appending the response. [The retry rule protects a file as soon as it has a response](../2026-12-22-external-review-design.md#L297-L301). Verify that the parent of the response commit still has the reviewed inputs, then check the author’s own diff separately. Test that the request change triggers a [same-round retry](../2026-12-22-external-review-design.md#L286-L290) while an unrelated commit during the pause still passes.

## Optional clarification

### 3. P3 · Say which phases a yes enables for a small change

With `spec: off`, `plan: off` and `implementation: manual`, the [short path](../2026-12-22-external-review-design.md#L99) says a yes reviews the short design. The [state script](../2026-12-22-external-review-design.md#L269-L272) skips the spec and plan. Clarify that a yes follows the configured phases from the start. Test that this example asks once, commits the approved documents and requests only implementation review. With [the project disabled](../2026-12-22-external-review-design.md#L103), skip the question entirely.

<!-- author-response -->
## Author response

All three findings were verified against the design at `5c880f6` and against Git's behavior. Finding 1: a tracked file is checked out into a new worktree at its committed state, and the design lets the local file win, so an uncommitted edit in the main checkout is reversed there. This holds for every setting in the file, not only for `enabled`, so the fix compares the whole effective config. Finding 2: the design checked the inputs once, at the start of the author's turn, and took the approved state from the response commit, so a change made during a wait was not seen. Finding 3: with the spec phase `off`, "a yes reviews the short design" contradicted the state rules.

| Finding | Decision | Where or why |
|---|---|---|
| 1 | fixed | "The cycle", new rule "Config edits are settled before execution starts": at the plan's phase end the author compares the config in the working tree with the one in `HEAD`, shows Alex both and stops if a new worktree would get a different effective config, and never touches the file. Committed overrides in a linked worktree stay. "The config file", Worktrees: note on tracked files. "Testing": both rows of the finding, plus the cases that pass. |
| 2 | fixed | "The cycle", step 4: the input check is repeated after every wait for Alex, and the commits are compared once more before the response is appended. "Stale reviews": new point "The check is repeated", and the parent of the response commit holds the reviewed inputs. "Testing": a source change during a wait, an unrelated commit during a wait, a change found just before the response. |
| 3 | fixed | "The cycle", rule "Small changes: ask once": a yes follows the config in every phase from the start, with the example from the finding. The author asks only when a phase is not `off`, and not in a disabled project. "Testing": one script test and one addition to the session test. |
