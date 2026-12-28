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
