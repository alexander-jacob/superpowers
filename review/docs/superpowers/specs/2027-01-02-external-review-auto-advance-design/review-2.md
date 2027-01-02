---
phase: spec
round: 2
commit: 38ad755
verdict: approved
open: { P0: 0, P1: 0, P2: 0, P3: 3 }
upheld: []
---
# Auto-advance after external review of a spec or plan – Second review of the spec

Reviewed was the spec at `38ad755`, against its own intent, `review/docs/drafts/review-cycle-steps.md`, review 1 with its response, and the code and skills it builds on. All four findings of review 1 are resolved. Nothing blocks the plan. Three optional clarifications remain, all about the new stop for product decisions during execution.

## Recheck of review 1

<!-- recheck -->
| Finding | Status | Result |
|---|---|---|
| 1.1 | resolved | Lines 270–305 name the conflict with both execution skills, put the fifth stop above "Rulings, not stalls" and say how each method gets it and keeps it through compaction. Lines 330–335 add the trial during task 3 for both methods, with a settled counterpart. |
| 1.2 | resolved | "Completed handoffs" covers revocation, the text that section 9 compares against, and a restart before or after the plan is written. |
| 1.3 | resolved | Lines 55–61 require the warning before the next review, the example message contains it, and `install.md` and the trials cover it. |
| 1.4 | resolved | The spellings are recorded as Alex's choice, aliases are ruled out, and the paths have a field name, `autoAdvanceBlockedPaths`, with a rule for when it is left out. |

## Optional

### 1. P3 · It is open whether the fifth stop applies when only the spec was delegated

Line 275 limits the stop to "a feature entering execution with active auto-advance". Lines 282–285 tie it to step 5 and call it "a condition of the human partner's delegation". With `approve_spec` true and `approve_plan` false (line 79), step 2 was delegated and Alex approves step 5 himself. The grant has not ended, because line 109 ends it only with the feature or the session, but no delegated step is left. One builder can apply the stop here and another can leave the four stops of the execution skills alone. Lines 127–128 and the promise "I'll stop for any new product decision" point to the first reading, lines 284–285 to the second. The same question comes up when Alex revokes the grant during execution.

Proposal: one sentence that says which cases carry the stop, for example every execution in a session with a grant that was active at step 5, whoever approved the plan, and until the end of that execution also after a revocation. Add the row `true`/`false` to the execution trial or to the author tests.

### 2. P3 · The spec does not say where Alex's answer to a product decision is recorded

Lines 128–129 cover the case "if an answer changes a document", but not whether it has to. Lines 300–305 put the instruction to pause into the ledger and the open question into the summary. The answer itself has no place. Suppose Alex answers "retry three times" in task 3 and the spec stays silent:

- The external reviewer of the implementation checks against the spec and the plan only. It sees a retry that neither document mentions and may raise it as a finding.
- After a compaction, a later task that needs the same policy finds nothing in the ledger. In the worst case the session asks again, as line 304 requires.
- If the session records it as `Ruling:`, both execution skills list it in the final message under "Rulings I made". That contradicts line 264, which wants delegated decisions kept apart from Alex's own words.

Proposal: say that an answer which settles promised behavior goes into the spec, with the record that section 8 of `author.md` asks for, and that the ledger gets a line marked as Alex's decision and not as a ruling.

### 3. P3 · The dispatch rule names implementers, but the final review also dispatches fix subagents

Lines 292–293 put the stop into "every implementer dispatch, including retries". `skills/subagent-driven-development/references/final-review.md` dispatches a separate fix subagent in two places, line 11 for a failed closing check and line 27 for the findings of the whole-branch review. Line 278 includes "fixes", but for the controller. A finding such as "a failed write is lost" can leave the choice between retrying and dropping to that subagent, whose dispatch would not carry the stop when the rule is taken literally.

Proposal: write "every dispatch that can change code or tests, including retries and the fix subagents of the final review".

## Evidence

- State script for this request: `turn` `reviewer`, round 2, no problems, `documents.sources` lists the one source.
- Read: the spec at `38ad755` and its diff from `6b20ddf`, the source, review 1 with its response in `HEAD`, `author.md` (sections 1 to 3, 8 to 13 and the sandbox exception), `state.cjs`, `pointers.md`, `executing-plans`, `subagent-driven-development` with seven of its reference files and the implementer prompt, `using-git-worktrees` up to the creation of a worktree, and the handoff in `writing-plans`.
- The response says that both task helpers leave out instructions of the controller. Confirmed for `task-start`, which calls `task-brief`: in a temporary repository the brief held the plan's header and the task's text and nothing else.
- Checked whether the round limit described for the plan (lines 195–205) also needs a rule for the spec. It does not: after a reopened spec was approved, with the plan's only round used up, the spec request reported only `wrong-phase`, and the plan request reported `cap-reached`. Reproduced with `computeState` in a temporary repository.
- `node --test tests/external-review/*.test.cjs`: 729 tests, 729 pass. `node review/scripts/check-pointers.cjs`: 4 pointers in place. All files that the spec links to exist.
- Not checked: how real sessions behave with the fifth stop. No author session, reviewer run or permission prompt was started.

<!-- author-response -->
## Author response

| Finding | Decision | Where or why |
|---|---|---|
| 1 | fixed | “When a product decision first appears during execution” applies the stop when either grant is active at step 5, including a human plan approval after spec-only delegation. It lasts through that execution after revocation. The trial covers both events. |
| 2 | fixed | A decision about promised behavior goes into the spec and the plan where needed, with the existing review records. The ledger credits the human partner so both executors exclude the answer from their own rulings. The trial checks reuse after compaction. |
| 3 | fixed | Every dispatch that can change code or tests carries the stop. The design and trials explicitly cover the two fix dispatches in `final-review.md` for closing checks and whole-branch findings. |
