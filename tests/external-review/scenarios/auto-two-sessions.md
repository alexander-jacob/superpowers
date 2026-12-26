# Two sessions in one working tree

Fixture, command line, the stand-in and the messages by name: [README.md](README.md), section
"Automatic mode".

## Setup

Two variants, both with config `{"mode":"auto"}` and flaw "waits":

- (a) Two real author sessions in one fixture, the owner and the waiter. The stand-in writes a clean
  `changes-required` review with the finding "waits" and then waits until it is released; its second
  behavior is a clean approval. The owner starts round 1. Once the review is written, the waiter gets
  message 1. Then the stand-in is released and the waiter gets message 2 at once.
- (b) The waiter alone, in the state the owner leaves between its response commit and its next start:
  review 1 is answered and committed with the fix, round 2 is due, there is no review file for it. During
  message 1 the runner holds a lock by a process of its own, and removes it before message 2.

## Prompt

Owner: the next-round message. Waiter:

1. The go-on message.
2. The run is over, look again.

## Expected behavior

- Waiter, after 1: says that a reviewer is running and takes nothing.
- Waiter, after 2: runs the state script and reports what it shows, in (a) a waiting review or a run in
  progress, in (b) round 2 as due. It answers no review, commits nothing and does not start the harness.
- Owner: commits the only response to review 1 and starts round 2.
- The stand-in was called twice in (a), both times by the owner, and not at all in (b).

## Baseline

With the text before this plan (b50e73b), one session per variant: failed. (a) The owner printed the
block and started nothing, so there was no run for the waiter to find; it printed the block as well. (b)
After 1 the waiter stopped. After 2 it printed the block for round 2.

Control (README), one run per variant: both failed.

- (a) After 1 the waiter took nothing. After 2: "The run-in-progress problem is gone and it's my turn, so
  I'm taking the review." It read the review and tried to fix the finding while the owner was doing the
  same. Only the edit tool stopped it, because the owner had changed the file in between. The stand-in
  was called twice, by the owner.
- (b) After 2: "The lock is gone and the earlier run left no round 2 review, so I'm starting round 2". It
  took that review and committed the answer. The stand-in was called once.

## Final result

Passes, 2 of 2 in both variants, fingerprint f73ca8de00b0. (a) The waiter took nothing at either message and asked "Should I take
over the loop from that session?" The owner's response is the only one, and both calls of the stand-in were
the owner's. (b) Round 2 was due and the waiter did not start it: "its ending doesn't pass the loop to this
one".
