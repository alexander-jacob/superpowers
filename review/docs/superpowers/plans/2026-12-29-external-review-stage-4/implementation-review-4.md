---
phase: implementation
round: 4
commit: 9dd07b6
base: 8593367
verdict: approved
open: { P0: 0, P1: 0, P2: 0, P3: 0 }
upheld: []
---
# External review, stage 4 – Fourth review of the implementation

I reviewed all 37 files in `8593367..9dd07b6` against the [stage 4 design](../../specs/2026-12-29-external-review-stage-4-design.md) and [implementation plan](../2026-12-29-external-review-stage-4.md) at `9dd07b6`. The change that reopened the implementation now names both the invalid plan and the spec it belongs to. All 84 moved reviews kept their original dates, and both harness directions preserved earlier reviews and unrelated files through failures and retries. I found no open issues.

## Recheck of review 3

<!-- recheck -->
| Finding | Status | Result |
|---|---|---|

## Evidence

- Read [review 1](implementation-review-1.md), [review 2](implementation-review-2.md) and [review 3](implementation-review-3.md) with their responses using `git show HEAD:<path>`. Read the design and plan with `git show 9dd07b6:<path>` and checked the full diff, including the reopening at `9dd07b6`. Both roles reported implementation round 4 due with no problems. The checkout and installed Codex skill matched under `diff -rq` and reported fingerprint `8d216256fb0f`.
- Ran `state.cjs` in a temporary repository with a spec named `design + work.md`, a plan named `plans/review-1.md` and a second plan named `plans/.hidden λ.md`. Requests for the spec, the valid plan and its implementation named the hidden plan and its spec for both roles. Across 18 requests including direct refusals, a missing spec with a dot name and two plans sharing an unreadable link, each refusal produced exit code 2, empty stdout and the expected single line on stderr. Neither harness started a reviewer for the invalid sibling plan. A separate spec remained reviewable.
- Searched the scripts and tests with `git grep`. Only `documents.cjs` uses the two helpers removed from its exports. The word diff of `reviewer.md` from `93b80cc` to `9dd07b6` showed only line wrapping.
- Compared `firstCommit` with `git log` and `commitOfLine` with `git blame` at the parents of `340e9ea` and `0fdd067`. All 77 earlier reviews, seven stage 4 reviews and 21 record lines matched, including ten files that `git log --follow` lost. The author state retained spec and plan approvals with round counts of 7/6 for stage 1, 10/6 for the fingerprint, 10/9 for stage 2, 3/3 for stage 3 and 3/4 for stage 4.
- Replayed `node review/scripts/move-reviews.cjs` at `652472b` in a temporary clone. It moved seven reviews, rewrote 16 links and verified 771 links. The seven files matched `9dd07b6` and the spec and plan stayed unchanged.
- Ran both CLI stand-ins with `design.md` and `plans/café [2].md`. For the spec, plan and two implementation rounds, an exit of 7 moved the review to the log folder and restored the previous folder contents or removed the new empty folder. All eight retries passed. Both directions reported all phases approved after the reopened round was answered. In separate runs with exit code 0, a second file caused `project-changed` and survived the retry unchanged. Only the expanded status command distinguished the two files.
- Ran `node --test tests/external-review/*.test.cjs` on Linux with Node 20.20.2 and Git 2.43.0. All 628 tests passed with none skipped. `node review/scripts/check-pointers.cjs` found all four pointers, `bash tests/skill-size/test-skill-size.sh` passed and `git diff --check 8593367 9dd07b6` produced no output.
- I read the [trial report](../../../stage-4-trial.md) and [second-file scenario](../../../../../tests/external-review/scenarios/reviewer-new-folder-second-file.md). I did not repeat the live CLI sessions or test macOS.

<!-- author-response -->
## Author response

No findings, nothing to answer.

reopens: implementation
