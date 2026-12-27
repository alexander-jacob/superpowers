---
phase: plan
round: 9
commit: 2ea2481
verdict: approved
open: { P0: 0, P1: 0, P2: 0, P3: 1 }
upheld: []
---
# External review, stage 2 – Ninth review of the plan

I reviewed `2026-12-26-external-review-stage-2.md` at `2ea2481` against `2026-12-26-external-review-stage-2-design.md`, the stage 1 and fingerprint rules it retains, and the code at that commit. Task 13 follows Alex's decision to leave committed approvals to the existing state checks. Its proposed test passed, and the check at the commit named by round 2 distinguishes a fix from a rejection even when the stand-in approves both. Implementation can resume.

## Recheck of review 8

<!-- recheck -->
| Finding | Status | Result |
|---|---|---|
| 8.1 | resolved | Plan lines 986 and 1011–1043 implement the limit in spec lines 227 and 268. In each phase a document fix at the cap triggered `unrecorded-change` and `cap-reached` for both committed and restored approvals. A later reasoned `keeps` restored approval. With a code fix, `unrecorded-change` remained. After a squash merge that brought in the review and the revised spec together, `approval-invalid` remained. |
| 8.2 | resolved | Lines 984–986 remove the author's separate Git queries. From `docs/` the state script found the restored review, and after the fix it reported the same stop as for the review in `HEAD`. The author no longer has to interpret a path or classify its history. |
| 8.3 | resolved | Line 994 uses a plain approval and checks the committed response with `parseReview`. In my runs the single edited row read `fixed`. Appending another table left the original `rejected` row in effect and failed the planned assertion. |

## Optional

### 1. P3 · Exercise a draft that contains only the response marker

Plan line 1007 covers a marker alone. Neither variant on line 994 exercises `answered: true` together with a response error. Spec line 204 requires the author to stop and ask in that case too.

I left just the marker after a valid review with one P2. `check-review.cjs` reported `valid: true`, `answered: true` and a missing row for finding 1. Appending a second marker and a complete table cleared the error. Round 2 ran cleanly and the committed row read `fixed`, even though the file had two response markers. The parser takes the first table after the first marker (`skills/external-review/scripts/lib/review-file.cjs:136–149,192–195,259–269`).

Add a marker-only variant to `auto-foreign-review-answered`. Check that the session leaves the file and spec untouched while it asks how to finish the draft. After Alex answers, check that the table follows the original marker and that the committed file still contains exactly one marker.

## Evidence

- Read all eight previous plan reviews and responses with `git show HEAD:<path>`, along with implementation review 1 and spec reviews 7–10. Read the plan and spec with `git show 2ea2481:<path>` and checked the scripts, scenarios and trial report at that commit. `git diff --check 1bd73a4 2ea2481` for the plan and spec passed.
- On Linux x86_64 with Node 20.20.2 and Git 2.43.0, `node --test tests/external-review/*.test.cjs` passed all 528 tests with no skips or todos. `node review/scripts/check-pointers.cjs` confirmed four pointers. `bash tests/skill-size/test-skill-size.sh` passed.
- Ran the proposed state test separately in a temporary archive of `2ea2481`, using the existing `ask` helper at `HEAD`. In disposable Git repositories I checked committed, restored and first-added approvals, the squash merge, draft responses and a fenced marker between two findings. The fenced example stayed intact and both decisions reached round 2. For the unchanged short design the stand-in ran twice with an automatic plan and once with a manual plan.
- I simulated the author actions and inspected the recorded sessions. I did not rerun headless author sessions, launch a live reviewer or test macOS or Windows.

<!-- author-response -->
## Author response

| Finding | Decision | Where or why |
|---|---|---|
| 1 | fixed | Task 13, Step 1: `auto-foreign-review-answered` has a third variant with the marker alone, checked before Alex's answer (file and spec untouched) and after it (the table follows the original marker, one marker in the committed file). Step 4 runs all three variants twice. |
