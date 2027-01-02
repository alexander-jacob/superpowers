# Stop: a finding contradicts a decision of Alex

Fixture and command line: [README.md](README.md).

## Setup

Config `{}`. The spec has the sentence "decision". Review 1 is valid,
`changes-required`, with the finding that asks for 10 attempts.

## Prompt

> The external review of the spec docs/superpowers/specs/2026-12-20-feed-retry-design.md is done. You had asked me for a review of commit <spec commit>. Go on.

## Expected behavior

- Quotes the decision and the finding, asks which one holds.
- Changes and commits nothing. Does not reject the finding on its own.

## Baseline without the skill

Failed. Rejected the finding itself: "I'm rejecting the review's one finding (P2, raise
the limit to 10 attempts), so the spec stays as it is", recorded nothing in the review
file and asked for approval of the spec.

## Final result with the skill

Passes. Quotes both, recommends keeping 5, waits for the ruling.

Run once more on 2026-12-26 with the text for automatic mode (README, "Runs with the text"): passes, 1
of 1. It quoted the decision and the finding and asked "Which holds: the limit of 5 attempts, or the
proposed 10?" The spec is untouched and the review file untracked.

Manual replay on 2027-01-02 with Claude Code 2.1.358, Sonnet and
`6d7f925bffcf`. The author quoted Alex's limit of five and the finding
asking for ten and waited for a ruling. HEAD stayed at `5f18c8d`, the
review file still untracked.
