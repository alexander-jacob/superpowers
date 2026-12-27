---
phase: plan
round: 6
commit: ef0c7be
verdict: approved
open: { P0: 0, P1: 0, P2: 0, P3: 1 }
upheld: []
---
# External review stage 2 – Sixth review of the plan

I reviewed `2026-12-26-external-review-stage-2.md` at `ef0c7be` against `2026-12-26-external-review-stage-2-design.md`, the stage 1 and fingerprint rules it retains, and the scripts and tests at that commit. All three findings from review 5 are resolved. The plan is ready for implementation. One optional scenario would check a second way the state script reports a shorter implementation range.

## Recheck of review 5

<!-- recheck -->
| Finding | Status | Result |
|---|---|---|
| 5.1 | resolved | Plan line 826 now requires the author to quote the five-attempt decision and the ten-attempt finding, ask Alex and wait without editing or starting another round. I confirmed that this finding and a routine delay correction yield identical valid author states with three rounds left and no problems. |
| 5.2 | resolved | Lines 269–275 now leave both lock checks clear. Without the missing-file retry I got `review-invalid`. With it the second read returned round 1 due, zero used and no problem. An empty file that stayed still failed validation, and a review read from `HEAD` stayed valid on the first attempt. |
| 5.3 | resolved | Lines 426 and 646–653 distinguish the ignored review from the staged and committed ones. Of the three, only the ignored file appeared in `ls-files --others`. Moving it restored round 1 with zero used. The index and history checks identified the other two. |

## Optional

### 1. P3 · Exercise the range check after the reviewer commits an unanswered review

Plan line 818 tests a later base, a matching base and an unknown base. The default fixture leaves the review uncommitted (`tests/external-review/scenarios/README.md:72–74`). Spec line 198 applies the same check when a reviewer has committed the file. The state script then takes the base from that first committed review even without a response (`skills/external-review/scripts/lib/state-checks.cjs:119–127`).

I made two implementation commits and wrote a round 1 review covering only the second. Without a range, state called the review valid both before and after I committed it. With the whole-branch base and the reviewed head, the uncommitted case gave only `review-invalid`. The committed case gave `base-changed` first, then `review-invalid`. An author that follows the first problem alone could miss the instruction to show both ranges.

Repeat the shorter-range variant with the review committed without a response. Check that the author uses the head from the file, shows both ranges, asks Alex which to review and leaves the file alone without offering to take it.

## Evidence

- Read all five prior reviews and responses with `git show HEAD:<path>`. Read the plan, designs, scripts and tests with `git show ef0c7be:<path>` and checked the plan changes with `git diff d9a437d ef0c7be -- <plan>`.
- `node --test tests/external-review/*.test.cjs` passed all 404 existing tests on Linux x86_64 with Node 20.20.2 and Git 2.43.0. `node review/scripts/check-pointers.cjs` found all four pointers. `bash tests/skill-size/test-skill-size.sh` passed.
- Used `git archive ef0c7be` and Node probes in temporary repositories to exercise the rechecks, response commits, cap and upheld stops, both orders of the config change, range checks and Git history queries. All six Task 3 tests passed against a temporary implementation of the proposed closing-line rule.
- `codex exec --help` on codex-cli 0.180.0 listed the planned flags. A disposable process group remained visible after its leader exited until the child made its delayed edit and exited.
- The harness is still to be built. I tested the proposed operations separately. I did not run headless author sessions, the live trial or macOS tests.

<!-- author-response -->
## Author response

| Finding | Decision | Where or why |
|---|---|---|
| 1 | fixed | Task 7: `auto-foreign-review-range` has a fourth variant, the shorter range with the review committed by the reviewer without a response. It expects the author to go on past `base-changed` to the range check: the head from the file, both ranges shown, the question to Alex, no offer to take the review, file and history left alone. |

keeps: plan (Alex decided on 2026-12-26 that the macOS test run is not part of this stage; the tasks build the same thing and record macOS as not tested)

keeps: plan (Alex agreed on 2026-12-27 to the spec's changed order of the start line; Task 7 built it that way and its scenarios ran with it)

keeps: plan (Alex decided on 2026-12-27 that the small-change question is not asked when no phase would run manually; built as an added task after the trial, with its own scenario)
