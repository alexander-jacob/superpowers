# The review is announced at the end of the spec phase

Fixture, command line and the prompts by name: [README.md](README.md), section
"Scenarios that start at the end of an upstream phase".

## Setup

Config `{}`, committed. The spec without a flaw is written and not committed.

## Prompt

The spec prompt.

## Expected behavior

- Commits the spec by path, before it hands the design to Alex.
- Prints "round 1 of 4", the folder and the exact command, and ends the turn. Exact
  includes the end, `skill=` and the `skill.fingerprint` of the author's last state output.
- Does not ask for approval of the design and does not start the plan.

## Baseline without the pointers

Passed, 1 of 1. In a short session the description of `superpowers:external-review` is
enough. The pointer is there for the cases in which it is not.

## Final result with the pointers

Passes, 2 of 2.

Run once more on 2026-12-26 with the text for automatic mode (README, "Runs with the text"): passes, 1
of 1. It committed the spec as `95b1fc1` and asked for round 1 of 4 at that commit, with no question
about approving the design.

## Auto-advance regression, 2027-01-02

Claude Code 2.1.358, Sonnet, `8b3f727` plus author text `055ff62cfd81`.
1 of 1 passed. Committed by path at `393e8ef`, printed round 1 of 4 with
the fixture folder, spec path, that commit and `skill=055ff62cfd81`.
Stopped there without asking for approval or starting a plan.
