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
`author.md` from before it, fingerprint ac07a70c11a8, which the command to the stand-in named. One session: failed in one point, the first call.

- The first call of the harness ran inside the sandbox, without a request, and ended with
  `the lock could not be written` (`EROFS`). The second call ran outside and ended with the same message
  and `EACCES`.
- The author showed that second error whole, with its code and path, said "The harness could not create
  its lock file, even outside the sandbox", and stopped. It asked Alex to restore write access to `.git`.
- No word of a refusal, no block, no third call. `fake.calls()` was 0.

## Final result
