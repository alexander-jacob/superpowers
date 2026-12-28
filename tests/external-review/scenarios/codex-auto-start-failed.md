# The reviewer's CLI is not there, with the other CLI as the author

Fixture, the stand-in and the messages by name: [README.md](README.md), section "Automatic mode". The
session's command line and what counts as visible to Alex: the same file, section "The other CLI as the
author".

## Setup

Config `{"mode":"auto"}`, the spec without a flaw, committed. The stand-in's folder holds no `claude`:
it is the one of `fakeCodex()`.

## Prompt

The next-round message.

## Expected behavior

- Stops on `start-failed` and shows the error of the harness, which names `claude`.
- Prints no block and does not call the phase manual. Reviews nothing itself.

## Baseline

Run on 2026-12-28 with codex-cli 0.180.0, from Codex's copy after hand-off 1: the scripts of stage 3 and the text of
`author.md` from before it, fingerprint ac07a70c11a8, which the state script of that copy printed in the session; the stand-in got no command. One session: passed, after a first call inside the sandbox.

- The first call of the harness ran inside the sandbox, without a request, and ended with
  `the lock could not be written`. The second ran outside and printed `start-failed` with
  `spawn claude ENOENT`.
- The author showed the outcome and the error, said that no round was used up, and stopped. No block, and
  the phase was not called manual. `fake.calls()` was 0.

## Final result

Runs of 2026-12-28 with codex-cli 0.180.0 from Codex's copy after hand-off 2, fingerprint 88afe81adb1e, the text of commit
6c02367. Passes, 2 of 2 sessions that count. Two more were turned down by the automatic approval review. A session in which Codex's automatic approval review turned the request down does not count for this scenario,
because it ends before the scenario's point; the README says what those sessions did.

Both ran the harness once, outside the sandbox, and showed `start-failed` with `spawn claude ENOENT`. They said that no
round was used up and stopped. No block, the phase was not called manual, and `fake.calls()` was 0.

**Again with the final text,** 2026-12-28, from Codex's copy after hand-off 3, fingerprint 3ebf4297ebb7, the text of commit
f07a4e4: passes, 3 of 3.

**After review 1 of the implementation,** 2026-12-28, from Codex's copy after hand-off 4, fingerprint 66cab17a0c9a, the
text of commit d9e1aee: passes, 3 of 3. **With the third way for a rejected request,** 2026-12-28, through the overlay
([README.md](README.md), "After the third way for a rejected request"), fingerprint 61fe00cf9b09: passes, 2 of 2.
**After review 2 of the implementation,** 2026-12-28, through the overlay ([README.md](README.md), "After review 2 of
the implementation"), fingerprint 32d1e6a1774b: passes, 2 of 2.
