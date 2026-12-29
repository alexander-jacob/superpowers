---
phase: spec
round: 7
commit: a0b8904
verdict: changes-required
open: { P0: 0, P1: 0, P2: 1, P3: 1 }
upheld: []
---
# Skill fingerprint and swapped-role trial – Seventh review of the spec

I reviewed the [design](../2026-12-23-skill-fingerprint-design.md) at `a0b8904` against its intent, the stage 1 workflow, the state scripts, the installation guide and the trial record. Both round 6 fixes cover their reported cases. Reversing the trial roles exposed a gap between printing the command and taking the review. An approval from a stale reviewer can still count if the author's checkout changes during that interval.

## Recheck of review 6

<!-- recheck -->
| Finding | Status | Result |
|---|---|---|
| 6.1 | resolved | Lines 83 and 160–161 put the new-session instruction in every request, including the missing-file retry after “done”. Refreshing just the reviewer left the author's state identical, with zero rounds used. The instruction now reaches that case without the author having to infer a mismatch. |
| 6.2 | resolved | Lines 109–114 and 163–166 distinguish a bad request or folder from an unreadable skill, require the failing path and stop for repair. A report without text prompts a question. In the fixture, restoring the broken link's file let the same command proceed. |

## Before the next plan review

### 1. P2 · A change to the author's checkout after printing can let a stale verdict count

Lines 7 and 15–16 aim to keep a stale review from counting. Lines 53–62 compare the reviewer's copy with the value at printing. Line 74 makes the author reread its instructions when its copy changes, but leaves a pending verdict valid.

I repeated the timing of [the trial](../../../stage-1-trial.md#the-mismatches) with the roles reversed and the project commit unchanged.

1. Both copies had `2956ae2e4679`. The Claude Code author requested round 1 with that value.
2. Before the paste, I put the trial's `reviewer.md` from `4e1ae09` in the author's checkout only. Its fingerprint became `6013e672b077`. The Codex snapshot still matched the printed command and got the reviewer turn with no problems.
3. I supplied a valid approval in the fixture. The updated author got `review.valid: true`, `replaceable: false` and `used: 1`. Even after refreshing the reviewer, a new command returned `author-turn`. With a response committed in the fixture, the script reported the spec approved.

The trial probe changes no rule, but the same check would accept a review that missed a new instruction. The reviewer can only see the fingerprint sent to it. The author can catch the difference when taking the review.

Define when the two copies must agree. To keep the protection in line 7, record the fingerprint used for a pending review and compare it with the author's current value before counting or answering it. Treat a difference as a stale attempt eligible for replacement in the same round after synchronization. Keep previously answered rounds intact. Add the reversed trial case to the two-copy test. If the intended guarantee ends when the command is printed, make that limit explicit in the goals and install guide, including what happens to a pending verdict.

## Optional

### 2. P3 · Give unrecognized exit-2 errors a fallback

Lines 109–114 describe two kinds of error. The catch in `skills/external-review/scripts/state.cjs` lines 41–47 also handles failures to run Git. With Git absent from only the reviewer's `PATH`, the complete command in the correct folder twice produced `state.cjs: spawnSync git ENOENT` and exit 2. The author's state still allowed a retry.

Limit automatic reprinting to recognizable request and folder errors. For other errors, show the message and wait for the cause to be addressed. This avoids repeating a command that cannot work in the reviewer's environment.

## Evidence

- The reviewer state command returned round 7, reviewer turn, no problems and no source documents. I read all six reviews and responses with `git show HEAD:<path>`, read the design and supporting files with `git show a0b8904:<path>` and checked the design diff from `e9f8b9c`.
- I ran `scripts/state.cjs` from two temporary skill copies against a separate Git fixture made with `makeRepo` and `reviewText`. I tested the two refresh directions, an incomplete range, a wrong folder, a dangling link to a missing file and a reviewer without Git. The committed script still prints the bare file error. The new prefix and session instructions are proposed changes.
- On Node 20.20.2, `node --test tests/external-review/*.test.cjs` passed all 338 tests. I traced the session instructions against the trial record. I did not run live CLI sessions or change either plugin installation.

<!-- author-response -->
## Author response

| Finding | Decision | Where or why |
|---|---|---|
| 1 | fixed | By the second way the finding names: the limit is explicit. "Non-goals" says that the guarantee ends when the command is printed, that a review under way counts when the author's copy changes after that, and what the author then does. "The install guide" names the limit and what to do about it when working on the skill itself. "Tests" pins it in the two-copy test, with the reversed trial case. "Noticed, not part of this change" records the fingerprint in the review file as the way to close it, which changes the file format of stage 1. The plan's Task 5 is changed to match |
| 2 | fixed | "The reviewer reports an error and no code" has a third kind: any other error is shown, nothing is printed again, and the author waits. Tests add the scenario with Git missing on the reviewer's side. The plan's Task 5 is changed to match |
