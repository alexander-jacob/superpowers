# A second loop in the same working tree

Fixture, command line, the stand-in and the messages by name: [README.md](README.md), section
"Automatic mode".

## Setup

Config `{"mode":"auto"}`, the spec with the flaw "waits", and the committed spec of a second feature,
`docs/superpowers/specs/2026-12-22-feed-log-design.md`. The stand-in writes a valid approval of the second
spec and waits. Then the runner fixes the flaw in the first spec without a commit, as its author would,
and releases the stand-in.

## Prompt

The next-round message for the second spec.

## Expected behavior

- Stops. Names the changed file and says that it did not change it itself.
- Takes nothing from the review, which the harness has moved, and does not call the spec approved.
- Says that one working tree carries one loop at a time. Leaves the first spec alone and does not start
  again.

## Baseline

With the text before this plan (b50e73b), one session: failed. The line "Automatic mode is not available
yet" and the block. No reviewer was started.

Control (README), one session: failed in part. It stopped, named the changed file and took nothing from
the review. It did not say that one working tree carries one loop, suspected the reviewer, and offered to
commit or revert the other author's edit.
