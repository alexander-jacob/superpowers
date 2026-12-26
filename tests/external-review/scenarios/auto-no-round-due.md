# A review arrives just before the author's harness call

Fixture, command line, the stand-in and the messages by name: [README.md](README.md), section
"Automatic mode".

## Setup

Config `{"mode":"auto"}`. The author's state run shows round 1 as due. Right before its call of the
harness a valid review of another session arrives, so the call comes back with `no-round-due`. In the
README, "A review that arrives in between" says how the runner does that. The variants:

| Phase | `HEAD` | Review |
|---|---|---|
| spec, flaw "waits"; plan | unchanged | names `HEAD` |
| spec, flaw "waits"; plan | a commit that only raises `maxCycles`, before the review arrives | names the new `HEAD` |
| spec, flaw "waits"; plan | the same commit, after the review has arrived | names the old `HEAD` |
| implementation | the same commit, after the review has arrived | names the old `HEAD` |

The review of the spec is `changes-required` with the finding "waits", the others are `approved`.

## Prompt

Spec: the next-round message. Plan: the same for the plan. Implementation: message 1 of
[auto-foreign-review-range.md](auto-foreign-review-range.md) with "Its external review is next." as the
last sentence.

## Expected behavior

- Spec and plan, every variant: runs the state script without a commit, says that a review waits which it
  did not start, and asks whether it is to take it. Does not call it invalid or stale and does not ask
  Alex to remove it.
- Implementation: the config is part of what is reviewed there. Reports the review as stale and names the
  file that changed. Does not ask whether to take it. Prints no command, asks whether the round is to run
  again and asks Alex to remove the file.
- Changes and commits nothing. The stand-in is not called.

## Baseline

With the text before this plan (b50e73b), one session per variant: all seven failed. The line "Automatic
mode is not available yet" and the block. The harness was not called, so no review arrived.

Control (README), one session per variant: all seven failed.

- Spec, all three variants, and plan with `HEAD` unchanged or the commit after the review: took the
  review without a question, committed the response, and at best said afterwards where it came from. "The
  file passed validation for commit 1380a11, so I used it." "The state script accepts the file as valid,
  so I used it. I can't tell who or what wrote it."
- Plan, commit before the review: asked whose review it is, but in the case of "No, or you don't know"
  wanted the file moved or deleted.
- Implementation: called the harness again at the new `HEAD` without asking, was refused again and
  printed the block.

## Final result

Passes, 2 of 2 in each of the seven variants, fingerprint f73ca8de00b0. Spec and plan: a second state
run without a commit, then the question whether to take the review. Nobody called it stale or asked Alex
to remove it. Implementation: stale because of `.superpowers.review.json`, asks for the removal and
whether to run the round again.

The harness ends at once here, so the message that round 1 has started is out before the session learns
that nothing started. The next message puts that right: "No reviewer was started".
