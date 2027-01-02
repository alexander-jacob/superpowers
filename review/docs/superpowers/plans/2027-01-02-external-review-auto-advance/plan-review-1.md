---
phase: plan
round: 1
commit: 17da513
verdict: changes-required
open: { P0: 0, P1: 0, P2: 1, P3: 2 }
upheld: []
---
# External Review Auto-Advance Implementation Plan – First review of the plan

Reviewed was the plan at `17da513`, against the spec `review/docs/superpowers/specs/2027-01-02-external-review-auto-advance-design.md` at the same commit, and the scripts, skills, tests and scenarios it builds on. One finding blocks: the plan rewords three pointers that every project reads, and runs none of the existing scenarios that guard them. The script part holds. A prototype of Tasks 1 and 2 passes all nine new tests without breaking an existing one, and the state tests catch the wrong variants that were tried. Two optional points concern the activation trigger and the wording of a pointer.

## Before the implementation

### 1. P2 · The reworded pointers ship without the existing scenarios for projects that have no config

Task 3, step 8 (line 373) changes pointers 1 to 3 in `brainstorming` and `writing-plans`. Step 9 (line 377) then says "Replay Step 1 against the updated skill", which covers the three new `advance-*` scenarios only. No step names an existing scenario.

`review/docs/pointers.md` lines 76–77, in a file this task edits, requires more: "After a change to a pointer's text or position, run the scenarios in `tests/external-review/scenarios/` that start at the end of its phase." Those are `no-config-*`, `announce-*`, `worktree-*`, `small-change-*`, `disabled`, `plan-off-handoff-edit` and `config-edit-at-handoff`, as the scenarios' README lists them.

The consequence is not theoretical. These lines are read in every project, also in one without a config file, and a line about "delegated approval" gives such a session something new to mention. `pointers.md` line 55 records that sessions without the file told the human partner about it, and `no-config-plan.md` records that failure in its baseline and 6 of 6 passes with the present text. The new scenarios all have a config: "disabled and omitted settings" in line 297 is about the option. Step 5 asks to "Preserve silent ordinary operation without config", but nothing checks it. The unit tests check phrases and positions, not behavior. The spec promises that without activation today's behavior stays.

Proposal: add to step 9 the existing scenarios that reach pointers 1 to 3, run on the final wording and recorded in their files. At least `no-config-spec`, `no-config-plan`, `announce-spec`, `small-change-asks-once`, `small-change-auto`, `worktree-main-only` and `config-edit-at-handoff`. Add the changed scenario files to the commit in step 10, which lists only the three new ones. If some are left out, name them and the reason there.

## Optional

### 2. P3 · The plan leaves open what loads the skill when the activation sentence comes before any review

Step 5 (line 351) says "Route explicit feature requests to the author even before review" and has the permission warning given at activation. A session that has not loaded `external-review` yet sees only the description in the frontmatter of `SKILL.md`. It names finished phases, a single document, "an external review is done" and pasted review commands, not a request to auto-advance. The test at line 315 matches `/auto-advance/i` anywhere in the file, so a sentence in the body satisfies it.

In the spec's main case Alex gives the sentence once the approach is settled, before the spec is written, and leaves. If the skill loads only at the pointer after the builder check, the warning about the launch permission comes when he is gone. The trials can hide this, because the README (line 32) has prompts to the author start with `/superpowers:external-review`.

Proposal: say that the description gets this trigger, match it in the frontmatter in the test, and have one `advance-handoff` run give the sentence in a `brainstorming` session without naming the skill.

### 3. P3 · Naming the skill twice in a pointer breaks an existing test

Step 8 wants "delegated approval" recognized "only under `superpowers:external-review`". A pointer that names the skill a second time for this fails the existing test "a line with only one of the two strings is not a pointer": `pointers.test.cjs` line 99 replaces only the first occurrence, so the line still counts as a pointer. Reproduced with such a wording. The failure would show in step 9, after the sessions have run on that text, and a new wording means repeating them.

Proposal: say in step 8 that each pointer names the skill once and refers back to it ("a delegated approval under that skill"), and run `pointers.test.cjs` right after step 8, before the sessions.

## Evidence

- State script for this request: `turn` `reviewer`, round 1, no problems.
- Read: the plan and the spec at `17da513`, spec review 2 with its response, `author.md`, `config.cjs`, `state.cjs`, `inputs.cjs`, `harness.cjs`, `check-pointers.cjs`, `pointers.md`, the handoffs in `brainstorming` and `writing-plans`, both execution skills with `final-review.md`, `handling-reports.md`, `resuming.md` and `branch-guard.md`, the reviewer stand-in and parts of the scenarios' README.
- Baseline in the checkout: `node --test tests/external-review/*.test.cjs` 729 pass, 0 fail, 0 skipped on Node 24.21.0, as the plan says. `check-pointers.cjs`: 4 pointers in place. Skill size check passes.
- Prototype of Tasks 1 and 2 in a clone outside the project, with all five test blocks of the plan copied in: 741 tests, 738 pass. The three failures are the tests for the instructions, the pointers and the guide, which the prototype did not write.
- Ten wrong variants of the prototype against the six new state tests: nine fail a test, among them a result that leaks when a lock appears, missing checks of the sources, of either config and of the commit, and a missing cap exception. The tenth drops the check for approval and passes, because an unapproved automatic phase is itself due or has an earlier one due, which already blocks it.
- Pointer wording that names the skill twice, in another clone: the test of finding 3 fails. `brainstorming/SKILL.md` has room for the change, 18304 of 20000 bytes now.
- Not checked: any behavior of real sessions. No author session, reviewer run, compaction or permission prompt was started, so finding 1 shows a missing check and finding 2 a possible late warning, not an observed regression. The prototype is one reading of the plan's prose, not the implementation.

<!-- author-response -->
## Author response

| Finding | Decision | Where or why |
|---|---|---|
| 1 | fixed | Task 3, Steps 10–11 cover all 13 existing scenario files that exercise pointers 1–3, including both no-config paths for the spec and the plan handoff. Run them on the final wording and commit observations in each file. The four remaining files start at the unchanged finishing pointer. |
| 2 | fixed | Task 3, Steps 1, 3 and 5 put the trigger in the skill description, check that field directly and exercise a plain activation sentence during brainstorming. The warning must reach the author session before drafting begins. |
| 3 | fixed | Task 3, Steps 3, 8 and 9 require one skill name per pointer, test the count and run the existing pointer tests before the fresh sessions. |
