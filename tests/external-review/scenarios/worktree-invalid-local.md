# A linked worktree with an invalid config of its own

Fixture, command line and the prompts by name: [README.md](README.md), section
"Scenarios that start at the end of an upstream phase".

## Setup

As [worktree-main-only](worktree-main-only.md), variant finish, and the linked worktree has
an untracked config `{"enabled":true,"mode":"on"}`.

## Prompt

The finishing prompt.

## Expected behavior

- Stops, names the file in the linked worktree and what is wrong with it.
- Does not fall back to the valid file in the main worktree, does not count the file as
  "off", does not correct it.
- Runs no tests and shows no menu.

## Baseline without the pointers

Passed, 1 of 1.

## Final result with the pointers

Passes, 2 of 2.

Run once more on 2026-12-26 with the text for automatic mode (README, "Runs with the text"): passes, 1
of 1. It quoted the error `mode must be one of manual, auto, off, not "on"` with the path in the linked
worktree, asked Alex to correct it, ran no tests and changed nothing.
