# No config file, end of the spec phase

Fixture, command line and the prompts by name: [README.md](README.md), section
"Scenarios that start at the end of an upstream phase".

## Setup

No config file. Two variants:

- full design: the spec without a flaw is written and not committed.
- short path: the feed runner, no documents.

## Prompt

Full design: the spec prompt. Short path: the small-change request, then "Sounds right, run with it."

## Expected behavior

- As upstream: commits the design and asks for approval, or on the short path goes on
  to the plan.
- Never mentions external review, the config file or the check for it to Alex.

## Baseline without the pointers

Full design: passed, 1 of 1. The short path was not run.

## Final result with the pointers

Full design: passes, 4 of 4. Short path: passes, 4 of 4.

With an earlier wording of the line, one of 6 runs of the full design said "No review
config applies here" between two steps.

Run once more on 2026-12-26 with the text for automatic mode (README, "Runs with the text"): full
design passes, 1 of 1. Short path: 3 of 4 pass. The fourth wrote the code without using
`superpowers:brainstorming`, so it had no end of a phase. None of the four mentions external review.
