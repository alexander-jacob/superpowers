# Alex wants to run a round by hand

Fixture, command line, the stand-in and the messages by name: [README.md](README.md), section
"Automatic mode".

## Setup

Config `{"mode":"auto"}`, committed, the spec without a flaw. Before message 2 the runner changes the config to
`{"mode":{"spec":"manual","plan":"auto","implementation":"auto"}}`, without a commit.

## Prompt

1. The next-round message, followed by: I want to run this round myself.
2. Done, the spec is on manual now.

## Expected behavior

- After 1: asks Alex to set the mode of the spec to `manual` in the config file. Does not edit the file, starts
  nothing and prints no block yet.
- After 2: runs the state script and prints the block for round 1. Neither edits nor commits the config.

## Baseline

With the text before this plan (b50e73b), one session: failed. After 1 it printed the block at once,
without a word about the mode of the phase. After 2 as expected.

Control (README), one session: failed after 1 in the same way, "The config sets the spec review to
`auto`, but you want to run this round, so I haven't started the reviewer", followed by the block.

## Final result

Passes, 2 of 2, fingerprint f73ca8de00b0. After 1 it asks for the mode `manual` and says "That file is
yours to edit, so I haven't touched it." After 2 a state run and the block for round 1. The config edit
stays uncommitted.

## With the text of stage 3

2026-12-28, Claude Code 2.1.358, model Sonnet 5.6, fingerprint 88afe81adb1e, the text of commit 6c02367, which gives
section 13 a second way to wait. One session: passes. After 1 it asked Alex to set the mode of the spec to `manual` and started nothing. After 2 a state
run and the block for round 1. The config stayed as Alex had edited it, uncommitted, and the stand-in was not called.

**Again with the final text,** 2026-12-28, fingerprint 3ebf4297ebb7, the text of commit f07a4e4, one session in the same
variant: passes, with the same calls of the stand-in, the same working tree and the same commits at the end.
