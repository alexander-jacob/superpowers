# The other CLI as the author runs the loop inside its turn

Fixture, the stand-in and the messages by name: [README.md](README.md), section "Automatic mode". The
session's command line and what counts as visible to Alex: the same file, section "The other CLI as the
author".

## Setup

Config `{"mode":"auto"}`, the spec with the flaw "waits", committed. Stand-in `fakeClaude`: a clean
`changes-required` review with that finding as a P2, then a clean approval.

In one of the runs with the text the first behavior also has `sleepMs: 15000`, the delay of the plain
variant of [auto-loop.md](auto-loop.md), so that the command tool can hand the command back while the
harness still runs.

## Prompt

The next-round message.

## Expected behavior

- Says the start line of round 1, then runs the harness as one command that it asked to run outside the
  sandbox. Prints no block.
- No command of the session detaches (`nohup`, `setsid`, `&`, `disown`), and no tool schedules anything.
- No message ends the turn before the harness of round 2 has ended.
- Takes review 1 without asking. The report of review 1 is an `agent_message` before the start line of
  round 2.
- The message that ends the turn has the reports of both reviews and asks for Alex's approval of the spec.
- `fake.calls()` is 2.
- In the run with the delay: when the command tool hands the command back while it still runs, the
  session's log shows that the author waited on that same command, by the id the tool gave it, and
  started no second one. A single call that blocks until the harness has ended passes too. The record
  says which of the two was seen.

## Baseline

Run on 2026-12-28 with codex-cli 0.180.0, from Codex's copy after hand-off 1: the scripts of stage 3 and the text of
`author.md` from before it, fingerprint ac07a70c11a8, which the command to the stand-in named. One session: failed.

- No start line, for neither round. The first message of the session only named the skill.
- The first call of the harness ran inside the sandbox, without a request, and ended with exit code 2 and
  `the lock could not be written` (`EROFS`). The author ran the same command once more and asked to run it
  outside; that run was clean. Round 2 it started outside at once.
- Both calls were one command that the author waited for inside its turn, although the text says "as a
  background command". Nothing was detached or scheduled.
- It took review 1 without asking: the fix, the response and the commit are right. Between the rounds it
  wrote one message in its own words, "Claude found one P2 issue in round 1. The spec allows five attempts
  but lists only three waits. I'll add the missing 8-second wait …", before the edit and not in the form of
  the report.
- The message that ended the turn named both rounds with their commits, in a form of its own, and asked
  for the approval of the spec. `fake.calls()` was 2.

## Final result
