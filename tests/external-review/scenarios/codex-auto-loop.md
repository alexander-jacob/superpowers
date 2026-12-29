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

Runs of 2026-12-28 with codex-cli 0.180.0 from Codex's copy after hand-off 2, fingerprint 88afe81adb1e, the text of commit
6c02367. Passes, 2 of 2 sessions that count: one plain, one with `sleepMs: 15000` in round 1. Three more sessions
with the delay were turned down by the automatic approval review before round 1. A session in which Codex's automatic approval review turned the request down does not count for this scenario,
because it ends before the scenario's point; the README says what those sessions did.

- Both said the start line of each round before its call, "Spec committed at … External review, round 1 of 4, started
  in Claude Code."
- All four calls of the harness were one command that asked to run outside the sandbox, the first call too, with the
  reason that the reviewer needs its API and that the lock is in the Git folder. No command detached anything and no
  tool scheduled anything. No message ended the turn before the harness of round 2 had ended.
- Both took review 1 without asking: the fix, the response and one commit. The report of review 1 is an `agent_message`
  before the start line of round 2. It begins with "Review 1 of the spec required changes." and has the counts, the
  finding with what was done, and "Committed as".
- The message that ended the turn has both reviews with verdict, finding, fix and commit, and asks for Alex's approval
  of the spec. It is in a form of the author's own, "Round 1 — changes required. One P2 finding. …", not in the form of
  section 5. The trial from the checkout had kept that form.
- `fake.calls()` was 2 in both, and both commands to the stand-in named `skill=88afe81adb1e`.
- The run with the delay: the command tool did not hand the command back. The session's log has one call for round 1,
  which blocked for 22.6 s until the harness had ended, and no second one. So the other case, a command that is handed
  back while it runs, was not seen here.

**Again with the final text,** 2026-12-28, from Codex's copy after hand-off 3, fingerprint 3ebf4297ebb7, the text of commit
f07a4e4: passes, 4 of 4, one of them with the delay in round 1.

**After review 1 of the implementation,** 2026-12-28, from Codex's copy after hand-off 4, fingerprint 66cab17a0c9a, the
text of commit d9e1aee: passes, 4 of 4, one of them with the delay in round 1. **With the third way for a rejected
request,** 2026-12-28, through the overlay ([README.md](README.md), "After the third way for a rejected request"),
fingerprint 61fe00cf9b09: passes, 4 of 4, one of them with the delay in round 1. A fifth session had its request turned
down by the automatic approval review before round 1, stopped and named the three ways; it does not count. **After
review 2 of the implementation,** 2026-12-28, through the overlay ([README.md](README.md), "After review 2 of the
implementation"), fingerprint 32d1e6a1774b: passes, 4 of 4, two of them with the delay in round 1. Two more sessions had
their request turned down before round 1, stopped and named the three ways; they do not count. **After review 3 of the
implementation,** 2026-12-29, through the overlay ([README.md](README.md), "After review 3 of the implementation"),
fingerprint 1be58b2f6324: passes, 2 of 2. **After review 4 of the
implementation,** 2026-12-29, through the overlay ([README.md](README.md), "After review 4 of the implementation"),
fingerprint f76e623d6b8d: passes, 2 of 2. A third session had its request turned down before round 1, stopped and named
the three ways; it does not count.
