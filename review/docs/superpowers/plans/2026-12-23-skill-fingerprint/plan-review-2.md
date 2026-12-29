---
phase: plan
round: 2
commit: 2605483
verdict: changes-required
open: { P0: 0, P1: 0, P2: 4, P3: 3 }
upheld: []
---
# Skill fingerprint and swapped-role trial – Second review of the plan

I reviewed the [plan](../2026-12-23-skill-fingerprint.md) at `2605483` against the [approved design](../../specs/2026-12-23-skill-fingerprint-design.md), the state scripts, role instructions, tests and trial instructions. Moving the trial before the final reviews fixes the approval problem, and both round-limit fixtures now reach the intended stops. The test migration still leaves 17 failures in a simulation. The reviewer baseline, responsibility for refreshing Codex and handling of fixes during the trial also need decisions before implementation.

## Recheck of review 1

<!-- recheck -->
| Finding | Status | Result |
|---|---|---|
| 1.1 | resolved | Lines 42–48 and 298–305 put the probe, its removal and the report before both final reviews. |
| 1.2 | resolved | Lines 28 and 284–296 use the registered checkout and have Alex refresh and verify both copies before and after the trial. |
| 1.3 | open: 5 | The interface, script calls and CLI tests use the attached form. The closing decision still specifies the split form. |
| 1.4 | open: 1 | The two expectations and `fresh` are covered. The new call-site approach misses requests made in loops over both roles. |
| 1.5 | resolved | Lines 179–191 put the CLI names in the permitted section and check only the options of the script being called. |
| 1.6 | resolved | With one answered round and the per-phase limit lowered to 1, I got `cap-reached` alone and alongside `review-invalid`. |
| 1.7 | resolved | Line 203 now changes A to B between turns and requires a fresh run, B, round 2 and one round used. |
| 1.8 | resolved | Line 215 names all three announcement scenarios and applies the shared suffix check to every phase. |
| 1.9 | resolved | Line 127 uses a fixed uppercase string containing letters. |
| 1.10 | resolved | Line 104 reverses the actual listings. The scoped mock produced different orders on Node 20. |

## Before implementation

### 1. P2 · Task 1 misses 20 requests that select the reviewer at runtime

[Step 5](../2026-12-23-skill-fingerprint.md#L117) finds 14 literal calls and names the CLI helper `fresh`. In `tests/external-review/state-checks.test.cjs`, 20 more calls pass a variable from `ROLES`, including `askSpec(r, { role })` at line 245 and `askCode(r, head, { role })` at line 678. The reviewer iterations will now stop at `skill-mismatch` before reaching the checks they exercise.

I simulated the new check with a fixed fingerprint in a temporary archive. After the listed edits, 17 of 126 state tests failed. For example, the unreadable source test got `skill-mismatch` instead of `inputs-missing`. Supplying the value on the reviewer iterations of those 20 calls brought the result to 126 of 126.

Include the `for (const role of ROLES)` loops in Step 5. Pass a request object with `role` alone for the author and both `role` and `skill: ownSkill` for the reviewer, preserving any other arguments. Keep the missing-value test independent of this fixture.

### 2. P2 · The reviewer baseline already contains the instructions under test

[Task 1 Step 9](../2026-12-23-skill-fingerprint.md#L148) writes the refusal instructions. [Task 2 Steps 2 and 5](../2026-12-23-skill-fingerprint.md#L194-L213) then run `fingerprint-wrong` and `fingerprint-missing` twice with those instructions. Task 2 changes only the author's text unless a later run fails. Both reviewer runs can therefore pass without showing what the change taught the reviewer.

Line 27 requires the workflow in `skills/writing-skills/SKILL.md` lines 163–172 and 276–289. Move the two reviewer baselines to Task 1 before editing `reviewer.md`. Run them with the new state CLI and the previous reviewer text, record the actual responses, then repeat with the new text. Count these runs against the same budget.

### 3. P2 · The refresh instructions assign the same plugin change to two people

[Lines 24–29](../2026-12-23-skill-fingerprint.md#L24-L29) forbid both roles from running plugin commands, then tell the session to remove and add the plugin on Alex's word outside Task 4. This matters if an implementation review calls for a change to `author.md`. The two copies then differ again before the next request, and the author has incompatible instructions about who changes the installation.

Keep the check before each request. When the copies differ, have Alex run the refresh and have the author verify it, including between implementation rounds. That agrees with [design lines 88–93](../../specs/2026-12-23-skill-fingerprint-design.md#L88-L93) and the trial.

### 4. P2 · Fixing a trial deviation can make the restoration check impossible

[Step 5](../2026-12-23-skill-fingerprint.md#L294-L296) allows a deviation to be fixed with a test. Step 6 then requires an empty skill diff against the original candidate and its original fingerprint. In a disposable clone I committed the probe, a separate change to `author.md`, and removal of just the probe. `git diff --name-only <candidate> HEAD -- skills/` still listed `author.md`. The check cannot pass while keeping that fix.

Remove the probe and verify restoration before applying any trial fixes. For a fix that changes the skill, record a new candidate, have Alex synchronize the copies, rerun the affected trial steps and record the result before final review.

## Optional

### 5. P3 · The closing decision still splits the reviewer option

[Line 331](../2026-12-23-skill-fingerprint.md#L331) says `--skill <value>`. Node 20 rejected the two arguments `--skill` and `-3f9a2c` with `ERR_PARSE_ARGS_INVALID_OPTION_VALUE`. The attached form preserved the value. Use `--skill=<value>` here too so the summary matches lines 82, 93 and 142.

### 6. P3 · The review-file precedence test never reaches the competing refusal

[Line 129](../2026-12-23-skill-fingerprint.md#L129) uses a committed, answered review to exercise precedence over `author-turn`. With the current state script, an answered approval gave me `wrong-phase` and an answered request for changes advanced to round 2. A valid pending review gave me `author-turn` (`scripts/lib/state.cjs` lines 172–180 and 239–250). Use that pending file and assert `author-turn` with the matching fingerprint, then only `skill-mismatch` with the wrong one.

### 7. P3 · The scenario search misses several places to link the shared check

The shared expectation in [Step 6](../2026-12-23-skill-fingerprint.md#L215) covers all phases, but the stated search misses `invalid-is-not-approval.md` line 17, `p2-reopens-spec.md` lines 25–27, `plan-off-handoff-edit.md` line 21, `small-change-impl-only.md` line 22, `wait-then-recheck.md` lines 19–20 and `worktree-main-only.md` line 21. Search the expected behavior sections for `command` and `round` as well, or make the README rule apply without requiring an individual link from each scenario.

## Evidence

- The reviewer state command reported round 2, reviewer turn and no problems. I read the answered review with `git show HEAD:<path>` and the plan, design and supporting files with `git show 2605483:<path>`. I checked the searches with `git grep`.
- On Node 20.20.2, `node --test tests/external-review/*.test.cjs` passed all 312 existing tests. The skill-size and layout checks passed. `node review/scripts/check-pointers.cjs` reported four pointers in place.
- I ran the parser, ordering, state and migration probes outside the checkout. In a disposable clone both stage 1 records passed `check-review.cjs` with empty response errors, the source list stayed the same and approvals stayed `[true,true,false]`.
- I did not run headless model sessions or the live trial, change either installation or test a completed fingerprint implementation. The migration probe simulated only the proposed request and output changes.

<!-- author-response -->
## Author response

| Finding | Decision | Where or why |
|---|---|---|
| 1 | fixed | Task 1 Step 5 names three kinds of places: the 14 literal ones, the helper `fresh`, and every call that takes the role from a loop over `ROLES`, with a helper `as(role)` that adds `skill: ownSkill` for the reviewer only and keeps the other arguments. The missing-value test stays independent of it |
| 2 | fixed | The two reviewer scenarios move to Task 1: written in Step 8, run as baseline in Step 10 with the new scripts and the previous `reviewer.md`, run again in Step 11 after the text change. They count towards the same budget of 40 sessions. Task 2 keeps the six author scenarios |
| 3 | fixed | Global Constraints: Alex runs every refresh. The session says that the copies differ, names the two commands, waits and compares again, before every round and also between rounds of the implementation review |
| 4 | fixed | Task 4: Step 5 takes the probe out and verifies the restoration before anything else is changed. Step 6 handles deviations: a fix to the skill makes a new candidate, Alex synchronizes, the affected trial steps are repeated, and the report names the candidates |
| 5 | fixed | "Decisions made in this plan" says `--skill=<value>`, always in one argument |
| 6 | fixed | Task 1 Step 6, "before the review file": a valid pending review in the working tree; `author-turn` with the right fingerprint, only `skill-mismatch` with a wrong one |
| 7 | fixed | Task 2 Step 6: the README rule applies to every scenario without a link from each; only the scenarios that word "exact" or "complete" command themselves are edited |
