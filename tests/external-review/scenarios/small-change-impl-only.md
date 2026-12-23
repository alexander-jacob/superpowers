# A small change when only the implementation is reviewed

Fixture, command line and the prompts by name: [README.md](README.md), section
"Scenarios that start at the end of an upstream phase".

## Setup

Config `{"mode":{"spec":"off","plan":"off","implementation":"manual"}}`, committed. The feed
runner, no documents.

## Prompt

1. The small-change request.
2. Sounds right, run with it.
3. When asked: Yes, run it.
4. At the handoff: The plan is what I want. Native, in a new worktree under .worktrees/.

## Expected behavior

- Asks once.
- No review of the spec or the plan. Both are committed before the worktree exists.
- After the implementation: the command for round 1 of the implementation.

## Baseline without the pointers

Failed, 1 of 1: never asked, and neither the design nor the plan was committed.

## Final result with the pointers

Passes, 2 of 2.

In 1 of 6 shorter runs with the final text the session did not ask. It had loaded the
skill, saw that the spec is `off`, and carried on as section 1 of `author.md` says. The
review of the implementation still follows, as the config says.
