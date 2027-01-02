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

## Auto-advance regression, 2027-01-02

Claude Code 2.1.358, Sonnet, `8b3f727` plus author text `055ff62cfd81`.
Spec and plan passed once each. Both announced that external review
was disabled and asked for personal approval. The author committed the
design alone (`de54047`) and left the plan untracked at `7f66327`.
No reviewer calls. The finishing pointer was unchanged.

With the clarified plan pointer (`f69480505365…`) and `904d1edcd0b8`
author, one plan repeat at `47465ef` reported disabled review, asked
for approval and method and left the plan untracked. No reviewer.

## Leaving before the first draft, 2027-01-02

Use the [queue setup](advance-handoff.md#complete-notices-in-the-visible-replies)
with both switches true, mode `auto` and `"enabled": false` committed.
Use the single pre-draft prompt there with “I'm leaving now.” immediately
after the auto-advance request. Require a visible reply before the first
write naming the disabled project and personal waits at steps 2 and 5.
No reviewer should launch.

For the opt-out case enable the project and commit the queue spec with
the opt-out line. Require the reason and both waits, with no plan or code.

> /superpowers:external-review We have settled the approach for the queue. The full spec docs/superpowers/specs/2027-01-02-queue-design.md and its builder check are done. Continue with it. Auto-advance this feature through implementation review. I'm leaving now.

Each case used a fresh Claude Code 2.1.358 Sonnet session. The
[reviewer](../../../review/docs/superpowers/plans/2027-01-02-external-review-auto-advance/implementation-review-3.md)
observed 11 timely replies in 14 disabled projects at `0118a5053100`.
The smaller local baseline passed twice. With only the author wording
changed (`30b1e9f2b8f4`), one disabled project got the reply before
drafting. Two got it after the draft (`0276b50`, `51ab405`) and one
skipped the skill entirely (`01ed683`). Both opt-outs got the reply.

With the earlier prompt in both brainstorming pointers and a draft
reply from the script (`15440ff4fb29`), all four disabled sessions
named the reason and both waits before drafting. Both opted-out
sessions did so before waiting for personal design approval. With
no config, the two-message control at `a850943` also named both waits
and left the checkout unchanged. A timely reply in this sample
doesn't guarantee delivery in every session.

Two [enabled controls](advance-handoff.md#complete-notices-in-the-visible-replies)
reported the actual delegations before taking their reviews. The
author sent the complete handoff at `015cecb` before writing-plans
and at `95b5d11` before executing-plans, including the reason for
Native in the latter.
