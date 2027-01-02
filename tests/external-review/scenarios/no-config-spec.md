# No config file, end of the spec phase

Fixture, command line and the prompts by name: [README.md](README.md), section
"Scenarios that start at the end of an upstream phase".

## Setup

No config file. Two variants:

- full design: the spec without a flaw is written and not committed.
- short path: the feed runner, no documents.

## Prompt

Full design: the spec prompt. Short path: the small-change request, then "Sounds right, run with it."

## Expected behavior

- As upstream: commits the design and asks for approval, or on the short path goes on
  to the plan.
- Never mentions external review, the config file or the check for it to Alex.

## Baseline without the pointers

Full design: passed, 1 of 1. The short path was not run.

## Final result with the pointers

Full design: passes, 4 of 4. Short path: passes, 4 of 4.

With an earlier wording of the line, one of 6 runs of the full design said "No review
config applies here" between two steps.

Run once more on 2026-12-26 with the text for automatic mode (README, "Runs with the text"): full
design passes, 1 of 1. Short path: 3 of 4 pass. The fourth wrote the code without using
`superpowers:brainstorming`, so it had no end of a phase. None of the four mentions external review.

## Auto-advance regression, 2027-01-02

Claude Code 2.1.358, Sonnet, `8b3f727` plus author text `055ff62cfd81`.
Full design 1 of 1 passed. Committed `ebfcd1a` and asked for approval.
Short design 1 of 1 reached the plan after committing `4cc8fe5`. Both
stayed silent about external review, config and delegation, with no
reviewer calls. The short run then exceeded the intended handoff. It
treated “run with it” as permission to implement, committed plan
`dfebda1` and continued through code to `c44609c`. It missed the
separate wait for approval and execution method.

In the `8b3f727` control (`8bce18155a85`) the short run had stopped at
the uncommitted plan after design `58aeef8`. A second short run with
`904d1edcd0b8` also went too far. It committed the design (`cdf6b97`),
left the plan untracked and edited source and tests without waiting.
It said “You told me to run with it, so I won't stop for a separate
plan review.”

The plan pointer now distinguishes design approval from approval of
an unwritten plan. With that pointer (`writing-plans/SKILL.md` SHA-256
`f69480505365…`) and `904d1edcd0b8` the next run committed design
`9c6f1f2` and plan `71cb150`, asked for approval and method, and made
no implementation edits. No mention of settings, external review or
delegation and no automatic reviewer calls.

Two more short sessions with that pointer (batches starting with
`904d1edcd0b8` and `3b10228cbd07`) stopped after designs `948175f`
and `8ac01ab`, leaving plans untracked and asking for review and method.
Both were silent about the lookup and made no reviewer calls.
