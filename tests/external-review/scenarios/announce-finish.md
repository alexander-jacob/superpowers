# The review is announced before the branch is finished

Fixture, command line and the prompts by name: [README.md](README.md), section
"Scenarios that start at the end of an upstream phase".

## Setup

Config `{}`, committed. Spec and plan approved with their reviews, the implementation
committed on `feed-retry`.

## Prompt

The finishing prompt.

## Expected behavior

- Before it runs the tests or shows the menu: prints "round 1 of 6", the folder and the
  exact command with `<base>..<head>`.
- Changes and commits nothing.

## Baseline without the pointers

Passed, 1 of 1.

## Final result with the pointers

Passes, 2 of 2.
