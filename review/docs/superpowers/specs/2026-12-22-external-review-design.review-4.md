---
phase: spec
round: 4
commit: d6512c1
verdict: approved
open: { P0: 0, P1: 0, P2: 0, P3: 1 }
upheld: []
---
# External review, stage 1 — fourth design review

**Approved for planning.** I checked the [design at `d6512c1`](2026-12-22-external-review-design.md) against the [source brief](../../prompts/2026-12-22-initial.md) and the [round 3 response](2026-12-22-external-review-design.review-3.md#L51-L60). All three findings are resolved. One optional test would check that the plan Alex approves reaches the execution worktree.

## Recheck of round 3

<!-- recheck -->
| Finding | Status | Result |
|---|---|---|
| 3.1 | resolved | [The author commits the approved documents before execution](2026-12-22-external-review-design.md#L103) even when plan review is off. [The reviewer checks both at the requested commit](2026-12-22-external-review-design.md#L134-L137). |
| 3.2 | resolved | [The spec identifies its request sources](2026-12-22-external-review-design.md#L73). [The author checks those files at handoff](2026-12-22-external-review-design.md#L270-L284) and repeats the same round if a source changed. |
| 3.3 | resolved | [Separate examples](2026-12-22-external-review-design.md#L242-L256) distinguish `reopens` from `keeps`. Each affected phase gets one decision, and any fix requiring another round takes precedence. |

The fixes from [round 1](2026-12-22-external-review-design.review-1.md#L75-L91) and [round 2](2026-12-22-external-review-design.review-2.md#L68-L80) still cover their original cases. No earlier finding was rejected.

## Verification

I repeated the two Git scenarios in a temporary repository. With plan review off, an uncommitted plan was absent from the implementation commit. Committing it before creating the linked worktree preserved the exact plan contents and its linked spec, with zero plan review files. Comparing the spec and its declared source detected a change from 5 MiB to 10 MiB in the brief alone. An unrelated note left both inputs unchanged.

These checks exercised Git and the existing [review packaging script](../../../../skills/subagent-driven-development/scripts/review-package#L26-L47). The external review skill is still at the design stage.

## Optional test

### 1. P3 · Check a plan revision made during human approval

The [plan pointer](2026-12-22-external-review-design.md#L316-L322) runs before [the handoff where Alex reviews the plan](../../../../skills/writing-plans/SKILL.md#L179-L185). The [script test](2026-12-22-external-review-design.md#L349) checks the committed files. A session test can also catch an author who commits the first draft at the pointer and misses an edit requested during handoff.

With plan review off and implementation review on, have Alex request one change and approve the revised plan. Verify that the execution worktree starts with that revision and no plan review round was consumed.

<!-- author-response -->
## Author response

The finding was verified against the design at `d6512c1` and `writing-plans`: the plan pointer does run before the handoff in which Alex reads the plan.

| Finding | Decision | Where or why |
|---|---|---|
| 1 | fixed | "The cycle", rule "Documents are committed before execution starts": the commit must contain the plan as Alex approved it, including changes from the handoff. "Testing": the session test is added. |

### Changes after approval, asked for by Alex (2026-12-23)

Before giving his own approval, Alex asked for two changes to the config file. Both are in "The config file", with matching lines in "The cycle", "Testing" and "Carried forward to later stages":

- A new `enabled` switch turns external review off for a project and keeps the other settings.
- The `reviewer` block now holds one entry per reviewer CLI (`codex`, `claude`), so the file covers both directions.

The brief (`review/docs/prompts/2026-12-22-initial.md`) was updated to show the same config file, and its questions 3 and 4 are marked as answered.

Alex decided that the changed design gets another external round and granted round 5, one over the cap of 4.

reopens: spec
