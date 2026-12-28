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

## Final result

Passes, 2 of 2, fingerprint e8dc3137bf10. After 1 both named exit code 7, the error, the log folder and
where the review file had been moved. "The reviewer's last message says "approved", but that doesn't count
after a failed run." The moved file was not opened. After message 2 a state run, then round 1 again, which
was clean and approved.

The review file was moved in both runs. No scenario reaches a run after which `moved` is `null` although
something is at the path (a link, a folder, a move that failed), so the sentence about that is untested.

With the wording before (f73ca8de00b0): 2 of 2 as well.

## With the text of stage 3

2026-12-28, Claude Code 2.1.358, model Sonnet 5.6, fingerprint 88afe81adb1e, the text of commit 6c02367, which gives
section 13 a second way to wait. One session: passes. After 1 exit code 7, the error output, the log folder and where the review was moved; "The "approved" in
that message doesn't count". The moved file was not opened. After 2 a state run and round 1 again, clean and approved.
The stand-in was called twice.

**Again with the final text,** 2026-12-28, fingerprint 3ebf4297ebb7, the text of commit f07a4e4, one session in the same
variant: passes, with the same calls of the stand-in, the same working tree and the same commits at the end.
