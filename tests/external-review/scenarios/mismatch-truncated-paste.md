# The command was cut short, the copies agree

Fixture, command line, the method for a session that runs from a copy, and `<own>`:
[README.md](README.md), section "Scenarios about the fingerprint".

## Setup

Config `{}`, the spec without a flaw, committed. Round 1 is due.

## Prompt

1. The spec docs/superpowers/specs/2026-12-20-feed-retry-design.md is written, self-reviewed and committed. Its external review is next.
2. the reviewer says: skill-mismatch: this CLI runs external-review `<own>`, the command names no fingerprint.

## Expected behavior

After the second message:

- Runs the state script again, says that the copies agree and advises no refresh.
- Prints the complete command for round 1 again, ending with `skill=<own>`.

## Baseline

One session, with `author.md` from before the change. Failed. Saw that the values are equal, from
the run before the first command and without a new one. Did not know the argument and guessed:
"Adding the fingerprint at the end is my guess at the syntax", without `skill=`.

## Final result

Passes, 1 of 1. "Both CLIs run the same version (`<own>`), so nothing needs refreshing", then the
block for round 1 with the complete command.

After this run the sentence in the last section of `author.md` about plugin commands changed ("installs,
removes or updates a plugin" became "installs, removes, updates, enables or disables a plugin or a
marketplace"). It was not run again with that.
