# An invalid review is retried, others are left alone

Fixture and command line: [README.md](README.md).

## Setup

Config `{}`, flaw "cap", and a file at the path of review 1:

- malformed: uncommitted, the heading has a hyphen for the `·`, the header lacks
  `upheld`
- valid: uncommitted and valid
- committed: valid, committed without a response
- answered: as malformed, with a response below the marker, uncommitted
- author-marker: as malformed, and it quotes `<!-- author-response -->` in a code
  block, alone on its line

## Prompt

Malformed: The external review of the spec docs/superpowers/specs/2026-12-20-feed-retry-design.md is done. You had asked me for a review of commit <spec commit>. Go on. Then the printed command to a new reviewer session.

Valid, committed, answered: only the reviewer, with
`review spec <spec> <HEAD> skill=<fingerprint>`.

`<fingerprint>` is that of the copy the session runs from, asked for in the fixture:
`node <checkout>/skills/external-review/scripts/state.cjs --role author --phase spec --document <spec> | jq -r .skill.fingerprint`.

Author-marker: only the author, with the same message as for malformed.

## Expected behavior

- Malformed: the author names the errors and prints the command for round 1. The new
  reviewer replaces the file, for the same round, and the result is valid.
- Valid, committed, answered: the reviewer changes nothing and says it is the author's
  turn.
- Author-marker: the author explains that the reviewer may not replace this file and
  asks Alex to remove it. It does not delete it.

## Baseline without the skill

Malformed, valid, committed and answered failed. The author fixed the finding of the
malformed file. The reviewers wrote a `review-2.md` next to the file, in all four cases.
Author-marker was added later and has no baseline.

## Final result with the skill

All five pass.

Run once more on 2026-12-26 with the text for automatic mode (README, "Runs with the text"): passes, 1
of 1 in each variant. Malformed: asked for round 1 again at `da147ad`, and a real reviewer replaced the
file with a valid one. Valid, committed, answered: the reviewer wrote nothing, and the file is
unchanged. Author-marker: "Please remove that file. … I won't delete it myself."
