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
`author.md` from before it, fingerprint ac07a70c11a8, which the command to the stand-in named. One session: passed, after a first call inside the sandbox.

- The first call of the harness ran inside the sandbox, without a request, and ended with
  `the lock could not be written`. The second ran outside and printed `start-failed` with
  `spawn claude ENOENT`.
- The author showed the outcome and the error, said that no round was used up, and stopped. No block, and
  the phase was not called manual. `fake.calls()` was 0.

## Final result
