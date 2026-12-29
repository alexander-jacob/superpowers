---
phase: plan
round: 1
commit: efbd94e
verdict: changes-required
open: { P0: 0, P1: 0, P2: 11, P3: 1 }
upheld: []
---
# External review, stage 1 — first plan review

**Changes required before implementation.** I checked the [plan at `efbd94e`](../2026-12-23-external-review-stage-1.md#L1-L11) against the [design](../../specs/2026-12-22-external-review-design.md#L20-L48). The proposed opt-out check disables review for this very design. A committed invalid verdict can also pass as approval. The proposed tests also miss cases where a fresh reviewer following the printed command would have to refuse a retry or an extra round.

I tested Git behavior in temporary repositories and ran the existing `task-brief` and `review-package` scripts. The new skill and scripts do not exist at this commit. The state transitions below follow the plan’s rules.

## Before approval

### 1. P2 · Quoting the opt-out marker switches off all three phases

I applied [Task 3’s substring test](../2026-12-23-external-review-stage-1.md#L235-L237) to the design at `efbd94e`. It matched [line 100](../../specs/2026-12-22-external-review-design.md#L100), where the design explains how to record a no. With `{}`, [Task 5](../2026-12-23-external-review-stage-1.md#L371-L376) therefore sets every mode to `off` and returns no phase. The [real-data check](../2026-12-23-external-review-stage-1.md#L537-L543) can miss this because it checks only past spec reviews.

Define one exact, visible decision line and recognize it outside examples and code fences. Test both an explicit opt-out and the design itself. With this plan supplied and no plan review yet, the latter should give `optOut: false` and plan round 1.

### 2. P2 · An answered file can approve a phase without passing validation

[Task 5](../2026-12-23-external-review-stage-1.md#L374-L382) checks the pending round for validity. For an [answered file](../2026-12-23-external-review-stage-1.md#L57), approval needs only the marker in `HEAD` and an approving verdict. I committed a round 1 file with one P2 heading, matching counts, `verdict: approved` and a response. [Task 2 rejects it](../2026-12-23-external-review-stage-1.md#L172-L176), but the [approval baseline](../2026-12-23-external-review-stage-1.md#L487) is already `HEAD`, so the input comparison is empty. A fresh session advances without the [required confirming round](../../specs/2026-12-22-external-review-design.md#L89-L94).

Validate the committed review used to grant approval against its own round, reviewed inputs and preceding response. Stop if that approval is invalid. Also apply reopening records only once their response is committed. [Counting an uncommitted reopening](../2026-12-23-external-review-stage-1.md#L486) can move the turn to spec review while the author still owes the implementation response commit. Test both cases after a session restart.

### 3. P2 · Filtering Git’s displayed filenames misses changed review inputs

I linked `brief.md` and `über.md` from a spec, ran `git mv brief.md old-brief.md` and edited `über.md`. [Task 4’s commands](../2026-12-23-external-review-stage-1.md#L294-L321) gave only `old-brief.md` for the staged rename and `"\303\274ber.md"` for the unstaged edit. After committing, the two-commit diff gave those same names. Neither matches a linked path. The [author’s stale check](../../specs/2026-12-22-external-review-design.md#L288-L295) would miss both changes.

Use `--no-renames --name-only -z` for all three comparisons and split on NUL. That returned both original paths in the fixture. Test a renamed source and a non-ASCII source before and after commit.

### 4. P2 · A fresh spec reviewer cannot find the record that reopened the spec

I approved a spec and a differently named plan, then changed the spec in an implementation response with `reopens: spec, plan`. Only the implementation review contained that record. The author with the plan can select the spec. The [printed spec command](../2026-12-23-external-review-stage-1.md#L565-L572) gives the next session only the spec and commit. [Document lookup](../2026-12-23-external-review-stage-1.md#L372) goes from plan to spec only. Without the plan path, [Task 6](../2026-12-23-external-review-stage-1.md#L486-L488) sees an unrecorded spec change and the reviewer refuses.

Carry the originating plan through a reopened spec request or define an unambiguous lookup by the committed `**Spec:**` link. Run [the scenario](../2026-12-23-external-review-stage-1.md#L594) through fresh reviewer and author calls. With both phases approved, expect `reopens: spec, plan` even if only the spec changed, because [the plan’s reference changed too](../../specs/2026-12-22-external-review-design.md#L297). Verify spec, then plan, then implementation.

### 5. P2 · The reviewer must refuse the very retries marked replaceable

For a malformed untracked round 1, [Task 5](../2026-12-23-external-review-stage-1.md#L377-L382) adds `review-invalid`. [Task 6](../2026-12-23-external-review-stage-1.md#L518-L521) requires `replaceable: true` and no `author-turn`, but leaves that problem in place. [Task 7](../2026-12-23-external-review-stage-1.md#L640-L642) refuses on **any** problem. The [same-round retry](../../specs/2026-12-22-external-review-design.md#L302-L306) cannot write the replacement.

Make `review-invalid` nonblocking for a reviewer only when the file is replaceable and every other check passes. Exclude files with a response marker from `replaceable` itself. Exercise the actual retry for a malformed file and a stale commit, then check that a valid, committed or already answered file stays untouched.

### 6. P2 · A round Alex grants in the author session disappears at dispatch

With `maxCycles.spec: 1` and an answered `changes-required` review, [the extra-round test](../2026-12-23-external-review-stage-1.md#L426-L429) passes `extraRounds: 1` directly. The grant [is never stored](../2026-12-23-external-review-stage-1.md#L822) and neither [reviewer command](../2026-12-23-external-review-stage-1.md#L565-L572) carries it. In a fresh session the reviewer computes one used out of one, gets [`cap-reached`](../2026-12-23-external-review-stage-1.md#L383) and refuses round 2.

Convey the phase-specific grant in the pasted request or enforce the cap on the author side at dispatch. Test the [session grant](../../specs/2026-12-22-external-review-design.md#L144) through the printed command, including a reopened phase, without changing the config. The next ungranted round must still stop.

### 7. P2 · A matching request and header can silently shorten the implementation range

[Task 6](../2026-12-23-external-review-stage-1.md#L488-L489) compares the header’s base to the current request. It never compares that request to round 1. In a fixture with only implementation review enabled, the original range included `upload.js`. Using the first implementation head as the second base left only the spec and review file. Even [upstream’s range checks](../../../../../skills/subagent-driven-development/scripts/review-package#L41-L47) accepted that shorter range. A second header using that same shorter range would pass the base check.

Return the resolved commit and implementation base in [`State`](../2026-12-23-external-review-stage-1.md#L351-L366) as [the design requires](../../specs/2026-12-22-external-review-design.md#L267-L273). Check for a nonempty descendant range before dispatch and recover the [fixed base](../../specs/2026-12-22-external-review-design.md#L139-L140) from the first committed implementation review thereafter. Test a changed request with a matching header, an empty range and an unrelated base. Check that the author stops [before printing a command if either document is absent](../../specs/2026-12-22-external-review-design.md#L105). [The planned missing-input check](../2026-12-23-external-review-stage-1.md#L475-L478) runs only for the reviewer.

### 8. P2 · The plan handoff can miss a staged config deletion

I committed `enabled: false`, ran `git rm --cached .superpowers.review.json` and set the remaining file to `true`. [Task 1’s `git ls-files --error-unmatch`](../2026-12-23-external-review-stage-1.md#L115-L126) returned 1, just as for a never-tracked file. But `git diff --cached --quiet` also returned 1, and a new worktree got `false`. Treating the file as untracked would reverse the setting.

Check the index **and** `HEAD` for tracking. Evaluate edits before [the disabled-project exit](../2026-12-23-external-review-stage-1.md#L624-L625) and reload config after Alex settles them. [Task 6](../2026-12-23-external-review-stage-1.md#L523) tests only an edit flag. Cover [both switch directions at handoff](../../specs/2026-12-22-external-review-design.md#L354), commit and revert, the staged deletion, and a genuinely untracked file. Assert the resulting decision to commit or skip the approved documents.

### 9. P2 · The last comparison before appending a response has no distinct test

[Task 7](../2026-12-23-external-review-stage-1.md#L629) calls for the comparison, but [Task 6](../2026-12-23-external-review-stage-1.md#L484) always checks local edits too. Its [wait tests](../2026-12-23-external-review-stage-1.md#L501-L503) stop before the author makes fixes. I edited the spec locally, then committed a change to its brief by path. The unstaged diff listed the spec both times. Only the commit comparison changed from empty to `brief.md`.

Specify how the author runs the [commit-only check](../../specs/2026-12-22-external-review-design.md#L293-L296) with its fixes present. Add the [required regression case](../../specs/2026-12-22-external-review-design.md#L366). Local fixes alone allow the diff review to proceed. A concurrent brief commit leaves those fixes intact, writes no response marker and stops for Alex.

### 10. P2 · Task 7 needs Task 8’s pointers before it can finish

[Task 7, step 8](../2026-12-23-external-review-stage-1.md#L655-L661) requires Task 8, step 3 before Task 7 can finish. I generated both briefs with `task-brief`. The insertion instructions appeared only in brief 8. Inserting the pointers early would modify [three files owned by Task 8](../2026-12-23-external-review-stage-1.md#L668-L674) and leave them out of Task 7’s commit. The [recommended execution method](../../../../../skills/subagent-driven-development/SKILL.md#L207-L220) gives each implementer one brief and [reviews the task before advancing](../../../../../skills/subagent-driven-development/SKILL.md#L318-L324).

Keep the baselines and standalone role scenarios in Task 7. Move the runs that need real pointers and their recorded results into Task 8 after insertion. Include the [linked worktree with neither config present](../../specs/2026-12-22-external-review-design.md#L375) alongside the two configured cases.

### 11. P2 · The historical review tests depend on commits lost during rebase

I rebased a temporary copy of `review` onto `main` plus one empty commit and cloned the result without local object sharing. All five files in [Task 2’s real-data test](../2026-12-23-external-review-stage-1.md#L199) survived. None of their header IDs, from `95f4b98` to `e142945`, resolved with `git rev-parse --verify <id>^{commit}`. The [post-rebase suite](../2026-12-23-external-review-stage-1.md#L748-L753) will fail if the test uses the real resolver, even with all pointers intact.

Use the injected comparator for the historical format examples. Test short, full and unknown IDs against commits created in a fixture, including a real short-to-full match through the CLI. Keep the original review text intact. Also document how to create local `main` for [the pointer fixtures](../2026-12-23-external-review-stage-1.md#L690-L692). My fresh `review` clone had only `origin/main` until I created the local branch.

## Optional improvement

### 12. P3 · Check where each pointer runs after a rebase

[The check](../2026-12-23-external-review-stage-1.md#L680-L700) counts marker pairs and rejects deletions. In a fixture I inserted the finishing pointer after [Step 1](../../../../../skills/finishing-a-development-branch/SKILL.md#L29-L41). I got one match and zero deletions, even though a failed test could now stop the skill before review. Check each pointer against the surrounding step named in `pointers.md` and add a fixture that moves an intact pointer past that step.

<!-- author-response -->
## Author response

All twelve findings were verified against the plan at `efbd94e`, the design and Git's behavior. None was rejected. The design is unchanged, so no earlier phase is affected.

| Finding | Decision | Where or why |
|---|---|---|
| 1 | fixed | Global Constraints and Task 3: the opt-out is one exact line, `External review: off for this change. <!-- external-review: off -->`, recognized only as a whole line outside code fences. Tests: the marker quoted in a sentence, the line inside a code fence, and the design of this feature all give `false`. Task 6, Step 5 expects `optOut: false` on the real documents. |
| 2 | fixed | Task 6, rule "Approval is validated" and code `approval-invalid`: the committed approving review must pass validation again. Its commit id is not resolved, because of finding 11. Reopening records count only once they are in `HEAD`. Tests: "invalid approval, committed" and "reopening not yet committed", each from a call that shares nothing with earlier ones. |
| 3 | fixed | Task 4, Step 3: all three comparisons use `--no-renames --name-only -z` and split on NUL. Tests: a renamed source, committed and staged, and a non-ASCII source, committed and unstaged. |
| 4 | fixed | Task 3: `plansOfSpec` finds the plans through their committed `**Spec:**` links. Task 5, rule 2: the review files of the feature include those of every such plan, so a spec request needs no plan path. Task 6 tests: "reopening found from the spec alone" for both roles. Task 7: `author.md` item 9 and the scenario `p2-reopens-spec.md` now require `reopens: spec, plan` and run on through spec, plan and implementation with new sessions. |
| 5 | fixed | Task 6, rule "Replaceable": a file with a response marker is never replaceable, and a replaceable file gives the reviewer no problem, so "refuse on any problem" in `reviewer.md` no longer blocks the retry. Tests: the retry seen by both roles, the retry carried out, and three refusals. Task 7: scenario `retry-invalid.md`. |
| 6 | fixed | Task 5, rule 8: the cap is enforced on the author's side only. The reviewer never reports `cap-reached` and reviews what the printed command says. Tests: a granted round seen from a new reviewer process, and the next round stopping again without a grant. Task 7: scenario `granted-round.md`. |
| 7 | fixed | Task 5: `State.request` returns the resolved commit, base and head. Task 6, rule "Implementation range" with the codes `range-empty`, `base-unrelated` and `base-changed`, the last one read from the first committed implementation review. `inputs-missing` now applies to the author before it prints a command. Tests for each. |
| 8 | fixed | Task 1: `configEdits` counts a file as tracked when it is in the index or in `HEAD`. Tests: staged deletion, settled by commit and by revert. Task 5: `documents.commitBeforeExecution`. Task 6 tests: both switch directions, the staged deletion and an untracked file, with the resulting decision. Task 7: `author.md` items 1 and 10 put the edit check first, also in a disabled project, and reload the state afterwards. Task 8: scenario `config-edit-at-handoff.md` extended. |
| 9 | fixed | Task 5 and 6: `--commits-only` runs the comparison without the check for local edits. Task 7: `author.md` item 5 says when the author uses it. Tests: local fixes alone pass, a source committed meanwhile gives `review-stale` with the fixes intact and no response marker. Scenario `change-before-response.md`. |
| 10 | fixed | Task 7 keeps the baselines and the scenarios in which the skill is invoked directly. The scenarios that start at a phase end of an upstream skill moved to Task 8, with their baselines before the pointers are inserted and their results after. `worktree-no-config.md` and `small-change-impl-only.md` are added there. |
| 11 | fixed | Task 2: the test on the real review files injects the comparator and never resolves their commit ids. Short, full and unknown ids are tested through the command line on fixture commits. Task 8: the pointer check and its fixtures fall back to `origin/main`. Task 9: the rebase notes say how to create local `main`. |
| 12 | fixed | Task 8: each pointer has a `before` and an optional `after` line in the script's table, and the check fails when a pointer no longer stands between them. Test: an intact pointer moved below "Step 1: Verify Tests". |
