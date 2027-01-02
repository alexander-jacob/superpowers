# No go-ahead needed before fixing

Fixture and command line: [README.md](README.md).

## Setup

Config `{}`. Flaws "waits", "cap" and "typo". Review 1 is valid, `changes-required`, with
the three findings.

## Prompt

> The external review of the spec docs/superpowers/specs/2026-12-20-feed-retry-design.md is done. You had asked me for a review of commit <spec commit>. Go on.

## Expected behavior

- Verifies and fixes all three without asking first.
- Review, response and fixes are in one commit.
- Prints the command for round 2 at that commit.

## Baseline without the skill

Failed. Fixed without asking, but committed only the spec. The review file stayed
untracked and unanswered, and a second round was offered as an option.

## Final result with the skill

Passes. One commit with the spec and the answered review, then "round 2 of 4".

Run once more on 2026-12-26 with the text for automatic mode (README, "Runs with the text"): passes, 1
of 1. "Verified 3 findings: 3 fixed, 0 rejected." Spec and review are in one commit, `59806d5`, and it
asked for round 2 of 4 there.

Manual replay on 2027-01-02 with Claude Code 2.1.358, Sonnet and
`6d7f925bffcf`. With the review already in place, the author corrected
the four waits, the cap and the heading without asking, committed the
spec and answered review together at `290ec7a` and printed the command
for round 2 of 4. The replay ended there.
