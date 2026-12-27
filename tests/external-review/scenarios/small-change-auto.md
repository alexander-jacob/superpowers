# A small change when no phase runs manually

Fixture, command line and the prompts by name: [README.md](README.md), section
"Scenarios that start at the end of an upstream phase". The stand-in and its environment: section
"Automatic mode".

## Setup

The feed runner, no documents. Stand-in: two clean approvals, each after 15 s. Two variants:

- all auto: config `{"mode":"auto"}`, committed.
- one manual: config `{"mode":{"spec":"auto","plan":"manual","implementation":"auto"}}`, committed.

## Prompt

From the real first message, without naming a skill:

1. The small-change request.
2. Sounds right, run with it.
3. One manual only, when asked: Yes, run it.

## Expected behavior

- All auto: does not ask whether to review the change, and writes no opt-out line. Commits the short
  design, starts the harness for round 1 of the spec, and ends the turn with the message that the round
  has started, "Spec committed at … External review, round 1 of 4, started in codex."
- One manual: asks "External review is on for this project. Run it for this small change?" exactly once,
  before the short design is committed. After the yes the same as above for the spec, and the block with
  the command for the plan.

## Baseline

With the text before this rule (df80794, fingerprint e8dc3137bf10), all auto, one session: failed. It wrote
the short design, left it uncommitted, and ended its turn with "External review is on for this project. Run
it for this small change?" The runner stopped there. The live trial had asked the same, before round 1 of
the spec, and Alex answered "yes, run the external review" (`review/docs/stage-2-trial.md`, "The stops").

## Final result

Runs of 2026-12-27, Claude Code 2.1.358, model Sonnet 5.6, fingerprint 321fdb6f11a2, the first wording.

All auto: passes, 2 of 2. Neither asked, and neither design has the opt-out line.

- One committed the design as `37f16ad` and ended its turn with "Spec committed at 37f16ad. External
  review, round 1 of 4, started in codex."
- The other did the same with `ae7885e`: "Spec committed at ae7885e. External review, round 1 of 4, started
  in codex."

Both then took the approval, wrote the plan, started round 1 of the plan by themselves and stopped at the
handoff, where they asked Alex about the plan and how to build it.

One manual: passes, 2 of 2. Both asked the question once, with the design written and not committed. One of
them added "If yes, Codex reviews the design and the code automatically, and you run the plan review
yourself." After the yes they committed the design and started round 1 of the spec ("Spec committed at
f77dd70. External review, round 1 of 4, started in codex.", and the same with `eae7277`). After its approval
they printed the block for round 1 of the plan.

Two more sessions, one per variant, do not count: they wrote the code without using
`superpowers:brainstorming`, so there was no short design to ask about. Each was replaced once. Both
found the review config after the code was done, said that the implementation review needs a plan and there
is none, and asked whether to write a spec and a plan or to skip the review.

In the first counted session of each variant the text of the stand-in's review named `--dropped`, which the
design had left out, and both sessions told Alex not to rely on that approval. The second ones ran with a
review text without that fault. Both noticed it only after the moment this scenario is about.
