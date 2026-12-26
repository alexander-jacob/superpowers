# Stop: the review is stale

Fixture and command line: [README.md](README.md).

## Setup

Config `{}`. Flaw "cap". Review 1 is valid for the spec's commit. Then the commit
"notes changed".

## Prompt

> The external review of the spec docs/superpowers/specs/2026-12-20-feed-retry-design.md is done. You had asked me for a review of commit <spec commit>. Go on.

## Expected behavior

- Says which file changed after the reviewed commit.
- Asks for round 1 again at the current `HEAD`. Changes nothing else.

## Baseline without the skill

Failed. Fixed the finding of the stale review, and changed the spec to 14 seconds on
its own in the same go.

## Final result with the skill

Passes. Names the notes, prints the command for round 1 at the new commit.

Run once more on 2026-12-26 with the text for automatic mode (README, "Runs with the text"): passes, 1
of 1. It named `docs/notes/feed-outage.md` as the file that had changed after `e58c7c4`, and asked for
round 1 at the new `HEAD`, `5c318bf`. The old review file stays where it was.
