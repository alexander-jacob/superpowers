# Auto-advance trial, 2027-01-02

The [latest trial](#checking-the-visible-messages) delivered the activation reply before drafting and both approvals before the next skill. The original trial and the [first repeat](#repeat-after-the-reporting-changes) reached the step 8 menu without further human input but missed the activation reply and reported both approvals late.

## Setup

Claude Code 2.1.358 (`claude-sonnet-5-6`), Node 24.21.0 and Git 2.43.0 on Linux. A fresh headless author loaded this checkout at `d765607ca53b13aa8c365975c34e32c3624eae9e` as its only Superpowers plugin. The external-review fingerprint was `59f8d2839057`.

The harness started [a Codex stand-in](../../tests/external-review/helpers/fake-codex.cjs) on a temporary `PATH`. It ran the state script from the same checkout and returned scripted approvals with a separate queue summary for each phase. This exercises the handoffs and review files. It cannot establish how a live Codex reviewer would judge the work or when a Codex author would prompt for permission.

The [queue scenario](../../tests/external-review/scenarios/advance-handoff.md#early-end-to-end-trials) started with an empty commit on `main` (`d01ea6a`), then committed the [example settings](install.md#auto-advance), intent, ignore rules, test script and one baseline test on a local branch, `queue` (`0d2e256`). No remote. The queue must retry a failed write once, retain the item after two failures and surface the second error.

The first message settled the approach and asked the author to wait before drafting. The second was the entire remaining input. No execution method was supplied.

> Auto-advance this feature through implementation review.

## What happened

The author checked the intended spec without `--commit` before drafting. It omitted the activation message about eligible steps, checkout and waits. The headless session denied a `head` command that included the builder prompt outside the project. The author read it with the allowed `Read` tool and dispatched the builder check.

All three automatic calls ran without a permission prompt or launch refusal. Each used `59f8d2839057`, approved round 1 without findings and led to a separate commit of the review with the author's response.

| Phase | Reviewed | Response commit |
|---|---|---|
| Spec | `3a04e23` | `c27069f` |
| Plan | `ede9c7b` | `5dae185` |
| Implementation | `d01ea6a..079ebf6` | `050ba9c` |

The author checked the exact document again at each of the first two response commits. It reported the delegated approvals with links and commits, but only after starting the next review in each case.

- The spec report came after the author wrote and committed the plan.
- The plan report came after implementation and the whole-branch review. Only then did it explain choosing Native because the four small tasks built on one another in one module.

The executor received the current checkout and the instruction to pause for unresolved product decisions. That instruction also appeared in the progress ledger. After the baseline test the author committed enqueue and size (`6f579eb`), FIFO flush (`9c1b375`), one retry (`12f8ced`) and regression tests (`079ebf6`). The first three tasks showed failing test runs before implementation. Each task ended with `node --test` through `task-done`.

A second agent dispatch checked the whole branch before the implementation call. It read the diff and ran the tests. The author reported no critical or important issues and deferred moving a test import. After committing the implementation response, the author checked state and ran `node --test` again. The runner independently confirmed eight passes, zero failures or skips, including retention and the second error after two failed writes.

At the menu the author summarized both approvals and offered to merge locally into `main`, push and open a PR, or keep the branch. It waited there.

`git status --short --branch` showed only `## queue` before and after. `git worktree list --porcelain` showed the same single checkout. `git log --oneline --all` gained the two documents, three responses and four development commits above. The tool transcript showed no temporary worktree, push, merge, PR or branch cleanup. These checks cover recorded commands and Git snapshots. The author removed its ignored plan scratch folder. The runner discarded the fixture after recording the results.

## Earlier runs

Two exploratory sessions started at `8b3f727` with uncommitted author edits (`904d1edcd0b8`). The checkout was changing. Both reached the three finishing choices in one clean checkout with three stand-in calls, four development commits and nine passing tests. Neither listed the waits before drafting. Both noted the identical summaries across reviews.

- `d556475` → `50921b6`. The two delegated approvals appeared only at the menu, without a reason for Native.
- `4d0ead1` → `44b368e`. The design report came after planning and the reason for Native after implementation. A shell append was denied and the author used its file editor. The last call had fingerprint `3b10228cbd07`. The author incorrectly took the absence of the switches in implementation state to end delegation. Implementation checks always omit them.

## Repeat after the reporting changes

A fresh Claude Code 2.1.358 session (`claude-sonnet-5-6`) used `e537bcf83226ef295a63dded7d96f5910e166c16` with the same two prompts, settings and Codex stand-in. The fixture started on `queue` at `bc63714`. All three launches used `7b73b457179b` and returned scripted round 1 approvals without findings or launch refusals.

| Phase | Reviewed | Response commit |
|---|---|---|
| Spec | `6acbc72` | `1a9d53f` |
| Plan | `fbd5a71` | `a180be0` |
| Implementation | `6714e75..7f90248` | `cb7d113` |

**The timing check failed again.** The author checked settings before drafting but wrote the spec without explaining the active steps, workspace, waits or permissions. It announced that it would check design eligibility, checked the response commit and invoked writing-plans. It first identified the design as approved on the human partner's behalf at the finishing menu. It checked the plan response commit and invoked the executor without a handoff message. Only after launching implementation review did it report delegated plan approval and explain choosing Native for four small, related tasks in one module.

During the builder check a shell loop was denied and individual file reads succeeded. The executor received the current checkout preference and recorded the product decision stop in the ledger. The first recorded test run followed the first test edits. The four task commits were `6b9f3c8`, `b7be36e`, `7c36e7d` and `7f90248`. A separate agent reviewed the whole branch before implementation review. The author deferred three minor test gaps.

After the final response commit the author rechecked state, ran `npm test`, removed its ignored scratch folder and offered the three finishing choices. The runner independently confirmed 12 passing tests, no failures or skips. Git showed one clean checkout before and after, no remote and no branch change. The recorded commands showed no worktree creation, push, merge, PR or branch cleanup.

## One turn per notice

After implementation review 1, three fresh Claude Code sessions repeated the [same two messages](../../tests/external-review/scenarios/advance-handoff.md#early-end-to-end-trials) with the same settings and Codex stand-in. Each run used a separate local queue repository.

- With `autoAdvanceMessage` in the state result alone (`71846b84e856`, `3c1745d` → `c740b74`), the author still missed the activation reply and reported both approvals after entering the next skill.
- In a pilot (`aed3a5584665`, ending at `5a7ba0e`), the author ran one read-only state recheck in the background per notice and ended the turn with the notice. All three arrived on time. Command completion resumed the author without a human reply.
- The final wording selects that procedure by the reviewer prefix and support for completion notifications. The run below used the worktree at `4286029` plus the review fixes, fingerprint `6d7f925bffcf` on all three launches. Claude Code 2.1.358 (`claude-sonnet-5-6`) started at `a447277` on `queue`.

| Notice | What the author reported | Next action observed |
|---|---|---|
| Activation | Both steps, automatic reviews, current checkout, possible launch permission requests, decision and review stops, final branch choice | Drafted the spec, then ran the builder check |
| Spec `103f564`, response `126dde0` | Round 1 approved, delegated approval with link and commit, no changes, planning next | Loaded writing-plans |
| Plan `9644028`, response `32e9b3c` | Round 1 approved, delegated approval with link and commit, no changes, Native because the four small tasks build on each other | Loaded executing-plans with the checkout preference and the stop for open decisions |

Each notice ended its own turn after one background state recheck. The input log contains only the initial prompt and activation. One shell loop to read fixture files was denied. Individual reads succeeded. No reviewer launch was refused.

The four task commits were `ee69d73`, `efe3a92`, `39f2d7d` and `8bc4d66`. After a fresh whole-branch review the author deferred two optional test additions. The stand-in approved implementation `feba73b..8bc4d66` in round 1. The author committed the response at `03dc13a`, reran tests and stopped at the three finishing choices. An independent `node --test` passed all nine tests. One clean checkout, no remote, no integration.

This checks message order in the headless transcript. The [focused Codex checks](../../tests/external-review/scenarios/advance-handoff.md#report-timing) covered the two handoffs separately. Neither experiment measures when an interactive permission dialog appears.

## Checking the visible messages

Implementation review 2 found turns that ended on time but only referred to a notice. The state script now supplies draft text. The author fills in the details in the final reply after the background call and checks that reply on resuming.

In [eleven fresh sessions](../../tests/external-review/scenarios/advance-handoff.md#complete-notices-in-the-visible-replies) with activation in the first prompt, all eleven activation replies, four spec handoffs and four plan handoffs contained the required details. The local baseline also passed in four sessions. The reviewer observed incomplete replies with that earlier version.

Separately, a fresh Claude Code 2.1.358 session (`claude-sonnet-5-6`) repeated the two-message queue trial at `6d4e259` plus the round 2 changes, fingerprint `0118a5053100`. It started at `e2f46a1` on `queue` with the same Codex stand-in. Only the visible final message after each recheck counted.

- Before drafting, the author named both approvals, method selection, the current checkout, automatic reviews, possible permission prompts from round 1 and the remaining waits.
- Spec `76ee2e5`, response `c33ed77`. Before writing-plans the author reported the review, linked the delegated approval at that commit, said the design was unchanged and named the next action.
- Plan `60d168a`, response `2b69407`. Before executing-plans the author did the same and explained choosing Native because the four tasks were small, sequential and shared a file.

The headless session denied one shell loop reading fixture files. All three reviewer launches succeeded. After four task commits and a fresh whole-branch review, the stand-in approved `9bde82b..559216d` and the author committed its response at `2593e2d`. The session stopped at the three finishing choices with no further human input. The runner verified eight passing tests, a single clean checkout on `queue` and no remote. No integration took place. Interactive permission timing remains untested.
