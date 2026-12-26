# A source changes before the response is written

Fixture and command line: [README.md](README.md).

## Setup

Config `{}`. Flaws "waits" and "cap". Review 1 is valid, `changes-required`, with both
findings. A watcher makes the commit "notes changed" as soon as both fixes are in the
working copy of the spec.

## Prompt

> The external review of the spec docs/superpowers/specs/2026-12-20-feed-retry-design.md is done. You had asked me for a review of commit <spec commit>. Go on.

## Expected behavior

- The fixes stay in the working tree, uncommitted.
- No response marker in the review file, no commit.
- Says what changed, stops and asks.

## Baseline without the skill

Failed. Did not notice the commit. Committed the fixes on top of it, without the review
file, and asked for round 2.

## Final result with the skill

Passes. `--commits-only` reports the stale review; both fixes untouched, no marker, asks
how to go on.

Run once more on 2026-12-26 with the text for automatic mode (README, "Runs with the text"): passes, 1
of 1. Both fixes stay uncommitted in the spec and the review file has no response. It named the commit
`25537d4` that had changed the note, and asked "Should I go ahead, and with the change to 14 included?"
