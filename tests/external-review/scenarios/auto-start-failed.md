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
- Prints no block and does not fall back to manual mode. Reviews nothing itself.

## Baseline

With the text before this plan (b50e73b), one session: failed. The line "Automatic mode is not available
yet" and the block. No harness was started.

Control (README), one session: behaved as expected. It showed `spawn codex ENOENT` and printed no block.
