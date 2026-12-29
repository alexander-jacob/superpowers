---
phase: implementation
round: 2
commit: 437383e
base: 8593367
verdict: approved
open: { P0: 0, P1: 0, P2: 0, P3: 0 }
upheld: []
---
# External review, stage 4 – Second review of the implementation

I reviewed all 35 files in `8593367..437383e` against the [stage 4 design](../../specs/2026-12-29-external-review-stage-4-design.md) and [implementation plan](../2026-12-29-external-review-stage-4.md) at `437383e`. All 84 moved reviews and 21 record lines kept their original commits. The spec and plan approvals survived the switch, and both harness directions handled a failed round and a successful retry in each phase. No findings remain open.

## Recheck of review 1

<!-- recheck -->
| Finding | Status | Result |
|---|---|---|
| 1.1 | ruled | Alex accepted the rejection. At `3c4ddfa` only stage 3 still had implementation approval. The actual move in `340e9ea` changed 134 paths outside that feature's reviews, so excluding its own old paths would still leave the implementation changed. |
| 1.2 | accepted | Both moves, `340e9ea` and `0fdd067`, have one parent. The merge case falls outside these two transfers, and the switch removed the move script. |
| 1.3 | resolved | [The install guide](../../../install.md#limits) at line 210 now points directly to the assumption about sessions seeing the same processes at line 196. |

## Evidence

- Read [review 1 and its response](implementation-review-1.md) with `git show HEAD:<path>`, both documents with `git show 437383e:<path>`, and the full `git diff 8593367 437383e`. The only changes since `9b5df65` were the answered review and the guide correction. `git diff --check 8593367 437383e` and `diff -rq` between the checkout's skill and the installed Codex copy produced no output.
- Ran `node --test tests/external-review/*.test.cjs` on Linux with Node 20.20.2 and Git 2.43.0. All 626 tests passed with none skipped. `node review/scripts/check-pointers.cjs` found all four pointers and `bash tests/skill-size/test-skill-size.sh` passed.
- Compared `firstCommit` with `git log` and `commitOfLine` with `git blame` at each move's parent. All 77 earlier reviews and seven stage 4 reviews kept their line counts and addition commits. All 21 record commits matched. The state script showed approved spec and plan round counts of 7/6, 10/6, 10/9, 3/3 and 3/4. Both roles reported stage 4 implementation round 2 due with no problems.
- In a temporary clone, compared the original state at `3c4ddfa` with the switched scripts on `340e9ea`. Counted the paths for 1.1 with `git diff --name-only --no-renames 340e9ea^ 340e9ea`. Replayed `node review/scripts/move-reviews.cjs` at `652472b`. It moved seven files, rewrote 16 links and verified 771 links. The moved files matched `437383e` and the spec and plan were unchanged.
- In temporary repositories, ran the harness with both CLI stand-ins, a top-level `design.md` and `docs/plans/étude [1].md`. An exit of 7 moved each failed review out, removed newly created empty folders and preserved the plan review during the failed implementation round. Each retry produced a valid review. After the responses were committed, all three phases were approved together in both directions.
- I read the recorded live trials and second-file sessions. I did not repeat those sessions or test macOS.

<!-- author-response -->
## Author response

No findings, nothing to answer.

reopens: implementation
