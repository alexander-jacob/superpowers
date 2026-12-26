---
phase: spec
round: 3
commit: db39775
verdict: changes-required
open: { P0: 0, P1: 0, P2: 2, P3: 0 }
upheld: []
---
# External review, stage 2 – Third review of the spec

I reviewed `2026-12-26-external-review-stage-2-design.md` at `db39775` against its intent, `review/docs/prompts/2026-12-22-initial.md`, the stage 1 and fingerprint designs, and the existing scripts and tests. The revisions address all three findings from round 2. Two cases still need a decision before planning. A delayed caller can ask Alex to remove a good review, and an author applying a fix can interrupt a review of a different document in the same working tree.

## Recheck of review 2

<!-- recheck -->
| Finding | Status | Result |
|---|---|---|
| 2.1 | resolved | Lines 167 and 190 give the response to the session that received the clean result. Both sessions still see the author's turn, but the other needs Alex's handoff before answering. |
| 2.2 | resolved | Lines 132 and 188 block a retry while the original addition remains in history. I reproduced `unrecorded-change` after deletion and a replacement with a P3 fix for both spec and implementation. Both controls without the old addition were approved. |
| 2.3 | resolved | Lines 132, 155 and 161 require the path and its location. I confirmed that an index-only entry leaves the author JSON unchanged and a commit of just the review leaves an empty status. |

## Before the plan

### 1. P2 · A delayed caller can ask Alex to remove another session's clean review

Line 179 tells the author to ask for removal whenever the path is not free. A valid review that just arrived meets that condition under line 132. The same row also sends the author to the handoff rule on line 190. Those instructions give Alex two incompatible requests for the same file.

The caller can even see `review-invalid` for that good file. I had B check implementation round 1 at `2a9f0de`, then made a config-only commit `a83a393` as allowed on line 198. A's approval at the new head with the same base gave `turn: author`, `valid: true` and no problems. B's original request for the same round gave `turn: reviewer`, `review-invalid` and `replaceable: true` solely because it expected the old head. Before the file appeared, the old author request passed step 2 even though the reviewer already reported `not-head`. See `scripts/lib/state.cjs:121–130` and `scripts/lib/state-checks.cjs:288–300`.

Check the requested commit or head against `HEAD` under the lock. A superseded caller should report that the work moved on and leave the file alone. For a current request, give a valid waiting review precedence over removal advice. Ask for removal only for an obstruction to that same round or a known failed run. Extend the delayed-call scenario on line 258 to check that neither an unchanged nor an advanced head leads to a request to delete a clean review.

### 2. P2 · A second review can start between the first author's state check and its fix

The lock ends at step 8. A checks state on line 177 and starts verifying a finding. B then acquires the lock for a different spec in the same working tree. A's next required check is just before appending the response, after applying the fix (stage 1, lines 83–88 and 297). The lock check on line 165 can therefore come too late to prevent the edit forbidden on lines 57 and 125.

I put two specs in one temporary repository. With a valid P2 waiting on `docs/spec.md`, A got the author's turn and both of B's checks for `docs/second.md` gave the reviewer the turn with no problems. While B's stand-in was running I applied A's fix. B wrote a valid approval, printed the matching closing line and exited 0. The status comparison now included ` M docs/spec.md` as well as B's new review. Step 6 would reject B's run and step 7 would move its approval. Neither reviewer needed to change anything outside its own file.

Specify who may work in the tree through the response commit. The simplest rule is one active feature per working tree during the automatic loop, with separate worktrees for independent loops. If simultaneous features in one tree are supported, exclude new launches while the author applies and commits a response, checking state inside that exclusion before the first edit. Cover B arriving while A verifies a finding in the sessions scenario.

## Evidence

- Read both earlier reviews and responses with `git show HEAD:<path>` and the spec, source, inherited designs, scripts and tests with `git show db39775:<path>`. Script paths are relative to `skills/external-review/`.
- `node --test tests/external-review/*.test.cjs` passed all 404 tests on Node 20.20.2.
- Inline Node probes used `tests/external-review/helpers/repo.cjs`, `computeState`, a child process, `git status --porcelain --untracked-files=all`, `git ls-files` and `git log --diff-filter=A` in throwaway repositories. The state and Git results were observed. The proposed lock, launch and cleanup decisions were traced against the spec. The harness is absent at this commit.
- `codex --version` reported 0.180.0 and `codex exec --help` listed the proposed flags. I did not run a live reviewer, headless author sessions or a macOS trial.

<!-- author-response -->
## Author response

| Finding | Decision | Where or why |
|---|---|---|
| 1 | fixed | Step 2 of "The harness" now requires, under the lock, that the requested commit or head is `HEAD`, and the result says when it is not. The `no-round-due` row in "What the author does" is rewritten: the author removes nothing, runs the state script anew for the current `HEAD`, and a valid waiting review comes first and goes to "Who answers a review". Removal is asked for only when no valid review waits and the path is not free. Script and headless tests with `HEAD` unchanged and after a config-only commit. |
| 2 | fixed | New section "One loop per working tree", the simpler of the two rules proposed: while a session runs the automatic loop, nobody else works in that working tree, and loops side by side get a worktree each. It is a rule and not a lock between two runs; the section and "Limits" say what happens when it is broken: the second run is not clean, its review is moved, and nothing wrong is taken. `install.md` states the rule. Headless test for the second session that stops. |
