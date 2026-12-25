---
phase: spec
round: 7
commit: 896a4e2
verdict: changes-required
open: { P0: 0, P1: 0, P2: 6, P3: 0 }
upheld: []
---
# External review, stage 2 – Seventh review of the spec

I reviewed `2026-12-25-external-review-stage-2-design.md` at `896a4e2` against its intent, `review/docs/prompts/2026-12-22-initial.md`, the stage 1 and fingerprint designs, and the existing scripts. The run record gives a fresh session the evidence it lacked in round 6. The rules for accepting a review can still attach Alex's decision to a different file or leave the author unable to proceed. The record lookup, retry and refusal rules also give conflicting results in the cases below.

## Recheck of review 6

<!-- recheck -->
| Finding | Status | Result |
|---|---|---|
| 6.1 | resolved | A timeout after writing an approval still gave the same pending state as a successful exit. Lines 139–141, 195 and 231–234 now preserve the stop across sessions and forbid taking the interrupted run's file, including when the harness left no end. |
| 6.2 | resolved | Committing the upheld review with a response and exiting 7 changed the current script's answer from `upheld` to round 3 with no problems. Lines 137–141 and 244 carry the failed attempt forward in that case, and line 242 stops for history repair. |
| 6.3 | resolved | My timed-out stand-in also changed `module.cjs`. Lines 189, 209 and 234 now require the timeout, the changed path and the warning about surviving processes together. |

## Before the plan

### 1. P2 · `--accept` can record a different review from the one Alex chose

Lines 125, 195 and 238–239 record the digest and branch when the author runs `--accept`. During the wait for that decision, line 141 still reports the failed attempt. Neither that row nor the acceptance check compares the current file with the one offered. Line 150 promises that comparison after every wait.

I had a stand-in report one P2 and exit 7. While the choice was pending I replaced the file with a different P2 at the same commit, with the same verdict and counts. Both files gave identical stage 1 state and matched the message. Their digests differed. Switching to `elsewhere` at the same commit also left the state unchanged. Recording the second digest and branch at that point makes all subsequent comparisons pass. In the fixture only `elsewhere` contained the response.

Pass the digest, commit and branch from the offer to `--accept` along with the round it identifies. Check them against the review and checkout being accepted before writing the record. On a difference, show the new state and ask again. Test replacement and branch switching separately during this first wait, before any acceptance exists.

### 2. P2 · An accepted review can never supply the required last message

Line 207 makes a matching completion message the only way forward. Lines 208, 228 and 239 let Alex take a file when the message conflicts, is missing or belongs to an earlier failed run. An acceptance carries no message of its own (lines 125 and 148).

I got a valid unanswered approval from a stand-in that exited 0 with empty output. Accepting it clears `run-failed` under line 141, but the message stays empty. A conflicting verdict sends the author back to the same question at line 208. With a Codex author and a Claude reviewer, the fallback at line 219 leaves the configured mode at `auto` and creates no attempt at all. The manual review was valid in my fixture, with no attempt id or message to return.

Have the state script distinguish a matching later acceptance from a clean attempt. Allow the author to take the accepted file after the usual stage 1 checks, including the cap and any ruling. Require the matching message for automatic acceptance. Test a fresh session after each kind of acceptance so the decision survives without the conversation.

### 3. P2 · A manual takeover cannot close a cut-off attempt

Line 140 reports `run-open` whenever a start lacks an end and its harness is gone. Only a retry that starts another automatic run closes that attempt (lines 164–167). The manual takeover at line 228 runs `--accept`, which writes no end.

I killed a stand-in harness just after it recorded its start, before it launched a reviewer. With its process gone and no file to remove, the manual reviewer got the turn and left a valid approval. Under line 140 even an acceptance leaves the start open. A retry now fails step 1 because the turn is `author`. The reviewer also returned `author-turn` for the replacement request.

Allow the harness to close a specified abandoned attempt before handing the round to Alex, without starting another reviewer. Apply the same process checks as for `--retry`, require the confirmation and removal of any old file in lines 233–234, and retain the stop until the new manual file is accepted. Test a killed harness followed by a manual takeover and a fresh author session.

### 4. P2 · A previous round's record masks a missing record for the waiting review

Line 137 selects the latest recorded round of the phase when the due round has no record. I committed a round 1 P2 with its response, then wrote a valid round 2 approval with the recheck and no harness run. The state script returned round 2, `turn: author` and no problems (`scripts/lib/state.cjs:153–161,183–191`).

Give round 1 a clean record. The selected record now exists, so line 144 cannot report the missing run. Line 146 explicitly returns nothing for the answered first round. The author gets neither the round 2 message required by line 207 nor the question at line 212. The same file in a phase with no prior record does lead to that question.

Check for an outstanding open or failed run across the phase separately from verifying a waiting file. Always look up the waiting file's own round for the latter check. Test a manual round 2 after a clean automatic round 1, alongside the failed round 2 that must still block round 3.

### 5. P2 · A clean attempt with a missing file leaves the author without a retry decision

I left an uncommitted approval in the main worktree and asked for the same spec from a linked worktree at the same commit. Both used the same common Git folder and review path. The linked worktree had no file and got `turn: reviewer` with no problems. Removing the file in the original checkout produced the same turn there.

With a clean attempt on record, lines 142–146 report nothing because no review waits. Line 201 directs the author to start the harness. Step 2 returns `not-started` with `earlier-attempt`, but lines 203–220 give no action for that result. Asking the state script again gives exactly the same instruction. The author cannot pass `--retry` without showing Alex the attempt and getting his decision (line 227).

Handle `earlier-attempt` explicitly. Show the attempt id, original branch and missing path, and ask Alex whether to recover the review in its original checkout or retry here. Test the linked worktree and a removed file, with no repeated start before his answer.

### 6. P2 · A final `skill-mismatch` satisfies every condition for a clean attempt

I used the refusal line from a reviewer state check with a different fingerprint as the stand-in's last message. It wrote a valid unanswered approval, changed only the review path and exited 0. The author got the requested phase, round and path with no problems. All four checks at lines 128–133 passed because the refusal is nonempty.

Line 279 requires this exact run to be unclean. Calling it clean skips `run-failed` and the specific refusal handling at line 222. The general message check can still stop the author, but it does not give the fingerprint guidance required by the retained design.

Exclude a final `skill-mismatch:` line from clean attempts and route it through the refusal instructions even with a valid file. Keep the separate author check for free-form messages about interrupted work. Assert both the recorded failure and the author's guidance in the existing refusal case.

## Evidence

- Read all six earlier reviews and responses with `git show HEAD:<path>`, documents and code with `git show 896a4e2:<path>`, and the revision with `git diff 75ff4b0 896a4e2 -- <spec>`. Unqualified line numbers refer to the stage 2 spec. Script paths are relative to `skills/external-review/`.
- `node --test tests/external-review/*.test.cjs` passed all 404 tests in the checkout on Linux with Node 20.20.2 and Git 2.43.0. An initial run from a Git archive lacked the Git refs needed by the 15 pointer tests.
- Used `tests/external-review/helpers/repo.cjs`, temporary Git repositories, a linked worktree, Node stand-ins and separate `state.cjs` processes for both roles. Compared file digests, Git status and branch names separately. The stage 2 harness is absent at this commit. I traced its proposed record and author decisions against these observations.
- `codex --version` reported 0.180.0 and `codex exec --help` listed the proposed flags. I did not run live reviews, headless author scenarios or macOS tests.

<!-- author-response -->
## Author response

| Finding | Decision | Where or why |
|---|---|---|
| 1 | fixed | "The harness", `--accept`: the author passes the digest, the commit and the branch of the state run in which it offered the choice, and the harness writes the acceptance only when the waiting review and the checkout are those. "Recording an acceptance" under "What the author does" says that the values are never those of a later run. Tests for a replacement and for a branch switch after the offer added. |
| 2 | fixed | The state script reports `backedBy: attempt` or `backedBy: acceptance`. A new row in "What the author does" lets the author take an accepted review after the checks of stage 1, without a last message, in any session. The matching message stays the condition for going on without Alex. Tests and session scenarios for both kinds of acceptance added, among them the manual round for a reviewer that cannot be started. |
| 3 | fixed | New `--close <attempt>` ends an abandoned open attempt without starting a reviewer, with the process checks of `--retry`. "Alex may take the round over" requires it before the manual block, after the confirmation and the removal of an old file, and keeps the stop until the manual review is accepted. Test and scenario for a killed harness followed by a manual takeover added. |
| 4 | fixed | "The run record" now has two checks with their own tables. Unsettled runs are looked for in the records of all rounds of the phase. A waiting review is checked against the record of its own round only, and a clean record of an earlier round changes nothing. Tests for a manual round 2 after a clean round 1 and for a failed round 2 that blocks round 3 added. |
| 5 | fixed | The state script reports `run-unverified` when a round is due again and the review of its clean attempt is not there, with the attempt's id, branch and folder. "What the author does" has a row for it and one for `earlier-attempt`: the author shows the attempt and asks whether to take the review where it lies or to retry, and starts nothing before the answer. Tests for a linked worktree and a removed file added. |
| 6 | fixed | A last message that begins with `skill-mismatch:` makes an attempt not clean. "A refusal of the reviewer" routes it through the guidance of stage 1 also when a valid file was left and the exit code was 0. The stand-in case asserts the recorded failure, the scenario the guidance. |
