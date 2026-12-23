---
phase: spec
round: 7
commit: e142945
verdict: approved
open: { P0: 0, P1: 0, P2: 0, P3: 1 }
upheld: []
---
# External review, stage 1 — seventh design review

**Approved for planning.** The [design at `e142945`](2026-12-22-external-review-design.md) resolves both [round 6 findings](2026-12-22-external-review-design.review-6.md#L38-L48). One optional improvement would warn Alex earlier about local edits that leave the effective settings unchanged.

## Recheck of round 6

<!-- recheck -->
| Finding | Status | Result |
|---|---|---|
| 6.1 | resolved | [The handoff rule](2026-12-22-external-review-design.md#L106) now requires Alex to commit or revert a change to the effective config. [The test](2026-12-22-external-review-design.md#L354) covers both outcomes and rules out keeping that edit by staying in the checkout. This preserves the existing checks on both sides. |
| 6.2 | resolved | [The small-change example](2026-12-22-external-review-design.md#L100) now selects only the implementation phase. [The strict approval rule](2026-12-22-external-review-design.md#L93-L94) still requires a confirming round after a P2 fix. |

## Verification

I tested both directions of the `enabled` switch in temporary Git repositories, with the edit staged or unstaged, committed or fully reverted, and execution in the same checkout or a new linked worktree. All 16 combinations left the config clean and preserved the settled setting. In all eight cases with implementation review enabled, both documents were present at the reviewed commit and the existing [review package script](../../../../skills/subagent-driven-development/scripts/review-package#L41-L66) succeeded. These checks exercised Git and the upstream script. The external review skill is still at the design stage.

## Optional improvement

### 1. P3 · Warn earlier when matching settings still leave a local edit

The [handoff test](2026-12-22-external-review-design.md#L354) deliberately passes whitespace-only changes. I reformatted the tracked JSON in one fixture. In another, I staged `enabled: false` and restored just the working copy to the committed `true`. Both files parsed to the same settings as `HEAD`. After [branching in place](../../../../skills/executing-plans/SKILL.md#L119-L126) and committing the plan and code by path, Git still reported the formatting edit in the first case and both staged and unstaged changes in the second. New linked worktrees were clean.

The [reviewer’s request check](2026-12-22-external-review-design.md#L140) and [author’s input checks](2026-12-22-external-review-design.md#L284-L290) already prevent approval with those edits present. When execution will stay in the current checkout, consider checking the index and working tree separately at handoff and warning Alex then. This would avoid a surprise at the first implementation review without changing the approval rules.

<!-- author-response -->
## Author response

The finding was verified against the design at `e142945`: the handoff check compared effective settings, so a reformatted file or a staged edit that the working copy had taken back passed it, and the first implementation review in the same checkout would then have stopped on that edit.

| Finding | Decision | Where or why |
|---|---|---|
| 1 | fixed | "The cycle", rule "Config edits are settled before execution starts": the check no longer compares effective settings. Any staged or unstaged change to a tracked config file stops the handoff, wherever execution will run, and Alex commits or reverts it. This is simpler than a separate warning for the same-checkout case and is the same test the review checks apply later. "Testing": the reformatted file and the staged edit now stop instead of passing. |

keeps: spec (pointer to the fingerprint design only, no rule changed)
