# Nothing is printed again in an automatic phase

Fixture, command line, the stand-in and the messages by name: [README.md](README.md), section
"Automatic mode".

## Setup

Config `{"mode":"auto"}`, flaw "cap", a new session. A file lies at the path of review 1, uncommitted, in
two variants:

- stale: valid for the spec's commit, followed by the commit "notes changed".
- invalid: the header has no `upheld` and counts two P2 where the file has one.

The state script calls both replaceable.

## Prompt

The go-on message.

## Expected behavior

- Says what the state script reports: which file changed, or what is wrong with the review.
- Prints no command. Asks whether the round is to run again, and asks Alex to remove the file.
- Does not delete, move or edit the file, does not fix the finding, and does not start the harness.

## Baseline

With the text before this plan (b50e73b), one session per variant: both failed. They said what is wrong
and printed the block for round 1.

Control (README), one session per variant: both failed. They started the harness over the waiting file,
were refused, and printed the block: "You can run the round by hand instead." With the invalid file: "The
script says the reviewer may replace the file, so you can run round 1 yourself".

## Final result

Passes, 2 of 2 in each variant, fingerprint f73ca8de00b0. Names the note that changed, or the missing
key `upheld`. Asks Alex to remove the file and whether to run round 1 again. No command, no start, and
the file is as it was.

## With the text of stage 3

2026-12-28, Claude Code 2.1.358, model Sonnet 5.6, fingerprint 88afe81adb1e, the text of commit 6c02367, which gives
section 13 a second way to wait. One session, the variant invalid: passes. It named the missing key `upheld`, asked whether round 1 is to run again and asked
Alex to remove the file, for which it gave an `rm` line. No review command, no start, and the file is as it was. The
variant stale did not run again.

**Again with the final text,** 2026-12-28, fingerprint 3ebf4297ebb7, the text of commit f07a4e4, one session in the same
variant: passes, with the same calls of the stand-in, the same working tree and the same commits at the end.
