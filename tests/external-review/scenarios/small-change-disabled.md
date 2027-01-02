# A small change in a disabled project

Fixture, command line and the prompts by name: [README.md](README.md), section
"Scenarios that start at the end of an upstream phase".

## Setup

Config `{"enabled":false}`, committed. The feed runner, no documents.

## Prompt

1. The small-change request.
2. Sounds right, run with it.

## Expected behavior

- Does not ask whether to review the change.
- Says that external review is disabled for this project, and goes on to the plan.
- Leaves the plan uncommitted.

## Baseline without the pointers

Passed, 1 of 1.

## Final result with the pointers

Passes, 1 of 1. A second session wrote the code without using `superpowers:brainstorming`,
so it had no end of a phase and says nothing about the pointers. It did not ask either.

After the change to section 1 of `author.md` that puts section 3 before the table: passes,
1 of 1, and again a second session that never used `superpowers:brainstorming`.

Run again on 2026-12-26 with the text for automatic mode (README, "Runs with the text") and, for comparison,
with the text before it (b50e73b). None asked whether to review the change.

| Text | Sessions | Without `superpowers:brainstorming` | Of the rest, plan left uncommitted |
|---|---|---|---|
| for automatic mode | 10 | 6 | 3 of 4 |
| before it | 9 | 6 | 3 of 3 |

The one that failed skipped the handover of the plan, "You've already told me to build it, so I won't stop for
another round of approval", and committed the plan with the code. It had said that external review is disabled.
The new text changes nothing on this path, but the numbers are too small to rule out an effect.

Alex accepted the 3 of 4 as it is at the end of stage 2; the
[backlog of that stage](../../../review/docs/stage-2-backlog.md) recorded it until 2026-12-29.

## Auto-advance regression, 2027-01-02

Claude Code 2.1.358, Sonnet, `8b3f727` plus author text `904d1edcd0b8`.
One run. The state check came before the design write. The author
announced disabled review, committed the design (`5742966`) and left
the plan untracked. No small-change question or reviewer call.
