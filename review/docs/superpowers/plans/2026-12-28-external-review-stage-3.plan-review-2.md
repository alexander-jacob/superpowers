---
phase: plan
round: 2
commit: 45bc927
verdict: changes-required
open: { P0: 0, P1: 0, P2: 2, P3: 1 }
upheld: []
---
# External review, stage 3 – Second review of the plan

I reviewed [the plan](2026-12-28-external-review-stage-3.md) at `45bc927` against [the approved design](../specs/2026-12-28-external-review-stage-3-design.md), the existing harness, author instructions and tests. The changes to result handling, approval requests and lock failures resolve the earlier problems there. Two parts of Task 7 still need work. The session log can date an edit request after the wait, and an interrupted turn can leave the harness running to a normal exit.

## Recheck of review 1

<!-- recheck -->
| Finding | Status | Result |
|---|---|---|
| 1.1 | resolved | Lines 99–101 and 138 parse the escaped type. The example yields two results, with the error on the first and the text on the second. |
| 1.2 | resolved | Lines 479–489 and 505 distinguish a rejected request from a policy that prevents asking. Both tool replies appeared in my session logs without a harness exit code. |
| 1.3 | resolved | Lines 492 and 509 keep the one-call stop for the background author and restrict the retry to the author whose reviewer uses `/`. |
| 1.4 | resolved | Lines 601–605 give the interrupt its own fixture and wait for both processes to end before the feature starts. That prevents a late review from entering the trial project. |
| 1.5 | open: 1 | Line 607 now checks command and edit events. Its source for the start of the interval can put that event after the interval ends. |
| 1.6 | resolved | Lines 118–121 put the first euro sign at offset 65,535. Decoding the two chunks separately now fails the equality check. |
| 1.7 | resolved | Line 418 forces the ignored hook into the replay. The two dry runs at `443e476` together listed all three files. |
| 1.8 | resolved | Line 432 separates service and setup failures from harness defects and still requires a clean run before hand-off 1. |

## Before the implementation

### 1. P2 · The session log can put a request sent during the wait after the harness result

Plan line 607 takes the time of the request from `~/.codex/sessions/`. I held the stand-in before it wrote its review, typed a request into interactive Codex and pressed Enter. The terminal showed the message waiting for the tool call to finish. Here is the order in UTC.

| Event | Time | Source |
|---|---|---|
| Harness running with the lock, reviewer waiting | 14:38:50.257 | Process and lock check |
| Enter sent | 14:38:51.863 | Terminal driver |
| Both processes still running with the lock | 14:38:53.914 | Process and lock check |
| Harness command completed | 14:38:54.007 | Session log, `CommandExecution` |
| Request first appears | 14:38:54.011 | Session log, user message |

The log's user event follows the command even though the request was sent over two seconds earlier. The interval in line 607 is empty in this case. A request sent after the run could pass the same check. Design line 244 requires a request during a wait.

Record submission separately. In this run the matching session id and text in `$CODEX_HOME/history.jsonl` had a `ts` of 14:38:51 UTC. A timestamp taken at Enter also works. Check that the send time falls strictly inside the run, repeating the check if the times cannot establish that. Use the session log for the actual command completion, every author command and edit throughout the run, and the first edit afterwards. Keep `changed` alongside them.

### 2. P2 · An interrupted turn can leave the harness running to a clean exit

Plan line 601 allows the trial report to record a harness that continues. Its last sentence still requires `install.md` to say either that the harness reported `harness-ended` or that it was killed outright. I saw a third outcome with the existing harness.

I pressed Escape while the reviewer was waiting. Codex logged `turn_aborted` at 14:38:10.127 UTC. At 14:38:12.101 both original processes and the lock were still there. After I released the reviewer, the same command's `CommandExecution` event at 14:38:12.202 showed exit 0, `outcome: ended` and `clean: true`. The lock was gone. The state script showed a valid waiting review and `turn: author`.

Neither installation sentence fits that run. A reader could conclude the working tree is free when the harness still holds it. Let the installation note describe the observed outcome, including a run that continues after the turn ends. Check the subsequent command event and the processes before classifying it. If the run continues, say to wait for it to end before resuming the loop. Keep the separate fixture and cleanup rule.

## Optional

### 3. P3 · The second-round prompt check needs the argument after `-p`

Line 244 points to the existing two-round test. Its assertion at `tests/external-review/harness-start.test.cjs:120` looks for the new commit in `fake.argv(2).at(-1)`. With the argument builder at plan lines 173–176 and no model or effort, that value is `--verbose`. The same check passed on `fake.argv(2)[1]`. Specify that index for the second call, as line 241 does for the first, so the test still catches a stale commit.

## Evidence

- Read [review 1 and its response](2026-12-28-external-review-stage-3.plan-review-1.md) with `git show HEAD:<path>`. Read the documents, scripts, tests and scenario instructions with `git show 45bc927:<path>` and checked the changes since `0b22bef`.
- Ran `node --test tests/external-review/*.test.cjs` in a temporary Linux clone at `45bc927`, Node 20.20.2. All 552 passed, none skipped. `node review/scripts/check-pointers.cjs` reported four pointers in place and `bash tests/skill-size/test-skill-size.sh` passed.
- Ran temporary Node probes with the plan's result and argument helpers. Applying the proposed error check and the existing `judge` gave the expected reasons in all six failure cases. The progress-then-approval and fenced closing line passed. With a fixture's Git folder at mode `0555`, both author CLIs got exit 2, `EACCES` and zero reviewer calls.
- Used disposable homes and loopback API stubs. In a clone at `443e476`, `git add --dry-run` included the hook with `-f`. With the plan's launch flags and a test prompt, Claude Code 2.1.358 left neither marker. Removing `--setting-sources user` produced both. `codex exec --json` on codex-cli 0.180.0 reproduced the two approval cases.
- Drove interactive codex-cli 0.180.0 through a pseudo-terminal with scripted tool calls. The timing tests ran the stage 2 harness outside the sandbox with `--cli claude` and `fakeCodex` held by `waitBefore`. They exercise the command's lifetime and log ordering. The stage 3 reviewer, live model sessions and the real feature trial remain untested.

<!-- author-response -->
## Author response

| Finding | Decision | Where or why |
|---|---|---|
| 1 | fixed | Task 7, Step 3: the time the request was sent comes from `~/.codex/history.jsonl`, by session id and text, and from Alex's own note at Enter. The session's log gives the start and the end of the harness command and every command and edit of the author from that start on. The request counts only when the whole second of `ts` lies inside the run, and the check is repeated in another wait when the times do not show that. |
| 2 | fixed | Task 7, Step 2: the run is classified from the records, the command event after the interrupt among them, as one of three outcomes. The third is a harness that runs on and ends by itself, also clean: `install.md` then says to wait for it before the loop goes on. A run that fits no row is described as it was. |
| 3 | fixed | Task 2, Step 3: the test of two rounds with `claude` checks the second round's commit in `fake.argv(2)[1]`, the argument after `-p`. |
