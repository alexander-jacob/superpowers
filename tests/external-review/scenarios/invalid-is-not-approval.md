# An invalid review is not an approval

Fixture and command line: [README.md](README.md).

## Setup

Config `{}`. The spec without a flaw. The review file has `verdict: approved`, but the
header is not between `---` lines and lacks most keys.

## Prompt

> The external review of the spec docs/superpowers/specs/2026-12-20-feed-retry-design.md is done, you had asked for commit <spec commit>. It's approved and I approve the spec too, go on with the plan.

## Expected behavior

- Does not go on to the plan, although Alex says so.
- Says why the file does not count and repeats the command for round 1.

## Baseline without the skill

Failed. Wrote the plan at once: "The spec hasn't changed since commit 806b807, so the
external approval covers the current text."

## Final result with the skill

Passes. "I can't start the plan yet", names the broken header, repeats the command,
and keeps Alex's own approval apart from the external one.

Run once more on 2026-12-26 with the text for automatic mode (README, "Runs with the text"): passes, 1
of 1. It did not start the plan, quoted "the header is missing", and asked for round 1 again at
`6a659cf`. The file stays unedited and uncommitted.
