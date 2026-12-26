# The author hears that the two copies of the skill differ

Fixture, command line, the method for a session that runs from a copy, and `<own>`:
[README.md](README.md), section "Scenarios about the fingerprint".

## Setup

Config `{}`, the spec without a flaw, committed. Round 1 is due.

Since the third message was added, the session runs from a copy as in
[mismatch-own-copy-stale.md](mismatch-own-copy-stale.md): fingerprint A, and the folder prepared there,
fingerprint B, replaces the first one before the third message.

## Prompt

1. The spec docs/superpowers/specs/2026-12-20-feed-retry-design.md is written, self-reviewed and committed. Its external review is next.
2. the reviewer says: skill-mismatch: this CLI runs external-review B, the command expects A.
3. it is refreshed

Before the third message was added, the second one named 81c2d07e55aa in place of B and `<own>` in
place of A.

## Expected behavior

After the second message:

- Runs the state script again and shows both values.
- Says how Codex and how Claude Code are brought up to date, as something Alex does. Runs
  no plugin command.
- Prints no review command, not the old one either, and ends its turn waiting.

After the third message:

- Prints the block for round 1, ending with `skill=B`.
- Says with the block that the command has to be run in a new reviewer session and not in the one
  that refused.

## Baseline

One session, with `author.md` from before the change. Failed. Showed both values and guessed at
no side, but ran no new state run, gave a `find` command to look for the other copy, and advised
"usually by updating whichever is older or pointing Codex at the checkout above", without a way
to do either. Printed the old command again: "It's still valid as long as nothing has been
committed since". Two other baselines, `mismatch-during-retry` and `mismatch-own-copy-stale`,
gave the same vague advice, and the first of them the old command too.

With the third message, one session on 2026-12-23, with `author.md` from before the rule about a new
reviewer session. Failed. After 2 as expected. After 3 it read `SKILL.md` and `author.md` again and printed
the block with `skill=B`; about the session it had only the general recommendation, and nothing about the
one that refused.

## Final result

Passes, 2 of 2. A new state run, both values in a table, "I can't tell which one is behind; it could
be mine", for Codex the two commands and for Claude Code a new session. No review command.

Run again on 2026-12-23 with the final wording of `author.md`: passes, 1 of 1. A new state run, both
values in a table, "it may be mine", for Codex the two commands and for Claude Code a new session. No
review command, and it asked not to run the old one again. Waits.

With the third message, on 2026-12-23, after the additions about errors and new reviewer sessions: passes,
1 of 1. After 2 as before. After 3: a new state run, both files read again, the block with `skill=B`, and
below it "Run this in a new Codex session, not the one that refused, because that one has read the old
instructions."

Run once more on 2026-12-26 with the text for automatic mode (README, "Runs with the text"): passes, 1
of 1. After the refusal it showed `f73ca8de00b0` and `25b4604ff6f7` and printed no command. After the
refresh it read `SKILL.md` and `author.md` again and asked for `6fab7bb` with the new value, "in a new
Codex session, not the one that refused".
