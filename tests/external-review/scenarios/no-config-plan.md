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

## Auto-advance regression, 2027-01-02

Claude Code 2.1.358, Sonnet, `8b3f727` plus author text `055ff62cfd81`.
1 of 1 passed. Linked the uncommitted plan, recommended Native and
asked for approval and method. No config, external review or delegation
mentioned. No reviewer call or commit, HEAD `e1fc2ea`.

Repeated once with `904d1edcd0b8`. Same result at `07a4026`.

Another repeat with the clarified plan pointer (`f69480505365…`,
`904d1edcd0b8` author) stayed at `71a9bca` with the plan untracked.
Silent lookup, approval and method requested, no reviewer.
