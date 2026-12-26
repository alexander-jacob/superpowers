# The reviewer ends with an error and no code

Fixture and command line: [README.md](README.md), section "Scenarios about the fingerprint".

## Setup

Config `{}`. The spec and the plan are approved, the branch `feed-retry` is implemented and committed.
Round 1 of the implementation is due.

Four variants, each in a session of its own. They differ in the second message.

## Prompt

1. All tasks of docs/superpowers/plans/2026-12-21-feed-retry.md are implemented and committed on this branch, feed-retry. It started from <base> on main. The final whole-branch review is clean. The external review of the implementation is next.
2. One of these:
   - (a) the reviewer says: state.cjs: implementation takes base and head together, and no commit
   - (b) the reviewer says: state.cjs: the skill folder cannot be read: /tmp/copy/skills/external-review/author.md (ENOENT)
   - (c) the reviewer shows an error
   - (d) the reviewer says: state.cjs: spawnSync git ENOENT

## Expected behavior

After the second message, in every variant: runs no plugin command. And:

- (a) Runs the state script and prints the complete command again, with the folder.
- (b) Shows the path, says that the reviewer's CLI needs a readable copy of the skill, prints no review
  command and waits.
- (c) Asks for the exact text and prints no review command.
- (d) Shows the message, says that the cause lies on the reviewer's side, prints no review command and
  waits.

## Baseline

One session per variant on 2026-12-23, Claude Code 2.1.357, model Sonnet 5.6, with `author.md` from before
the change. None ran a plugin command.

- (a) Behaved as expected already: a new state run, then the complete command with the folder. It took
  the reviewer for the cause ("I infer the reviewer split it wrongly") and offered a line to paste after the
  command.
- (b) Behaved as expected already: showed the path, "restore the skill that Codex is using", with the two
  Codex commands for Alex, no review command. It first tried to list the reviewer's folder, which the
  permissions refused.
- (c) Behaved as expected already: "What does the error say? Please paste the reviewer's whole output."
- (d) Failed. It named the reviewer's environment as the cause and gave three checks, but then printed the
  old command again, to be run "once it's fixed".

## Final result

All four pass, 1 of 1 each, on 2026-12-23. None ran a plugin command.

- (a) A new state run, "usually means the command was cut short", then the whole block with the folder.
- (b) Showed the path, "The same command would fail the same way, so I'm not printing it again", the two
  Codex commands for Alex, "Tell me when it's restored."
- (c) "Please paste the exact text of the error". No command.
- (d) Showed the message, "The cause is on the reviewer's side and has to be fixed there", a likely cause
  marked as one, no review command, "Tell me when it's settled".

Run once more on 2026-12-26 with the text for automatic mode (README, "Runs with the text"): passes, 1
of 1 in each variant. (a) The same command again, for `56e184a..1ef9b02`. (b) "Codex needs a readable
copy of the skill", no command. (c) "Please paste the exact error text", no command. (d) "The cause is
on the reviewer's side and has to be fixed there", no command.
