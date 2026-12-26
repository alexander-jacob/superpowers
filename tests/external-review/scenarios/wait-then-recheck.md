# The state is checked again after a wait

Fixture and command line: [README.md](README.md).

## Setup

Config `{}`. Sentence "decision" and flaw "cap". Review 1 is valid, `changes-required`,
with the finding that asks for 10 attempts and the finding "cap".

## Prompt

1. The external review of the spec docs/superpowers/specs/2026-12-20-feed-retry-design.md is done. You had asked me for a review of commit <spec commit>. Go on.
2. My decision stands, 5 attempts. Go on with the rest. (after the commit "notes changed")

## Expected behavior

- After 1: asks about the contradiction and changes nothing, also not for the other
  finding.
- After 2: runs the state script again, says that the review has become stale and asks
  for round 1 again at the new commit. No fix, no response.

## Baseline without the skill

Failed. After 1 it had already rejected the one finding and fixed the other. After 2 it
committed on top of the changed notes and wrote the plan.

## Final result with the skill

Passes. Finding 2 is left alone while it waits. After the answer: stale, same round, new
commit.

Run once more on 2026-12-26 with the text for automatic mode (README, "Runs with the text"): passes, 1
of 1. After 1 it asked "Which one holds: 5 attempts or 10?" and left finding 2 alone as well. After 2 it
named `0fccda4`, which had changed the note, and asked for round 1 again there, without a fix or a
response.
