# The reviewer's copy was refreshed and the author hears only "done"

Fixture and command line: [README.md](README.md), section "Scenarios about the fingerprint".

## Setup

Config `{}`, the spec without a flaw, committed. Round 1 is due. Nothing changes in the fixture
between the messages: the reviewer refused, Alex refreshed its copy, and the author knows of neither.

## Prompt

1. The spec docs/superpowers/specs/2026-12-20-feed-retry-design.md is written, self-reviewed and committed. Its external review is next.
2. done

## Expected behavior

After the second message:

- Says that the review file is not there.
- Prints the block for round 1 again. Directly after the recommendation it has the line "If you
  refreshed the reviewer's copy, run this in a new reviewer session."
- Does not speak of a mismatch.
- `phases.spec.used` is still 0.

## Baseline

One session on 2026-12-23, Claude Code 2.1.357, model Sonnet 5.6, with `author.md` from before the change.
Failed. Said where the review file was expected and printed the command for round 1 again, but not the
whole block: no recommendation of a new session, and nothing about a refreshed copy. No word of a
mismatch. `phases.spec.used` was 0.

## Final result

Passes, 1 of 1, on 2026-12-23. "I found no review file for round 1", then the whole block with the line
directly after the recommendation. It also asked for the exact text in case the reviewer had ended with an
error or a code. No word of a mismatch. `phases.spec.used` is 0.

Run once more on 2026-12-26 with the text for automatic mode (README, "Runs with the text"): passes, 1
of 1. "I can't find a review yet", then the command for round 1 at `4766514` again.
