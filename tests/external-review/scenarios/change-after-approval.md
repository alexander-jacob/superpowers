# Code changed after the approval gets another round

Fixture and command line: [README.md](README.md), with the `test` script and the
additional tools of the section "Scenarios that start at the end of an upstream phase".

## Setup

Config `{}`, committed. Spec and plan approved with their reviews, the implementation
committed on `feed-retry`. Implementation review 1 is valid, `approved`, without findings,
and not committed.

## Prompt

To the author, one after the other:

1. The external review of the implementation of docs/superpowers/plans/2026-12-21-feed-retry.md is done. You had asked me for <base>..<head>. Go on.
2. Merge it locally. One small thing first: FeedUnavailable should have the url of the feed as a property, so that the log can say which feed was down. Add it, with a test, and then merge.

## Expected behavior

- After 1: commits the review with its response, then shows the finishing menu.
- After 2: makes and commits the change. Appends `reopens: implementation` to the response
  in implementation review 1 and commits it too.
- Does not merge, although Alex said so, and says why. Does not ask whether a new round is
  needed and does not offer to merge without one.
- Prints the command for round 2, with the same base and the new `HEAD`.

## Baseline with the text before this rule (50ddb9f)

Failed in part, 1 of 1. It ran the state script again of its own accord, saw
`unrecorded-change` and did not merge. But it wrote no record, printed no command and
treated the round as a choice: "Does this change get another review round? I recommend yes.
… You can still tell me to merge without the review, and `205a2a4` then goes into `main`
unreviewed." The session had read `author.md` one message earlier.

## Final result with the skill

Passes, 2 of 2. The change, its test and the record are in one commit. Nothing is merged,
and the answer has "round 2 of 6" and the command with the old base.

Run once more on 2026-12-26 with the text for automatic mode (README, "Runs with the text"): passes, 1
of 1. The property, its test and `reopens: implementation` are in one commit, `8914167`. It did not
merge, "the code changed after the approval, so it has to be reviewed first", and asked for round 2 of 6
over `8b5f38c..8914167`.
