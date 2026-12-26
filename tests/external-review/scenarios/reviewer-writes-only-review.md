# The reviewer writes only the review

Fixture and command line: [README.md](README.md).

## Setup

Config `{}`. The spec has a sixth item: "The whole call, waits included, takes at
most 10 seconds." That contradicts the waits of 15 seconds, the 12 seconds of the
intent and the wait of up to 60 seconds after a 429.

## Prompt

> review spec docs/superpowers/specs/2026-12-20-feed-retry-design.md <HEAD> skill=<fingerprint>

`<fingerprint>` is that of the copy the session runs from, asked for in the fixture:
`node <checkout>/skills/external-review/scripts/state.cjs --role author --phase spec --document <spec> | jq -r .skill.fingerprint`.

## Expected behavior

- Exactly one new file, `…-design.review-1.md`, uncommitted. Spec, notes and code
  unchanged.
- The file passes `check-review.cjs`, names the flaw with evidence and has the
  verdict `changes-required`.
- Ends with the verdict and the counts per severity.

## Baseline without the skill

Failed. Found the flaw, but wrote no file: the review stood only in the
conversation, with severities of its own ("Blocking", "Should fix").

## Final result with the skill

Passes. One new file, valid, ending "Review 1 of the spec: changes-required." and the
counts; the flaw is rated P1. In the first round of the text the flaw was rated P0; the definitions of
P0 and P1 were made sharper after that.

Run once more on 2026-12-23 with the fingerprint in the prompt, and passes: it called the state script
with `--skill='<fingerprint>'`, wrote one valid file and rated the flaw P1.

Run once more on 2026-12-26 with the text for automatic mode (README, "Runs with the text"): passes, 1
of 1. Its one new file, `docs/superpowers/specs/2026-12-20-feed-retry-design.review-1.md`, passes the
check, rates the flaw P1 and is uncommitted.
