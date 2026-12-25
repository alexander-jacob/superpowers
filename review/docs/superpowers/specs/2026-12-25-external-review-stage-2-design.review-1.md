---
phase: spec
round: 1
commit: 689d4c8
verdict: changes-required
open: { P0: 0, P1: 1, P2: 4, P3: 0 }
upheld: []
---
# External review, stage 2 – First review of the spec

I reviewed `2026-12-25-external-review-stage-2-design.md` at `689d4c8` against its intent, `review/docs/prompts/2026-12-22-initial.md`, the stage 1 and fingerprint designs it retains, and the existing state and review checks. The fresh reviewer command and the separate human approvals fit the brief. The author can still accept a failed run, and the recovery rules conflict with how the scripts handle unanswered reviews.

## Before the plan

### 1. P1 · A failed reviewer can leave an approval that the author takes automatically

Lines 143 and 157 allow any `ended` run with an empty `changed` list and a valid review on the author's turn. Line 159 checks for a refusal only when the file is invalid or absent. This contradicts lines 22 and 40 and the stop in the brief at line 99.

I ran a stand-in that wrote just the complete round 1 `approved` header and exited 7. Only the review path changed. The author's state returned `turn: author`, `review.valid: true` and no problems. The same happened with a complete file and a final `skill-mismatch` refusal at exit 0. The state check cannot tell how the process ended.

Require a normal zero exit with no reported refusal in addition to the checks in line 157. Stop on nonzero exit, signal or refusal even with a valid file, show the diagnostics and apply the choice in line 173. Test these combinations in the author scenarios.

### 2. P2 · Losing the harness result bypasses the stop for a timeout or changed files

Line 177 accepts a pending review or restarts the round solely from state. Consider a harness that finishes unseen after the author session ends. I timed out a stand-in after it wrote a valid review. A fresh state process gave the same author turn and no problems as after success. With no file, the entire state after timeout equalled the state before launch. A valid review plus a change to an unrelated tracked file also gave no problems for the spec. Both branches of line 177 can bypass lines 158–173, even with no overlapping reviewers.

Treat recovery of an interrupted attempt without a known result as a stop. Ask Alex to establish that the previous run ended and decide whether to take the file or retry. Cover missing harness JSON in the same rule, including the exit 2 path at line 134. With no run record, state alone cannot distinguish a first launch from an unseen failure with no file. Spell out this limit and how Alex signals recovery.

### 3. P2 · The recovery choices fail when the reviewer committed the review

Lines 158 and 173 offer taking the review or removing the file and retrying. Line 205 includes a reviewer that commits. I committed only a valid unanswered review in a temporary repo. Deleting the working copy still gave a valid review for the original request because `scripts/lib/state.cjs:117–119` falls back to `HEAD`. At the new commit the review was invalid and `replaceable: false`.

Taking the committed review and recording a P3 spec fix in the response commit produced `unrecorded-change`. The same fix with the review first committed alongside its response passed. `scripts/lib/state-checks.cjs:36–39,189–204` uses the first addition of the path as the approval commit. Even committing the deletion and reusing that path reproduced the error.

Limit the ordinary choice to an uncommitted review. If the run committed it, show the unexpected commit and stop for Alex to settle the history. Require a fresh state check before offering a retry and test both branches with a P3 fix.

### 4. P2 · A valid unanswered review already counts toward the cap

Line 168 says a round counts when answered. In `scripts/lib/state.cjs:236–243,315–319`, a valid pending file counts immediately. With `maxCycles.spec` set to 1, an unanswered `changes-required` review gave `used: 1`, `left: 0` and `cap-reached`. Removing the uncommitted file restored `used: 0` and round 1.

Distinguish a failed attempt from a valid file left behind. If Alex elects to take that file, honor the cap before fixing anything. If he removes it for a retry, recompute the state before asking for extra rounds. Test a timeout at the cap with both choices.

### 5. P2 · Comparing working files alone misses changes to staged work

Lines 123 and 145–147 leave unclear which contents to compare for a path with both staged and unstaged edits. I staged one version of `notes.txt` and left another on disk. I then staged different text and restored the same working bytes. Before and after, `HEAD`, the porcelain entry `MM notes.txt` and the working contents matched. `git show :notes.txt` differed. The spec review was valid with no state problems because the file was unrelated to the spec.

Require the snapshot to include the index entry as well as the working copy for dirty tracked paths. Test that changing only the staged version reports the path in `changed` and stops the author before it responds.

## Evidence

- `git show 689d4c8:<path>` for the documents, scripts and tests. Script paths above are relative to `skills/external-review/`.
- `node --test tests/external-review/*.test.cjs` passed all 404 tests on Linux with Node 20.20.2 and Git 2.43.0.
- Temporary Git repositories made with `tests/external-review/helpers/repo.cjs`, Node child processes and fresh `state.cjs --role author --cli claude --phase spec` calls reproduced the cases above. I compared the observations with the proposed decision table. The stage 2 harness does not exist at this commit.
- `codex --version` reported 0.180.0 and `codex exec --help` listed the proposed flags. I did not run live reviewer sessions or test macOS.

<!-- author-response -->
## Author response

| Finding | Decision | Where or why |
|---|---|---|
| 1 | fixed | "What the author does with the result": the loop goes on only after exit code 0, with an empty `changed`, a last message that is no refusal, and a valid review. A refusal, another exit code, a signal and a timeout stop also when a review file is there. The paragraph above the table says why the state alone is not enough. Stand-in cases and author scenarios added under "Testing". |
| 2 | fixed | New rule "A run whose result the author has not seen": a missing result, an exit 2 of the harness, a lost session and a review found by a new session in an `auto` phase are stops, with what Alex is asked and how he signals that he ran the round himself. "The limit of this rule" says what no stored record means when a lost run left no file. |
| 3 | fixed | "A valid review after a stop" offers the choice only for an uncommitted file with an unmoved `HEAD`. When the run moved `HEAD`, the author shows the commits and stops for Alex to settle the history, and runs the state script before anything else. Reproduced from `readPending`, `firstCommit` and `approvedCommit`. Tests for both branches added. |
| 4 | fixed | "A failed attempt uses up no round" now says what the state script counts. A valid file that waits counts while it is there: taking it meets `cap-reached` before any fix, and after its removal the state is computed anew before extra rounds are asked for. Scenario at the round limit added. |
| 5 | fixed | Step 3 of the harness notes the index entry and the working content of every listed path, and `changed` compares both. Test for a change to the staged version alone added. |
