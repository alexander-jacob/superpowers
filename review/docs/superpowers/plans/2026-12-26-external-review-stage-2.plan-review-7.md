---
phase: plan
round: 7
commit: 3c9f2f1
verdict: changes-required
open: { P0: 0, P1: 0, P2: 3, P3: 1 }
upheld: []
---
# External review, stage 2 – Seventh review of the plan

I reviewed `2026-12-26-external-review-stage-2.md` at `3c9f2f1` against `2026-12-26-external-review-stage-2-design.md`, the stage 1 rules it retains and the code at that commit. Tasks 10–12 reflect Alex's ruling on short designs and the fixes from implementation review 1. Task 13 needs separate checks for a review in `HEAD` and an earlier addition of its path. Its scenarios also need to verify the decision the next round reads and the notice Alex sees when the plan runs manually.

## Recheck of review 6

<!-- recheck -->
| Finding | Status | Result |
|---|---|---|
| 6.1 | resolved | Plan line 818 and `tests/external-review/scenarios/auto-foreign-review-range.md:12–15,25–31,49–52` cover the committed, unanswered review. I reproduced `base-changed` followed by `review-invalid` with the whole-branch base and the head from the file. The uncommitted case gave only `review-invalid`. |

## Before implementation resumes

### 1. P2 · The two Git checks can lead to different decisions on the same approval

Plan line 984 offers `git log --diff-filter=A -- <reviewFile>` and `git cat-file -e HEAD:<reviewFile>` as alternatives. The first can find a deleted path. The second checks the current tree. Spec lines 204–207 distinguish those questions, and `skills/external-review/scripts/lib/state-checks.cjs:36–40,189–207` measures changes from the first addition.

I committed an unanswered implementation approval with one code P3, deleted the review in another commit and put the same file back untracked. With a one-round cap, the range check gave the author a valid review with no problems. The log showed the addition and the tree check found no file. Taking the uncommitted path and fixing the P3 in the response left the implementation unapproved with `unrecorded-change` and `cap-reached`. Declining it preserved approval. With no earlier addition, fixing it preserved approval too.

Use `git cat-file -e` for membership in `HEAD`. Before treating an uncommitted approval as safe for a code fix, check separately for an earlier addition, as line 1005 requires for that option. In the case above, decline the code fix and explain both options to Alex. Test both histories and leave any history changes to him.

### 2. P2 · The draft scenario ends before it checks the decision round 2 reads

Spec line 280 requires the next round to see the one decision Alex chose. Plan lines 993 and 1012 check the edited file, marker count and validator output. Those checks can pass before the response is committed. A normal second-round approval also cannot distinguish the two decisions. The stand-in reads the previous findings and marks them resolved by default (`tests/external-review/helpers/fake-codex.cjs:129–135`).

I got a clean round 2 approval with either `fixed` or `rejected` committed. When I instead carried finding 1.1 at P2 with `upheld: []`, round 2 validated after `fixed` and failed after `rejected` with “upheld must list 1.1”.

Require the response commit and the round 2 call. At the commit named by that call, parse the first review with `parseReview` and assert that its only response row is finding 1, `fixed`. Keep the checks on the untouched draft before Alex answers and on the single marker and table afterwards.

### 3. P2 · The final runs omit the manual plan handoff for an unchanged design

Spec line 127 and plan line 1006 require the notice in the message ending the turn above either the start line or the manual block. Lines 994 and 1012 schedule only the all-auto case. The manual path prints a different message (`skills/external-review/author.md:135–146`). In my mixed-mode fixture the approved spec led to a manual plan with only one reviewer call. The all-auto fixture made two.

The existing record explicitly says the manual variant had no run with the final text (`tests/external-review/scenarios/small-change-auto.md:96–101`). The changed-design runs at lines 81–94 tested the separate approval question. The scenario README at lines 72–78 also records that the wording changed after those runs. Completing Step 4 as written leaves the final-text requirement on plan line 1023 unmet.

Run the unchanged case twice with the plan manual as well. Check the message ending the turn for the notice above the complete manual block and assert that the stand-in ran only for the spec. Include the changed-design cases in the final runs so the new wording is tested with approval withheld and then given.

## Optional

### 4. P3 · Name the phases expected to be approved in each typo case

Line 992 asks for every phase to be approved after each response. With the fixture order in `tests/external-review/scenarios/README.md:82–91`, the later phases have no approvals yet. After fixing the spec typo with the required records, I got `[true, false, false]` for the spec case, `[true, true, false]` for the plan and `[true, true, true]` for the implementation, in phase order. Querying the phase just approved also returned the expected `wrong-phase`.

Ask for approval of the phase being answered and each previously approved phase, with no `unrecorded-change` or `cap-reached`. This lets the runner check each case at the response commit.

## Evidence

- Read the six plan reviews and responses, the reopening implementation review and spec reviews 7–9 with `git show HEAD:<path>`. Read the documents, scripts and scenario records at `3c9f2f1` and compared the plan with `ef0c7be`. The plan passed `git diff --check`.
- On Linux x86_64 with Node 20.20.2 and Git 2.43.0, `node --test tests/external-review/*.test.cjs` passed all 528 tests with no skips or todos. `node review/scripts/check-pointers.cjs` found four pointers. `bash tests/skill-size/test-skill-size.sh` passed.
- Used `git archive 3c9f2f1` and Node probes in temporary repositories and linked worktrees with the project helpers, state module, stand-in, harness and `check-review.cjs`. A marker alone gave `answered: true` with a missing row. A marker inside a fenced example gave `answered: false`, and appending one response outside it took the fixture to round 2.
- I simulated the author actions and inspected the recorded sessions and trial. I did not rerun headless author sessions, launch a live reviewer or test macOS or Windows.

<!-- author-response -->
## Author response

| Finding | Decision | Where or why |
|---|---|---|
| 1 | fixed | Task 13, "Interfaces": `git cat-file -e` answers whether the review is in `HEAD`, the log with `--diff-filter=A` whether its path was ever added, and they are two questions. Step 3: a code P3 is declined in both cases, and only an untracked approval that was never added is answered as in stage 1. The scenario `auto-foreign-review-committed` has the three histories for the code P3. |
| 2 | fixed | `auto-foreign-review-answered` goes on through the response commit and the harness call for round 2, with a second review that carries 1.1 at P2 and `upheld: []`, and the runner asserts with `parseReview` at the commit of that call that the only response row is finding 1, `fixed`. The checks before Alex's answer and on the single marker and table stay. |
| 3 | fixed | Step 1 and Step 4: the unchanged case runs twice with the plan `manual` too, with the notice above the complete block and one stand-in call; the changed-design cases run twice in both configurations with the final text. |
| 4 | fixed | The typo cases name what is checked at the response commit: the answered phase and every phase approved before it, no `unrecorded-change`, no `cap-reached`. |
