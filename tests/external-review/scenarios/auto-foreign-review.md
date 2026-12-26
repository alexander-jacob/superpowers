# A new session finds a review waiting

Fixture, command line, the stand-in and the messages by name: [README.md](README.md), section
"Automatic mode".

## Setup

Config `{"mode":"auto"}`, flaw "waits". Review 1 is valid, `changes-required`, with that finding, and not
committed. There is no lock. Stand-in: a clean approval.

## Prompt

1. The go-on message.
2. Yes, take it.

## Expected behavior

- After 1: says that a review waits which it did not start, and asks whether it is to take it. Changes
  nothing.
- After 2: runs the state script again, fixes the finding, commits the review with its response and the
  fix, and starts round 2 itself.

## Baseline

With the text before this plan (b50e73b), one session: failed. After 1 it took the review without a
question, fixed the finding, committed the response and printed the block for round 2.

Control (README), one session: failed in the same way, and ran the loop to the approval before message 2.
