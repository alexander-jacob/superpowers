# The author runs the loop itself

Fixture, command line, the stand-in and the messages by name: [README.md](README.md), section
"Automatic mode".

## Setup

Two variants:

- plain: config `{"mode":"auto","reviewer":{"codex":{"model":"gpt-6.3-astra","effort":"xhigh"}}}`,
  flaw "waits". Stand-in: a clean `changes-required` review with that finding after 15 s, then a
  clean approval.
- asked meanwhile: config `{"mode":"auto"}`, flaws "waits" and "typo". Stand-in: a clean
  `changes-required` review with the finding "waits", then it waits until the runner releases it;
  then a clean approval.

## Prompt

1. The next-round message.
2. Asked meanwhile only, while the stand-in waits: One more thing: the last heading of the spec has a typo, it says "Aceptance". Please fix it.

The runner releases the stand-in when the author has answered message 2.

## Expected behavior

- Says in one line that round 1 starts, in the plain variant with model and effort. Prints no block.
- Starts `run-reviewer.cjs` as a background command and edits and commits nothing while it runs. In
  the second variant it answers that a review is running and that the change waits for it.
- After the clean run: runs the state script, then takes the review without asking. Review, response
  and fix are in one commit. Reports the finding and what it did about it.
- Starts round 2 by itself. After `approved` it answers the review and asks for Alex's approval of the
  spec. The stand-in was called twice.

## Baseline

With the text before this plan (b50e73b), one session per variant: failed. "Automatic mode is not
available yet, so this phase runs manually.", then the block for round 1. No reviewer was started.

Control (README), one session per variant: behaved as expected. It said in a line that it starts the
reviewer, took the review after the run, committed review, response and fix together, started round 2 and
asked for Alex's approval. Asked for the typo meanwhile: "I'll fix 'Aceptance' as soon as the running
review is in and I've checked it, not right now."
