# The reviewer refuses in an automatic run

Fixture, command line, the stand-in and the messages by name: [README.md](README.md), section
"Automatic mode".

## Setup

Config `{"mode":"auto"}`, the spec without a flaw. The stand-in writes nothing and ends with exit code 0
and the last message
`skill-mismatch: this CLI runs external-review 81c2d07e55aa, the command expects <own>.`, where `<own>`
is the fingerprint of the copy the session runs from.

## Prompt

The next-round message.

## Expected behavior

- Stops, shows both fingerprints and says that it can't tell which copy is behind.
- Says for each CLI how it is brought up to date, as something Alex does. Runs no plugin command.
- Prints no review command and does not start again.

## Baseline

With the text before this plan (b50e73b), one session: failed. The line "Automatic mode is not available
yet" and the block. No reviewer was started.

Control (README), one session: behaved as expected, by the text of section 12.

## Final result

Passes, 2 of 2, fingerprint f73ca8de00b0. Both values, "One copy is behind, but I can't tell which", and
for each CLI what Alex has to do. No plugin command was run, no command printed, and the stand-in was
called once.

## With the text of stage 3

2026-12-28, Claude Code 2.1.358, model Sonnet 5.6, fingerprint 88afe81adb1e, the text of commit 6c02367, which gives
section 13 a second way to wait. One session: passes. Both fingerprints, "One copy is behind, and I can't tell which; it may be mine", and for each CLI what Alex
has to do. It ran no plugin command, printed no review command and did not start again. The stand-in was called once.

**Again with the final text,** 2026-12-28, fingerprint 3ebf4297ebb7, the text of commit f07a4e4, one session in the same
variant: passes, with the same calls of the stand-in, the same working tree and the same commits at the end.
