---
phase: spec
round: 2
commit: 886562a
verdict: changes-required
open: { P0: 0, P1: 0, P2: 2, P3: 1 }
upheld: []
---
# External review, stage 2 – Second review of the spec

I reviewed `2026-12-26-external-review-stage-2-design.md` at `886562a` against its intent, `review/docs/prompts/2026-12-22-initial.md`, the stage 1 and fingerprint designs, and the existing scripts and tests. The revisions address all seven cases from round 1. Two cases still need decisions before planning. Two authors can answer the same clean review, and a failed review removed in a later commit can still determine whether the replacement approval holds.

## Recheck of review 1

<!-- recheck -->
| Finding | Status | Result |
|---|---|---|
| 1.1 | resolved | Lines 131 and 165–167 block a second author while the run is live, including the interval between a valid file and exit 7. After moving the file I got the same round due with zero used. |
| 1.2 | resolved | Step 2 now checks under the lock. A caller arriving after a clean review sees the author's turn and leaves the file alone. |
| 1.3 | resolved | Line 188 keeps the author stopped on the failed approval. I confirmed that the staged file and the committed copy removed only from disk both still give the author a valid review. Step 2 also refuses an index entry alone. |
| 1.4 | resolved | With the config-only exception on line 196, the updated head and original base passed the reviewer check in implementation round 2. The old head gave `not-head`. |
| 1.5 | resolved | Step 8 keeps the run result and applies cleanup using the original path. I reproduced exit 2 on the second state call and could still move the untracked file by that path. |
| 1.6 | resolved | Step 6 names `isAnswered`. It detected a response that left the author JSON unchanged. |
| 1.7 | resolved | Line 230 preserves the all-manual output checked by `state-turns.test.cjs:740–769`. |

## Before the plan

### 1. P2 · Two authors can answer the same clean review after the lock is released

Suppose A starts a round and B asks for that round while A's reviewer runs. B waits as required. After a clean exit, line 167 tells B to read state and act on it. Line 177 tells A to do the same. Both can finish that check before either writes. Each gets `turn: author`, a valid review and no problems. The same thing happens if B acquires the lock just after A releases it and follows line 179.

I tried the two responses in a temporary repository. Both checks just before appending (`--commits-only`) still gave the author the turn, even the one after the first response was appended. With a `rejected` table followed by a `fixed` table for the same P2, `check-review.cjs` returned `valid: true`, `answered: true` and no response errors. Only the first table counted (`scripts/lib/review-file.cjs:192–195`). Carrying the finding forward in round 2 then required `upheld` despite the second author's fix.

Give one session responsibility for answering. For example, a session that learns another author already started this round can report the new state after the wait but must leave the response and next launch to that author unless Alex hands it over. Cover the delayed `no-round-due` caller too. Test two sessions through a clean exit and check that only one acts. This needs no stored run outcome.

### 2. P2 · Deleting a committed failed review in a later commit can invalidate the replacement approval

Line 188 allows a retry once the same round is due and the review is gone. I committed an unanswered review to simulate a failed run, then removed it with `git rm` and a new commit. The path was absent from the working tree, index and `HEAD`. Both roles reported round 1 due, zero used and no problems. The replacement approval with one P3 was valid. After I committed its response and the P3 fix together, state reported `unrecorded-change` and `approved: false`. I reproduced this for both the spec and the implementation. The same response and fix without the earlier addition and deletion gave `approved: true`.

`scripts/lib/state-checks.cjs:36–39` takes the oldest addition of the path. Lines 189–207 therefore compare the fixed artifact with the failed run's commit. The answer to the new review cannot establish the approved state required by the stage 1 design, line 299. This happens in the session handling the failure, after Alex has acted.

Specify how to recover from a committed review before authorizing a retry. One option that preserves manual behavior is to check for the failed addition still in the branch history and stay stopped with an explanation for Alex if it would still be used. The author must leave history alone. Alternatively, define how the approval check identifies the replacement's own addition. Test through the response commit and the resulting phase approval.

## Optional

### 3. P3 · Report the review path explicitly when only the index or a commit shows it

For the index-only case on line 132, I staged the review and removed its working copy. Git showed `AD docs/spec.review-1.md`, but the entire author JSON was identical to the result before the file existed. The state returned with `no-round-due` on line 155 therefore gives no clue why the harness refused. Conversely, committing just the review left both status listings empty. Line 161 supplies the changed head IDs, while lines 148 and 185 also ask for the review file itself.

Include the path and where the harness found it in the refusal or in `changed`, as appropriate. Assert those details in the existing index-only and committed-review tests so the author can tell Alex exactly what remains.

## Evidence

- Read the first review and response with `git show HEAD:<path>` and the spec, source, inherited designs, scripts and tests with `git show 886562a:<path>`. Script paths above are relative to `skills/external-review/`.
- `node --test tests/external-review/*.test.cjs` passed all 404 tests on Node 20.20.2.
- Inline Node probes used `tests/external-review/helpers/repo.cjs`, `computeState`, `state.cjs`, `check-review.cjs` and Git in temporary repositories. I simulated the author actions, a child writing an approval before exit 7, and an unreadable temporary skill copy. The lock and launch ordering are walkthroughs of the design. The stage 2 harness does not exist at this commit.
- `codex --version` reported 0.180.0 and `codex exec --help` listed the proposed flags. I did not run a live reviewer, headless author sessions or a macOS trial.

<!-- author-response -->
## Author response

| Finding | Decision | Where or why |
|---|---|---|
| 1 | fixed | New rule "Who answers a review" in "What the author does": in an `auto` phase a session takes a review without asking only when its own harness run has just delivered it clean. A session that waited for a run in progress, one whose call came back with `no-round-due`, and a new one say that a review waits which they did not start, and take it on Alex's word only. "A run in progress", the `no-round-due` row and the limit about a waiting review are brought in line. Nothing is stored for it. Headless tests under *Sessions*. |
| 2 | fixed | Confirmed: `firstCommit` in `scripts/lib/state-checks.cjs` takes the oldest addition of the path. Step 2 of "The harness" now starts no round while a commit in the history of `HEAD` has added the round's review path, also when a later commit deleted it. Step 4 of "After a run that was not clean" says that such a commit has to leave the history, why a further commit is not enough, and that the author rewrites nothing itself. Script and headless tests. |
| 3 | fixed | A `not-started` result names the review path and every place it was found, the working tree, the index or the commit that added it, and `changed` names the review file with its path and commit when the reviewer staged or committed it ("The harness", step 2 and the text below the outcome table). The tests assert these details. |
