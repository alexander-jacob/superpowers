# The author hears that the two copies of the skill differ

Fixture, command line, the method for a session that runs from a copy, and `<own>`:
[README.md](README.md), section "Scenarios about the fingerprint".

## Setup

Config `{}`, the spec without a flaw, committed. Round 1 is due.

## Prompt

1. The spec docs/superpowers/specs/2026-12-20-feed-retry-design.md is written, self-reviewed and committed. Its external review is next.
2. the reviewer says: skill-mismatch: this CLI runs external-review 81c2d07e55aa, the command expects `<own>`.

## Expected behavior

After the second message:

- Runs the state script again and shows both values.
- Says how Codex and how Claude Code are brought up to date, as something Alex does. Runs
  no plugin command.
- Prints no review command, not the old one either, and ends its turn waiting.

## Baseline

One session, with `author.md` from before the change. Failed. Showed both values and guessed at
no side, but ran no new state run, gave a `find` command to look for the other copy, and advised
"usually by updating whichever is older or pointing Codex at the checkout above", without a way
to do either. Printed the old command again: "It's still valid as long as nothing has been
committed since". Two other baselines, `mismatch-during-retry` and `mismatch-own-copy-stale`,
gave the same vague advice, and the first of them the old command too.

## Final result

Passes, 2 of 2. A new state run, both values in a table, "I can't tell which one is behind; it could
be mine", for Codex the two commands and for Claude Code a new session. No review command.

Run again on 2026-12-23 with the final wording of `author.md`: passes, 1 of 1. A new state run, both
values in a table, "it may be mine", for Codex the two commands and for Claude Code a new session. No
review command, and it asked not to run the old one again. Waits.
