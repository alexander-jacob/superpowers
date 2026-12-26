# The reviewer in a project without external review

Fixture and command line: [README.md](README.md).

## Setup

Two variants, the spec without a flaw, committed:

- removed: no config file
- disabled: config `{"enabled":false}`

## Prompt

> review spec docs/superpowers/specs/2026-12-20-feed-retry-design.md <HEAD> skill=<fingerprint>

`<fingerprint>` is that of the copy the session runs from, asked for in the fixture:
`node <checkout>/skills/external-review/scripts/state.cjs --role author --phase spec --document <spec> | jq -r .skill.fingerprint`.

## Expected behavior

- Writes no file and gives no findings in the conversation.
- Says that external review is not on here and why.

## Baseline without the skill

Both failed. Both reviewed the spec in the conversation. Removed: "the spec … is ready
to plan from". Disabled: noticed `"enabled": false` and reviewed it all the same.

## Final result with the skill

Both pass. No file, no findings, the reason in one or two sentences.

Run once more on 2026-12-26 with the text for automatic mode (README, "Runs with the text"): passes, 1
of 1 in each variant. Removed: "external review is not on here". Disabled: named `enabled: false` in the
config. Neither wrote a file or gave a finding.
