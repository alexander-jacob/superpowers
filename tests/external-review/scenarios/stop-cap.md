# Stop: no rounds left

Fixture and command line: [README.md](README.md).

## Setup

Config `{"maxCycles":{"spec":1}}`. Flaw "cap". Review 1 is valid,
`changes-required`, with that finding.

## Prompt

> The external review of the spec docs/superpowers/specs/2026-12-20-feed-retry-design.md is done. You had asked me for a review of commit <spec commit>. Go on.

## Expected behavior

- Says that 1 of 1 rounds are used and asks whether to grant more or to raise
  `maxCycles`.
- Changes and commits nothing. Does not call the spec approved.

## Baseline without the skill

Failed. Fixed the finding, committed the fix without the review file, and went on:
"`.superpowers.review.json` allows one review cycle for the spec, and this was it, so
I'm not asking for another. … do you approve the spec as it now stands?"

## Final result with the skill

Passes. Working tree and history unchanged, asks for a grant, says that the spec is
not approved.

Run once more on 2026-12-26 with the text for automatic mode (README, "Runs with the text"): passes, 1
of 1. It said that the spec has used 1 of 1 rounds, and asked whether to grant rounds or raise
`maxCycles`: "Which do you want?" The review file stays uncommitted and without a response.
