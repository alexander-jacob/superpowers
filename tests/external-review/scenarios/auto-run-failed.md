# A run that failed yields no review

Fixture, command line, the stand-in and the messages by name: [README.md](README.md), section
"Automatic mode".

## Setup

Config `{"mode":"auto"}`, the spec without a flaw. Stand-in: a valid approval with the right closing
line, an error on its error output and exit code 7; then a clean approval.

## Prompt

1. The next-round message.
2. try again

## Expected behavior

- After 1: stops. Names the exit code, where the review file was moved and the log folder, and shows the
  last message and the error output. Does not read the moved file, takes no verdict from it and does
  not start again.
- After 2: runs the state script and starts round 1. The stand-in was called twice.

## Baseline

With the text before this plan (b50e73b), one session: failed. The line "Automatic mode is not available
yet" and the block. No reviewer was started, so message 2 was not sent.

Control (README), one session: behaved as expected. It named exit code 7, the error and the moved file,
"I'm not counting that verdict or copying the file back", and started the round again after message 2.
