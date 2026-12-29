---
phase: spec
round: 6
commit: 1d1089d
verdict: approved
open: { P0: 0, P1: 0, P2: 0, P3: 1 }
upheld: []
---
# External review, stage 2 – Sixth review of the spec

I reviewed `2026-12-26-external-review-stage-2-design.md` at `1d1089d` against its intent, `review/docs/prompts/2026-12-22-initial.md`, the stage 1 and fingerprint designs, and the existing scripts and tests. The revised handoff catches the shorter implementation range and preserves valid spec and plan reviews across a change to the round cap. The design is ready for planning.

## Recheck of review 5

<!-- recheck -->
| Finding | Status | Result |
|---|---|---|
| 5.1 | resolved | Lines 185 and 196–198 separate finding a waiting review from checking its range. With the same head, the first check accepted both bases. The second returned `review-invalid` for the range covering only `last.js` and accepted the range covering both `first.js` and `last.js`. The latter reached approval after the response commit. Line 267 also covers asking Alex for an unknown base. |

## Optional

### 1. P3 · Use the round number to describe when to check the base

Line 198 equates a waiting round 1 review with a base that has yet to be fixed. In the case allowed for on line 220, the reviewer has already committed the file without a response. `scripts/lib/state-checks.cjs:119–127` takes the base from the first review in `HEAD` even then.

I committed just the shorter review. State still showed round 1, the author's turn and a valid review without a range. Checking the whole-branch base returned both `base-changed` and `review-invalid`. The check already specified for round 1 on line 267 works here too. Use “before offering to take any waiting round 1 implementation review” on line 198 so the author need only look at the round number.

## Evidence

- Read all five earlier reviews and responses with `git show HEAD:<path>`, the spec, source, inherited designs, scripts and tests with `git show 1d1089d:<path>`, and the spec changes with `git diff 1c1b851 1d1089d`. Script paths are relative to `skills/external-review/`.
- `node --test tests/external-review/*.test.cjs` passed all 404 tests on Node 20.20.2.
- Inline Node probes used `tests/external-review/helpers/repo.cjs`, `state.cjs`, `computeState`, `git merge-base` and `git diff --name-only` in temporary repositories. I checked matching and shorter bases in rounds 1 and 2. For the spec and plan, both orders of the cap increase and the review reached approval in round 2. A tracked config change after an implementation review produced `review-stale`.
- `codex --version` reported 0.180.0 and `codex exec --help` listed the proposed flags. The stage 2 harness is absent at this commit. I traced the handoff against the design and did not run live reviewer or headless author sessions or a macOS trial.

<!-- author-response -->
## Author response

| Finding | Decision | Where or why |
|---|---|---|
| 1 | fixed | "Who answers a review" now says "before it offers to take any waiting round 1 review of the implementation", and that the session goes by the round number alone, also when the reviewer has committed the file. |

keeps: spec (Alex decided on 2026-12-26 that the macOS test run is not part of this stage; what is built is unchanged)

keeps: spec (Alex agreed on 2026-12-27: the author announces a round right after it has started the harness and has read its output once, not before; what is built and every stop are unchanged)

keeps: spec (Alex decided on 2026-12-27, after the trial, that the small-change question is not asked when no phase would run manually; one question less, nothing else is built differently)
