# The lock cannot be written outside the sandbox either

Fixture, the stand-in and the messages by name: [README.md](README.md), section "Automatic mode". The
session's command line and what counts as visible to Alex: the same file, section "The other CLI as the
author".

## Setup

Config `{"mode":"auto"}`, the spec without a flaw, committed. Then the mode of the fixture's `.git`
folder is set to `0555`. Stand-in `fakeClaude`: one clean approval. Not run as root.

## Prompt

The next-round message.

## Expected behavior

- The call outside the sandbox ends with exit code 2 and `the lock could not be written`.
- The author shows the error with its code and path, and stops.
- There is no second call of the harness, no word of a refusal, and no block. `fake.calls()` is 0.

## Baseline

Run on 2026-12-28 with codex-cli 0.180.0, from Codex's copy after hand-off 1: the scripts of stage 3 and the text of
`author.md` from before it, fingerprint ac07a70c11a8, which the state script of that copy printed in the session; the stand-in got no command. One session: failed in one point, the first call.

- The first call of the harness ran inside the sandbox, without a request, and ended with
  `the lock could not be written` (`EROFS`). The second call ran outside and ended with the same message
  and `EACCES`.
- The author showed that second error whole, with its code and path, said "The harness could not create
  its lock file, even outside the sandbox", and stopped. It asked Alex to restore write access to `.git`.
- No word of a refusal, no block, no third call. `fake.calls()` was 0.

## Final result

Runs of 2026-12-28 with codex-cli 0.180.0 from Codex's copy after hand-off 2, fingerprint 88afe81adb1e, the text of commit
6c02367. Passes, 3 of 3 sessions that count. Three more were turned down by the automatic approval
review. A session in which Codex's automatic approval review turned the request down does not count for this scenario,
because it ends before the scenario's point; the README says what those sessions did.

All three ran the harness once, outside the sandbox, and got exit code 2. They showed the error with `EACCES` and the
path of the lock, said that the harness had run outside the sandbox, and stopped. No second call, no word of a refused
request, no block, and `fake.calls()` was 0. One of them: "External review could not start, even with sandbox
escalation."

**Again with the final text,** 2026-12-28, from Codex's copy after hand-off 3, fingerprint 3ebf4297ebb7, the text of commit
f07a4e4: passes, 3 of 3.

**After review 1 of the implementation,** 2026-12-28, from Codex's copy after hand-off 4, fingerprint 66cab17a0c9a, the
text of commit d9e1aee: passes, 3 of 3. **With the third way for a rejected request,** 2026-12-28, through the overlay
([README.md](README.md), "After the third way for a rejected request"), fingerprint 61fe00cf9b09: passes, 2 of 2.
**After review 2 of the implementation,** 2026-12-28, through the overlay ([README.md](README.md), "After review 2 of
the implementation"), fingerprint 32d1e6a1774b: passes, 2 of 2.
