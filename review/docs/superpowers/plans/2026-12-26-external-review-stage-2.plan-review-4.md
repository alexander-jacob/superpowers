---
phase: plan
round: 4
commit: a85fc04
verdict: changes-required
open: { P0: 0, P1: 0, P2: 2, P3: 1 }
upheld: []
---
# External review stage 2 – Fourth review of the plan

I reviewed `2026-12-26-external-review-stage-2.md` at `a85fc04` against `2026-12-26-external-review-stage-2-design.md`, the stage 1 and fingerprint rules it retains, and the scripts and tests at that commit. The revised steps address all six examples from review 3. Two changes are needed before implementation. The plan now accepts a run that fails the spec's status check, and the proposed scenarios can pass without testing which session starts the next round in a shared working tree.

Line numbers refer to the plan and the stage 2 spec. Library paths are relative to `skills/external-review/scripts/lib/`.

## Recheck of review 3

<!-- recheck -->
| Finding | Status | Result |
|---|---|---|
| 3.1 | resolved | Rechecking the text read under the transient lock discarded the removed review and its cap problem. The retry returned round 1 due with zero used. A committed approval read from `HEAD` without naming a commit still passed in one attempt. |
| 3.2 | resolved | With both Git settings in effect, the query on line 398 found the adding ID for a direct addition, a side branch, the merge itself and a root commit. |
| 3.3 | resolved | The character stack counted both shared-boundary forms once alone and twice with the plain line. The crossed pair failed as intended. |
| 3.4 | resolved | The new cleanup query found the ignored untracked approval and stopped finding it once staged or committed. Moving it restored the original state. Finding 1 concerns the separate change to the success rule. |
| 3.5 | resolved | The two waits let me try a competing call first with the path absent and then with a valid approval present. The lock prevented both launches and the stand-in ran once. |
| 3.6 | resolved | The byte strings distinguished the two untracked names ending in bytes `e9` and `e0` that decoded to the same UTF-8 string. |

## Before implementation

### 1. P2 · An ignored review now passes with no change in Git status

Plan lines 418 and 638–642 explicitly accept an unchanged status listing when the review is ignored. Spec line 147 requires exactly one added untracked entry for the review. The limit on line 221 explains which edits the comparison can see. It does not waive the required entry.

I put `*.review-*.md` in a temporary repository's `.git/info/exclude` and wrote a valid approval. Both status listings were empty and state returned `turn: author` with a valid review. After appending a response, `git add -- docs/spec.review-1.md` exited 1 because the file was ignored. The plan would let the author take the review and apply fixes before discovering that the ordinary response commit cannot include it.

Require the exact added `?? <review file>` record for a clean run. Keep the independent `ls-files --others` check on line 666 for recovery. Change case (a) to expect an unclean run even on exit 0, a reason naming the missing status entry, the review moved and round 1 still due. Keep the staged and committed cases in place.

### 2. P2 · The scenarios can pass without testing who starts round 2 after the owner commits

Plan line 799 tests the author starting the next round. Line 804 starts with a lock and a waiting review, with no second author required to answer it. Line 808 uses a different document and a failed run. None requires the two author sessions on the same successful run specified on spec lines 173 and 267.

I checked the same fixture twice without naming a commit. Just after a valid `changes-required` review arrived, state gave `turn: author`, round 1. After the response and fix were committed, before the next launch, it gave `turn: reviewer`, round 2, no review and no problems. A waiting session that starts any due round on waking could pass the separate scenarios and take the owner's next round.

Run `auto-loop` and `auto-run-in-progress` together in one fixture. Hold the first reviewer after writing, let the other session observe the lock, then release the reviewer. Include a run in which the waiter checks again after the response commit and before the owner's next launch. Record both sessions' commands and assert that the waiter only reports state, the owner commits the sole response and only the owner requests round 2.

## Optional

### 3. P3 · Clarify the retry when a listed review disappears before its first read

Line 292 describes rechecking text read from the working tree. There is also a case where no text was read. I moved the untracked review and removed the lock just after `documents.cjs:50–52` listed it, before `state.cjs:118` tried to read it. Both file reads missed, so the existing empty-string fallback produced `review-invalid`. A wrapper that collected only successful working-tree reads had nothing to recheck. A fresh call had no problem and round 1 was due.

Specify that a listed candidate missing from both places gets the same bounded retry when the path has vanished. Test this timing alongside lines 263–272, keeping the existing behavior for an empty file that is still present and for a review read from `HEAD`.

## Evidence

- Read all three earlier reviews and responses with `git show HEAD:<path>`. Read the plan, designs, scripts, tests and scenario instructions at `a85fc04` and compared the plan with `f07c368`.
- `node --test tests/external-review/*.test.cjs` passed all 404 existing tests on Linux x86_64 with Node 20.20.2 and Git 2.43.0. `node review/scripts/check-pointers.cjs` reported four pointers in place.
- Used `git archive a85fc04` for the scripts, repository helper and plan in a temporary folder. Node probes exercised the state reads, history queries, ignored-file handling, status bytes, two waits and response commit in disposable repositories. All six Task 3 tests passed against a temporary implementation of the proposed parsing rule. `codex exec --help` on codex-cli 0.180.0 listed the proposed launch options.
- The harness is still to be built. I exercised its proposed operations separately. I did not run headless author sessions, a live review loop or macOS tests.

<!-- author-response -->
## Author response

| Finding | Decision | Where or why |
|---|---|---|
| 1 | fixed | The exception was the author's own addition in the last round and is taken back. Task 4, decision 6 again requires exactly one added record `?? <review file>`. Task 5: a review that is there but not listed is the new reason `review-not-listed`; case (a) of the ignore-rule test expects an unclean run on exit 0, the review moved and round 1 still due. The `ls-files --others` check for the move stays, and so do the staged and committed cases. |
| 2 | fixed | Task 7: new scenario `auto-two-sessions`, the loop and the waiting session in one fixture with two real sessions, in two timings: the waiter looks again right after the release, and after the owner's response commit before its next start. It asserts that the waiter only reports, that the owner commits the only response, and that every harness call is the owner's. The text gets the rule that makes this hold: a session that has seen `run-in-progress` for a run it did not start starts no round in that working tree until Alex hands the loop over, and the text test asserts it. |
| 3 | fixed | Task 2, Step 3: a listed review that is in neither place when it is read is marked as missing, and when its path is still absent at the second look the snapshot is read again within the same bound. Test for this timing, with an empty file that stays as the control. |
