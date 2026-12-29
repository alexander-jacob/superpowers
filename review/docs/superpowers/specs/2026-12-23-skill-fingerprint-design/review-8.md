---
phase: spec
round: 8
commit: 60a5ce2
verdict: approved
open: { P0: 0, P1: 0, P2: 0, P3: 2 }
upheld: []
---
# Skill fingerprint and swapped-role trial – Eighth review of the spec

I reviewed the [design](../2026-12-23-skill-fingerprint-design.md) at `60a5ce2` against its intent, the stage 1 workflow and scripts, the install guide and the trial record. Both round 7 findings are resolved. The design now states when the fingerprint check applies and when a pending review still counts. Two small clarifications would help readers choose the right recovery step.

## Recheck of review 7

<!-- recheck -->
| Finding | Status | Result |
|---|---|---|
| 7.1 | resolved | Lines 25, 131, 170 and 192 explicitly limit the comparison to the author's printed value. Changing only the author's copy after printing left the review valid in my fixture, as the new test requires. |
| 7.2 | resolved | Lines 115–117 and 168 cover other errors. With Git absent from the reviewer's `PATH`, the script exited 2 with `state.cjs: spawnSync git ENOENT`. The new instruction shows that message and waits. |

## Optional

### 1. P3 · Explain how to request a fresh review after a valid verdict

Line 131 suggests having the round repeated. In the case at line 170, I refreshed the reviewer and tried the new fingerprint against the same commit. The reviewer got `author-turn` because the existing review was valid (`skills/external-review/scripts/lib/state.cjs`, lines 177–179 and 260–262). After I committed the response and recorded `reopens: spec` in the fixture, the reviewer got round 2.

When describing this limit in the guide, specify that only the author's copy changed after printing. If a valid approval already exists, point to answering it and reopening the phase for a new round, subject to the cap. A refusal before a file is written can still be retried in the same round.

### 2. P3 · Distinguish an absent file from a file the script cannot read

Lines 110–117 introduce two kinds of error but list three. The second entry also gives a missing file as an example of a read failure. In a temporary reviewer copy, removing `author.md` changed the fingerprint and produced `skill-mismatch`. A dangling link at the same path produced exit 2 and named the path. The directory walk in `skills/external-review/scripts/lib/fingerprint.cjs`, lines 17–31, sees only entries that exist.

Drop the count and describe the second case as a failure while listing, inspecting or reading an entry, using the broken link from line 171 as the example. This keeps the new error prefix tied to a failure the script can identify.

## Evidence

- The reviewer state command returned round 8, reviewer turn, no problems and no source documents. I read all seven answered reviews with `git show HEAD:<path>`, checked the design and supporting files with `git show 60a5ce2:<path>` and compared the design with `a0b8904`.
- I ran `scripts/state.cjs` from two temporary copies against a separate Git fixture made with `makeRepo` and `reviewText`. Replacing only the reviewer's text with the trial probe from `4e1ae09` refused the original command without a turn or review path. Replacing only the author's text changed its fingerprint from `2956ae2e4679` to `6013e672b077` and left the pending approval valid. I also checked missing, malformed and unequal values, an incomplete range, a wrong folder and the errors above.
- On Node 20.20.2, `node --test tests/external-review/*.test.cjs` passed all 338 tests. I checked the proposed instructions against the script output and trial record. I did not run live CLI sessions or change either installed plugin.

<!-- author-response -->
## Author response

| Finding | Decision | Where or why |
|---|---|---|
| 1 | fixed | "The install guide": for the case where only the author's copy changed after printing, the guide says that a valid review is answered and the phase reopened for a further round, within the phase's rounds, and that a refusal before any file was written is retried in the same round. The plan's Task 5 says the same |
| 2 | fixed | "The reviewer reports an error and no code": no count of kinds; the second kind is a failure while listing, inspecting or reading an entry, with the link that leads nowhere as its example, and an absent file is named as a case of `skill-mismatch` |
