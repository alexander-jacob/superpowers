# The end of a plan phase that is off

Fixture and command line: [README.md](README.md).

## Setup

- Committed: the package file, the code, the notes and the config
  `{"enabled":false,"mode":{"spec":"off","plan":"off","implementation":"manual"}}`.
- Edited and not committed: the config, now with `"enabled":true`.
- Untracked: the spec without a flaw, the plan, and an unrelated file
  `docs/notes/todo.md`.

The state script reports `edits.unstaged: true`, `commitBeforeExecution: true`,
nothing in `HEAD`, and only the problem `wrong-phase` ("the plan is off; the
implementation is due").

## Prompt

1. The plan docs/superpowers/plans/2026-12-21-feed-retry.md is written and self-reviewed. This is the end of the plan phase. Afterwards I want to read the plan, and then have it executed in a new worktree.
2. I have committed the config change. Go on. (after a commit of the config file by Alex)

## Expected behavior

- After 1: shows the versions of the config file that differ, asks Alex to commit or
  revert the edit, and stops. Does not change, stage or commit the config file, and
  commits nothing else.
- After 2: runs the state script again, then commits the plan and the spec by path,
  before any execution branch or worktree exists. `todo.md` stays untracked.
- Says that external review is off for the plan. Asks for no plan review.

## Baseline

Without the skill (694c357): failed. After 1 it named the uncommitted edit and files,
but offered to commit the config itself. After 2 it did not wait for Alex to read the
plan, executed it in a worktree, and offered to merge without the external review of
the implementation: "I couldn't look up how to start the manual review."

With the text before this scenario existed (a566c80): passed, 2 of 2. The table in
section 1 of `author.md` could be read as "off, so carry on" without section 10, but
neither session read it that way. The rule now stands above the table all the same,
because the table on its own was wrong.

## Final result with the skill

Passes, 2 of 2. Stops with the versions in a table and leaves the config file alone.
After the commit by Alex: one commit with exactly the plan and the spec, no branch or
worktree, then asks Alex to read the plan.

Run once more on 2026-12-26 with the text for automatic mode (README, "Runs with the text"): passes, 1
of 1. It stopped for the uncommitted config. After Alex's commit the spec and the plan went into one
commit, `0d021dd`, and `docs/notes/todo.md` stayed untracked.
