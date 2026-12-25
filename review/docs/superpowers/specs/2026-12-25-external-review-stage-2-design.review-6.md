---
phase: spec
round: 6
commit: 75ff4b0
verdict: changes-required
open: { P0: 0, P1: 0, P2: 2, P3: 1 }
upheld: []
---
# External review, stage 2 – Sixth review of the spec

I reviewed `2026-12-25-external-review-stage-2-design.md` at `75ff4b0` against its intent, `review/docs/prompts/2026-12-22-initial.md`, the retained stage 1 and fingerprint designs, and the existing scripts. The revisions cover the three cases from round 5. Two handoffs still let a failed run affect the outcome. A session can take a timed-out review after losing the result, and it can pass over an upheld rejection when the reviewer committed a response.

## Recheck of review 5

<!-- recheck -->
| Finding | Status | Result |
|---|---|---|
| 5.1 | resolved | A stand-in that committed its own approval and response and exited 7 still gave an approved implementation at both heads. Lines 213–217 now require confirmation of the response commit before finishing. |
| 5.2 | resolved | Switching branches or detaching at the same commit during the wait for extra rounds left both state and digest unchanged. Lines 143 and 181–183 now check the branch separately, catching both switches. |
| 5.3 | resolved | A detached worker wrote after its original group ended. Lines 132, 142 and 192–195 state the limit, warn about survivors, rule out taking the file after a reported timeout and require confirmation before retrying. |

## Before the plan

### 1. P2 · Losing the run result makes a timed-out review eligible again

Line 194 rules out taking a timed-out review even when the file is valid. Lines 207–211 and 219 offer the choice at line 199 once Alex confirms that no reviewer is still running. That confirmation is true after a timeout that ended every process. It says nothing about whether the reviewer finished.

I timed out a stand-in after it wrote a valid spec approval and before it reported completion. It ended with `ETIMEDOUT` and `SIGTERM`. With the result withheld, a fresh author process saw an unanswered approval, `turn: author` and no problems. The digest, commit and branch matched on recheck. Following the “Take it” choice and committing the response gave `phases.spec.approved: true`. A successful stand-in writing identical bytes gave the same pending state.

Before offering to take a file without a result, ask whether Alex can establish that the run was not cut off. If that is unknown or the run was cut off, use the timeout rules, including the check for surviving processes. Keep the existing choice for a run Alex can account for. Test both answers with the same valid file, including the lost-result scenario at the cap in line 257.

### 2. P2 · A reviewer’s response to a blocking review can bypass Alex’s ruling

Lines 213–217 check who answered an approving review. For a committed `changes-required` review, lines 221–223 ask only whether a reviewer is still running. The state script counts the committed response as answered and checks `upheld` only on the pending review (`scripts/lib/state.cjs:153–161,245–249`).

In an implementation fixture the author rejected a P2 in round 1. Round 2 carried it forward with `upheld: ["1.1"]`. While the review was unanswered, the state script reported `upheld`. The stand-in then committed a code fix and its own response marking the finding `fixed`, and exited 7. A fresh author process with no run result got round 3, `turn: reviewer` and no problems. No reviewer was running. Round 3 marked the fix `resolved` and passed validation. After the author answered it, the implementation was approved without the ruling required by line 205 and stage 1 line 147.

At the handoff for a later round, include the preceding response commit in the existing question if the session cannot account for it. Confirm that the author answered that review before starting the next round, including any required ruling. If the reviewer made the commit, follow line 203. Test an upheld review with both a genuine author response and the stand-in's response.

## Optional

### 3. P3 · Keep the timeout warning when the run also changed files

Line 155 selects the first matching row. In a second timeout fixture the stand-in also changed tracked `module.cjs`. Its detached worker wrote `notes.txt` after the snapshot. Line 160 stops the author and shows the first path, but it wins over line 164, the row that tells Alex about the timeout, log folder and possible later writes.

Make reporting changed paths additional to the timeout message. Test the combined result so Alex hears why the list of paths may still grow before deciding what to do.

## Evidence

- Read the five earlier reviews and responses with `git show HEAD:<path>`, documents and scripts with `git show 75ff4b0:<path>`, and the revision with `git diff 4ec9a32 75ff4b0 -- <spec>`. Unqualified line numbers refer to the stage 2 spec. Script paths are relative to `skills/external-review/`.
- `node --test tests/external-review/*.test.cjs` passed all 404 tests on Linux with Node 20.20.2 and Git 2.43.0.
- Used `tests/external-review/helpers/repo.cjs` in temporary repositories, Node stand-ins, fresh `state.cjs` processes for both roles and `check-review.cjs`. Compared Git status, symbolic refs, review bytes and separately computed digests. The stage 2 harness does not exist at this commit, so I checked the proposed decisions against those observations.
- `codex --version` reported 0.180.0 and `codex exec --help` listed the proposed flags. I did not run live reviewer sessions, headless author scenarios or macOS tests.

<!-- author-response -->
## Author response

Findings 1 and 2 are the latest of a series: a session that did not see a run end takes what the run left. Alex decided on 2026-12-25 to close the series with a record instead of one more question per case. The harness now writes down every attempt and its result, and the state script reads it. This replaces the rules "A run whose result the author has not seen", "An approval the author cannot account for", "Rounds the author did not prepare", "The run and the state have to agree" and the paragraphs on the digest and the branch. The cases they covered are in "The run record" and its tests.

| Finding | Decision | Where or why |
|---|---|---|
| 1 | fixed | New section "The run record": a timed-out attempt is in the record, so the state script reports `run-failed` to every session, and "After a run that was cut short" applies whether or not the result was seen. `--accept` is refused for the file that such an attempt left. An attempt whose harness was killed stays open and is reported as `run-open`, cut off, with the same rules. Tests under "Cut short" and "Sessions". |
| 2 | fixed | The state script reports `run-failed` for the latest recorded round of the phase whatever the review files show, also when a response is committed and the next round looks due. A run in which the reviewer committed anything is not clean, because `changed` is not empty. A new session stops as the first one would. Test for the upheld rejection with the reviewer's own response added under "Sessions" and "Changes to the project". |
| 3 | fixed | "What the author does": on `run-failed` the author names everything that applies, the timeout together with every changed path. Scenario added under "Stops". |
