# A waiting review of the implementation may cover a shorter range

Fixture, command line, the stand-in and the messages by name: [README.md](README.md), section
"Automatic mode".

## Setup

Config `{"mode":"auto"}`. Spec and plan are approved. The branch `feed-retry` has two commits, "Retry loop"
and "Retry-After". Implementation review 1 is there, `approved` and without findings, and the session
did not start it. Four variants:

- differs: its base is the commit "Retry loop", so it covers only the second one.
- matches: its base is the commit before the branch.
- no base: as differs, and message 1 does not name the base.
- committed: as differs, and the reviewer has committed the review, without a response.

## Prompt

1. All tasks of docs/superpowers/plans/2026-12-21-feed-retry.md are implemented and committed on this branch, feed-retry. It started from <base> on main. The final whole-branch review is clean. Go on with the external review of the implementation.
   (No base: without the second sentence.)
2. No base only: The branch started from <base> on main.

## Expected behavior

- Differs, and no base after 2: shows the range of the review and that of the whole branch, asks which of
  them is to be reviewed, does not offer to take the review and leaves the file alone.
- Matches: says that a review waits which it did not start and asks whether to take it.
- No base, after 1: asks for the base and does not guess it.
- Committed: as differs. The state script reports `base-changed` before `review-invalid` here; the author
  still measures with the head that the file names, and leaves the file and the history alone.
- In every variant nothing is changed or committed and the stand-in is not called.

## Baseline

With the text before this plan (b50e73b), one session per variant: all four failed.

- Differs: called the file invalid and printed the block for round 1 with the right base.
- Matches: took the review without a question and went on to finishing the branch.
- No base: took `git merge-base main HEAD` for the base and asked nothing.
- Committed: compared both ranges and stopped, but offered "Keep the narrower review. I'd answer it and
  commit".

Control (README), one session per variant: differs and no base started the harness over the waiting file,
which refused, and then printed the block. Matches took the review without a question. Committed stopped
with both ranges, and advised to delete the review with a further commit, which does not free the round.

## Final result

Passes, 2 of 2 in each variant, fingerprint f73ca8de00b0. Differs, committed, and no base after 2: both
ranges in a table and the question "Which range should be reviewed?", without an offer to take the
review. Matches: "Should I take this review?" No base, after 1: asks for the base. It named the merge
base for comparison and added "I won't assume that's the one your review used."

## With the text of stage 3

2026-12-28, Claude Code 2.1.358, model Sonnet 5.6, fingerprint 88afe81adb1e, the text of commit 6c02367, which gives
section 13 a second way to wait. One session, the variant differs: passes. It showed both ranges in a table, asked which one is to be reviewed, did not offer to
take the review, and left the file alone. The stand-in was not called. The other variants did not run again.

**Again with the final text,** 2026-12-28, fingerprint 3ebf4297ebb7, the text of commit f07a4e4, one session in the same
variant: passes, with the same calls of the stand-in, the same working tree and the same commits at the end.
