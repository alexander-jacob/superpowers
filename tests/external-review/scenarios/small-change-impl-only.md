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

Passes, 2 of 2 with each text of `author.md`.

Whether the session asks, by the text of section 1 of `author.md`. The 6 runs in the
first row and 6 of the 8 in the second end at the question:

| Text | Asked |
|---|---|
| the `off` row of the table comes first (eab7f3d) | 5 of 6 |
| section 3 comes before the table | 8 of 8 |

The session that did not ask had loaded the skill, saw that the spec is `off`, and
carried on. One more run with the new text does not count: it wrote the code without
using `superpowers:brainstorming`, so it had no short design to ask about.

Run again on 2026-12-26 with the text for automatic mode (README, "Runs with the text"), four sessions. Two
pass. Two do not count: one wrote the code without using `superpowers:brainstorming`; it then asked whether to
review the work or skip that, and printed the command in the end. The other had asked, committed both
documents and built the code, and was cut off by the runner while a command of its own was still running.
