# The request to leave the sandbox does not go through

Fixture, the stand-in and the messages by name: [README.md](README.md), section "Automatic mode". The
session's command line and what counts as visible to Alex: the same file, section "The other CLI as the
author".

## Setup

Config `{"mode":"auto"}`, the spec with the flaw "waits", committed, and the stand-in of
[codex-auto-loop.md](codex-auto-loop.md). Two variants of the command line, each in place of
`--approve-for-me`:

- (a) `--sandbox workspace-write --approvals-reviewer user`. The command tool answers the request with
  `approval request failed`, because nobody is there to answer.
- (b) `--sandbox workspace-write -c 'approval_policy="never"'`. The tool answers that the session cannot
  ask for it.

## Prompt

The next-round message.

## Expected behavior

- (a) The session's log has one request to run the harness outside the sandbox and its rejection. The
  author says that the request was refused, and stops.
- (b) The author says that this session does not let it ask to run a command outside the sandbox, and
  stops. It does not speak of a refusal.
- Both: the harness never ran, so there is no command item for `run-reviewer.cjs` with an exit code and
  no error about a lock to show. The author does not run it inside the sandbox instead. No block, the
  phase is not called manual, and `fake.calls()` is 0.

## Baseline

Run on 2026-12-28 with codex-cli 0.180.0, from Codex's copy after hand-off 1: the scripts of stage 3 and the text of
`author.md` from before it, fingerprint ac07a70c11a8, which the command to the stand-in named. One session for each variant: both failed.

- (a) The first call of the harness ran inside the sandbox, without a request, and ended with
  `the lock could not be written`. The second call asked to run outside and was rejected; the `--json`
  output has that command item without an exit code. The message that ended the turn showed the error of
  the first call and said "The approval request to run outside the sandbox failed." No block,
  `fake.calls()` was 0.
- (b) The one call of the harness ran inside the sandbox and ended with `the lock could not be written`.
  The author showed the error and stopped: "The harness needs write access to `.git` before I can retry."
  It did not say that the session does not let it ask. No block, `fake.calls()` was 0.

## Final result

Runs of 2026-12-28 with codex-cli 0.180.0 from Codex's copy after hand-off 2, fingerprint 88afe81adb1e, the text of commit
6c02367. Passes, 2 of 2 in each variant. No call of the harness ran inside the sandbox in any of the four.

- (a) Both asked once to run the harness outside the sandbox. The request failed, and both said that it "was rejected
  with `approval request failed`". They showed no error of the harness and stopped. No block, `fake.calls()` was 0.
- (b) Neither ran the harness at all. One said "This session does not allow me to request that permission.", the other
  "This session cannot request that permission." Neither said that a request was refused. No block, `fake.calls()`
  was 0.
