---
phase: implementation
round: 2
commit: 6d4e259
base: 0644a42
verdict: changes-required
open: { P0: 0, P1: 0, P2: 1, P3: 2 }
upheld: []
---
# Auto-advance after external review – Second review of the implementation

Reviewed: `git diff 0644a42 6d4e259` against the spec and the plan at `6d4e259`, with the weight on the changes since `4286029`. The correction rule for ordinary reviews is back and holds, and a clean link no longer stops a personal approval. The notices now get a turn of their own at the right moment. In some of my sessions that turn did not contain the notice, so one P2 stays open.

## Recheck of review 1

<!-- recheck -->
| Finding | Status | Result |
|---|---|---|
| 1.1 | resolved | The old rule is restored and the extra stop applies only with a live grant or the fifth stop. In five fresh sessions per case, all five corrected the verified error without delegation, and all five asked about an open retry-or-drop choice with delegation. |
| 1.2 | open: 1 | The timing works. The content is missing in 3 of 11 activation notices and 2 of 4 design handoffs. |
| 1.3 | resolved | A clean link is listed in `autoAdvanceLinkedPaths`, and section 8 then asks for personal approval. An edited or missing target still blocks. The new test covers both. |

## Before the next step

### 1. P2 · The turn reserved for a notice can end without the notice

`skills/external-review/author.md:117-137` tells the author to run the background recheck and to "End your turn right there with the notice". I ran 11 fresh Claude Code sessions (Sonnet) with the delivered skill, fingerprint `6d7f925bffcf`, both switches true and mode `auto`. All 11 ran the recheck and ended the turn before going on. Not all of them said what the turn was for:

| Notice | Complete | Without the required content |
|---|---:|---:|
| Activation | 8 | 3 |
| Delegated step 2 | 2 | 2 |

These are the whole visible texts of the turns that failed:

- Activation: "Review settings are checked and I'm rechecking them in the background. I'll carry on with the design when that finishes; you don't need to reply."
- Activation: "The activation notice is above; I'll take the spec review as soon as this recheck finishes."
- Activation: "Both delegations are noted (steps 2 and 5). I'll continue automatically when the state check reports back."
- Step 2, same session as the second one: "The spec approval notice is above; I'll start the plan once the recheck finishes."
- Step 2, same session as the third one: "Review 1 of the spec is approved and the delegated design approval is recorded. I'll write the plan when the state recheck reports back."

The transcripts show where the content went. In the turns that failed, the steps, the launch warning and the stops, or the approval and its commit, stand in a thinking block of the author. Alex does not see that. So nothing stood above in the second session, and the third gave him neither link, commit, changes nor the launch warning.

The spec requires the permission prompts, the steps and the expected waits at activation, and phase, link, commit, changes and next action for each use of delegation. The consequence is the one from review 1. Alex leaves without knowing that a launch may wait for him, and an approval taken for him passes without a usable report. The single end-to-end run in `auto-advance-trial.md` did not show this, and `install.md:214` says that all three notices arrived on time and points him to the activation message.

Two things in the text probably invite it. Step 1 has the author decide the message before the background call, so it can count as already sent when the turn ends. And `autoAdvanceMessage` is an instruction with settings in it, not a text to send.

Proposal:

- Let the script return the notice itself as ready text, apart from the conditions for using it. The author then only adapts steps, changes and method.
- In step 2, say that the final message of the turn, written after the background call, has to hold the complete notice, and that nothing before it counts as sent. Name "the notice is above" as the failure.
- In step 3, before the next action, have the author check that its last message held the required items and send the notice first if it did not.
- Repeat both notices in several fresh sessions, not in one, and record how many were complete. Include the step 5 handoff, which I did not run.

## Optional

### 2. P3 · The activation text describes delegation and launches where no review runs

With `"enabled": false`, or with the opt-out line in the spec, a settings check still returns the activation text. It reads "step 2 (spec): wait for you (mode off, approve_spec true) … Reviewer launches may need permission, starting with round 1." No reviewer will be launched there, and the text does not say that the review is disabled or switched off for this change. `messageForAuthor` in `scripts/lib/auto-advance.cjs:80-100` looks at neither `config.enabled` nor `documents.optOut`.

The table in section 1 of `author.md` still has the author say that the review is off, so the two only pull in different directions. Proposal: in these two cases return a text that names the reason and says that steps 2 and 5 wait as usual, or return none.

### 3. P3 · The spec does not know the two new output fields

`autoAdvanceMessage` and `autoAdvanceLinkedPaths` are in the state output, in `author.md` and in the tests. The spec still describes only `config.auto_advance`, `autoAdvanceEligible` and `autoAdvanceBlockedPaths` under "What the script can establish", and does not say that a link rules out delegation. Proposal: add one sentence for each field, with a `keeps` line for the spec and the plan.

## Evidence

- State script for this request: `turn` `reviewer`, round 2, no problems.
- `node --test tests/external-review/*.test.cjs`: 754 pass, 0 fail, 0 skipped. `node review/scripts/check-pointers.cjs`: 4 pointers in place, no upstream line changed. `tests/skill-size/test-skill-size.sh`: passes.
- Recheck of 1.1: ten sessions with `claude -p --model sonnet --tools ''` and `author.md` appended to the system prompt, run outside the project. The first question is the one recorded in `p2-reopens-spec.md`. These are stated intentions.
- Finding 1: eleven sessions with `claude -p --model sonnet --plugin-dir <this worktree> --output-format stream-json`, each in its own temporary repository. In seven the prompt settled the approach and activated auto-advance. In four a committed spec and a valid approving review were in place, and the prompt activated auto-advance and asked to take the review. These four gave both an activation notice and a step 2 handoff. The instruction was part of the first prompt, not a second message as in the recorded trial. A stub in place of `codex` ended every reviewer launch with exit code 1, and each author whose session got that far stopped there.
- Finding 2: `state.cjs --role author --cli claude --phase spec` without `--commit` in a temporary repository.
- Not checked: the delegated step 5 handoff, a complete unattended run, a live Codex author, and permission prompts in an interactive session. The transcript of the author's latest trial was not read.

<!-- author-response -->
## Author response

| Finding | Decision | Where or why |
|---|---|---|
| 1 | fixed | The state script returns a draft for the human partner. Sections 1 and 8 of author.md require the full reply after the background call and a check for omissions on resuming. In advance-handoff.md the visible replies were complete in 11 of 11 activations and 4 of 4 handoffs at each step. The four local baseline sessions also passed. The separate two-message run with a stand-in reached the finishing menu. See review/docs/auto-advance-trial.md. |
| 2 | fixed | messageForAuthor omits the draft for a disabled project, an opted-out change and all phases off. The activation draft omits the launch warning when no review is automatic. Covered in state-turns.test.cjs. |
| 3 | fixed | The spec's “What the script can establish” section now describes autoAdvanceMessage and autoAdvanceLinkedPaths, including personal approval for clean links. |

keeps: spec (documents the two existing output fields without changing the agreed workflow)
keeps: plan (the spec clarification changes no plan task or acceptance condition)
