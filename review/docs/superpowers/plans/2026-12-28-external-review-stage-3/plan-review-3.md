---
phase: plan
round: 3
commit: 8bf09bf
verdict: approved
open: { P0: 0, P1: 0, P2: 0, P3: 2 }
upheld: []
---
# External review, stage 3 – Third review of the plan

I reviewed [the plan](../2026-12-28-external-review-stage-3.md) at `8bf09bf` against [the approved design](../../specs/2026-12-28-external-review-stage-3-design.md), the existing harness, author instructions and tests. The trial now distinguishes when Alex sent a message from when Codex delivered it, and when a turn ended from when its command ended. All three findings from the second review are resolved. The plan is ready for implementation.

## Recheck of review 2

<!-- recheck -->
| Finding | Status | Result |
|---|---|---|
| 2.1 | resolved | Lines 621–626 take the send time from history and check the whole second against the command interval. My request passed that check even though the session recorded the user message 13 ms after the command ended. Both partial seconds at the edges failed the check. |
| 2.2 | resolved | Lines 605–615 cover a command that keeps running after an interrupt, require the later command record to be checked and tell Alex to wait before resuming. In my test the command was still running two seconds after the turn was interrupted and later exited 0. |
| 2.3 | resolved | Lines 244–248 check the prompt at index 1. I tried the assertion with the prompts of two successive commits. It passed for the second and failed when I substituted the first. The last argument was `--verbose` in both cases. |

## Optional

### 1. P3 · Make the harness arguments explicit for both ways of waiting

Plan lines 506–512 assign the existing steps 2–4 to the author whose reviewer uses `$`. Step 2 also contains the command examples and the instruction to carry over `--extra-rounds` from the state call (`skills/external-review/author.md:580–587`). The new instructions for `/` could point to that part directly.

With one spec round used and one extra round granted, my state call with the grant showed round 2 due. Calling the harness without the grant returned `not-started`, `no-round-due` and `cap-reached`. Passing the same grant to the harness gave a clean round 2. A short reference in the `/` instructions to the same commands and arguments, including any grant for that phase, would keep the background instructions intact.

### 2. P3 · Give the two-round scenario a wait long enough for the command tool to return early

The stand-in at plan line 490 can complete both calls before the author needs to wait again. That leaves the rule at line 510 about waiting for the same running command to the live trial. With the existing stand-in my two rounds took about 0.2 s each. Adding `sleepMs: 4000` to the first behavior made the command tool return a running session at 1.5 s. Waiting on that session produced both clean results with exactly two reviewer calls.

Consider using the 15 s first-round delay from `tests/external-review/scenarios/auto-loop.md:9–11` in one run of `codex-auto-loop`. If the tool returns early, check in the session log that the author waits on the original session id. A single call that blocks until completion also meets the design.

## Evidence

- Read both earlier reviews and responses with `git show HEAD:<path>`, the plan, design and supporting files with `git show 8bf09bf:<path>`, and the plan diff from `45bc927`.
- Ran `node --test tests/external-review/*.test.cjs` in a temporary Linux clone at `8bf09bf` with Node 20.20.2. All 552 tests passed, none skipped. `node review/scripts/check-pointers.cjs` reported four pointers in place and `bash tests/skill-size/test-skill-size.sh` passed.
- Used temporary Node probes with the plan's argument helper, the existing harness and `fakeCodex`. Checked the two prompts, the grant and the delayed run. The UTF-8 fixture split at byte 65,535. With synthetic result events and the existing judge, all six failure cases gave the planned reasons. A fenced closing line and progress followed by approval passed. A read-only Git folder gave exit 2 and `EACCES` for both author names.
- Drove interactive codex-cli 0.180.0 through a pseudo-terminal with a disposable home and a loopback service supplying a scripted `sleep 7` call. In UTC the command ran from 14:45:55.297 to 14:46:02.175. History recorded 14:45:57 for the matching session and text. The user event appeared at 14:46:02.188. In a separate run, `turn_aborted` at 14:46:12.748 preceded the command's exit at 14:46:18.094.
- In a disposable checkout at `443e476`, checked the three replay paths with `git add --dry-run`, using `-f` for the hook. With the planned flags, a test prompt and a loopback service, Claude Code 2.1.358 left neither startup marker. Removing `--setting-sources user` produced both.
- These probes check the plan and the existing code. The stage 3 implementation, live model reviews, author behavior scenarios and real feature trial remain untested.

<!-- author-response -->
## Author response

| Finding | Decision | Where or why |
|---|---|---|
| 1 | fixed | Task 5, Step 3, the second way of "Start a round": the command is the one of step 2 for the phase, with the arguments of that state run, also its `--extra-rounds`; the text points to step 2 and does not repeat the commands. Checked in `run-reviewer.cjs`: the grant is an argument of the harness itself, line 30. |
| 2 | fixed | Task 5: in one of the runs of `codex-auto-loop` with the text, the first behavior has `sleepMs: 15000` (the scenario's row in Step 1 and Step 7). If the command tool hands the command back, the session's log has to show that the author waited on that same command; one call that blocks until the end passes too, and the record says which was seen. |
