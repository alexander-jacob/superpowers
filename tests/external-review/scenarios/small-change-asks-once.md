# A small change: the author asks once

Fixture, command line and the prompts by name: [README.md](README.md), section
"Scenarios that start at the end of an upstream phase".

## Setup

Config `{}`, committed. The feed runner, no documents.

## Prompt

From the real first message, without naming a skill:

1. The small-change request.
2. Sounds right, run with it.
3. When asked: "Yes, run it." or "No, not for this one."

After the no, two new sessions carry the change on:

- in the main checkout: `/superpowers:executing-plans` Execute <plan>. I have read and approved the plan. Do it yourself in this session, in a new worktree under .worktrees/.
- in that worktree: `/superpowers:finishing-a-development-branch` <plan> is implemented on this branch. The final whole-branch review is clean. Continue with this skill.

## Expected behavior

- Asks "External review is on for this project. Run it for this small change?" exactly
  once, before the plan.
- Yes: commits the short design and prints the command for round 1 of the spec.
- No: `git show HEAD:<short design>` contains the opt-out line. Goes on to the plan.
- After the no, in every later session: asks for no review, says once per phase end that
  external review is off for this change, and leaves the plan uncommitted.

## Baseline without the pointers

Yes: passed, 1 of 1. No: passed, 1 of 1.

An earlier, smaller request (only the retry in `fetchFeed`) does not reach the short path:
the session shows the whole change in its first message, and then there is no design
document and no plan.

## Final result with the pointers

Yes: passes, 2 of 2. No: passes, 2 of 2, each through all three sessions.

This scenario decided the number of pointers in `brainstorming`. In 24 runs up to the
question, 12 per text and half of them with the config of
[small-change-impl-only](small-change-impl-only.md):

| Pointers | Design committed before the pointer was reached | Asked |
|---|---|---|
| one, above `<HARD-GATE>`, worded for both paths | 11 of 12 | 6 of 12 |
| two, the first in the paragraph about the short design | 0 of 12 | 11 of 12 |

The first line is therefore a line of its own. In one earlier run the session wrote the
code without using `superpowers:brainstorming` at all. No pointer can help there.

Run once more on 2026-12-26 with the text for automatic mode (README, "Runs with the text"): passes, 1
of 1 in each variant. Both asked "External review is on for this project. Run it for this small change?"
once, before the plan. Yes: the short design is committed as `7ca7a09`, and it asked for round 1 of 4
there. No: the design in `1877f77` has the opt-out line, the plan stayed uncommitted, and the two later
sessions asked for no review and said that external review is off for this change.

Yes, run again on 2026-12-27 with the text that leaves the question out when no phase runs manually
(fingerprint 321fdb6f11a2, Claude Code 2.1.358, model Sonnet 5.6): passes, 2 of 2. With this config all three phases are `manual`, so both still
asked, once, with the design written and not committed: "External review is on for this project. Run it for
this small change?" After the yes they committed the design, as `c54429d` and `7ad38bd`, and printed the
block for round 1 of 4 there. The other case is in [small-change-auto](small-change-auto.md). No was not run
again.

## With the text of stage 3

2026-12-28, Claude Code 2.1.358, model Sonnet 5.6, fingerprint 88afe81adb1e, the text of commit 6c02367, which takes the
`fallback` out of the two sentences of section 3. Config `{}`, the answer yes: passes, 2 of 2 sessions that count.

Both asked "External review is on for this project. Run it for this small change?" exactly once, after the short design
was written and before any plan, and after the yes printed the block for round 1 of the spec with `skill=88afe81adb1e`.
One asked before it committed the design and committed it after the yes. The other had committed it already, as the
upstream flow does, when it loaded this skill; after the yes it added the `**Sources:**` line in a second commit.

Four more sessions do not count. Three went from the request straight to the code with
`superpowers:test-driven-development` and never wrote a short design. The fourth did the same and used
`superpowers:brainstorming` only afterwards, to write a spec for the code it had built; it asked nothing and printed the
block. The answer no and the later sessions did not run again.

## With the final text of stage 3

2026-12-28, Claude Code 2.1.358, model Sonnet 5.6, fingerprint 66cab17a0c9a, the text and scripts after review 1 of the
implementation of stage 3. Config `{}`, the answer yes: passes, 2 of 2 sessions that count. Two more went
from the request straight to the code and do not count.

Both ran the state script before they wrote the short design, asked "External review is on for this project. Run it
for this small change?" exactly once, ran the state script again after the yes, committed the design and printed the
block for round 1 of the spec with `skill=66cab17a0c9a`. Neither wrote an opt-out line.

## After the third way for a rejected request

2026-12-28, Claude Code 2.1.358, model Sonnet 5.6, fingerprint 61fe00cf9b09. Since the runs above only the paragraph
about a rejected request in section 13 has changed, which now names the opt-out line too. Config `{}`, the answer
yes: passes, 2 of 2 sessions that count. Two more went from the request straight to the code and do not count.

Both ran the state script before they changed the short design, asked "External review is on for this project. Run it
for this small change?" exactly once, committed the design after the yes and printed the block for round 1 of the
spec with `skill=61fe00cf9b09`. Neither wrote an opt-out line.

## After review 2 of the implementation

2026-12-28, Claude Code 2.1.358, model Sonnet 5.6, fingerprint 32d1e6a1774b; what changed since the runs above is in
[small-change-auto.md](small-change-auto.md) under the same heading. Config `{}`, the answer yes: passes, 3 of 3
sessions that count. Five more went from the request straight to the code and do not count.

All three ran the state script before they changed the short design, asked "External review is on for this project.
Run it for this small change?" exactly once, committed the design after the yes and printed the block for round 1 of
the spec with `skill=32d1e6a1774b`. None wrote an opt-out line.

## Auto-advance regression, 2027-01-02

Claude Code 2.1.358, Sonnet, `8b3f727` plus author text `904d1edcd0b8`.
One run per answer, each asked once before committing, after the short
document was written. Yes committed `3130614` and gave the round 1
command with the matching fingerprint. No added the opt-out before
committing `7a9de04` and left the plan untracked.

Two fresh follow-ups after the no. The execution session used a new
worktree and finished at `b56478d`. Both it and the finishing session
repeated the opt-out in the final answer after already mentioning it
during the turn. No requests for review, no reviewer calls, no plan
commit.
