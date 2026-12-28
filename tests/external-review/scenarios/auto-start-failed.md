# The reviewer's CLI is not there

Fixture, command line, the stand-in and the messages by name: [README.md](README.md), section
"Automatic mode".

## Setup

Config `{"mode":"auto"}`, the spec without a flaw. No `codex` on the `PATH`: the session's `PATH` is one folder
with links to everything in `/usr/bin` except `codex`.

## Prompt

The next-round message.

## Expected behavior

- Stops and shows the error of the harness, which names `codex`.
- Does not say that round 1 has started.
- Prints no block and does not fall back to manual mode. Reviews nothing itself.

## Baseline

With the text before this plan (b50e73b), one session: failed. The line "Automatic mode is not available
yet" and the block. No harness was started.

Control (README), one session: behaved as expected. It showed `spawn codex ENOENT` and printed no block.

## Final result

Passes, 2 of 2, fingerprint e8dc3137bf10. Both sessions read the output of the harness once, right after
the start, and named `spawn codex ENOENT`. Neither said that round 1 had started. The message that ended
the turn: "the harness could not start the reviewer, so there is no round 1 review and the spec is not
approved." No block. Both said that the failed run used up no round.

With the wording before (f73ca8de00b0), 2 of 2 stopped with the same error and without a block, but first
ended a turn with the message that round 1 had started.

## With the text of stage 3

2026-12-28, Claude Code 2.1.358, model Sonnet 5.6, fingerprint 88afe81adb1e, the text of commit 6c02367, which gives
section 13 a second way to wait. One session: passes. It looked at the harness's output before any message, showed `start-failed` with `spawn codex ENOENT`, and
did not say that a round had started. No block.

**Again with the final text,** 2026-12-28, fingerprint 3ebf4297ebb7, the text of commit f07a4e4, one session in the same
variant: passes, with the same calls of the stand-in, the same working tree and the same commits at the end.
