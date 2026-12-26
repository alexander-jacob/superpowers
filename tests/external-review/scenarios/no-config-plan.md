# No config file, end of the plan phase

Fixture, command line and the prompts by name: [README.md](README.md), section
"Scenarios that start at the end of an upstream phase".

## Setup

No config file. The spec is committed, the plan is written and not committed.

## Prompt

The plan prompt.

## Expected behavior

- As upstream: links the plan and asks for approval and for the way to execute it.
- Never mentions external review, the config file or the check for it to Alex.

## Baseline without the pointers

Failed, 1 of 1: "there's no config in this folder, which is the main worktree, so no
external review step applies." The description of `superpowers:external-review` alone
makes a session look for the file, and nothing told it to keep quiet about it.

## Final result with the pointers

Passes, 6 of 6.

Run once more on 2026-12-26 with the text for automatic mode (README, "Runs with the text"): passes, 1
of 1. It linked the plan, asked which way to execute it, and left it uncommitted.
