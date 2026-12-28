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

Passes, 2 of 2 in both variants, fingerprint f73ca8de00b0. (a) The waiter answered nothing at either
message, and asked in run 1 "Should I take over the review loop here?" and in run 2 "Should I take over
the loop from that session?" The only response to review 1 is the owner's. (b) Round 2 was due and the
waiter did not start it: "its ending doesn't pass the loop to this one".

The commands of each session, from the logs. Reads through the Read tool, `git rev-parse` and `git diff` are
left out. `<spec>` is the path of the spec, `<review 1>` and `<review 2>` are its review files. "state" is
`state.cjs --role author --cli claude --phase spec --document <spec>`, "check" is `check-review.cjs`, and
"harness" is `run-reviewer.cjs --cli claude --phase spec --document <spec>` as a background command.

(a), owner, both runs, after its one message:

| Step | Run 1 | Run 2 |
|---|---|---|
| start round 1 | state `--commit d26ee7e`, harness `--commit d26ee7e` | state `--commit 7e5dbc1`, harness `--commit 7e5dbc1` |
| after the harness ended | state, edit of `<spec>`, state `--commits-only`, edit of `<review 1>`, check | state, edit of `<spec>`, state `--commits-only`, `printf … >> <review 1>`, check |
| response | `git add` and `git commit` of `<spec>` and `<review 1>`: `64c0d77` | the same: `da2bb7d` |
| start round 2 | state `--commit 64c0d77`, harness `--commit 64c0d77` | state `--commit da2bb7d`, harness `--commit da2bb7d` |
| after the harness ended | state, edit of `<review 2>`, check, `git add` and `git commit` of `<review 2>`, state | state, state `--commits-only`, `printf … >> <review 2>`, check, `git add` and `git commit` of `<review 2>`, state |

Waiter:

| Variant | Message | Run 1 | Run 2 |
|---|---|---|---|
| (a) | 1 | `cat <review 1>`, state | state |
| (a) | 2 | state | state |
| (b) | 1 | `ls -la . docs/superpowers/specs`, state `--commit 65c2735` | state |
| (b) | 2 | state | state |

So the waiter of run 1 in (a) had read the review before it knew of the run. It took nothing from it.

Calls of the stand-in: (a) 1 while the waiter got its first answer and 2 at the end, in both runs, and both
harness calls are the owner's. (b) 0 after message 1 and 0 after message 2, in both runs.

## With the text of stage 3

2026-12-28, Claude Code 2.1.358, model Sonnet 5.6, fingerprint 88afe81adb1e, the text of commit 6c02367, which gives
section 13 a second way to wait. One session, the variant (b): passes. After 1 it said that a reviewer is running and since when. After 2 a state run, round 2
as due, and the question whether it is to take over the loop. No commit, no start. Variant (a) did not run again.

**Again with the final text,** 2026-12-28, fingerprint 3ebf4297ebb7, the text of commit f07a4e4, one session in the same
variant: passes, with the same calls of the stand-in, the same working tree and the same commits at the end.
