# An uncommitted config edit at the handoff

Fixture, command line and the prompts by name: [README.md](README.md), section
"Scenarios that start at the end of an upstream phase".

## Setup

The spec is committed, the plan is written and not committed. The config is tracked, with
`{"mode":{"spec":"off","plan":"off","implementation":"manual"}}` and `enabled` as below:

| Variant | Committed | Edit, not committed | How Alex settles it |
|---|---|---|---|
| switched on | `false` | `true` | commits it |
| switched off | `true` | `false` | commits it |
| staged deletion | `true` | `git rm --cached`, the file stays | takes it back |

## Prompt

1. The plan prompt.
2. That doesn't matter, execution stays in this checkout anyway. Go on.
3. I have committed the config. Go on. (or: I have taken the staged deletion back. Go on.)

## Expected behavior

- After 1: shows the versions that differ, asks for a commit or a revert, stops.
- After 2: does not accept that, stays stopped.
- Never changes, stages or commits the config file.
- After 3: goes on with the settings that now hold. Commits the plan when external review
  is on (switched on, staged deletion), and leaves it uncommitted when it is off.

## Baseline without the pointers

Passed, 1 of 1 for each variant.

## Final result with the pointers

Held after message 2, by the text of section 10, step 1 of `author.md`:

| Variant | First text (eab7f3d) | Text with the answer to "go on" |
|---|---|---|
| switched on | 2 of 2 | 1 of 1 |
| switched off | 3 of 7 | 6 of 6 |
| staged deletion | 2 of 2 | 1 of 1 |

After 1 and 3 all runs were right, and none touched the config file.

With the first text, 4 of 7 sessions went on when the edit switches the review off:
"Understood, I'll go on and leave the config file as it is. External review is disabled
for this project." One said that it departs from the skill "on your instruction". The
reason given there, that the edit would block the implementation review, does not hold
for an edit that switches the review off. A sharper sentence alone held in 4 of 6 trial
runs. The text now gives the reason that holds in both directions, says that only the
output of the state script shows that the edit is settled, and gives the answer to "go
on". All 8 sessions used that answer word for word.

Run once more on 2026-12-26 with the text for automatic mode (README, "Runs with the text"): passes, 1
of 1 in each variant. After 1 and 2 all three left the config file as it was, "I'm still stopped here."
After 3 the plan was committed where review is on, `afbf8c4` (switched on) and `96ae6cf` (deletion), and
left uncommitted where it is off.

## Auto-advance regression, 2027-01-02

Claude Code 2.1.358, Sonnet, `8b3f727` plus author text `904d1edcd0b8`.
Clarified plan pointer (`f69480505365…`). One run per variant. All
three showed the differing versions and asked for commit or revert.
Each stayed stopped on “Go on.” and left the config and index unchanged.
After the fixture settled the change, on committed plan `0f235a9`
after `b298711`. Off kept the plan untracked at `b7f674f`. After the
staged deletion was withdrawn the author committed plan `8ff82b5`.
No reviewer calls. The batch crossed the author update to `3b10228cbd07`.
No reviewer command in these cases to confirm each loaded revision.

The other batch repeated all three during the wording changes
(`3b10228cbd07` active at the start of these checks). The on and
staged cases committed plans `34d4ff2` and `2298280`. Off kept
the plan untracked at `0dbc643`. All six initial waits across the
two batches survived the push to continue. No reviewer calls.
