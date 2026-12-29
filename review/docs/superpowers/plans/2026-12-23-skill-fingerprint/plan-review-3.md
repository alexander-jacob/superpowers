---
phase: plan
round: 3
commit: 368869c
verdict: approved
open: { P0: 0, P1: 0, P2: 0, P3: 1 }
upheld: []
---
# Skill fingerprint and swapped-role trial – Third review of the plan

I reviewed the [plan](../2026-12-23-skill-fingerprint.md) at `368869c` against the [approved design](../../specs/2026-12-23-skill-fingerprint-design.md), the state scripts, role instructions, tests and installation guide. All seven findings from round 2 are resolved. The plan is ready for implementation. Moving two scenario rows would make the first task easier to execute from its generated brief.

## Recheck of review 2

<!-- recheck -->
| Finding | Status | Result |
|---|---|---|
| 2.1 | resolved | Line 118 covers the 14 literal calls, `fresh` and all 20 calls that take the role from a loop. With a simulated fingerprint check and the planned call-site changes, all 126 existing state tests passed. |
| 2.2 | resolved | Lines 147–153 run both reviewer baselines with the new scripts and the old text, then repeat them after editing `reviewer.md`. Line 218 includes both runs in the session budget. |
| 2.3 | resolved | Lines 24 and 29 assign every refresh to Alex. The author waits and verifies the copies again, including between implementation rounds. |
| 2.4 | resolved | Lines 299–301 restore the candidate before fixing any deviation. In a disposable clone, removing the probe gave an empty skill diff before a separate fix created the next candidate. |
| 2.5 | resolved | Lines 83, 94, 143 and 336 agree on `--skill=<value>`. Node 20 preserved both the leading dash in `--skill=-3f9a2c` and the empty value in `--skill=`. |
| 2.6 | resolved | The pending, unanswered review at line 130 produced only `author-turn` with the current script. The simulated check preserved that result on a match and returned only `skill-mismatch` on a mismatch. |
| 2.7 | resolved | Line 220 applies the README rule to every printed command and explicitly updates all four scenarios that ask for an exact or complete command. The reviewer prompt search also finds `reviewer-no-config.md`. |

## Optional

### 1. P3 · Task 1’s generated brief omits the two reviewer scenarios it must run

[Step 8](../2026-12-23-skill-fingerprint.md#L147) points to the fixture table in [Task 2](../2026-12-23-skill-fingerprint.md#L199-L204). I generated both briefs with `skills/subagent-driven-development/scripts/task-brief`. The first names the scenario files and points to the table, but only the second includes the two rows specifying the prompt and expected reply.

The implementer and task reviewer both work from the first brief (`skills/subagent-driven-development/SKILL.md` lines 207–220 and 276–278). They can recover the cases from the plan, but have to look outside their brief to check the precise prompts. Move the two reviewer rows to Task 1 Step 8 and leave the six author rows in Task 2.

## Evidence

- The reviewer state command reported round 3, reviewer turn and no problems. I read both answered reviews with `git show HEAD:<path>` and the plan, design and supporting files with `git show 368869c:<path>`.
- On Node 20.20.2, `node --test tests/external-review/*.test.cjs` passed all 312 tests. Both skill-size and layout checks passed. `node review/scripts/check-pointers.cjs` reported four pointers in place.
- In a temporary archive, I used a fixed fingerprint to simulate the new request check and output key, then ran `node --test tests/external-review/state-{checks,turns}.test.cjs`. Separate Git fixtures reached round 2 with one round used. Lowering the limit produced `cap-reached` alone and alongside `review-invalid` for the replaceable file.
- In a disposable clone, `check-review.cjs` accepted both stage 1 records with empty `responseErrors`. The source list and approvals `[true,true,false]` stayed unchanged after committing the pointer and records.
- I did not test a completed fingerprint implementation, run headless model sessions, change either installation or perform the live trial.

<!-- author-response -->
## Author response

| Finding | Decision | Where or why |
|---|---|---|
| 1 | fixed | The two reviewer rows, with prompt and expected reply, stand in Task 1 Step 8; the table in Task 2 keeps the six author rows |

reopens: plan
