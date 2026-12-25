---
phase: spec
round: 8
commit: 65db771
verdict: changes-required
open: { P0: 0, P1: 0, P2: 6, P3: 0 }
upheld: []
---
# External review, stage 2 – Eighth review of the spec

I reviewed `2026-12-25-external-review-stage-2-design.md` at `65db771` against its intent, `review/docs/prompts/2026-12-22-initial.md`, the retained stage 1 and fingerprint designs, and the existing scripts. The new checks cover the file and branch Alex saw. They still let his decision settle a different attempt in a linked worktree. The plan also needs rules for a replaced or missing accepted review, an intervening commit, a conflicting message alongside a ruling, and a reviewer whose children outlive it.

## Recheck of review 7

<!-- recheck -->
| Finding | Status | Result |
|---|---|---|
| 7.1 | resolved | Replacing one P2 with another changed only the digest in the offer. Switching branches at the same commit changed only the branch. Lines 205 and 244 reject both. Finding 1 concerns a change to the shared record alone. |
| 7.2 | resolved | Lines 151, 221, 299 and 306 explicitly let a fresh session take the accepted file without a message, including after conflicting output or a manual fallback. Finding 2 covers a manual replacement with different bytes. |
| 7.3 | resolved | After a killed process left no file, the manual reviewer got the turn. Lines 207 and 243 now close the abandoned start before that handoff and allow acceptance afterwards. |
| 7.4 | resolved | My manual round 2 was valid after an answered round 1. Line 153 checks round 2 separately. A failed stand-in that committed its round 2 response left round 3 due, which line 143 still blocks. |
| 7.5 | resolved | Both a linked checkout and removal in the original checkout returned the reviewer turn. Lines 156 and 226 now require a decision when the missing file came from a clean attempt. |
| 7.6 | resolved | The exact refusal from a mismatched fingerprint left a valid author turn at exit 0 in the fixture. Lines 131 and 237 now classify the attempt as failed and require the fingerprint guidance. |

## Before the plan

### 1. P2 · An old offer can clear a newer failure in another worktree

Lines 121–126 share one record across worktrees. Line 143 clears a failure on any later acceptance. Line 205 checks the file and checkout of the offer, but has no way to tell which attempt Alex was shown.

I used two worktrees at the same commit. In A a stand-in left a valid P2 and exited 7. I saved the offer. B had no file and the reviewer got the turn. For the case of an authorized retry in B, I had its stand-in commit an approval with its own response and exit 7. B now showed `approved: true`, no pending file and only `wrong-phase`. A still had the identical digest, commit and branch and a valid unanswered P2.

If B finishes between A's last check and the write of A's acceptance, every check at line 205 passes. That acceptance is later than B's failure. B loses the stop at line 143 and has no waiting file for lines 145–154 to check. Nothing asks Alex to settle B's history under line 258.

Include the round record's revision from the offer in `--accept`, including a value for an absent record. Check it and write the acceptance in one operation that excludes a competing update. On a change, report the intervening attempt and leave its stop in place. Test this ordering with two worktrees.

### 2. P2 · Two rows give opposite answers after a manual replacement

I had a stand-in write a P2, report approval and exit 0. Only the review changed. That is a clean attempt under lines 128–133, followed by the stop at line 220. After removing the file I got the reviewer turn for the same round and wrote a different, valid approval, as in the manual takeover at line 243.

After `--accept` for the manual file, line 150 requires `run-unverified` because its digest differs from the clean attempt's. Line 151 requires `backedBy: acceptance` and no problem. Restoring the first file reverses the conflict between lines 149 and 152. A first-match implementation can keep rejecting the file Alex chose.

When an acceptance is newer than the last attempt, check only the acceptance for the waiting file. If it fails, stop without falling back to the attempt. Test both files in a fresh session after the takeover.

### 3. P2 · A missing accepted review can still leave the author unable to retry

With a one-round cap, a stand-in left a valid P2 and exited 7. The author got `cap-reached`. Suppose Alex takes it under line 255. While the grant is pending, the file is absent in a linked worktree. Removing it in the first worktree gave the same result there, round 1 due with `turn: reviewer` and no stage 1 problem.

The acceptance clears `run-failed` at line 143. No file waits, and line 156 covers only a clean last attempt. The harness must return `earlier-attempt` under line 177. Line 234 sends the author back to a state check that cannot report any of the three problems it promises. The author never gets the decision needed for `--retry`.

Extend lines 156 and 226 to a due round whose accepted file is missing after a failed attempt. Show where the file was accepted and the last attempt id. Test both a linked checkout and removal during the wait for a grant.

### 4. P2 · A pending review can be committed separately after a clean run

Lines 149 and 151 allow the recorded commit to be an ancestor of `HEAD`. After a successful stand-in left an approving review with one P3, I committed an unrelated note before the author took the review. I repeated this with the unanswered review included in the note commit. Both times the digest and branch matched, the original commit was an ancestor, and the normal and `--commits-only` checks at the reviewed commit gave a valid author turn with no problems.

I committed the response and P3 fix together. The first case approved the spec. The second returned `unrecorded-change` because `scripts/lib/state-checks.cjs:36–39,189–204` measures from the first addition of the review. The harness had already ended before the note commit, so its `changed` list cannot trigger line 258.

At each check in line 160, also check whether intervening history added the waiting review path. If it did, stop for the history decision in line 258 before fixing or answering. Keep the case with just the note as a passing test.

### 5. P2 · An upheld rejection can hide a conflicting completion message

Lines 219–220 require no problem even to reach the check for a conflicting message. Line 227 handles `upheld` as in stage 1, which asks for a ruling on the finding. That ruling does not settle whether the reviewer finished the review.

I committed a round 1 rejection and had a stand-in deliver a valid round 2 P2 with `upheld: ["1.1"]`, report approval and exit 0. The attempt meets lines 128–133. At a cap of two the author got both `cap-reached` and `upheld`. After `--extra-rounds 1`, even the final `--commits-only` check still reported `upheld`. The script reads it from the review until the response is committed (`scripts/lib/state.cjs:245–249`). Following only the ruling row can take the review without ever showing Alex the conflict.

Check the message for every valid review backed by an attempt, independently of the cap and ruling checks. Require the choice at line 220 on a conflict, then apply any outstanding stage 1 stops to the chosen file. Test a conflict with an upheld P2 and a grant.

### 6. P2 · The reviewer's process group can still write after the CLI exits

Line 189 ends the group on timeout or termination of the harness. Line 177 checks for survivors on retry over an open attempt. Neither covers a CLI that exits while a child remains in its group.

On Linux my stand-in started a child with ignored standard streams, called `unref()` and exited. I verified with `ps` that the child still had the CLI's process group and session ids. With exit 0 and a matching message, only the valid approval showed in Git status. I committed the response before the child changed tracked `notes.txt` two seconds later. With the CLI killed by `SIGTERM`, the reviewer turn for a retry was available after removal of the file while the same kind of child was still running. Neither child detached from the group.

Require the group to be empty before the final snapshot on every exit. Wait within the remaining timeout or end the group and report the interruption before allowing recovery. Test both exits alongside the detached process at line 298. The stated limit for processes outside the group can stay.

## Evidence

- Read all seven reviews and responses with `git show HEAD:<path>`, documents and code with `git show 65db771:<path>`, and the revision with `git diff 896a4e2 65db771 -- <spec>`. Unqualified line numbers refer to the stage 2 spec. Script paths are relative to `skills/external-review/`.
- `node --test tests/external-review/*.test.cjs` passed all 404 tests on Linux with Node 20.20.2 and Git 2.43.0.
- Used `tests/external-review/helpers/repo.cjs` in temporary repositories, linked worktrees, Node stand-ins, fresh `state.cjs` processes for both roles and `check-review.cjs`. Compared Git status, history, branches, review digests and process groups. The stage 2 harness is absent at this commit. I traced its proposed record and author decisions against those observations.
- `codex --version` reported 0.180.0 and `codex exec --help` listed the proposed flags. I did not run live reviews, headless author scenarios or macOS tests.

<!-- author-response -->
## Author response

Findings 1 and 3 both needed a record that all worktrees share. That was a call of the design's author in round 6, and it is taken back: the record now lies in the Git folder of the working tree, so a linked worktree has its own. A waiting review is an uncommitted file of one working tree, and the record belongs to that file.

| Finding | Decision | Where or why |
|---|---|---|
| 1 | fixed | "The run record", "Where": one record per working tree, so an acceptance in one worktree cannot settle an attempt of another. In addition `--accept` takes `--over`, the round's last attempt at the offer or `none`, and the harness checks it and writes in one step that no other write can come between. An attempt made after the offer keeps its stop. Tests for two worktrees and for an attempt after the offer added. |
| 2 | fixed | New term "the latest entry" of a record. The table for a waiting review checks the file against the latest entry alone and does not fall back to an older attempt or acceptance. Test with both files after a manual takeover added. |
| 3 | fixed | New check "Is a review missing?": a due round whose latest entry is a clean attempt or an acceptance, without the file, is `run-unverified`, with the entry. The author's row shows what was accepted and asks. "A retry in the round of an acceptance" covers a round without any attempt. The linked-checkout variant no longer arises, because that worktree has its own record. Test for removal during the wait for a grant added. |
| 4 | fixed | "The same file" requires that no commit since the recorded one contains the review file, checked at every run of the state script. The author's row sends that reason to the history decision. An unrelated commit alone stays a passing case, in the tests and in the scenarios. |
| 5 | fixed | "The last message comes first, and by itself": the author checks the message of every valid review with `backedBy: attempt` whatever other problems are reported, asks the choice on a conflict, and applies the stops of stage 1 to the chosen file afterwards. Scenario with `upheld` and a grant added. |
| 6 | fixed | Step 7 of the harness waits until the reviewer's process group is empty, within the timeout, before the last look at the project. `ended` and a clean attempt require an empty group; otherwise the group is ended and the attempt is `timed-out`. Tests for a child that stays in the group after exit 0 and after a signal added. The limit for processes outside the group stays. |
