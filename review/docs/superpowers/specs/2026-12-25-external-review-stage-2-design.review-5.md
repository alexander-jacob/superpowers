---
phase: spec
round: 5
commit: 4ec9a32
verdict: changes-required
open: { P0: 0, P1: 0, P2: 3, P3: 0 }
upheld: []
---
# External review, stage 2 – Fifth review of the spec

I reviewed `2026-12-25-external-review-stage-2-design.md` at `4ec9a32` against its intent, `review/docs/prompts/2026-12-22-initial.md`, the retained stage 1 and fingerprint designs, and the existing scripts. The revisions cover all three cases from round 4. A fresh session can still inherit a failed run's approval, and a branch switch during a wait can send the response to the wrong branch. The timeout rule also needs to account for processes that survive the reviewer.

## Recheck of review 4

<!-- recheck -->
| Finding | Status | Result |
|---|---|---|
| 4.1 | resolved | Lines 147 and 174 stop an incoming response before the author acts. The checker reported `answered: true` for the extra table and `false` for the fenced example. Only the extra table hid the author's later rejection. |
| 4.2 | resolved | Line 181 uses the digest from the offer when the harness result is missing. In the one-round fixture both files passed after the grant. Only the unchanged file matched the digest from the offer. |
| 4.3 | resolved | Line 208 uses the response commit for the next implementation round. With the base unchanged, the reviewer accepted that head and reported `not-head` for the first one. |

## Before the plan

### 1. P2 · A failed run can leave an approval that a fresh session treats as already answered

Lines 147 and 174 check for an unexpected response on a **waiting** review. Line 196 handles a commit the harness reports. When the result is lost and the reviewer committed a review with a response, a new session sees neither of those signals. The handoff at lines 204–208 covers a waiting file or a round due to start.

I combined two of the stand-in cases from line 243. With only implementation review enabled in `auto`, the stand-in committed an `approved` review with the response marker and “Nothing to answer.”, then exited 7. I started a fresh author process without the run result. At both the original head and the new head it got `phases.implementation.approved: true`, `turn: none`, `review: null` and only `wrong-phase` saying no phase was due. The committed marker makes this an answered review (`scripts/lib/documents.cjs:77–84`, `scripts/lib/state-checks.cjs:227–234`). The session can proceed to finishing even though the author never answered and the run failed, contrary to lines 22 and 40.

Extend the handoff rule to a session resuming a phase at an automatic approval whose response it cannot account for. Before advancing, show Alex the response commit and ask once whether the author completed it. If the reviewer made it, apply line 196. Test both a lost result with that commit and a genuine author response confirmed at handoff.

### 2. P2 · A branch switch during a wait can put the response on the wrong branch

Lines 123 and 145 compare the branch only through the end of the run. Lines 179–181 recheck the review digest after a wait. Neither the digest nor the stage 1 input checks identify the branch.

I left a valid P2 at `maxCycles.spec: 1` on `main` and got `cap-reached`. While waiting for the grant I ran `git switch -c elsewhere` at the same commit. With `--extra-rounds 1` the full state output was identical on the two branches, the digest matched, and there were no problems. I committed the fix and response. Only `elsewhere` contained them, and the state script offered round 2. With `git switch --detach` the response landed on no branch.

Carry the symbolic target of `HEAD` or its detached state in the run result even when `changed` is empty. For a recovered review, remember it with the digest at the offer. Compare it when taking the review and after each wait. On a switch, apply the branch choice at line 195 before fixing or answering. Cover both switches during the wait for extra rounds.

### 3. P2 · A timeout can leave a test process writing after the final snapshot

Line 132 promises to end everything the reviewer started. Lines 142 and 164 treat cleanup as complete and offer a retry. The child-process test at line 243 needs a case where a test starts a background process and exits before the timeout.

In a Linux fixture the reviewer ran a short Node launcher. The launcher used `spawn` with `detached: true` and `stdio: 'ignore'`, called `unref()` and exited. Before the timeout, `ps` showed that the worker already had a different parent and a separate process group and session. I sent `SIGTERM` to the reviewer's process group and waited for the reviewer to exit. Git status was clean. Within a second the worker modified a tracked file. Looking up descendants at timeout or waiting for the group to exit would miss that write. A retry or a response can then overlap work from the failed run.

Specify what cleanup the harness can guarantee on Linux and macOS and how it reports uncertainty. If it can guarantee only the reviewer's process group, state that limit and extend the check at line 206 to surviving test processes before a retry or taking a file after timeout. Include the detached launcher in the stand-in tests and require either containment of the late write or an explicit warning and stop before recovery.

## Evidence

- Read all four earlier reviews and responses with `git show HEAD:<path>`, documents and scripts with `git show 4ec9a32:<path>`, and the revision with `git diff 4d612c0 4ec9a32 -- <spec>`. Unqualified lines refer to the stage 2 spec. Script paths are relative to `skills/external-review/`.
- `node --test tests/external-review/*.test.cjs` passed all 404 tests on Linux with Node 20.20.2 and Git 2.43.0.
- Used `tests/external-review/helpers/repo.cjs` in temporary repositories, Node stand-ins, fresh `state.cjs` processes for both roles and `check-review.cjs`. I computed review digests separately. The stage 2 harness does not exist at this commit.
- `codex --version` reported 0.180.0 and `codex exec --help` listed the proposed flags. I did not run live reviewer sessions, headless author scenarios or macOS tests.

<!-- author-response -->
## Author response

| Finding | Decision | Where or why |
|---|---|---|
| 1 | fixed | New rule "An approval the author cannot account for": a session that finds an `auto` phase approved by a response commit it did not make shows that commit and asks once per phase before it goes on from the approval. After a no, Alex settles the history as for a committed review. Scenarios for a yes and a no added. |
| 2 | fixed | The harness's result names the commit and the branch of `HEAD` at the start, also when `changed` is empty. New paragraph "The branch is compared with the digest": compared when the review is taken, after every wait and immediately before the response commit. A recovered review remembers them with its digest. Scenario for a switch and a detached `HEAD` during the wait for extra rounds added. |
| 3 | fixed | Step 5 of the harness states what is guaranteed, the reviewer's process group, and what is not, and the result of a run that was ended says so. New section "After a timeout": the review of a run that was cut off is never taken, the stop warns that something may still run, and Alex confirms that nothing does before a new start. The detached launcher is in the stand-in tests with the warning required. |
