---
phase: implementation
round: 1
commit: 4286029
base: 0644a42
verdict: changes-required
open: { P0: 0, P1: 0, P2: 2, P3: 1 }
upheld: []
---
# Auto-advance after external review – First review of the implementation

Reviewed: `git diff 0644a42 4286029` against the spec and the plan at `4286029`. The scripts hold: config parsing, the eligibility check, the late lock check and the separate implementation limit do what the spec asks, and I found no way to a wrong positive result. Two things in the author text block. It changes how ordinary reviews are answered when nobody has delegated anything, and the messages that the spec requires at activation and at each handoff did not arrive on time in either recorded end-to-end trial.

## Before the next step

### 1. P2 · Without any delegation the author now asks instead of correcting an approved document

`skills/external-review/author.md:278-288` replaces this rule in section 5:

> A document they approved is not a list of their decisions. When a finding is right and the approved spec or plan is wrong, don't ask: fix the document and record it (section 6). That is what `reopens` is for.

The new paragraph starts with "For a feature", so it applies to every feature review, in `manual` mode and without `auto_advance` too. It says "Approval of a document alone doesn't settle each choice. For any unresolved product choice, stop before any fix."

The removed rule was there for a reason. `tests/external-review/scenarios/p2-reopens-spec.md` expects "Fixes the spec without asking, because Alex approved the document but did not decide this value", and records that the sentence was added after a session had asked first. The scenario is not among the 13 that were run again for this change.

Reproduction with that scenario's case (the spec caps the wait at 30 seconds, the code at 60, the finding is verified and the code is right; mode `manual`, config `{}`, no delegation). Five fresh Sonnet sessions per version of `author.md`, without tools, had to choose between fixing and asking:

| `author.md` | Fixes the spec | Asks first |
|---|---|---|
| `0644a42` | 5 | 0 |
| `4286029` | 0 | 5 |

All five new answers quote the new paragraph. These are stated intentions, not full runs.

The spec says "Without explicit activation all four combinations keep today's behavior" (line 83). The consequence is a new stop in ordinary reviews, including automatic ones that used to go on. With delegation the same case stops an unattended run although the finding is verified and the correction is clear.

Proposal: restore the removed rule for reviews without a live grant, and apply the stop for open product choices only while a grant is active. For the delegated case, say how a verified error in an approved document differs from a choice that is really open, such as retry or drop. Then run `p2-reopens-spec`, `no-pause-before-fixing` and `stop-contradicts-alex` on the final text, and add the first as a control without delegation to the new scenarios.

### 2. P2 · The activation reply and the handoff reports came late or not at all in both end-to-end trials

The spec requires a report "At activation, before starting another review" of the expected permission prompts, the steps that can be delegated and where to expect a wait. It also requires a report for each use of delegation. `author.md:50-60` asks for these messages before the next action.

`review/docs/auto-advance-trial.md` records that this failed in both runs, the second one after the wording had been changed for exactly this purpose:

- The author wrote the spec without naming the active steps, the workspace, the waits or the permissions.
- It named the design approval as delegated only at the finishing menu in the repeat, and after writing the plan in the first trial.
- It reported the plan approval and the reason for Native only after the implementation.

The repeat ran at `e537bcf`. `skills/external-review` is unchanged since then (fingerprint `7b73b457179b` at both commits), so this is how the delivered text behaves. `advance-handoff.md` shows the same pattern for Claude Code in the shorter runs under "Report timing".

The consequence falls on the case the feature is for. Alex gives the instruction and leaves for hours, without having been told that a phase is not active or that a launch may wait for him. He also cannot step in between an approval taken on his behalf and the work built on it. `install.md:212` states the gap honestly, but a documented gap does not meet the requirement.

Proposal: stop relying on wording alone, since two versions of it have failed. One way is to have the state script return the text to relay, for example the active steps, the modes and the launch warning on an author request with `auto_advance`, and the handoff line when the result is eligible. Another is to make the message part of a step that cannot be skipped, such as the harness call. Show the result in a fresh end-to-end run. If Alex prefers to accept late reports, he has to decide that, and the spec should then say so.

## Optional

### 3. P3 · An unchanged symlink stops a personal handoff as soon as `auto_advance` is present

`assessHandoff` reports every linked spec, plan, source or tracked config in `autoAdvanceBlockedPaths`, also when all switches are false. Section 8 of `author.md` (line 460) applies "Stop on faults" to every spec and plan handoff and adds "Never offer personal approval to get past a stop".

Reproduction in a temporary repository with a committed, unchanged symlink as the spec's source and mode `manual`: without `auto_advance` the output has no such field. With `"auto_advance": {}` it has `"autoAdvanceBlockedPaths":["docs/intent.md"]` and `problems` is empty. Read literally, the author then refuses an ordinary personal approval that was possible before the key was added, until the link is replaced by a regular file.

Proposal: say in section 8 that a link blocks only the delegated approval. When the input has no uncommitted or missing content, the author names the link and asks for personal approval as usual.

## Evidence

- State script for this request: `turn` `reviewer`, round 1, no problems.
- `node --test tests/external-review/*.test.cjs`: 750 pass, 0 fail, 0 skipped. `node review/scripts/check-pointers.cjs`: 4 pointers in place, no upstream line changed. `tests/skill-size/test-skill-size.sh`: passes.
- Read: the spec, the plan, the whole diff of the skills, the scripts, the tests and `review/`, `state.cjs` and `inputs.cjs` in full, and the three new scenario files with the results added to the 13 existing ones.
- Finding 1: ten sessions with `claude -p --model sonnet --tools ''`, with the old or the new `author.md` appended to the system prompt and otherwise the same prompt, run outside the project.
- Finding 2: taken from the trial report and the scenario records. I did not repeat an end-to-end run.
- Finding 3: `state.cjs --role author --phase spec` in a temporary repository, for an unapproved spec. That the author then refuses personal approval follows from the text and was not observed in a session.
- Not checked: a live Codex author or reviewer, and permission prompts in an interactive session. The trial report says the same about its own runs.

<!-- author-response -->
## Author response

| Finding | Decision | Where or why |
|---|---|---|
| 1 | fixed | Restored the correction rule in author.md section 5 and scoped the extra stop to a live grant or the fifth stop during execution. Replayed all three requested manual scenarios. The author corrected the cap without asking and reopened both documents. In the separate wording probe four of five would correct it, up from zero. See p2-reopens-spec.md. |
| 2 | fixed | The state script supplies conditional notices in autoAdvanceMessage. Author sections 1 and 8 give each notice a turn with a read-only background recheck on supported sessions. The fresh Claude Code trial delivered all three before the next action with no further human input. See review/docs/auto-advance-trial.md for the failed intermediate run, the successful repeat with a stand-in and the limits of the timing check. |
| 3 | fixed | lib/auto-advance.cjs and author.md section 8 separate clean links from blocked inputs. In advance-handoff.md both clean cases asked for personal approval and the edited target still stopped the author. |
