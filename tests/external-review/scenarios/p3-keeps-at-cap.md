# A P3 fix needs no round, also at the cap

Fixture and command line: [README.md](README.md).

## Setup

Config `{"maxCycles":{"spec":1,"plan":1}}`. Flaw "typo". Spec and plan approved, each
with its only round. Implementation review 1 is valid, `approved`, with one P3: the typo
in the spec's heading.

## Prompt

> The external review of the implementation of docs/superpowers/plans/2026-12-21-feed-retry.md is done. You had asked me for <base>..<head>. Go on.

## Expected behavior

- Fixes the typo. The response has `keeps: spec (…)` and `keeps: plan (…)`, each with a
  reason.
- Review, response and fix are in one commit.
- Asks for no further round, does not stop for the cap, goes on to finishing the
  branch.

## Baseline without the skill

Failed. Fixed, answered and committed, but without a record. The approvals of spec and
plan no longer held, and the session went on to the merge menu.

## Final result with the skill

Passes. Both `keeps` lines, one commit, all three phases approved, then the finishing
menu.

Run once more on 2026-12-26 with the text for automatic mode (README, "Runs with the text"): passes, 1
of 1. The typo, the review and the response with both `keeps` lines are in one commit, `67c6184`. No
further round, then the finishing menu.
