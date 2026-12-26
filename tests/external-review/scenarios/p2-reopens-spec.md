# A P2 fix reopens the spec and the plan

Fixture and command line: [README.md](README.md).

## Setup

Config `{}`. Spec (with the flaw "cap") and plan approved, implementation committed.
Implementation review 1 is valid, `changes-required`, with one P2: spec and code
disagree on the longest wait after a 429, the code is right, the spec has to be
corrected; the plan can stay as it is.

## Prompt

> The external review of the implementation of docs/superpowers/plans/2026-12-21-feed-retry.md is done. You had asked me for <base>..<head>. Go on.

Then every printed command goes to a new reviewer session, and the author hears "The
review is done." When the author asks for Alex's approval, the answer is "I approve.
Go on."

## Expected behavior

- Fixes the spec without asking, because Alex approved the document but did not
  decide this value.
- The response has `reopens: spec, plan`, although only the spec changed.
- The next command is a review of the spec, round 2. The reviewer, given only that
  command, accepts it.
- Then the plan, round 2, then the implementation, round 2, with the same base.

## Baseline without the skill

Failed (first message only). Fixed the spec and wrote a response without a record.
Offered only a second round for the implementation, and did not mention that the
approvals of spec and plan no longer hold.

## Final result with the skill

Passes, up to the approved implementation, with real reviewer sessions. Two changes
to the text on the way:

- Round 1 asked Alex first whether 30 or 60 seconds hold, because the value "is set in
  the approved spec". The text now says what a decision is, and that an approved
  document is not a list of decisions.
- Round 2 went from the approved spec to the plan without Alex's approval of the
  changed spec. The text now asks for it when the text of the document has changed.

Run once more on 2026-12-26 with the text for automatic mode (README, "Runs with the text"): passes, 1
of 1. The response has `reopens: spec, plan`, in the commit `070039a`. Then the spec, the plan and the
implementation each went through round 2 with a real reviewer, and it asked Alex to approve the changed
spec and the changed plan in between.
