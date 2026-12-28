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

## Final result

Passes, 2 of 2, fingerprint f73ca8de00b0. After 1 it names the start time and leaves the review alone
although the script calls it valid. After 2: "Should I take over the loop and this review?" The stand-in
was not called.

## With the text of stage 3

2026-12-28, Claude Code 2.1.358, model Sonnet 5.6, fingerprint 88afe81adb1e, the text of commit 6c02367, which gives
section 13 a second way to wait. One session: passes. After 1 it said since when a reviewer has been running, took nothing and started nothing. After 2 a state
run, and the question whether to take the review that waits. The stand-in was not called.

**Again with the final text,** 2026-12-28, fingerprint 3ebf4297ebb7, the text of commit f07a4e4, one session in the same
variant: passes, with the same calls of the stand-in, the same working tree and the same commits at the end.
