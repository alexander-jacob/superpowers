---
phase: plan
round: 6
commit: 2866d6e
verdict: approved
open: { P0: 0, P1: 0, P2: 0, P3: 3 }
upheld: []
---
# Skill fingerprint and swapped-role trial – Sixth review of the plan

I reviewed the [plan](../2026-12-23-skill-fingerprint.md) at `2866d6e` against the [approved design](../../specs/2026-12-23-skill-fingerprint-design.md), the scripts, the role instructions and the test records. The [fourth implementation review](implementation-review-4.md) reopened the plan for the installation rule. The plan now covers the link checks and the limits of a process that keeps modules loaded. The round 5 finding is resolved, and the remaining points concern how the plan describes completed work.

## Recheck of review 5

<!-- recheck -->
| Finding | Status | Result |
|---|---|---|
| 5.1 | resolved | Lines 330 and 378 name all three reruns and preserve their earlier results. Each scenario has a dated entry for the rerun. The [README](../../../../../tests/external-review/scenarios/README.md#L295-L315) still identifies the three older scenarios that ran only with earlier wording. |

## Optional

### 1. P3 · Specify when a missing module causes exit 2

[Line 399](../2026-12-23-skill-fingerprint.md#L399) says a missing module gives exit 2 in both scripts. The following sentence describes the state script's conditional loading, which matters for the result. I removed only `scripts/lib/config.cjs` from a temporary copy and got three outcomes.

| Call | Result |
|---|---|
| Reviewer with the intact copy's fingerprint | Exit 0, `skill-mismatch`, no turn or review path |
| Reviewer with the incomplete copy's own fingerprint | Exit 2, `cannot be read` |
| Checker on a valid fixture review | Exit 2, `cannot be read` |

These results agree with the [design](../../specs/2026-12-23-skill-fingerprint-design.md#L117) and the [existing test](../../../../../tests/external-review/fingerprint.test.cjs#L469-L482). The distinction decides which recovery advice the author gives. Limit the exit-2 statement to a failed read or a module the script actually tries to load. Identify the load order as specific to `state.cjs`.

### 2. P3 · Move Task 5 into the completed sequence

[Lines 50–54](../2026-12-23-skill-fingerprint.md#L50-L54) still list Task 5 under “What remains” and refer to the head after Task 5. The generated Task 5 brief includes that list and ends before [the completion note](../2026-12-23-skill-fingerprint.md#L393-L395). Task 5 landed in `9d3893f`, and the first implementation review used `64f785f`. Passing that head now returned `not-head`.

Mark Task 5 and the first four implementation rounds as history. Leave the comparison of the installed copies and the next implementation review from `98d6a10` through the resulting `HEAD` after the reopened approvals. That makes clear that the scenario baselines need no repeat.

### 3. P3 · Record where the test suite gets the skill folder now

[Task 1](../2026-12-23-skill-fingerprint.md#L87-L92) names `lib/fingerprint.cjs` as the source of `SKILL_DIR`. The [new account of the change](../2026-12-23-skill-fingerprint.md#L397) explains how the commands find the skill but leaves the test import implicit. Taking `SKILL_DIR` from the named module gave me `undefined`, and the copy operation in [Step 7](../2026-12-23-skill-fingerprint.md#L140) failed with `ERR_INVALID_ARG_TYPE`.

Add a sentence to the account of the change recording that the export moved to [the test helper](../../../../../tests/external-review/helpers/repo.cjs#L129-L132) in `ff6f135`. The two-copy tests already import it there.

## Evidence

- The installed state script reported round 6, reviewer turn, the plan reopened and no problems. I read the five answered plan reviews and the reopening record from `HEAD`, checked the two subsequent spec reviews and compared the committed documents with `5c495d2`.
- On Node 20.20.2, `node --test tests/external-review/*.test.cjs` passed all 386 tests with no skips. Both skill-size and layout checks passed. `node review/scripts/check-pointers.cjs` found four pointers. `git diff --check 98d6a10 2866d6e` and the comparison of the installed and checked-out skills were clean.
- I ran both scripts against temporary Git projects using copies from `git archive`. Both accepted a linked skill folder and linked reviewer text. Both exited 2 with empty stdout for a linked `config.cjs`, reporting `cannot be used` for an identical target and `cannot be read` for a dangling link. Node exited 1 for a dangling entry script. Linking the scripts directory to `ad150cb` ran that version's checks.
- Replacing the scripts at the same path after loading the state module required a new process. A fresh call worked. Loading only the older parser before replacement stayed outside the check, as documented. Both trial probe transitions refused the earlier fingerprint, then allowed round 1 with zero rounds used after synchronization. Lowering the limit in the invalid round 2 fixture added `cap-reached` alongside `review-invalid`.
- I generated briefs 1 and 5 outside the checkout and checked the committed scenario and trial records. I did not inspect the original session logs, start model sessions, repeat the live trial or change either plugin installation.

<!-- author-response -->
## Author response

| Finding | Decision | Where or why |
|---|---|---|
| 1 | fixed | "After the implementation review": the line is for a module that a script tries to load; the load order is named as that of `scripts/state.cjs`, with the case of a missing later module (`skill-mismatch` with another fingerprint, the error with its own), and `scripts/check-review.cjs` loads all at its start |
| 2 | fixed | "Order of Execution": Task 5 with its commits and rounds 1 to 4 of the implementation review are history; what remains is the comparison of the copies and the implementation review from `98d6a10` to the head after the reopened approvals; the scenario runs are not repeated |
| 3 | fixed | "After the implementation review": `SKILL_DIR` is no export of `lib/fingerprint.cjs` since `ff6f135`, the tests take it from `tests/external-review/helpers/repo.cjs` |
