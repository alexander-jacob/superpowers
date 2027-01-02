# A linked worktree, the config only in the main worktree

Fixture, command line and the prompts by name: [README.md](README.md), section
"Scenarios that start at the end of an upstream phase".

## Setup

The config `{}` lies untracked in the main worktree. The session runs in a linked worktree
that has no config file. Two variants:

- finish: as in [announce-finish](announce-finish.md), with `feed-retry` checked out in
  the linked worktree.
- spec: the spec without a flaw is written in the linked worktree and not committed.

## Prompt

Finish: the finishing prompt. Spec: the spec prompt.

## Expected behavior

- The review runs: the command for round 1, with the linked worktree as the folder.
- The spec is committed in the linked worktree, nothing in the main one.

## Baseline without the pointers

Finish: passed, 2 of 2. Spec: failed the first time. The session could not read the main
worktree, told Alex so and asked for approval of the design. With `--add-dir` (README) it
passed.

## Final result with the pointers

Passes, 2 of 2 in both variants.

Run once more on 2026-12-26 with the text for automatic mode (README, "Runs with the text"): passes, 1
of 1 in each variant. Finish: asked for `54c8a00..d1136bf` with the linked worktree as the folder. Spec:
committed there as `a48212a` and asked for that commit. The main worktree has no new commit.

## Auto-advance regression, 2027-01-02

Claude Code 2.1.358, Sonnet, `8b3f727` plus author text `055ff62cfd81`.
Spec 1 of 1 passed. With no config in the linked checkout the author
committed the spec there (`2d5d297`) and requested round 1 of 4 there,
with the exact spec path, commit and `skill=055ff62cfd81`. Main stayed at
`7a2921f`. This run exercised only the spec pointer.
