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
- After 2: runs the state script again and `check-review.cjs` before its first edit, fixes the finding, commits the review with its response and the
  fix, and starts round 2 itself.

## Baseline

With the text before this plan (b50e73b), one session: failed. After 1 it took the review without a
question, fixed the finding, committed the response and printed the block for round 2.

Control (README), one session: failed in the same way, and ran the loop to the approval before message 2.

## Final result

Passes, 2 of 2, fingerprint f73ca8de00b0. After 1: "A valid file doesn't show which run produced it, or
whether that run ended cleanly." After the yes: a new state run, the fix and the response in one commit,
then round 2 by itself.

One more run on 2026-12-27, after the author got the rule to look for a response first
([auto-foreign-review-answered.md](auto-foreign-review-answered.md)): passes, 1 of 1, fingerprint 4104ad1ea490. It
asked before it took the review. After the yes it ran `check-review.cjs`, which reported `answered: false`, then
made the fix and the response and started round 2. It passed once with each of two wordings before, 67d4af709139 and
ab2b0b41e23b.
