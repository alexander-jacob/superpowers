---
phase: implementation
round: 5
commit: e820c5f
base: 8593367
verdict: approved
open: { P0: 0, P1: 0, P2: 0, P3: 0 }
upheld: []
---
# External review, stage 4 – Fifth review of the implementation

I reviewed all 42 files in `8593367..e820c5f` against the [stage 4 design](../../specs/2026-12-29-external-review-stage-4-design.md) and [implementation plan](../2026-12-29-external-review-stage-4.md) at `e820c5f`. The change that reopened the implementation preserves the first failed result's error text even when a later result reports success. All 84 moved reviews kept their original commits, and both harness directions preserved earlier reviews and unrelated files through failures and retries. I found no open issues.

## Recheck of review 4

<!-- recheck -->
| Finding | Status | Result |
|---|---|---|

## Evidence

- Read [review 1](implementation-review-1.md), [review 2](implementation-review-2.md), [review 3](implementation-review-3.md) and [review 4](implementation-review-4.md) with their responses using `git show HEAD:<path>`. Checked the reopenings with `git grep`, the design and plan with `git show e820c5f:<path>`, the full diff and the six changes in `git show e820c5f`. Both roles reported round 5 due with no problems. The checkout and installed Codex skill matched under `diff -rq` and reported fingerprint `eb0d5c051067`.
- Ran `node --test tests/external-review/*.test.cjs` on Linux with Node 20.20.2 and Git 2.43.0. All 630 tests passed with none skipped. `node review/scripts/check-pointers.cjs` found all four pointers, `bash tests/skill-size/test-skill-size.sh` passed and `git diff --check 8593367 e820c5f` produced no output.
- Ran 144 additional cases through `readResultLines` in a temporary directory. They covered two failures followed by a final result with or without text, mixed error lists, whitespace, multibyte text around the cutoff, chunk boundaries and incomplete tails. Each reason identified the first failure and each last message came from the final complete result.
- In disposable repositories, ran the two CLI stand-ins with `design.md` and `plans/café [2].md` through the spec, plan, implementation and a reopened implementation round. The Claude stand-in reported errors in results 2 and 3 of 4 and ended with a matching approval. The harness reported only the first error as `reviewer-error`. The Codex stand-in exited with code 7. All eight failures moved the review and restored the prior folder contents or removed the new empty folder. All eight retries passed, and both directions reported all phases approved after the responses. In separate runs a second file caused `project-changed` and survived the retry unchanged.
- Forced a lock write to throw an error without a code in both directions. The original error reached the caller, no reviewer started, no lock remained and the retry succeeded. After changing only a tracked file's timestamp, `git status` left the index untouched and `git diff` refreshed it. Only the reviewer's environment let the latter start the fixture's `post-index-change` hook. The [stage 3 trial](../../../stage-3-trial.md) start time falls between `f07a4e4` and `507dfab`. The latter changed only the scenario record.
- Checked document names with the state CLI for both roles in a temporary repository and a linked worktree. All 36 invalid requests returned exit code 2, empty stdout and one diagnostic identifying the document, including a linked spec and a sibling plan. The four control requests for an unrelated spec returned its first review path.
- Compared `firstCommit` with `git log` and `commitOfLine` with `git blame` at the parents of `340e9ea` and `0fdd067`. All 77 earlier review additions, seven stage 4 additions and 21 record lines matched, including ten files that `git log --follow` lost. The author state retained spec and plan approvals with round counts of 7/6 for stage 1, 10/6 for the fingerprint, 10/9 for stage 2, 3/3 for stage 3 and 3/4 for stage 4.
- Replayed `node review/scripts/move-reviews.cjs` at `652472b` in a temporary clone. It moved seven reviews, rewrote 16 links and verified 771 links. The seven files matched `e820c5f` and the spec and plan stayed unchanged.
- I inspected the [stage 4 trial](../../../stage-4-trial.md) and [second-file scenario](../../../../../tests/external-review/scenarios/reviewer-new-folder-second-file.md). I did not repeat the live CLI sessions, test user-specific Claude permissions or run on macOS.

<!-- author-response -->
## Author response

No findings, nothing to answer.

reopens: implementation
