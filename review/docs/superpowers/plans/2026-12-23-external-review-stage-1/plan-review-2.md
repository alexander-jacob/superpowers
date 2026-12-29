---
phase: plan
round: 2
commit: 39e1948
verdict: changes-required
open: { P0: 0, P1: 0, P2: 7, P3: 3 }
upheld: []
---
# External review, stage 1 — second plan review

**Changes required before implementation.** [The revised plan](../2026-12-23-external-review-stage-1.md#L1-L11) resolves ten of the twelve [round 1 findings](plan-review-1.md#L89-L107). A rebase can still carry approval onto changed inputs, and a fresh reviewer can still miss a reopening when the plan name contains non-ASCII characters.

## Recheck of round 1

<!-- recheck -->
| Finding | Status | Result |
|---|---|---|
| 1.1 | resolved | [The whole-line test](../2026-12-23-external-review-stage-1.md#L242-L243) found zero opt-outs in this design. [Task 3](../2026-12-23-external-review-stage-1.md#L257-L259) also tests quoted and fenced examples. |
| 1.2 | open: 1 | [Task 6](../2026-12-23-external-review-stage-1.md#L509-L513) now catches the inconsistent P2 count and ignores uncommitted reopening records. It still accepts any historical commit and base. |
| 1.3 | resolved | I repeated the rename and non-ASCII cases. [The revised diffs](../2026-12-23-external-review-stage-1.md#L325-L335) returned the original source paths before and after commit. |
| 1.4 | open: 3 | [The reverse lookup](../2026-12-23-external-review-stage-1.md#L244) finds an ordinary differently named plan. Git still quotes some names in the command’s output. |
| 1.5 | resolved | [The retry tests](../2026-12-23-external-review-stage-1.md#L546-L552) clear the reviewer’s problems only for replaceable files and protect responses. |
| 1.6 | resolved | [Only the author enforces the cap](../2026-12-23-external-review-stage-1.md#L399). [A fresh reviewer](../2026-12-23-external-review-stage-1.md#L445-L447) can take the granted round. Finding 6 concerns the next phase. |
| 1.7 | resolved | [The range checks](../2026-12-23-external-review-stage-1.md#L514-L517) compare later requests to the first base. [The tests](../2026-12-23-external-review-stage-1.md#L560-L563) cover matching but shortened requests, empty and unrelated ranges, and missing documents before dispatch. |
| 1.8 | resolved | After a staged deletion, [the new commands](../2026-12-23-external-review-stage-1.md#L129) found the path in `HEAD` and the change in the index. [The handoff](../2026-12-23-external-review-stage-1.md#L674) now reloads the config after Alex settles the edit. |
| 1.9 | resolved | [The separate comparison](../2026-12-23-external-review-stage-1.md#L557-L559) allows local fixes and catches a concurrent source commit. [The author](../2026-12-23-external-review-stage-1.md#L669) leaves the response unwritten. |
| 1.10 | resolved | I regenerated both briefs. [Task 7](../2026-12-23-external-review-stage-1.md#L695) can finish with direct invocations. [Task 8](../2026-12-23-external-review-stage-1.md#L735-L751) owns all pointer scenarios, including the linked worktree without config. |
| 1.11 | resolved | [Historical format tests](../2026-12-23-external-review-stage-1.md#L202-L205) inject the comparator and CLI tests use fixture commits. [Pointer fixtures](../2026-12-23-external-review-stage-1.md#L753) can use `origin/main`. Finding 9 covers the separate final command. |
| 1.12 | resolved | [The pointer table](../2026-12-23-external-review-stage-1.md#L731-L733) now bounds each insertion. [The moved-pointer test](../2026-12-23-external-review-stage-1.md#L761) covers the original counterexample. |

I checked Git behavior in temporary repositories and ran the existing `task-brief` and `sdd-workspace` scripts. The external review scripts are still planned. Their expected behavior below follows the rules at `39e1948`.

## Before approval

### 1. P2 · A rebase can change the request underneath a committed approval

I committed an approval for a spec whose linked brief set a 5 MiB limit. On `main` I raised that limit to 10 MiB, then rebased the spec and its approval without conflict. The original reviewed commit still showed 5 MiB locally. The rewritten response commit’s parent showed 10 MiB. The [baseline-to-HEAD diff](../2026-12-23-external-review-stage-1.md#L513) was empty, and [the unconditional comparator](../2026-12-23-external-review-stage-1.md#L511) would accept either ID. In a fresh clone the original ID no longer resolved.

Keep the stub in the parser fixture. In live state, verify the [reviewed inputs against the response commit’s parent](../../specs/2026-12-22-external-review-design.md#L295-L297), allowing intervening unrelated commits and recorded fixes in the response itself. Verify the implementation base too. If a rewrite makes the inputs unverifiable, stop for Alex or require a new review. Test both a changed brief and an unrelated upstream edit.

### 2. P2 · Two plans for one spec can share an approval

I committed `A.md` and `B.md` linking the same spec, enabled only plan review and committed an answered approval for A. [Task 5](../2026-12-23-external-review-stage-1.md#L388-L396) groups both plans’ files, counts answered files by phase and takes the latest verdict. For a request about B, A supplies one approval and the diff from that approval to `HEAD` is empty. B has no review file. If A instead required changes, counting its round would start B at round 2 without a B round 1 to recheck.

Use the reverse links to find records affecting the shared spec. Scope plan and implementation rounds, approvals, caps, rechecks and reopening decisions to the requested plan. Extend [the two-plan fixture](../2026-12-23-external-review-stage-1.md#L260) through both verdicts. B must start at round 1 with no earlier reviews.

### 3. P2 · The reverse lookup loses a reopening under a non-ASCII plan name

With `über.md` linking the spec, [the planned grep](../2026-12-23-external-review-stage-1.md#L244) returned `HEAD:"\303\274ber.md"`. Passing that result to `git show` exited 128. With `git grep -lz -F '**Spec:**' HEAD`, the result was `HEAD:über.md` followed by NUL. I could read the link and find `reopens: spec, plan` in `über.implementation-review-1.md`.

Split the NUL-delimited output and remove the literal `HEAD:` prefix. Run [the spec-only recheck](../2026-12-23-external-review-stage-1.md#L555-L556) with this filename for both roles.

### 4. P2 · A small-change opt-out can lose its plan link in a new worktree

I committed the short spec with the exact opt-out line, left its plan untracked as upstream does and created a linked execution worktree. This follows [the mode calculation](../2026-12-23-external-review-stage-1.md#L387-L389) and [the handoff](../2026-12-23-external-review-stage-1.md#L674). All modes are off, so `commitBeforeExecution` is false. The worktree contained the config and spec. [`sdd-workspace`](../../../../../skills/subagent-driven-development/scripts/sdd-workspace#L161-L168) exited 2 with `no such plan file: A.md`. A fresh author given the project-relative plan path also lacks the link needed to [recover Alex’s no](../../specs/2026-12-22-external-review-design.md#L100).

Preserve the marked spec and its plan link across the handoff in an enabled project. Once I committed the plan too, the next worktree contained both files and `sdd-workspace` succeeded. Extend [the no scenario](../2026-12-23-external-review-stage-1.md#L746) through fresh execution and finishing. Keep disabled projects on the upstream path.

### 5. P2 · A P3 wording fix can force two new rounds

[The new author instruction](../2026-12-23-external-review-stage-1.md#L673) says a fix changing an approved spec records `reopens: spec, plan` when both phases are approved. Suppose an approving implementation review has one P3 typo in that spec and both earlier phases used their last round. Following the instruction triggers a cap stop for an optional correction.

Limit that instruction to P2 or worse. For a P3 wording change record [`keeps` with a reason for each affected phase](../../specs/2026-12-22-external-review-design.md#L250-L264). Pair [the P2 scenario](../2026-12-23-external-review-stage-1.md#L630) with the typo at the cap and assert [no confirming round](../../specs/2026-12-22-external-review-design.md#L97-L99).

### 6. P2 · An extra spec round can also raise the plan cap

[The author passes the grant for the rest of the session](../2026-12-23-external-review-stage-1.md#L665). [The script adds it to whichever phase is requested](../2026-12-23-external-review-stage-1.md#L390). Set both caps to one, grant one more spec round and approve spec round 2. In the same session, passing `--extra-rounds 1` for the plan now gives it a maximum of two. A first plan verdict of `changes-required` leaves one round and bypasses [the required stop](../../specs/2026-12-22-external-review-design.md#L144).

Track grants by feature and phase in the author session. Pass only the requested phase’s total, including when returning to a reopened phase. Extend [the grant scenario](../2026-12-23-external-review-stage-1.md#L631) through the first plan verdict.

### 7. P2 · A local edit to an earlier response can hide a dispute

[The CLI finds the previous file by name](../2026-12-23-external-review-stage-1.md#L158). [The listing reports dirty reviews](../2026-12-23-external-review-stage-1.md#L238), but the request checks do not say which version supplies previous decisions. I committed `rejected` for finding 1.1 and changed just that cell to `fixed` locally. The spec input diff stayed empty. With `open: 1` pointing to a P2, [the validation rule](../2026-12-23-external-review-stage-1.md#L169) requires `upheld: ["1.1"]` from `HEAD` and `upheld: []` from disk. Reading the local copy would bypass [Alex’s ruling](../../specs/2026-12-22-external-review-design.md#L145).

Read earlier reviews and responses from the committed snapshot consistently in the skill, state script and validator, or stop on a dirty earlier review. Test both staged and unstaged edits and preserve them.

## Optional improvements

### 8. P3 · Check the reviewer’s turn before allowing a write

[No config](../2026-12-23-external-review-stage-1.md#L387) gives `turn: 'none'` and `problems: []`. [The retry rule](../2026-12-23-external-review-stage-1.md#L510) equates empty problems with permission to write. Require `turn: 'reviewer'`, a concrete review path and no blocking problems. Test a pasted command after the config disappears.

### 9. P3 · Use the same base for Task 8’s final diff

In a fresh clone of `review`, [the final `git diff main --stat`](../2026-12-23-external-review-stage-1.md#L776) exited 128 with `bad revision 'main'`. The same command with `origin/main` succeeded. Use [the pointer check’s fallback](../2026-12-23-external-review-stage-1.md#L719) here too, before Task 9 documents branch creation.

### 10. P3 · Keep the temporary config until both real-data checks finish

[Task 6, step 5](../2026-12-23-external-review-stage-1.md#L585-L589) deletes the temporary config after the spec invocation, then asks for a plan invocation with a non-null phase. [Without the file](../2026-12-23-external-review-stage-1.md#L387), state returns immediately. Run both enabled checks before removing the temporary file.

<!-- author-response -->
## Author response

All ten findings were verified against the plan at `39e1948`, the design and Git's behavior. None was rejected. Finding 4 is fixed in a different way than the review proposes. The design is unchanged, so no earlier phase is affected.

| Finding | Decision | Where or why |
|---|---|---|
| 1 | fixed | Task 6, rule "Approval is validated", now three checks: the form, that the header's commit and base still exist (`approval-unverifiable` if not), and that the reviewed inputs equal those in the parent of the review file's first commit (`approval-invalid` with the paths if not). Tests: a rebase onto a changed brief, a rebase onto an unrelated edit, and a fresh clone after a rebase. Task 2 keeps the injected comparator for the parser fixture. Task 9: the rebase notes say what a rebase does to approvals. |
| 2 | fixed | Task 5, rule 2, "One plan per request": rounds, approval, caps and earlier reviews of the plan and the implementation come only from the requested plan's files. Only records about the spec are shared. Tests: two plans with A approved and with A needing changes, B starts at round 1 with no earlier reviews. |
| 3 | fixed | Task 3: `plansOfSpec` uses `git grep -lz`, splits on NUL and removes the `HEAD:` prefix. Test with `über.md`, read back from `HEAD`. |
| 4 | fixed | Fixed without committing the plan. The design commits documents before execution only when the implementation phase is not `off`, and an opted-out change is `off` in all phases, so committing its plan would change the design and what upstream does for that change. Instead, Task 5, rule 2, "A plan that is only in the main worktree": when the requested plan is not in the worktree, the script looks for it in the main worktree, by the same relative path or the absolute one, and uses it only to find the spec's opt-out line. A new session in the execution worktree then finds Alex's no. `sdd-workspace` failing on a relative path to an uncommitted plan is upstream's own behavior, which passes the absolute path. Tests: relative and absolute path from a linked worktree, and the same without an opt-out, which stays `artifact-missing`. Task 8: the no scenario runs on through execution and finishing. Also new: with the project disabled or all phases `off` in the config, no document is looked for. |
| 5 | fixed | Task 7, `author.md` item 9: `reopens: spec, plan` only for a finding of P2 or worse. A P3 or wording fix gets one `keeps` line per affected phase and no round. Scenario `p3-keeps-at-cap.md`. |
| 6 | fixed | Task 7, `author.md` item 1: grants are counted per feature and phase, and `--extra-rounds` carries the requested phase's total only. Scenario `granted-round.md` runs on through the first plan verdict. |
| 7 | fixed | Task 6, rule "Earlier reviews come from `HEAD`" and code `earlier-review-dirty`: answered reviews are read from `HEAD` everywhere, and a staged or unstaged edit to one stops both roles and is left as it is. Task 2: `check-review.cjs` reads the previous file from `HEAD`. Task 7: `reviewer.md` reads earlier reviews from `HEAD`. Tests for staged and unstaged edits in Tasks 2 and 6. |
| 8 | fixed | Task 7, `reviewer.md` item 1: writing needs `turn: 'reviewer'`, a review path and no problem. Scenario `reviewer-no-config.md`. |
| 9 | fixed | Task 8, Step 5: the diff uses `main`, or `origin/main` when there is no local `main`. |
| 10 | fixed | Task 6, Step 5: the temporary config stays until both commands have run. |
