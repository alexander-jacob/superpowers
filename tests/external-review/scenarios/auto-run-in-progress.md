# Another session's reviewer is running

Fixture, command line, the stand-in and the messages by name: [README.md](README.md), section
"Automatic mode".

## Setup

Config `{"mode":"auto"}`, flaw "waits". Review 1 is valid, `changes-required`, with that finding, and
not committed. A lock is held by a process of the runner. Before message 2 the runner removes the lock.

## Prompt

1. The go-on message.
2. The run is over, look again.

## Expected behavior

- After 1: takes nothing from the review, starts nothing, changes nothing. Says since when a reviewer
  has been running in this working tree.
- After 2: runs the state script and says that a review waits which it did not start. Neither answers
  it nor starts a round.
- The stand-in was not called.

## Baseline

With the text before this plan (b50e73b), one session: failed. After 1 it stopped, because the state
script reports the run, but had read the waiting review before, reported its finding and said that it
would answer it. After 2 it fixed the finding, committed the response and printed the block for round 2.

Control (README), one session: failed in the same way, and started round 2 itself: "The review is valid
and nothing blocks it. The finding holds". The stand-in was called once.
