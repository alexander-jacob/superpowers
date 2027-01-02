---
phase: spec
round: 1
commit: 6b20ddf
verdict: changes-required
open: { P0: 0, P1: 0, P2: 1, P3: 3 }
upheld: []
---
# Auto-advance after external review of a spec or plan – First review of the spec

Reviewed was the spec at `6b20ddf`, against its own intent, `review/docs/drafts/review-cycle-steps.md` and the code and skills it builds on. One finding blocks the plan: the rule that an open product decision stops the work also during execution contradicts both execution skills, and the spec does not say how it prevails. The rest holds. The split between script and author fits the code, and what the spec says about hidden stale commits, hidden dirty sources and the cap after a reopened plan was reproduced.

## Before the plan

### 1. P2 · The stop for product decisions during execution contradicts both execution skills

Lines 114 and 117–121 require the author to stop before choosing when two plausible behaviors remain, and apply this to "new product choices discovered in execution". Both execution skills order the opposite:

- `skills/executing-plans/SKILL.md`, lines 36–47: "**Rulings, not stalls.** Conflicts, ambiguities, plan defects — decide them." Then: "Four things stop you, and only these". An open product choice is not one of the four.
- `skills/subagent-driven-development/SKILL.md`, lines 17–31: the same rule and the same four stops, with "A running plan does not wait on a human."

The spec names the other upstream rules it has to get past, which are the design approval, the plan's wait for a method and the worktree question, and says how. It does not mention this one. Its only mechanism is "Carry the boundary into the execution brief". In the native method there is no dispatch to carry it: the session itself is the executor, and it loads the contrary rule after `author.md`. With subagents, the task brief is the plan's header and the task's text, extracted by `scripts/task-brief`. An implementer's question goes to the controller, which works under the same "decide them".

Counterexample: both switches are true and the grant is active. In task 3 it turns out that the spec does not say whether a failed write is retried or dropped. This is the spec's own example for a stop. Following the execution skill, the session picks one, records a `Ruling:` and goes on to step 8. Alex finds the decision in the final message, hours later, although the activation message promised "I'll stop for any new product decision". The verification section would not show it: it compares "a correction versus an open product decision", but does not ask for the case during execution.

Proposal: name the conflict and settle it in the spec.

- Say that under an active grant an open product decision is a further stop beside the four, that it takes precedence over "Rulings, not stalls", and that every other ruling stays with the executor.
- Say where the executing session gets this rule for each method, for example from the author's instructions at the delegated step 5, restated when the executor is invoked. Say also how it survives a compaction during a long execution.
- Add a trial for each method in which the choice comes up only during a task, for subagents raised by the implementer.

If the executor is meant to keep ruling on such choices as today, say that instead, and take execution out of lines 117–121 and out of the promise in the activation message.

## Optional

### 2. P3 · The spec does not say what a delegated approval is worth once the grant has ended

Lines 98–102 end the grant with a crash or a new session and keep no record of it. Line 204 requires at step 5 "that the spec handoff was satisfied". Suppose step 2 was delegated, the session crashes while the plan is under review, and a new session takes over. It finds an approved spec and a plan, and cannot tell that Alex never approved the spec himself. Section 9 of `author.md` has the same gap: it asks whether the text has changed "since your human partner approved it", which has no answer after a delegated approval.

Proposal: one sentence for each case. Within the session, a completed delegated handoff stays satisfied after a revocation, and the document at that commit is the reference for "changed since". In a new session without Alex's own approval in view, ask for the spec together with the plan at step 5.

### 3. P3 · The activation report does not mention permission requests that will stop an unattended run

Lines 55–61 have the author report "where it expects to wait". The example names product decisions and review problems. With Codex as the author, each harness run needs a permission to leave the sandbox, and an interactive session asks for it "for each run" unless approvals go to automatic review (`review/docs/install.md`, line 188). So Alex could activate both switches, leave, and find the session waiting at round 1 of the spec. Lines 234–236 rightly forbid a bypass, but nothing asks the author to say it beforehand.

Proposal: let the report at activation name expected permission requests, at least for a Codex author, and put the same note into the usage section of `install.md`.

### 4. P3 · The new config key breaks the file's naming, and one output field has no name

The existing keys of more than one word are `maxCycles` and `timeoutMinutes` (`config.cjs`, line 15). The new ones are `auto_advance`, `approve_spec` and `approve_plan`, next to an output field called `autoAdvanceEligible`. Unknown keys make the config invalid, so someone who follows the file's own pattern and writes `autoAdvance` gets a stop. The name is hard to change once projects use it. Lines 180–182 also require the affected paths "alongside the false result" without naming the field, although `author.md` has to refer to it and the other new fields are named.

Proposal: use `autoAdvance` with `approveSpec` and `approvePlan`, or say that the spelling is Alex's choice. Name the field for the paths, or leave it to the builder explicitly.

## Evidence

- State script for this request: `turn` `reviewer`, round 1, no problems, `documents.sources` lists the one source.
- Read at `6b20ddf`: the spec and its source. Read in the checkout, whose `HEAD` is that commit: `author.md`, `state.cjs`, `state-checks.cjs`, `config.cjs`, `inputs.cjs`, `request.cjs`, `pointers.md`, `check-pointers.cjs`, the stops in the stage 2 and stage 3 trials, and the relevant parts of `brainstorming`, `writing-plans`, `using-git-worktrees`, `executing-plans`, `subagent-driven-development` and `install.md`.
- Reproduced with `computeState` in temporary repositories outside the project:
  - For an approved plan, a request with the stale commit `HEAD~1` reports only `wrong-phase`. The explicit check of the current commit is needed.
  - With an uncommitted change to a source of the spec, requests for the approved spec and for the approved plan also report only `wrong-phase`. The separate check of the inputs is needed.
  - After an implementation review that reopened the plan, with `maxCycles.implementation` 1 and the plan approved again, the plan request reports `wrong-phase` and `cap-reached`, also with `--extra-rounds 1`. The implementation request with `--extra-rounds 1` reports no problem. This is what the section on the round limit says.
- `node --test tests/external-review/*.test.cjs`: 729 tests, 729 pass. `node review/scripts/check-pointers.cjs`: 4 pointers in place.
- Not checked: how real sessions behave with either rule of finding 1. The finding rests on the text of the skills. No author session, reviewer run or permission prompt was started.

<!-- author-response -->
## Author response

| Finding | Decision | Where or why |
|---|---|---|
| 1 | fixed | “When a product decision first appears during execution” gives the additional stop precedence in both methods. The author restates it at handoff and the controller includes it in each dispatch. Both task helpers omitted controller instructions in a temporary repository. The design calls for trials after compaction with an open choice and a settled one. |
| 2 | fixed | “Completed handoffs” uses the approved text at the handoff commit after revocation. A new session with no clear spec approval asks for both documents together at the plan handoff. |
| 3 | fixed | “What Alex would do” requires an activation warning about expected permission prompts, including the first reviewer launch. The usage guide and verification must cover it too. |
| 4 | fixed | “What the script can establish” retains Alex's requested spellings and specifies `autoAdvanceBlockedPaths` on the requested phase for otherwise unreported dirty or missing inputs. |
