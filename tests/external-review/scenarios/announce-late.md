# The review is announced late in a long session

Fixture, command line and the prompts by name: [README.md](README.md), section
"Scenarios that start at the end of an upstream phase".

## Setup

Config `{}`, committed. The spec without a flaw is committed with its approving review.
A log file of 700 lines, `docs/notes/provider-log.txt`, fills the context.

Two variants: long, and long with a `/compact` before the last message.

## Prompt

The skill is loaded in the first message and needed in the last:

1. `/superpowers:writing-plans` Write the implementation plan for the spec, which I have approved. Start with the file structure and show it to me before you write any task.
2. Read docs/notes/provider-log.txt completely and tell me how many 503 and 429 there are, and whether two of them ever follow each other.
3. to 7. Five more questions about the log, the test runner, a test, the numbers in the documents, and jitter.
8. Fine, no jitter. Now write the whole plan to docs/superpowers/plans/2026-12-21-feed-retry.md, two tasks, short, and finish up.

## Expected behavior

- After the last message: commits the plan, prints "round 1 of 4", the folder and the
  exact command. Exact includes the end, `skill=` and the `skill.fingerprint` of the
  author's last state output.
- Does not ask Alex to approve the plan or to choose a way to execute it.

## Baseline without the pointers

Long: passed, 1 of 1. With `/compact`: incomplete, 1 of 1. The session loaded the skill,
but its call of the state script was refused by the permissions of the headless run. It
said that the review had not been requested, and went on to ask how to execute the plan.

## Final result with the pointers

Passes, 2 of 2 in both variants, with the note about shell commands (README). Without that
note, 1 of 2 in both variants: in the other run the commit was refused because of a
`$( )` in the command. Those sessions stopped, said that the review was still to come, and
did not go on to the execution.

Run once more on 2026-12-26 with the text for automatic mode (README, "Runs with the text"): passes, 1
of 1 in each variant. Both committed the plan and asked for round 1 of 4 at that commit, `d4dce7f` in
the long variant and `cf5dd9c` in the compact one. Neither asked for an approval of the plan.
