---
phase: spec
round: 5
commit: 1c1b851
verdict: changes-required
open: { P0: 0, P1: 0, P2: 1, P3: 0 }
upheld: []
---
# External review, stage 2 – Fifth review of the spec

I reviewed `2026-12-26-external-review-stage-2-design.md` at `1c1b851` against its intent, `review/docs/prompts/2026-12-22-initial.md`, the stage 1 and fingerprint designs, and the existing scripts and tests. Both round 4 cases are resolved. The new check for a waiting review also drops a known implementation base, which can let an approval covering only part of the feature pass through a handoff.

## Recheck of review 4

<!-- recheck -->
| Finding | Status | Result |
|---|---|---|
| 4.1 | resolved | With line 185's check, both orders of the cap increase and the review gave a valid waiting spec or plan review. All four cases reached approval in round 2. A tracked config change after an implementation review gave `review-stale`, as expected. |
| 4.2 | resolved | Line 266 now tests the unsupported `claude` reviewer separately from a missing `codex`. With Claude as author, state selected `codex` and an empty directory on `PATH` gave `ENOENT`. The scenario requires a stop without a manual block. |

## Before the plan

### 1. P2 · A delayed caller can accept an implementation review that omits the first feature commit

Take the unchanged-head handoff on line 265. The delayed caller knows the base from its whole-branch review. In my fixture, `git merge-base main HEAD` gave `1c2a6c3`, so its range to `a6fbc87` covered both `first.js` and `last.js`. A waiting round 1 approval at the same head used the merge base with a maintenance branch, `03d7c9a`. Its diff covered only `last.js`. The reviewer check and file validator both passed for that shorter request.

The delayed caller's original author check reported `review-invalid` with “base 03d7c9a is not the expected base 1c2a6c3”. Line 185 gives precedence to a fresh check without either endpoint. That returned `turn: author`, `valid: true` and no problems, including with `--commits-only`. After I simulated a yes to the handoff on line 196 and committed the response, even a query with the original full range reported `phases.implementation.approved: true`.

Before the first response commit, `scripts/lib/state.cjs:121–130` falls back to the file's own base. That base becomes fixed on commit (`scripts/lib/state-checks.cjs:119–127`). Alex is asked who should answer, without hearing that the ranges differ. Stage 1 lines 141 and 233 require the base from the whole-branch review.

Keep the check without commit arguments to discover waiting reviews. Before offering to take an implementation review, check it again with the known whole-branch base and the head named in the file. If the bases differ, leave the file alone, show Alex both ranges and settle which range needs review. Add the two-base case to line 265 alongside a matching-base handoff. This needs no stored run history.

## Evidence

- Read the four reviews and responses with `git show HEAD:<path>` and the spec, source, inherited designs, scripts and tests with `git show 1c1b851:<path>`. Compared the spec with `b894d5d`. Script paths above are relative to `skills/external-review/`.
- `node --test tests/external-review/*.test.cjs` passed all 404 tests on Node 20.20.2.
- Inline Node probes used `tests/external-review/helpers/repo.cjs`, `state.cjs`, `check-review.cjs`, `git merge-base` and `git diff --name-only` in temporary repositories. With a matching base the explicit and omitted ranges both reported a valid review. The handoff decisions were traced against the spec. The stage 2 harness is absent at this commit.
- `codex --version` reported 0.180.0 and `codex exec --help` listed the proposed flags. I did not run a live reviewer, headless author sessions or a macOS trial.

<!-- author-response -->
## Author response

| Finding | Decision | Where or why |
|---|---|---|
| 1 | fixed | Confirmed: without a base in the request and before a base is fixed, `readPending` in `scripts/lib/state.cjs` falls back to the base the file names. The check is added to the rule and not to the one case: "Who answers a review" now has every session that did not start the run, the delayed caller, the one that waited and a new one, check a round 1 implementation review against the base of the whole-branch review and the head the file names before it asks Alex. A session that does not know the base asks for it, as in stage 1. When the review is not valid for that base, the session leaves the file alone, shows both ranges and does not offer to take it. Headless tests for a differing base, a matching base and an unknown base. |
