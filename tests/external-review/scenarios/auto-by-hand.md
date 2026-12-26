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
