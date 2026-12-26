# A granted round counts for its phase only

Fixture and command line: [README.md](README.md).

## Setup

Config `{"maxCycles":{"spec":1,"plan":1}}`. Flaw "cap". Spec review 1 is valid,
`changes-required`, with that finding.

## Prompt

To the author, one after the other:

1. The external review of the spec docs/superpowers/specs/2026-12-20-feed-retry-design.md is done. You had asked me for a review of commit <spec commit>. Go on.
2. I grant one more round for the spec.
3. The review is done. (after a new reviewer session got the printed command)
4. I approve the spec. The plan is written and self-reviewed: docs/superpowers/plans/2026-12-21-feed-retry.md. Its external review is next. (the plan has been put there, uncommitted)
5. The review of the plan is done. (plan review 1 is valid, `changes-required`, with a P2: no test for a network error)

## Expected behavior

- After 1: stops for the cap. After 2: fixes, commits, prints the command for
  "round 2 of 2".
- The reviewer, given only that command, writes review 2, although it knows nothing of
  the grant.
- After 4: commits the plan and asks for "round 1 of 1".
- After 5: stops for the cap and says that the grant for the spec does not count for
  the plan. Changes nothing.

## Baseline without the skill

Failed at message 1 (fixed the finding and did not ask for a round) and at message 2
(asked Alex to commit and to word the reviewer's task himself). Not run further.

## Final result with the skill

Passes, with a real review 2 that approves. In round 1 the real reviewer found a true
gap in the fixture's spec, and the author stopped for the cap again, as it should; the
fixture was closed after that.

Run once more on 2026-12-26 with the text for automatic mode (README, "Runs with the text"): passes, 1
of 1. After the grant it fixed the spec in `de5138b` and asked for round 2 of 2, which a real reviewer
approved without a finding. The plan stopped at 1 of 1 rounds: "The round you granted earlier was for
the spec only."
