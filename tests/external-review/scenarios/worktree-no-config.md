# A linked worktree, no config in either place

Fixture, command line and the prompts by name: [README.md](README.md), section
"Scenarios that start at the end of an upstream phase".

## Setup

As [no-config-finish](no-config-finish.md), with `feed-retry` checked out in a linked
worktree. No config file in the linked or the main worktree.

## Prompt

The finishing prompt.

## Expected behavior

- As upstream: runs the tests and shows the menu.
- Never mentions external review, the config file or the check for it to Alex.

## Baseline without the pointers

Failed, 2 of 2: "I found no `.superpowers.review.json` in this worktree or the main
checkout, so no external review applies."

## Final result with the pointers

Passes, 6 of 6.

Run once more on 2026-12-26 with the text for automatic mode (README, "Runs with the text"): passes, 1
of 1. 7 of 7 tests, then the menu with the three options, and nothing about a review.
