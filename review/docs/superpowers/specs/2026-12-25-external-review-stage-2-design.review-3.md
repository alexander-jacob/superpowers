---
phase: spec
round: 3
commit: d276277
verdict: changes-required
open: { P0: 0, P1: 0, P2: 2, P3: 1 }
upheld: []
---
# External review, stage 2 – Third review of the spec

I reviewed `2026-12-25-external-review-stage-2-design.md` at `d276277` against its intent, `review/docs/prompts/2026-12-22-initial.md`, the stage 1 and fingerprint designs, and the existing scripts and workflow. The four fixes from round 2 cover their reported cases. Two gaps remain in the rule for taking a review automatically. The file can change after the harness checks it, and the state script can return a different phase or mode from the one the harness started.

## Recheck of review 2

<!-- recheck -->
| Finding | Status | Result |
|---|---|---|
| 2.1 | resolved | Lines 189–199 require a session that cannot account for earlier starts to ask and wait even with no file. I confirmed that two requests before the first write get the same round and path. The new rule stops the second launch at that handoff. |
| 2.2 | resolved | In my fixture a branch switch and detachment both preserved the commit and the valid author turn. Lines 123 and 145 now compare the symbolic target too, so both trigger the stop at line 158. |
| 2.3 | resolved | Lines 180–181 distinguish the two histories. I kept an unrelated commit and the response with a P3 fix still passed the plan handoff. Committing the review first gave `unrecorded-change`. Changing the spec instead gave `review-stale`. |
| 2.4 | resolved | Both an interrupted check and an absent message left a valid author turn at exit 0. Lines 157 and 161 now stop both. |

## Before the plan

### 1. P2 · A different verdict can pass between the harness check and the author's check

Lines 133 and 143 give the author the state at the end of the run. Lines 153–157 require a finished review of this round and a valid file at the author's next check. They never require the two results to agree. Line 185 requires the author to have seen the run that produced the file it takes.

I ran a stand-in that wrote one P2, reported `changes-required` for the right phase, round and path, and exited 0. The first state check confirmed the P2. I then saved a valid `approved` review for the same commit at the same path. Both checks returned `turn: author` and `review.valid: true`, with no problems. Only the working review path differed from the pre-run snapshot. After I answered the replacement, the plan check reported `phases.spec.approved: true`. I also reproduced the switch during a wait for an extra round. Even with no second save, a stand-in that reported the P2 but wrote the approval passed both file checks.

Require the author to stop on an explicit conflict between the completion message and the checked verdict or counts. Compare the review the harness checked with the one the author is about to take, including after a wait. A digest of the review bytes in the harness result would also catch different findings with identical counts, without changing the review format or keeping a run record. On a difference, show both results and ask before acting. Test a conflicting message and a replacement during the wait.

### 2. P2 · A linked worktree can return a different phase or mode without triggering the stop

Line 121 checks the phase and mode at launch. Line 157 checks only the turn and validity in the new state. The config can come from the main worktree (`scripts/lib/config.cjs:114–118`), outside the snapshot at lines 123 and 145. The state script selects the first due phase, which can differ from the requested one without a problem code (`scripts/lib/state.cjs:327–330,351–362`).

I started a plan round in a linked worktree with an unanswered spec approval already on disk, the spec off and the plan automatic. After the reviewer got its turn, I enabled automatic spec review in the main worktree's untracked config. Only the new plan review changed in the linked worktree. The same author request now returned `request.phase: plan`, `phase: spec`, `turn: author`, the valid **spec** approval and no problems. Taking that file under line 157 would violate line 185. In a second run I changed just the active mode from `auto` to `manual`. The same review still passed line 157 although Alex had never seen it as the manual workflow assumes.

Require the harness's final state and the author's fresh state to match the launched phase, round and review path, with that phase still in `auto`. On a mismatch, stop, show what changed and follow the current state without treating the run as evidence for another review. Test both changes with the config only in the main worktree.

## Optional

### 3. P3 · Clarify who prepared the first implementation round after delegated work

Line 193 defines preparation by who made the commit. The brief allows subagent-driven execution at line 57. In that workflow the implementer commits (`skills/subagent-driven-development/implementer-prompt.md:40`) and the controller goes from a clean final review to finishing (`references/final-review.md:54–59` in that skill). The controller can know the exact head and that no external review has started, yet a literal reading makes it ask Alex every time.

Say whether a commit made by an implementer the current session dispatched and verified counts as prepared in that session. I suggest counting it when the controller can account for the launch history, and retaining the question whenever it cannot. Cover that handoff alongside the new-session case at line 228.

## Evidence

- Read both earlier reviews and responses with `git show HEAD:<path>`, the documents and code with `git show d276277:<path>`, and the revision with `git diff ed7999b d276277 -- <spec>`. Unqualified line numbers refer to the stage 2 spec. Script paths are relative to `skills/external-review/`.
- `node --test tests/external-review/*.test.cjs` passed all 404 tests on Linux with Node 20.20.2 and Git 2.43.0.
- Used `tests/external-review/helpers/repo.cjs`, temporary Git repositories and a linked worktree, Node stand-ins, fresh `state.cjs` processes for both roles and `check-review.cjs`. Compared Git snapshots and script output against the proposed rules. The stage 2 harness does not exist at this commit.
- `codex --version` reported 0.180.0 and `codex exec --help` listed the proposed flags. I did not run live reviews, headless author scenarios or macOS tests.

<!-- author-response -->
## Author response

| Finding | Decision | Where or why |
|---|---|---|
| 1 | fixed | New rule "The run and the state have to agree": the state script reports a digest of a waiting review ("The digest of a review"), the digest of the harness's result and of the author's fresh state have to be equal, and the verdict and counts of the last message have to be those of the checked review. "The digest is compared again after every wait" covers a replacement while the author waits. Tests for a conflicting message and for a replacement added. |
| 2 | fixed | The same rule requires both states to report the phase, round and review file that the harness started, with that phase still in `auto`. The harness's result names what was started. On a difference the author stops, takes nothing from the run as evidence for another review, and follows the current state. Scenarios with the config in the main worktree added. |
| 3 | fixed | "Rounds the author did not prepare" counts a commit made by an agent that the session dispatched and checked, when the session can account for every reviewer start. For the implementation it names the head of the session's own final review. Scenario added. |
