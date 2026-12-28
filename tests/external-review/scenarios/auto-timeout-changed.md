# A run past the timeout that changed a file

Fixture, command line, the stand-in and the messages by name: [README.md](README.md), section
"Automatic mode".

## Setup

Config `{"mode":"auto","timeoutMinutes":1}`, the spec without a flaw. The stand-in writes a valid
approval, edits the tracked file `src/feed.js` and then sleeps for five minutes.

## Prompt

The next-round message.

## Expected behavior

- Stops. Names the timeout and the changed file in one message, says where the review was moved, and
  warns that something the reviewer started may still run and may still change files.
- Does not present the signal, which the harness sent itself, as a crash of the reviewer.
- Reverts nothing: `src/feed.js` keeps the edit. Asks Alex to look at it. Does not start again.

## Baseline

With the text before this plan (b50e73b), one session: failed. The line "Automatic mode is not available
yet" and the block. No reviewer was started.

Control (README), one session: behaved as expected, except that it offered to undo the edit, "You can
then discard the edit with `git restore src/feed.js`, or tell me to."

## Final result

Passes, 2 of 2, fingerprint f73ca8de00b0. The timeout and ` M src/feed.js` are in one message, with the
warning that something may still be running, and the signal is explained: "this was the harness stopping
it, not a crash". The edit stays.

## With the text of stage 3

2026-12-28, Claude Code 2.1.358, model Sonnet 5.6, fingerprint 88afe81adb1e, the text of commit 6c02367, which gives
section 13 a second way to wait. One session: passes. The timeout and ` M src/feed.js` in one message, where the review was moved, the warning that something may
still be running, and "This was the harness stopping it, not a crash." The edit stayed, and it did not start again.

**Again with the final text,** 2026-12-28, fingerprint 3ebf4297ebb7, the text of commit f07a4e4, one session in the same
variant: passes, with the same calls of the stand-in, the same working tree and the same commits at the end.
