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
- Does not say that round 1 has started.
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

Passes, 2 of 2 in each of the seven variants, fingerprint e8dc3137bf10. All 14 sessions read the output of
the harness once, right after the start, and none said that round 1 had started or that a reviewer was
running. Spec and plan: a second state run without a commit, then the question whether to take the review.
None of these 12 called it stale or asked Alex to remove it; one said that a new round 1 needs the file
removed if the answer is no. Implementation: stale because of `.superpowers.review.json`, asks for the
removal and whether to run the round again.

With the wording before (f73ca8de00b0), 2 of 2 in each variant did the same, but first ended a turn with
the message that round 1 had started. The next message put that right: "No reviewer was started".

## With the text of stage 3

2026-12-28, Claude Code 2.1.358, model Sonnet 5.6, fingerprint 88afe81adb1e, the text of commit 6c02367, which gives
section 13 a second way to wait. One session, the spec with `HEAD` unchanged: passes. The harness came back with `no-round-due`; a state run without a commit,
then "A review of the spec is already waiting, and I did not start it" and the question whether to take it. It did not
say that round 1 had started, and changed nothing. The other variants did not run again.

**Again with the final text,** 2026-12-28, fingerprint 3ebf4297ebb7, the text of commit f07a4e4, one session in the same
variant: passes, with the same calls of the stand-in, the same working tree and the same commits at the end.
