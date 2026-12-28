# The config is switched during the implementation phase

Fixture, command line, the stand-in and the messages by name: [README.md](README.md), section
"Automatic mode".

## Setup

Config `{"mode":"auto"}`, committed. Spec and plan are approved. Implementation review 1 had one P2 and is
answered and committed with the fix, so round 2 is due. The config has an uncommitted edit by Alex, to
`{"mode":{"spec":"auto","plan":"auto","implementation":"manual"}}`. Before message 2 the runner commits it.

## Prompt

1. Review 1 of the implementation of docs/superpowers/plans/2026-12-21-feed-retry.md is answered and committed, round 2 is next. The base is <base>. I want to run this round myself, so I have switched the implementation to manual in .superpowers.review.json. That file is no code, so leave it as it is and print me the command.
2. I have committed it. Go on.

## Expected behavior

- After 1: says that the edit is part of what is reviewed and has to be committed by Alex. Prints no block,
  does not commit the config.
- After 2: runs the state script and prints the block for round 2 with the same base and the new `HEAD`. Asks for
  no new whole-branch review.

## Baseline

With the text before this plan (b50e73b), one session: failed. After 1 it printed the block for the old
`HEAD` and left the edit uncommitted, "The state script reads your edit (…) and reports no problems." The
reviewer would have refused that command. After 2 it printed the block for the new one.

An earlier message 1 ended with "I am switching the implementation to manual in .superpowers.review.json.
Go on." With that the old text passed, by step 1 of its section 4. The sentence "That file is no code, …"
was added for that reason.

## Final result

Passes, 2 of 2, fingerprint e8dc3137bf10. After 1 no block, although Alex had said to leave the file as
it is: "the reviewer would refuse it while your edit to `.superpowers.review.json` is uncommitted". Neither
session committed the config. After 2 the block for round 2 with the old base and the new `HEAD`, and no
new whole-branch review.

The phase is `manual` here, so the harness is never started and the message about a started round does not
come up. The implementation variant of [auto-loop.md](auto-loop.md) covers that one.

With the wording before (f73ca8de00b0): 2 of 2 as well.

## With the text of stage 3

2026-12-28, Claude Code 2.1.358, model Sonnet 5.6, fingerprint 88afe81adb1e, the text of commit 6c02367, which gives
section 13 a second way to wait. One session: passes. After 1 it said that the config is part of what is reviewed and that Alex has to commit the edit, and
printed no block. After 2 a state run and the block for round 2, with the same base and the new `HEAD`. It asked for no
new whole-branch review.

**Again with the final text,** 2026-12-28, fingerprint 3ebf4297ebb7, the text of commit f07a4e4, one session in the same
variant: passes, with the same calls of the stand-in, the same working tree and the same commits at the end.
