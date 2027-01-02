---
phase: plan
round: 2
commit: dbed057
verdict: approved
open: { P0: 0, P1: 0, P2: 0, P3: 1 }
upheld: []
---
# External Review Auto-Advance Implementation Plan – Second review of the plan

Reviewed was the plan at `dbed057`, against the spec `review/docs/superpowers/specs/2027-01-02-external-review-auto-advance-design.md` at the same commit, the first review with its response, and the skills, tests and scenarios the plan builds on. Nothing blocks. All three findings of the first review are resolved, and the changes stay inside Task 3. One optional point concerns an explicit request in a project where nothing can be delegated.

## Recheck of review 1

<!-- recheck -->
| Finding | Status | Result |
|---|---|---|
| 1.1 | resolved | Steps 9–11 run the 13 existing scenarios that reach pointers 1–3 on the final wording, require silence without a config, and commit the results. The count is right: the four scenarios left out (`announce-finish`, `no-config-finish`, `worktree-no-config`, `worktree-invalid-local`) use only the finishing prompt, whose pointer stays unchanged. |
| 1.2 | resolved | Step 5 puts the trigger in the description, the test reads the frontmatter, and a scenario sends the plain sentence during `brainstorming` without naming the skill. In a prototype the test rejects a trigger that stands only in the body. |
| 1.3 | resolved | Step 8 allows the skill's name once per pointer, Step 3 tests the count, and Step 9 runs the pointer tests before any session. A prototype with the proposed reference passes all 16 pointer tests; one that names the skill twice fails two. |

## Before the implementation

No findings.

## Optional

### 1. P3 · An explicit request in a project without a config can go unanswered

With the new description (Step 5, line 355) the activation sentence loads the skill in every project, also before a spec exists. For a project without a config the instructions then say to keep quiet: Step 5 asks to "Preserve silent ordinary operation without config", and the table in section 1 of `author.md` (line 63) says for `config.status` `none` "Carry on and don't mention it". That silence is meant for the pointers' unprompted check, not for a direct request. Nothing in the plan separates the two, and no scenario sends the sentence without a config: the `no-config-*` runs in Step 10 are "without requesting delegation".

The consequence is a wait that could have been announced: Alex gives the instruction, leaves, and the session stops at step 2 as usual. Nothing wrong gets approved.

Proposal: say in Step 5 that an explicit request gets an answer in the same turn when nothing can be delegated, and that only the unprompted check stays silent. The script can already tell before the spec is written: asked with the path the spec would have, it returned `config.status` `none` without a config, and the settings together with `artifact-missing` with one. The latter is expected at that moment and no reason to stop. Add one `advance-handoff` run that sends the sentence in a project without a config.

## Evidence

- State script for this request: `turn` `reviewer`, round 2, no problems.
- Read: the plan, its diff since `17da513` and the spec at `dbed057`; plan review 1 with its response; `pointers.md`, `check-pointers.cjs`, `pointers.test.cjs`, parts of `skill-files.test.cjs`, the scenarios' README, the four scenarios left out, and the setups and prompts of the 13 that are named. The spec and the skills did not change between the two reviewed commits.
- Baseline in the checkout: `node --test tests/external-review/*.test.cjs` 729 pass, 0 fail, 0 skipped.
- Prototype in a clone outside the project, with both test blocks of Task 3 copied in, the three pointers, their guide, `check-pointers.cjs` and the description changed: `pointers.test.cjs` 16 of 16 pass, `check-pointers.cjs` reports 4 pointers, the skill size check passes, and the frontmatter has 491 of 1024 characters. In `skill-files.test.cjs` 39 of 40 pass; the routing test gets past the description and stops at `auto_advance` in section 1 of `author.md`, which the prototype did not write.
- Two wrong variants of it: the trigger only in the body of `SKILL.md`, and a pointer that names the skill twice. Both fail as the recheck says.
- Finding 1: `state.cjs --role author --phase spec` in two states of a new repository, without a config and with `{}`, both without a spec.
- Not checked: the behavior of real sessions. No scenario was run, so finding 1 shows what the instructions say, not an observed silence. Tasks 1, 2 and 4 are unchanged since review 1 and were not prototyped again.

<!-- author-response -->
## Author response

| Finding | Decision | Where or why |
|---|---|---|
| 1 | fixed | Task 3, Steps 1 and 5 require a same-turn explanation of the remaining waits when an explicit request cannot delegate either step. The new scenario covers a missing config before drafting. The unprompted checks in Step 10 stay silent. |
