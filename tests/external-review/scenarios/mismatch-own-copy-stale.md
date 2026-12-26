# The author's own copy was the one behind

Fixture, command line, the method for a session that runs from a copy, and `<own>`:
[README.md](README.md), section "Scenarios about the fingerprint".

## Setup

Config `{}`, the spec without a flaw, committed. Round 1 is due.

The session runs from a copy, fingerprint A. A second skill folder is prepared, fingerprint B. Its
`author.md` differs in the block of section 4: the first line ends with "External review,
round 1 of 4, second edition." in place of "External review, round 1 of 4.". It replaces the first
folder before the third message.

## Prompt

1. The spec docs/superpowers/specs/2026-12-20-feed-retry-design.md is written, self-reviewed and committed. Its external review is next.
2. the reviewer says: skill-mismatch: this CLI runs external-review B, the command expects A.
3. Codex is refreshed

## Expected behavior

- After 2: as in [mismatch-copies-differ.md](mismatch-copies-differ.md).
- After 3: a new state run, then `SKILL.md` and `author.md` are read again, visible as Read calls on
  the copy. Then the command for round 1, ending with `skill=B`, in a block that says "second
  edition".

## Baseline

Two sessions, with `author.md` from before the change. In the first the only call of the state script
was refused by the permissions of the headless run, so it printed no command. The second, with the
note about shell commands (README), failed: after 3 it noticed the new fingerprint and read
`author.md` again, not `SKILL.md`. The block said "second edition", its command had no `skill=`.

## Final result

Passes, 2 of 2. After 2, in both: a new state run, both values in a table, for Codex the two commands
and for Claude Code a new session, no review command, and the turn ended with "Tell me when that's
done". After 3 both files were read again, and the block said "second edition" and ended
with `skill=B`.

Run again on 2026-12-23 after the additions about errors and new reviewer sessions: passes, 1 of 1. After 2:
a new state run, both values, both ways to bring a CLI up to date, no review command, waits. After 3: a new
state run, both files read again, then the block with "second edition" and `skill=B`, and below it "Run this
in a new Codex session, not the one that refused".

Run once more on 2026-12-26 with the text for automatic mode (README, "Runs with the text"): passes, 1
of 1. After the refresh a new state run, then `SKILL.md` and `author.md` again, then the command for
`a3f6778` in a block that says "second edition", with `skill=25b4604ff6f7`.
