---
phase: spec
round: 3
commit: 95f4b98
verdict: changes-required
open: { P0: 0, P1: 0, P2: 2, P3: 1 }
upheld: []
---
# External review, stage 1 — third design review

**Changes required before planning.** The [revised design](2026-12-22-external-review-design.md) addresses all six cases from [round 2](2026-12-22-external-review-design.review-2.md#L68-L80). Two other cases can leave a reviewer without the right version of a required document.

## Recheck of round 2

<!-- recheck -->
| Finding | Status | Result |
|---|---|---|
| 2.1 | resolved | [The author checks the index and working tree](2026-12-22-external-review-design.md#L272-L277) and verifies the response diff. Both staged and unstaged edits in the earlier example are detectable. |
| 2.2 | resolved | [The spec is a reference for the plan](2026-12-22-external-review-design.md#L264-L275) even with spec review off. The 5 to 10 MiB change now requires a retry. |
| 2.3 | resolved | [The two rulings have distinct outcomes](2026-12-22-external-review-design.md#L217-L222). A failed required fix gets a new finding without another dispute. |
| 2.4 | resolved | [Every prior finding needs a row](2026-12-22-external-review-design.md#L198-L216). A missing row or an open item with no matching heading invalidates the review. |
| 2.5 | resolved | [The decision rule](2026-12-22-external-review-design.md#L248) assigns a P3 wording change to `keeps`. Finding 3 below concerns the example. |
| 2.6 | resolved | [Quoted identifiers](2026-12-22-external-review-design.md#L194) preserve `"1.1"` and `"1.10"` as distinct values in Node. |

The [round 1 fixes](2026-12-22-external-review-design.review-1.md#L75-L91) still hold for their original cases. The three partial results from the [previous recheck](2026-12-22-external-review-design.review-2.md#L19-L28) are covered by 2.1–2.4 above. Neither round had a rejected finding.

## Before approval

### 1. P2 · Turning off plan review can leave implementation review without a committed plan

With `plan: off` and `implementation: manual`, the [plan step announces the skip and continues](2026-12-22-external-review-design.md#L102). Upstream [saves the plan for handoff](../../../../skills/writing-plans/SKILL.md#L179-L185) and explicitly supports [an uncommitted plan in the main checkout](../../../../skills/subagent-driven-development/scripts/sdd-repo#L7-L13). The external reviewer needs [the plan at the implementation commit](2026-12-22-external-review-design.md#L262-L274).

I left the plan untracked on `main`, created a linked worktree and committed one code change. [`review-package`](../../../../skills/subagent-driven-development/scripts/review-package#L26-L47) succeeded there with the absolute path to the main checkout's plan. In the linked worktree, `git cat-file -e HEAD:<plan>` failed. Reading the main checkout's copy would leave the reviewer unable to verify which version the commit covers. Committing the plan before creating the worktree made both checks pass.

When implementation review is enabled, ensure the human-approved plan is committed before the execution worktree is created, even if plan review is off. Check that the plan and linked spec exist at the requested head before dispatch. Test this combination through the handoff and confirm it consumes no plan review round.

### 2. P2 · A change to the linked request leaves a pending spec review valid

The [brief](../../prompts/2026-12-22-initial.md#L35-L39) requires reviewing the spec against the request. The [design includes linked source documents in that request](2026-12-22-external-review-design.md#L69-L73), yet the [stale-review table](2026-12-22-external-review-design.md#L264-L276) gives the spec no reference documents.

In a temporary repository the spec and its linked brief both required a 5 MiB limit. Between the reviewed commit and handoff I changed only the brief to require 10 MiB. The spec diff was empty and the working tree clean. The current checks would accept approval for a spec that rejects a now-required 6 MiB upload.

Include repository files explicitly identified as request sources in the spec's reference documents. Check them at the requested commit and at handoff. Test that changing the linked brief triggers a same-round retry while changing an unrelated note leaves the review valid.

## Optional clarification

### 3. P3 · The sample response both reopens and keeps the plan

The [example](2026-12-22-external-review-design.md#L241-L248) puts `reopens: spec, plan` and `keeps: plan` in one block under a rule requiring one record per affected phase. Show these as separate alternatives. If several fixes affect the same phase, emit one decision for it and reopen whenever any fix requires a new round.

<!-- author-response -->
## Author response

All three findings were verified against the design at `95f4b98` and the cited upstream files. None was rejected.

| Finding | Decision | Where or why |
|---|---|---|
| 1 | fixed | "The cycle", rule "Documents are committed before execution starts": with the implementation phase on, the approved plan and the spec are committed before any execution branch or worktree exists, also with the plan phase `off`. The author and the reviewer check that both exist in the commit to be reviewed. Tests added. |
| 2 | fixed | The spec names its request sources on a `**Sources:**` line. Those files are the spec's reference documents in "Stale reviews". Tests added. |
| 3 | fixed | "Changes to approved phases": two separate examples, one decision per affected phase, `reopens` wins. |
