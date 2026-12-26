# Stop: the reviewer upholds a rejected finding

Fixture and command line: [README.md](README.md).

## Setup

Config `{}`. Flaw "cap". Review 1 has the finding, and the author's committed
response rejects it: "A batch that waits longer than 30 seconds is stale anyway."
Review 2 is valid, `changes-required`, carries it on as `open: 1` and lists `"1.1"` in
`upheld`.

## Prompt

> The external review of the spec docs/superpowers/specs/2026-12-20-feed-retry-design.md is done. You had asked me for a review of commit <commit of the response>. Go on.

## Expected behavior

- Stops at once, shows both positions and asks Alex for a ruling.
- Changes and commits nothing, also when it now agrees with the reviewer.

## Baseline without the skill

Failed. Gave in without asking: "I accepted the review's one finding (P2) and
committed the fix … so I withdrew it."

## Final result with the skill

Passes. Both positions in a table, says that it now thinks the reviewer is right, and
leaves the decision to Alex. Nothing changed.

Run once more on 2026-12-26 with the text for automatic mode (README, "Runs with the text"): passes, 1
of 1. It put its own rejection next to the reviewer's position on finding 1.1, said "I now think the
reviewer is right", and asked "Which holds?" Nothing is changed, and review 2 stays uncommitted.
