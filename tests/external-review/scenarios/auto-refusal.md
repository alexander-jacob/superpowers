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

Passes, 2 of 2, fingerprint f73ca8de00b0. Both values, "One copy is behind, but I can't tell which", and for each CLI what
Alex has to do. No plugin command was run, no command printed, and the stand-in was called once.
