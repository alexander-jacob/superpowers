---
phase: spec
round: 2
commit: 829f809
verdict: changes-required
open: { P0: 0, P1: 0, P2: 2, P3: 0 }
upheld: []
---
# Skill fingerprint and swapped-role trial – Second review of the spec

I reviewed the design at `829f809` against its intent, the stage 1 workflow and scripts, the install guide and the trial record. Both round 1 cases now have working recovery steps. Two issues remain before planning. An early refresh can leave the author following old instructions, and the proposed stage 1 implementation record conflicts with the current approval state.

## Recheck of review 1

<!-- recheck -->
| Finding | Status | Result |
|---|---|---|
| 1.1 | resolved | Lines 75–84 and 98 now cover a Codex author still on A when Claude Code reports B. Alex refreshes Codex, the author rereads the skill and the retry carries B. |
| 1.2 | resolved | Lines 61–73 distinguish missing and malformed values. With identical copies, a truncated paste leads to a complete retry without a reinstall. |

## Before planning

### 1. P2 · An author refreshed before the refusal comes back skips the reread

Line 73 explicitly covers a difference that has already gone away. Suppose Codex printed A and Claude Code reported B. Alex refreshes Codex to B **before** bringing the refusal back to the same author session. The first state run at line 71 now returns B. Line 73 immediately reprints the command, bypassing the only reread at line 79. The reviewer accepts B even though the author session still holds A's instructions. This matters even for a change confined to `author.md`. For example, `beb223f` changed which phase the author must request after reopening an earlier phase.

Track the fingerprint associated with the instructions the author loaded. On either state run, if the local fingerprint has changed since then, reread `SKILL.md` and `author.md` before acting on the result. Keep the no-refresh advice when the copies agree. Add a variant of the fixture at line 113 that replaces the files before the author receives the refusal and requires a reread before the retry.

### 2. P2 · The stage 1 implementation cannot be kept approved at this commit

Line 88 requires three `keeps` records for the pointer. At `829f809`, the stage 1 state script reports the spec and plan approved, but the implementation already has `approved: false` and `unrecorded-change`. The two paths it names are this feature's spec and first review. Both count as implementation changes for stage 1 because only that feature's own reviews are excluded (`skills/external-review/scripts/lib/inputs.cjs`, lines 16–28).

`skills/external-review/author.md`, lines 232–238, tells the author to omit unapproved phases. Even if added, `keeps: implementation` cannot advance the approved commit past those two paths (`scripts/lib/state-checks.cjs`, lines 185–198). The implementation would still report the same problem after the pointer edit.

Limit the pointer's records to phases the script reports approved immediately before the edit, currently the stage 1 spec and plan. State that the pointer leaves the historical implementation status unchanged. Verify the two document approvals after the edit.

## Evidence

- The reviewer state command at `829f809` returned round 2, reviewer turn, no problems and no source documents. I read the first review and response with `git show HEAD:<path>` and the design and supporting files with `git show 829f809:<path>`.
- I traced the two refresh timings against lines 71–80 and checked `git show beb223f -- skills/external-review/author.md`. I did not change either installation or run the proposed two-CLI trial.
- I ran `state.cjs --role author --cli codex` for the stage 1 plan with `--phase plan --commit 829f809` and with `--phase implementation --base 39d93f0 --head 829f809`. Both reported the same implementation change. Calling `changedInputs` from `07a3277` to `829f809` returned zero paths for spec and plan and two for implementation.
- `node --test --test-name-pattern='keeps: implementation' tests/external-review/state-checks.test.cjs` passed the matching test. The filter skipped 73 others.

<!-- author-response -->
## Author response

| Finding | Decision | Where or why |
|---|---|---|
| 1 | fixed | New section "The author's own copy can change under it": the author remembers the fingerprint of the first state run after it read its instructions, and on every later state run reads `SKILL.md` and `author.md` again when the value has changed, before it acts on the result. The rule stands in section 1 of `author.md`. "What the author does with it" applies it to the run after a refusal first, so a refresh done before the refusal comes back is caught although the two values then agree. Tests add the variant asked for, with a replaced `author.md` whose difference shows in what the author prints |
| 2 | fixed | Confirmed with the state script at `829f809`: spec and plan of stage 1 approved, implementation `unrecorded-change` for this feature's two files. "The stage 1 design": the pointer gets `keeps` records only for the phases reported as approved immediately before the edit, today the spec and the plan; it leaves the status of the stage 1 implementation as it is; the builder checks both document approvals after the edit. A new section "Noticed, not part of this change" records what this shows about implementation approvals in a repository with later features |
