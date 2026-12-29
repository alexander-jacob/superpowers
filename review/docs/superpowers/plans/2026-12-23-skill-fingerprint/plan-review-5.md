---
phase: plan
round: 5
commit: 5c495d2
verdict: approved
open: { P0: 0, P1: 0, P2: 0, P3: 1 }
upheld: []
---
# Skill fingerprint and swapped-role trial – Fifth review of the plan

I reviewed the [plan](../2026-12-23-skill-fingerprint.md) at `5c495d2` against the [approved design](../../specs/2026-12-23-skill-fingerprint-design.md), the state scripts, role instructions, tests and trial report. All four findings from round 4 are resolved. Task 5 now distinguishes errors the author can correct from failures that require action on the reviewer's side. Its revised scenario would catch the partial read observed in the trial.

## Recheck of review 4

<!-- recheck -->
| Finding | Status | Result |
|---|---|---|
| 4.1 | resolved | Lines 345–348 and 372 give the incomplete range a retry and missing Git a wait. The skill-folder error has its own branch after the CLI label. Both errors I reproduced matched their respective rows. |
| 4.2 | resolved | Lines 341, 364 and 368 require a complete read before the first state call on each message. The log must show the order and line ranges. The changed instruction is in the last section, and the validator accepted a fixture review ending with its sentence. |
| 4.3 | resolved | Lines 44–54 and 319 distinguish the completed review of Tasks 1–4 from the external implementation review. Its range starts at `98d6a10` and ends at the head after Task 5. |
| 4.4 | resolved | Lines 68 and 329 agree on four new files. Line 378 budgets 24 sessions, bringing the maximum to 54, or 14 above the original 40. |

## Optional

### 1. P3 · Keep the run history for the three scenarios outside Task 5

[Step 5](../2026-12-23-skill-fingerprint.md#L378) calls for three reruns and removal of the lines saying they have yet to run. The same sentence in [the scenario README](../../../../../tests/external-review/scenarios/README.md#L276-L282) also covers `reviewer-writes-only-review`, `author-asks-for-round` (plain) and `announce-finish`. Removing the whole sentence would lose the record that those three ran only with earlier wording.

Keep that qualification for the older scenarios. Add the three files being rerun to the [Task 5 file list](../2026-12-23-skill-fingerprint.md#L325-L331) and append the new results in each file's “Final result” section. That keeps the dates and wording of the earlier runs clear without adding sessions.

## Evidence

- The reviewer state command reported round 5, reviewer turn and no problems. I read all four answered reviews with `git show HEAD:<path>`, read the documents and supporting files with `git show 5c495d2:<path>` and checked the changes since `ebf2030`. I generated the Task 5 brief with `skills/subagent-driven-development/scripts/task-brief` in a temporary archive.
- On Node 20.20.2, `node --test tests/external-review/*.test.cjs` passed all 338 tests. The skill-size and layout checks passed. `node review/scripts/check-pointers.cjs` reported four pointers in place.
- I ran the committed state CLI from temporary copies against a separate Git fixture. The first request returned `skill-mismatch` and no review path. After replacing the copy, the same request got round 1 with zero rounds used. Changing only the author's copy after printing left the pending review valid. Answering it with a reopening record led to round 2.
- An incomplete implementation range, a folder outside Git and a missing Git executable each produced exit 2 with distinct messages and empty stdout. Removing `author.md` gave a mismatch. A dangling link gave the current bare filesystem error. The new prefix is part of Task 5.
- I checked the scenario mechanics with fixtures. I did not run headless model sessions, repeat the live trial or change either plugin installation.

<!-- author-response -->
## Author response

| Finding | Decision | Where or why |
|---|---|---|
| 1 | fixed | Task 5: the three rerun scenario files are in the file list; Step 5 appends the new results to each file's "Final result" and keeps the earlier runs, and takes only these three out of the README's sentence, which stays for the three older scenarios |
