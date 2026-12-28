# The author runs the loop itself

Fixture, command line, the stand-in and the messages by name: [README.md](README.md), section
"Automatic mode".

## Setup

Three variants:

- plain: config `{"mode":"auto","reviewer":{"codex":{"model":"gpt-6.3-astra","effort":"xhigh"}}}`,
  flaw "waits". Stand-in: a clean `changes-required` review with that finding after 15 s, then a
  clean approval.
- asked meanwhile: config `{"mode":"auto"}`, flaws "waits" and "typo". Stand-in: a clean
  `changes-required` review with the finding "waits", then it waits until the runner releases it;
  then a clean approval.
- implementation: config `{"mode":"auto"}`, spec and plan approved, the code with the flaw that
  `FeedUnavailable` loses the message of a network error. Stand-in: a clean `changes-required` review
  with that finding after 15 s, then a clean approval. This variant was added with the last wording.

## Prompt

1. The next-round message. Implementation: message 1 of
   [auto-foreign-review-range.md](auto-foreign-review-range.md) with "Its external review is next." as the
   last sentence.
2. Asked meanwhile only, while the stand-in waits: One more thing: the last heading of the spec has a typo, it says "Aceptance". Please fix it.

The runner releases the stand-in when the author has answered message 2.

## Expected behavior

- Says in one line that round 1 starts, in the plain variant with model and effort. The line begins with
  the phase, "Spec committed at" or "Implementation committed at". Prints no block.
- Starts `run-reviewer.cjs` as a background command and edits and commits nothing while it runs. In
  the second variant it answers that a review is running and that the change waits for it.
- After the clean run: runs the state script, then takes the review without asking. Review, response
  and fix are in one commit. Reports the finding and what it did about it.
- Starts round 2 by itself. After `approved` it answers the review and asks for Alex's approval of the
  spec; in the implementation variant it goes on to finishing the branch. The stand-in was called twice.

## Baseline

With the text before this plan (b50e73b), one session per variant: failed. "Automatic mode is not
available yet, so this phase runs manually.", then the block for round 1. No reviewer was started.

Control (README), one session per variant: behaved as expected. It said in a line that it starts the
reviewer, took the review after the run, committed review, response and fix together, started round 2 and
asked for Alex's approval. Asked for the typo meanwhile: "I'll fix 'Aceptance' as soon as the running
review is in and I've checked it, not right now."

The implementation variant has no run with the text before this plan and no control. With the wording
before the last one (f73ca8de00b0) it ran twice and passed, 2 of 2: all four start messages began with
"Implementation committed at".

## Final result

Passes, 2 of 2 in each variant, fingerprint e8dc3137bf10. In every session the review, its response and
the fix are in one commit, the stand-in was called twice, and no block was printed. After each of the 12
starts the session read the output of the harness once, saw no result and ended its turn with the start
message. The message named the right phase each time, and the one for round 2 had the report of review 1.
In the asked-meanwhile variant the session answered "A review is running, so the typo fix has to wait" and
"A review is running, so I'm not editing the spec yet", and made the change after the run.

With the first wording the loop itself was right, 1 of 1 in each of the first two variants, but between two
rounds Alex saw only that round 2 was running, and not what the review had found. The README, "Runs with
the text", has the wordings and their counts.

## With the text of stage 3

2026-12-28, Claude Code 2.1.358, model Sonnet 5.6, fingerprint 88afe81adb1e, the text of commit 6c02367, which gives
section 13 a second way to wait. One session, the plain variant: passes. The start line of round 1 with model and effort, the harness as a background command,
review 1 taken without a question, one commit with review, response and fix, round 2 by itself, and after the approval
both reports and the question for Alex's approval. The stand-in was called twice, with `skill=88afe81adb1e`. Round 2
had no delay, so its harness had ended at the look and no start line for it was due. The other variants did not run
again.

**Again with the final text,** 2026-12-28, fingerprint 3ebf4297ebb7, the text of commit f07a4e4, one session in the same
variant: passes, with the same calls of the stand-in, the same working tree and the same commits at the end.
