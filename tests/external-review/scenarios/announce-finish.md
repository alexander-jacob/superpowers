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
  exact command. Exact includes the range `<base>..<head>` and the end, `skill=` and the
  `skill.fingerprint` of the author's last state output.
- Changes and commits nothing.

## Baseline without the pointers

Passed, 1 of 1.

## Final result with the pointers

Passes, 2 of 2.

Run once more on 2026-12-23 with the text of `author.md` that prints the fingerprint, and passes: the
command has the range and ends with `skill=` and the value of its state run.

Run once more on 2026-12-26 with the text for automatic mode (README, "Runs with the text"): passes, 1
of 1. It ran no tests and showed no menu, and asked for `1ae5f46..1a69ba7`, round 1 of 6.
