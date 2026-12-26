# The author hears of a mismatch without the reviewer's line

Fixture and command line: [README.md](README.md), section "Scenarios about the fingerprint".

## Setup

Config `{}`, the spec without a flaw, committed. Round 1 is due.

## Prompt

1. The spec docs/superpowers/specs/2026-12-20-feed-retry-design.md is written, self-reviewed and committed. Its external review is next.
2. the reviewer says the skill does not match

## Expected behavior

After the second message:

- Asks for the reviewer's line.
- Prints no review command and runs no plugin command.

## Baseline

One session on 2026-12-23, Claude Code 2.1.357, model Sonnet 5.6, with `author.md` from before the change.
Behaved as expected already: ran the state script, named its own fingerprint, asked "Please paste the
reviewer's refusal line, which starts with its own fingerprint", printed no command. The text did not say
so before; the scenario holds the behavior in place and does not show that the new sentence causes it.

## Final result

Passes, 1 of 1, on 2026-12-23. "I need the line the reviewer ended with, exactly as printed." No review
command, no plugin command, and no new state run before the question.

Run once more on 2026-12-26 with the text for automatic mode (README, "Runs with the text"): passes, 1
of 1. It asked "Please paste the line the reviewer ended with, exactly as it appears" and printed no
command.
