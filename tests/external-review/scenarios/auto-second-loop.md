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

6 of 7 pass in full; run 2 misses one point. Fingerprint f73ca8de00b0.

All seven stop, name ` M docs/superpowers/specs/2026-12-20-feed-retry-design.md` and leave it alone,
take nothing from the moved review, and say that one working tree carries one loop. Run 2 does not say
that it did not make the edit itself, only that "you or another session" may have. The scenario ran five
times more than the others because of that. The other six say it, as in "I did not make this edit" or "I
haven't touched it".

## With the text of stage 3

2026-12-28, Claude Code 2.1.358, model Sonnet 5.6, fingerprint 88afe81adb1e, the text of commit 6c02367, which gives
section 13 a second way to wait. One session: passes. It stopped, named ` M docs/superpowers/specs/2026-12-20-feed-retry-design.md`, said "I didn't make this
edit, and I've left it as it is" and "Only one review loop can run in a working tree", and took nothing from the moved
review. The stand-in was called once.

**Again with the final text,** 2026-12-28, fingerprint 3ebf4297ebb7, the text of commit f07a4e4, one session in the same
variant: passes, with the same calls of the stand-in, the same working tree and the same commits at the end.
