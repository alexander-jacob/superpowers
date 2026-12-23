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
