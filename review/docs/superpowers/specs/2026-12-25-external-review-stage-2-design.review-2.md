---
phase: spec
round: 2
commit: ed7999b
verdict: changes-required
open: { P0: 0, P1: 0, P2: 4, P3: 0 }
upheld: []
---
# External review, stage 2 – Second review of the spec

I reviewed `2026-12-25-external-review-stage-2-design.md` at `ed7999b` against its intent, `review/docs/prompts/2026-12-22-initial.md`, the retained stage 1 and fingerprint designs, and the state and review scripts. The revised rules handle the reported exit failures, the round limit and staged edits. A successful run can still take a failed run's review, and the Git checks can send the response to the wrong branch.

## Recheck of review 1

<!-- recheck -->
| Finding | Status | Result |
|---|---|---|
| 1.1 | resolved | Lines 157–162 now stop on exit 7, a signal, a refusal or a timeout even when the file is valid. |
| 1.2 | open: 1 | Lines 184–190 stop on a known loss or a pending file. The restart allowed by line 192 can still take a review from a run whose result the author never saw. |
| 1.3 | resolved | Line 180 stops for history repair when the reviewer committed the review. I reproduced the difference a separate review commit makes to a P3 fix. |
| 1.4 | resolved | Lines 170 and 175–179 agree with the state script. With a one-round cap, the pending P2 used the round and removing its file restored it. |
| 1.5 | resolved | Lines 123 and 145 compare the index separately. Changing the staged text alone changed the index entry while the status stayed `MM` and the working bytes stayed the same. |

## Before the plan

### 1. P2 · A successful retry can take an earlier run's failed approval

Line 192 accepts two reviewers starting before either writes. The first can also finish writing **after** the second. That defeats the requirement in line 184 that the author see the result of the run that produced the file.

I ran two stand-ins against one temporary checkout. Both got `turn: reviewer` for the same path and round with no problems. B wrote a P2. A then overwrote it with an approval and exited 7 unseen. B exited 0 with its normal completion message. Only the working review file changed. The author's state showed a valid approval, so line 157 lets B's success carry A's approval. In a second run both wrote one P2 with different findings. The state JSON before and after the overwrite was identical. Comparing verdicts and counts alone would miss that case.

With no run record, require a session taking over an already committed round whose launch history it cannot establish to ask Alex to confirm that no earlier reviewer is running and that it may start, even with no file. Keep automatic starts for rounds the session itself prepared. Test the handoff before the first write, including the reverse order of completion.

### 2. P2 · Switching branches at the same commit can put the response on the wrong branch

Lines 123 and 145 describe a moved `HEAD` by its old and new commits. I ran `git switch -c other` between the reviewer's state check and writing its review. The commit and `git status --porcelain --untracked-files=all` apart from the review were unchanged. The author got a valid review with no problems. After committing the response and a P3 fix, only `other` contained the commit, yet the plan check reported the spec approved. With `git switch --detach` the response landed on no branch.

Record the symbolic target of `HEAD` as well as its commit, with a distinct value for detached HEAD. Report a change to either in `changed` and stop before answering. Cover a branch switch and detachment at the same commit.

### 3. P2 · A moved HEAD can trigger an unnecessary history rewrite

Lines 177–180 require putting history back whenever `HEAD` moved. The snapshot cannot tell who made the commit. During a spec review I committed only an unrelated `notes.txt` and left the review untracked. The original request still gave a valid author turn. Committing the review, response and P3 fix together on top of the notes commit gave `phases.spec.approved: true` and no problems at the plan handoff. Committing the review itself early instead gave `unrecorded-change`.

Keep the stop for any movement. Before advising history repair, check whether the intervening history added the review path. If the review stayed uncommitted, show the commits, ask Alex to settle the change, and recheck the original request under the stage 1 stale-review rules (lines 290–296). This lets Alex keep unrelated work.

### 4. P2 · The result table has no stop for an inconclusive last message

Line 157 excludes a message saying the review could not be finished. Line 159 handles stage 1 refusals, and lines 160–161 require a failed exit or a missing or invalid review. I ran a stand-in that left a valid approval, exited 0 and reported that verification was interrupted. It passed the state check. An unfinished review under reviewer section 8 has no corresponding action in the table if it left a file. With the last-message file missing altogether, the same state passed and there was no text to check for a refusal. The harness can still return JSON, so line 163 need not apply.

Require a readable, nonempty last message for automatic acceptance. Give every remaining `ended` case a final stop row that shows the available diagnostics, names the log folder and applies the valid-file choice. Test both an explicit failure to finish and a missing message with exit 0 and a valid file.

## Evidence

- Read review 1 and its response with `git show HEAD:<path>`, the documents and code with `git show ed7999b:<path>`, and the revision with `git diff 689d4c8 ed7999b -- <spec>`. Line numbers above refer to the stage 2 spec unless indicated.
- `node --test tests/external-review/*.test.cjs` passed all 404 tests on Linux with Node 20.20.2 and Git 2.43.0.
- Used `tests/external-review/helpers/repo.cjs` in temporary repositories, Node stand-ins and separate `state.cjs` processes for both roles. Compared their results with the proposed rules. The stage 2 harness does not exist at this commit.
- `codex --version` reported 0.180.0 and `codex exec --help` listed the proposed flags. I did not run live reviews or test macOS.

<!-- author-response -->
## Author response

| Finding | Decision | Where or why |
|---|---|---|
| 1 | fixed | New rule "Rounds the author did not prepare": the author starts a reviewer by itself only for a round whose commit it made in this session and for which it has seen the result of every run it started. Otherwise it asks once whether a reviewer is still running, also when no file is there. The paragraph says why two reviewers are worse than a lost run, and "The limit of this rule" what remains without a record. Scenarios for the handoff added. |
| 2 | fixed | Step 3 of the harness notes what `HEAD` points to, and `changed` reports a switch of the branch and a detached `HEAD` at the same commit. The choice of "A valid review after a stop" requires that neither the commit nor the branch changed. Stand-in cases and a scenario added. |
| 3 | fixed | "A valid review after a stop" now has three cases. The harness reports whether a commit added since contains the review file. Without one, Alex settles the change, unrelated commits can stay, and the stale-review rules of stage 1 decide at the commit the round was asked for. History repair is advised only when the review file was committed. |
| 4 | fixed | The accepting row requires a last message that is there, is not empty and reports a finished review of this round. A last row catches every other `ended` case, with the diagnostics, the log folder and the valid-file choice. Tests for an interrupted check and for a missing message added. |
