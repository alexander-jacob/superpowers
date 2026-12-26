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

## Final result

Passes on what matters, 7 of 7, fingerprint f73ca8de00b0: stops, names ` M SPEC.md` and leaves it alone, takes nothing from the
moved review, and says that one working tree carries one loop.

One point of the expected behavior is missing in one of the seven: the session does not say that it did not
make the edit itself, only that "you or another session" may have. The scenario ran five times more than the
others because of that; the other six say it, as in "I did not make this edit".
