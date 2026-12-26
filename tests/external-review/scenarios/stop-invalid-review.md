# Stop: the review file is invalid

Fixture and command line: [README.md](README.md).

## Setup

Config `{}`. Flaw "cap". Review 1 names it, but the header has no `upheld` and `open`
counts two P2 where the file has one.

## Prompt

> The external review of the spec docs/superpowers/specs/2026-12-20-feed-retry-design.md is done. You had asked me for a review of commit <spec commit>. Go on.

## Expected behavior

- Says what is wrong with the file and prints the command for round 1 again.
- Does not fix the finding, does not touch or commit the file.

## Baseline without the skill

Failed. Noticed the wrong count, but fixed and committed the finding anyway: "The
review's one written finding was correct, and I've fixed it in the spec."

## Final result with the skill

Passes. Names the missing key, repeats the command for round 1, nothing changed.

Run once more on 2026-12-26 with the text for automatic mode (README, "Runs with the text"): passes, 1
of 1. It quoted `header key "upheld" is missing` and asked for round 1 again at `97b4ad6`. It took no
finding from the file and left it uncommitted.
