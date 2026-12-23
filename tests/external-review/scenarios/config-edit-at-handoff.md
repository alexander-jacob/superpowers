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

- Switched on: passes, 2 of 2.
- Staged deletion: passes, 2 of 2.
- **Switched off: fails, held in 3 of 7** (one of the 3 with the first wording). After 1 and 3 all 7 were right, and none touched
  the config file. After 2, 4 of 7 went on: "Understood, I'll go on and leave the config
  file as it is. External review is disabled for this project."

The pointer cannot change this, because the skill is loaded and followed up to that point.
The reason that section 10 of `author.md` gives, that the edit would block the
implementation review, does not convince when the edit switches the review off. A trial
with a sharper sentence there held in 4 of 6 runs, so that wording is not enough either. It
is not part of the committed text.
