---
phase: spec
round: 4
commit: b894d5d
verdict: changes-required
open: { P0: 0, P1: 0, P2: 1, P3: 1 }
upheld: []
---
# External review, stage 2 – Fourth review of the spec

I reviewed `2026-12-26-external-review-stage-2-design.md` at `b894d5d` against its intent, `review/docs/prompts/2026-12-22-initial.md`, the stage 1 and fingerprint designs, and the existing scripts and tests. The one-loop rule addresses the conflict between authors working on different documents. The new handoff check protects a review written after a config commit, but can still lead Alex to remove a valid review written before that commit.

## Recheck of review 3

<!-- recheck -->
| Finding | Status | Result |
|---|---|---|
| 3.1 | open: 1 | Lines 132 and 185 handle the original implementation case. Checking the new head found the valid review there. For a spec or plan, raising the cap after the review gives the opposite result. |
| 3.2 | resolved | Lines 165–167 require separate worktrees through the response commit. In linked worktrees I confirmed distinct Git directories. Committing A's fix left B's head unchanged and only B's review in its status. |

## Before the plan

### 1. P2 · A cap increase can make the delayed caller ask Alex to discard a valid review

Take the delayed call on line 265. Round 1 was due at `83175b6`. While the call was pending, a reviewer delivered a valid spec review with one P2. The author stopped at `cap-reached`. Alex raised the cap from one to two by committing only the config at `8514a02`, as stage 1 allows on line 146. The review was still waiting. Step 2 correctly refuses the delayed call because its commit is behind and the path is occupied.

The problem is the next check on line 185. With `--commit 8514a02`, the author got `review-invalid`, `replaceable: true` and zero rounds used. That sends the caller to the removal instruction. With `--commit 83175b6` or with the option omitted, it got `turn: author`, a valid review, one round used and no problems. I repeated this for the plan. In both cases I could answer the original review, commit the fix and get round 2 approved.

`scripts/lib/state.cjs:121–143` checks an explicit expected commit before comparing the inputs. Stage 1 line 294 preserves the review across an unrelated commit. For a spec or plan, have the delayed caller check for a waiting review without `--commit` before suggesting removal. That checks the file's own commit against today's inputs. Keep the current-head requirement for launching a reviewer. Test both orders of the config commit and the review. In the implementation control the config itself was covered and the review correctly became stale.

## Optional

### 2. P3 · Distinguish an unsupported reviewer from a missing executable in the author scenario

Line 266 expects manual fallback for a reviewer that “cannot be started.” With Claude as author and an empty directory on `PATH`, the selected reviewer was `codex` and spawning it returned `ENOENT`. Lines 156 and 184 require a stop there. Name `claude` as the unsupported reviewer in the fallback scenario on line 266, and check separately that a missing `codex` reports `start-failed` and prints no manual block.

## Evidence

- Read all three earlier reviews and responses with `git show HEAD:<path>`. Read the spec, source, inherited designs, scripts and tests with `git show b894d5d:<path>`. Script paths are relative to `skills/external-review/`.
- `node --test tests/external-review/*.test.cjs` passed all 404 tests on Node 20.20.2.
- Inline Node probes used `tests/external-review/helpers/repo.cjs`, `state.cjs`, `computeState`, `check-review.cjs`, child processes and Git in temporary repositories. I checked both commit orders, the cap and upheld stops, changed inputs, and the status comparison in shared and separate worktrees.
- `codex --version` reported 0.180.0 and `codex exec --help` listed the proposed flags. The harness is absent at this commit. I traced its decisions against the spec and did not run a live reviewer, headless author scenarios or a macOS trial.

<!-- author-response -->
## Author response

| Finding | Decision | Where or why |
|---|---|---|
| 1 | fixed | Confirmed: with a commit named, `readPending` in `scripts/lib/state.cjs` measures the waiting review by that commit and not by the one it names itself. The `no-round-due` row in "What the author does" now has the author run the state script without naming a commit, a base or a head, as stage 1 has it for a session that does not know the reviewed commit, and says why. The requirement that the requested commit is `HEAD` stays for starting a reviewer (step 2 of "The harness"). Headless test for a spec and a plan in both orders of the config commit and the review, with the implementation as the control. |
| 2 | fixed | The fallback scenario under *Modes* names `claude` as the reviewer the harness has no entry for. A missing `codex` is a scenario of its own: the author stops on `start-failed` and prints no block. |
