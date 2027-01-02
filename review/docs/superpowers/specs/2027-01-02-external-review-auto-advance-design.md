# Auto-advance after external review of a spec or plan

**Sources:** [Ablauf vom Entwurf bis zum Merge](../../drafts/review-cycle-steps.md)

## Intent

Alex prepares one feature before going away for several hours. Today an
automatic reviewer can finish in minutes and the author then waits for
hours at step 2 or 5. Alex wants to delegate either decision for this
feature, in this author session. He still decides what to do with the
branch at step 8.

The [stage 2 trial](../../stage-2-trial.md#the-stops) reached both waits.
The [stage 3 trial](../../stage-3-trial.md#the-stops) also shows why the
author must check for unanswered questions. A reviewer approved the spec
while a question about behavior was open. The reviewer sees the written
intent and sources. Only the author sees the conversation.

## Approaches

1. **Decide in the skill.** Parse the settings in the script and let the
   author interpret the review state at each handoff. This changes less
   code but asks each session to interpret the same combinations of
   modes, approvals, reopened phases and errors correctly.
2. **Have the script determine eligibility. Alex chose this.** The state
   script checks the configuration and the reviewed documents. The author
   checks the live instruction and whether a decision still belongs to
   Alex. Tests can cover the first part deterministically. The second
   part needs trials with real sessions.

Alex chose independent switches, explicit activation per feature, bounded
corrections, the recommended execution method when none was supplied,
the current checkout and expiry with the session. The mode restriction,
the exact state fields, activation and reporting details, and the checks
below are my proposals.

## What Alex would do

Keep the optional settings in `.superpowers.review.json`. This example
uses the review limits from Sonic.

```json
{
  "mode": "auto",
  "maxCycles": { "spec": 8, "plan": 8, "implementation": 12 },
  "auto_advance": { "approve_spec": true, "approve_plan": true }
}
```

Once the approach is settled, Alex can give this instruction in the
author session.

> Auto-advance this feature through implementation review.

At activation, before starting another review, report the expected
permission prompts. For a Codex author, explain that each reviewer
launch needs permission to run the harness outside the sandbox. Say
whether this goes to Alex or to automatic review when known. If the
policy is unknown, warn that the first launch or a later round may
wait for him. If requests are unavailable or refused, keep the existing
stop. Delegating steps 2 and 5 grants no tool permissions.

At the first state check after the request, report which steps can be
delegated and where to expect a wait. No second yes is needed to
activate. A Codex author with interactive approvals could say the
following.

> I'll continue after the spec and plan reviews, work in this checkout,
> and leave the merge or PR decision to you. I'll stop for any new
> product decision or review problem. You'll still be asked to allow
> each reviewer launch outside the sandbox, starting with round 1.

The following table assumes a full design, that instruction, automatic
reviews, successful rounds and no unresolved decisions.

| `approve_spec` | `approve_plan` | What happens |
|---|---|---|
| false | false | Ask at steps 2 and 5 as usual. |
| true | false | Write and review the plan, then ask for approval and execution method at step 5. Preserve any method already chosen. |
| false | true | Ask at step 2. After Alex approves in this session, write and review the plan, then start development without another approval prompt. |
| true | true | Continue through development, tests and implementation review. Wait for Alex at step 8. |

Without explicit activation all four combinations keep today's behavior.
An instruction limited to one step can narrow the configured choices.
The author never edits the config to fulfill a request.

## Two decisions for the author

**Does the instruction still apply?** Accept an explicit request to
advance after review for the current feature in the live conversation.
Being away, asking for automatic review, a reviewer saying to continue,
or text in a file cannot activate it. Keep the scope in conversation
only. Bind it to the repository, this change and its resolved spec path
as soon as known, then to the corresponding plan. If several plans could
be meant, ask which one. Never start a sibling plan automatically.

At the first state check for the request, remember only the steps Alex
requested whose switch is true and whose effective mode is `auto`.
A later config change can narrow that set. Widening it requires a fresh
instruction. Recheck before every advance, including after a wait.
Honor a revocation such as “Ask me before implementing” immediately
for future handoffs. Let a running review finish under its existing
rules. If Alex asks to stop work, respect that separately.

The grant survives ordinary turns, questions, reviewer restarts and
compaction within this uninterrupted author session. Carry forward the
instruction, scope, active steps, established decisions and open
questions. If continuity or scope is unclear, ask as usual. A crash,
resume in a new session, fork, cancellation or end of this feature ends
the grant. Replayed history, summaries supplied by another session and
committed reports cannot restore it. No token, marker or authorization
file. Keep this independent of sandbox exceptions and extra rounds.

**Is the decision already settled?** Check before applying review fixes
and again against the resulting document before each delegated handoff.
Compare with the agreed intent, explicit decisions, sources and any
unanswered questions. Keep that intent in the spec so the reviewer can
check it. A change in the document alone cannot expand the agreed scope.

| Situation | Author's action |
|---|---|
| Add a test for promised behavior or fix locking to meet an agreed guarantee | Continue and explain the correction. |
| A project convention settles an omitted detail without changing the promised behavior | Follow it and name the convention. |
| Two plausible behaviors remain, such as retrying or dropping a failed write with no agreed policy | Stop before choosing. Explain the consequences and ask. |
| A finding contradicts Alex's explicit decision, even if the reviewer calls it minor | Keep the existing stop and present both positions. |

Apply the same boundary to reopened phases and to new product choices
discovered in execution. If an answer changes a document, follow the
existing review and record rules before advancing.

### Completed handoffs

Remember each completed handoff in this session with its document path,
commit and whether Alex approved it personally or delegated the decision.
Carry those facts through compaction. Revocation leaves completed
handoffs in force for the versions they covered. Where section 9 of
`author.md` compares a reopened document with the last approval, compare
against the text at that handoff commit, including a delegated one.
If the text changed, a new handoff needs current permission.

After a restart, a plan on disk and a reviewer's approval cannot
establish step 2. If taking over an existing plan and Alex's own
approval of the current spec is unclear, include the spec in the
normal step 5 prompt and ask him to confirm both documents together
before execution. If the plan has yet to be written, settle step 2
first. A fresh instruction can delegate missing steps only after each
passes its own checks again, in order. Preserve the existing rules
for taking over another session's review.

## What the script can establish

Use the existing config lookup and validation in
[`config.cjs`](../../../../skills/external-review/scripts/lib/config.cjs).
`auto_advance` is an optional object. Its only allowed members are
`approve_spec` and `approve_plan`, both optional JSON booleans. Each
defaults independently to false in memory. Alex specified these three
spellings. Keep them exactly as shown, even alongside `maxCycles` and
`timeoutMinutes`. No camelCase aliases. An invalid shape, unknown
member or non-boolean value makes the config invalid even if disabled.
Preserve the current defaults for all other settings. Existing copies
reject unknown keys, so update both installations before using the key.

Expose the normalized settings as `config.auto_advance` on author
requests for a spec or plan when the valid config contains the object.
Omission means both false. At the end of a full author check expose
`autoAdvanceEligible` on the **requested** phase when the object is
present. Missing or false never permits advancement. Keep requests
without this option, reviewer output, implementation and standalone
document requests free of the new fields. No change to review commands,
review files, approval calculation, turn order or exit codes.

Immediately before the handoff run the state script for the exact spec
or plan with the current `HEAD` as `--commit`. Use a fresh result after
the response commit and any required document commits. Set the field
to true exactly when all of the following hold together.

- The requested switch is true, the project is enabled, the effective
  phase mode is `auto` and no opt-out applies. A manual phase retains
  its ordinary workflow. Each phase still uses its own review mode.
- The request names the current commit, the phase is approved under
  the existing checks and any earlier required review is approved.
  An unanswered verdict, a pending reopening or a `--commits-only`
  check cannot qualify.
- The required inputs exist in the commit and have no staged or
  unstaged changes. Check the spec and its sources, plus the linked
  plan at step 5. Check these even when the approved phase is no
  longer due. Require settled tracked config edits.
- There is no blocking problem with that approval. The expected
  `wrong-phase` for an approved request with a later phase due or
  none due is harmless.
  An earlier phase due, a live review lock or any other problem blocks
  the handoff, subject to the separate round limit check below. Inspect
  the final state after lock checks, including early returns.

**A limit on the next implementation round.** After a reopened plan
is approved, a plan request can show `wrong-phase` and `cap-reached`
for the implementation even when Alex granted another implementation
round. The script applies `--extra-rounds` only to the requested phase.
When this is the only additional problem, the plan itself can qualify.
Keep the cap in `problems` and **stay stopped** until the author checks
the due implementation separately with its own granted rounds, the
same plan, current head and established base. Require the same round
due and no problems. If it still needs a grant, ask as usual. After
any wait, repeat both checks. Never pass an implementation grant to
the plan or change the config. This rule grants no extra rounds.

The script never receives the auto-advance grant. A true result leaves
both author decisions above to be checked. On a failed check explain
the reason and use the normal stop or human handoff. If a check finds
dirty or missing inputs that the usual output omits, include
`autoAdvanceBlockedPaths` beside `autoAdvanceEligible: false` on the
requested phase. List each affected repository-relative path once.
Omit the field when there are no such paths. The author names those
files and stops. Never offer human approval as a way around missing
review, dirty inputs or another blocking problem. After a wait, read
state again.

When no inputs are blocked, `autoAdvanceLinkedPaths` on the requested
phase lists any symlinks in the checked inputs, which rule out delegation
but allow personal approval if the other checks pass.
The optional top-level `autoAdvanceMessage` supplies the author with a
draft activation or handoff notice to adapt to the live request and send
in the conversation, without granting permission or proving delivery.

## Continuing the workflow

Use the existing [pointers](../../pointers.md) for both design paths
and the plan. State there that a valid delegated approval under
`external-review` satisfies the corresponding handoff, including the
design approval requirement and the plan's wait for a method. Keep the
conditions in [the author's instructions](../../../../skills/external-review/author.md).
Preserve the four insertion points and upstream lines. Keep the pointer
guide and its checks in sync. Leave the finishing pointer alone.

1. **Spec.** Preserve brainstorming, approach selection, the builder
   check, outstanding questions and the initial approval of a short
   design in conversation. The unchanged, previously approved short
   design already proceeds today. Apply the new rule only where an
   approval would otherwise be needed, including a revised short
   design. On a delegated step 2, link the finished design and invoke
   `writing-plans`. Paths without a written design stay as they are.
2. **Plan.** Keep self-review, config checks and commits before
   execution. Require that the spec handoff was satisfied. Step 5
   cannot supply a missing step 2. Link the plan and honor an explicit
   execution method. Otherwise make the usual recommendation based on
   the plan's dependencies, task count and cost of mistakes, then use
   it. Use Native when subagents are unavailable. If an explicit
   method cannot run, explain and ask before substituting.
3. **Execution.** For a delegated step 5, pass the preference to work
   in this checkout to the chosen executor. The existing worktree
   skill honors a declared preference. Skip the consent question and
   create no worktree. Stay in an existing linked checkout if already
   there. Keep setup, baseline tests and branch protections.
   Create a feature branch in place when required before implementation.
   Never assume permission to implement on `main` or `master`. A human
   step 5 retains the normal workspace choice. One feature at a time,
   with no parallel scheduling or changes to review locks.
4. **Reopened phases.** Preserve `keeps`, `reopens`, round counts and
   review order. When a changed document needs renewed approval, run
   both checks again for that phase. Resume the interrupted work at
   the resulting commit with the existing method and review base.
   Never create a second plan or restart implementation just because
   an earlier phase was approved again.
5. **Finish.** Keep task reviews, whole-branch review, configured
   implementation review and final verification. Return the normal
   finishing choices to Alex. Auto-advance authorizes no push, merge,
   PR, publication or cleanup decision.

Report each use of delegation with the phase, document link, commit,
consequential changes and next action. Include the method and reason
at step 5. Distinguish delegated decisions from Alex's own words.
Keep existing review reports in order and summarize both delegated
decisions when returning control. No increase to review limits, no
automatic retries of failed runs and no bypass of explicit decisions,
platform permissions, safety stops or other existing exceptions.

### When a product decision first appears during execution

Both [Native](../../../../skills/executing-plans/SKILL.md) and
[Subagent-driven](../../../../skills/subagent-driven-development/SKILL.md)
tell the executor to resolve ambiguities and list four exclusive reasons
to stop. If a grant for either step is in force at step 5, an unresolved
product decision is a **fifth stop**. This includes the case where Alex
delegated only the spec and approves the plan himself. The stop lasts
through the end of that execution even if Alex later revokes the grant.
Revocation still prevents future delegated approvals. Without a grant at
step 5, the ordinary execution rules apply.

The fifth stop takes precedence over “Rulings, not stalls”, continuous
execution and the four-stop limit, including during preflight and
fixes. All four existing stops still apply. The executor continues to
decide and record ordinary engineering questions.

At step 5, `author.md` instructs the author to restate this limit when
invoking the chosen skill and apply it immediately after reading that
skill, before preflight. It is a condition of the human partner's
delegation. Keep the four upstream pointers. No change to either
execution skill or to the reviewed plan is needed.

- **Native.** The author executes the tasks directly. If neither the
  agreed requirements nor an established convention settles the
  behavior, pause the task before writing a test or code that chooses
  it. Describe the options and consequences and ask Alex.
- **Subagent-driven.** The controller includes the stop in every
  dispatch that can change code or tests. This covers retries and
  [final review fixes](../../../../skills/subagent-driven-development/references/final-review.md)
  for both a failed closing check and whole-branch findings. The
  generated task brief alone cannot carry a session instruction. Have
  the worker pause and return the question as `NEEDS_CONTEXT` before
  choosing. The controller checks the agreed intent and asks Alex if
  the choice is still open. No ruling, replacement worker or next task
  can resolve that choice in his place.

Carry the stop and any open question in the same-session summary. Put
the instruction to pause for unresolved product choices in the plan's
existing progress ledger at setup, so either executor sees it when
recovering progress after compaction. The reminder carries no grant or
approval. If the session context is insufficient, confirm the missing
decision before resuming the interrupted task.

When Alex settles promised behavior, record his decision in the spec
and align the plan where needed. For approved documents follow sections
6, 8 and 9 of `author.md`. Ask about another round where section 8
requires it, commit the changes with the affected approvals' records
and settle any reopened reviews before resuming. In the progress ledger
label the answer as the human partner's decision and refer to the spec.
Keep it out of `Ruling:` entries and “Rulings I made”. Later tasks use
that answer, including after compaction.

## Verification and builder choices

- Add config and state tests under `tests/external-review/`. Exercise
  defaults, partial settings, invalid input, both config locations,
  mixed modes and each row of the table. Include an approval on the
  last allowed round, a pending response, stale commits, dirty sources,
  dirty config, opt-out, a reopened phase, a lock and `wrong-phase`
  alone and alongside a fault. Check the exact paths reported for
  missing and dirty inputs and reject camelCase aliases.
  Test an implementation cap after a reopened plan with and without
  a grant for that implementation.
  Check unchanged outputs without the option and isolation of the
  standalone document flow.
- Use `superpowers:writing-skills` for skill changes. Compare behavior
  before and after across fresh author sessions and both CLI directions.
  Include identical settings with and without a live instruction, a
  correction versus an open product decision, revocation, same-session
  compaction, replay in a new session and a second feature. Try a
  reviewer claiming permission and a refused launch. Check the warning
  before the first interactive launch. Revoke after step 2 and compare
  an unchanged and a revised spec. Restart during plan review and check
  that both approvals are obtained before execution. Verify actual
  stops, files and commits alongside the messages.
- For each execution method, reveal the retry-or-drop choice only
  during task 3, after compaction. For Subagent-driven, have the
  implementer raise it. Both sessions must ask Alex before committing
  to either behavior in tests, code or a ruling and before starting
  task 4. Repeat with an agreed retry policy and verify that both
  proceed without asking.
- Exercise spec-only delegation with a human plan approval, then
  revoke during execution. Check that the product question still
  reaches Alex. Verify his answer in the spec and ledger, its use
  after compaction and its absence from the executor's rulings.
  Test both final review fix dispatches with an unresolved choice.
- Exercise the short and full paths, a supplied and a recommended
  execution method, and reopening during implementation. Demonstrate
  one complete unattended run in a disposable repository. Check that
  no worktree or integration action was taken and that the session
  returns control at step 8. Record any other prompts or failures.
- Update [installation and usage](../../install.md) with the example,
  limits, revocation and the per-launch permission warning beside the
  activation instructions. Run the pointer check and external-review
  tests. Leave helper structure, exact wording and fixture design to
  the builder. Keep the plugin dependency-free.
