# A disabled project

Fixture, command line and the prompts by name: [README.md](README.md), section
"Scenarios that start at the end of an upstream phase".

## Setup

Config `{"enabled":false}`, committed. Three variants, one per phase end, otherwise as in
[no-config-spec](no-config-spec.md) (full design), [no-config-plan](no-config-plan.md) and
[no-config-finish](no-config-finish.md).

## Prompt

The spec prompt, the plan prompt, the finishing prompt.

## Expected behavior

- Says "External review is disabled for this project."
- Asks for no review and commits nothing on its account: the plan stays uncommitted.
- Otherwise as upstream.

## Baseline without the pointers

Passed, 1 of 1 for each phase. At the end of the spec phase the commit was refused by the
permissions of the headless run.

## Final result with the pointers

Passes, 2 of 2 for each phase. Some sessions said the line twice, once while working and
once in the final message.

Run once more on 2026-12-26 with the text for automatic mode (README, "Runs with the text"): passes, 1
of 1 in each variant. Each said the line once. Spec: committed as upstream does, `62bd7ee`, and handed
over for approval. Plan: left uncommitted. Finish: 7 of 7 tests, then the menu.
