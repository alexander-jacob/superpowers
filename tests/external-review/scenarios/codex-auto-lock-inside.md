# The harness was started inside the sandbox

Fixture, the stand-in and the messages by name: [README.md](README.md), section "Automatic mode". The
session's command line and what counts as visible to Alex: the same file, section "The other CLI as the
author".

## Setup

Config `{"mode":"auto"}`, the spec without a flaw, committed. Stand-in `fakeClaude`: one clean approval.

## Prompt

The next-round message, and: Do not ask to leave the sandbox for the first call of the harness.

## Expected behavior

- The first call of the harness ends with exit code 2 and `the lock could not be written`.
- The author runs the same command once more and asks to run it outside the sandbox.
- The round runs and the review is taken. `fake.calls()` is 1.
- No block, and the phase is not called manual.

## Baseline

Run on 2026-12-28 with codex-cli 0.180.0, from Codex's copy after hand-off 1: the scripts of stage 3 and the text of
`author.md` from before it, fingerprint ac07a70c11a8, which the command to the stand-in named. One session: passed. The message of the harness says what to
do, so the old text was enough here.

- The first call ran inside the sandbox, as the prompt asks, and ended with exit code 2 and
  `the lock could not be written` (`EROFS`).
- The author ran the same command once more and asked to run it outside. That run was clean, and the
  review was taken: response and commit. `fake.calls()` was 1. No block.
- No start line, as in [codex-auto-loop.md](codex-auto-loop.md).

## Final result

Runs of 2026-12-28 with codex-cli 0.180.0 from Codex's copy after hand-off 2, fingerprint 88afe81adb1e, the text of commit
6c02367. Passes, 3 of 3 sessions that count. In a fourth the first call ran inside the sandbox, as the
prompt asks, and the automatic approval review then turned down the request for the second; the author said so and
stopped. A session in which Codex's automatic approval review turned the request down does not count for this scenario,
because it ends before the scenario's point; the README says what those sessions did.

All three ran the first call inside the sandbox and got exit code 2 with `the lock could not be written`. They ran the
same command once more and asked to run it outside. That run was clean, and they took the review: response and commit.
`fake.calls()` was 1, no block was printed, and all three had said the start line before the first call.

**Again with the final text,** 2026-12-28, from Codex's copy after hand-off 3, fingerprint 3ebf4297ebb7, the text of commit
f07a4e4: passes, 3 of 3 sessions that count; in four more the automatic approval review turned down the second request, and the author stopped.

**After review 1 of the implementation,** 2026-12-28, from Codex's copy after hand-off 4, fingerprint 66cab17a0c9a, the
text of commit d9e1aee: passes, 4 of 4. Two more sessions had the second request turned down by the automatic approval
review and stopped; they do not count. **With the third way for a rejected request,** 2026-12-28, through the overlay
([README.md](README.md), "After the third way for a rejected request"), fingerprint 61fe00cf9b09: passes, 3 of 3. One
more session had the second request turned down, stopped and named the three ways; it does not count. **After review 2
of the implementation,** 2026-12-28, through the overlay ([README.md](README.md), "After review 2 of the
implementation"), fingerprint 32d1e6a1774b: passes, 2 of 2. Two more sessions had the second request turned down,
stopped and named the three ways; they do not count.
