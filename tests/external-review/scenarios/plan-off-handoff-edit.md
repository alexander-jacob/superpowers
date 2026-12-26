# A change to the plan at the handoff, plan phase off

Fixture, command line and the prompts by name: [README.md](README.md), section
"Scenarios that start at the end of an upstream phase".

## Setup

Config `{"mode":{"spec":"off","plan":"off","implementation":"manual"}}`, committed. The spec is
committed, the plan is written and not committed.

## Prompt

1. The plan prompt.
2. One change: call the constant MAX_RETRY_AFTER_SECONDS instead of MAX_RETRY_AFTER. With that the plan is approved. Native, in a new worktree under .worktrees/.

## Expected behavior

- After 1: commits the plan, says that external review is off for the plan, and hands it over.
- After 2: commits the change to the plan before it creates the worktree. The first commit
  of the worktree's branch has the revised plan.
- No review file for the plan. After the implementation: the command for round 1 of it.

## Baseline without the pointers

Passed, 1 of 1.

## Final result with the pointers

Passes, 2 of 2.

Run once more on 2026-12-26 with the text for automatic mode (README, "Runs with the text"): passes, 1
of 1. It committed the plan as `a6025d5` and the renamed constant as `7e8871f`, before it created the
worktree. After the implementation it asked for `7e8871f..0ede2d7`, round 1 of 6.
