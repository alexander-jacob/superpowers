---
phase: spec
round: 9
commit: 350157d
verdict: changes-required
open: { P0: 0, P1: 0, P2: 1, P3: 1 }
upheld: []
---
# Skill fingerprint and swapped-role trial – Ninth review of the spec

I reviewed the [design](../2026-12-23-skill-fingerprint-design.md) at `350157d` against its intent, the stage 1 workflow, the scripts, the install guide and the trial record. Both round 8 fixes hold. The [fourth implementation review](../../plans/2026-12-23-skill-fingerprint/implementation-review-4.md) reopened the spec and plan for the installation rule. That rule needs to say when the scripts can enforce it and which refusal a broken link gets.

## Recheck of review 8

<!-- recheck -->
| Finding | Status | Result |
|---|---|---|
| 8.1 | resolved | Line 134 and the [guide](../../../install.md#L101) distinguish a refusal from a valid review. After I changed only the author's copy and then synchronized the reviewer, the valid approval gave `author-turn`. Answering it with `reopens: spec` made round 2 available with one round used. |
| 8.2 | resolved | Line 116 distinguishes absence from a failed read. Removing `author.md` or `lib/config.cjs` produced `skill-mismatch`. A dangling `author.md` and an absent startup module (`lib/request.cjs`) each produced exit 2 with the failing path. |

## Before the next plan review

### 1. P2 · The link rule promises a single refusal even when the check cannot start

[Lines 50–51](../2026-12-23-skill-fingerprint-design.md#L50) promise that both scripts report `the skill folder cannot be used` for every link under `scripts/`. Lines 116 and 174 require `the skill folder cannot be read` for a broken link. The distinction determines whether the author gives instructions for restoring a readable copy or follows the general error row.

I ran both commands in temporary copies of `350157d`.

| Installation | Result |
|---|---|
| `scripts/lib/config.cjs` links to an identical file | Both exited 2 with `cannot be used`. |
| The same link leads nowhere | Both exited 2 with `cannot be read` and `ENOENT`, as the [module tests](../../../../../tests/external-review/fingerprint.test.cjs#L438-L440) require. |
| `scripts/state.cjs` itself leads nowhere | Node exited 1 before the script ran. There was no `state.cjs:` line for the reviewer to relay. |

The entry point also matters when a link resolves. I kept the reviewer's texts at `350157d` and linked its `scripts` directory to the [trial candidate](../../../stage-1-trial.md#L67) at `ad150cb`. That candidate already understands `skill=`, so the reason given at line 27 does not cover it. The reviewer's folder hashed to `9d7dcbbdea2c`. With the candidate author's `2956ae2e4679`, the linked state script reported the author's value and granted round 1. The linked checker accepted the fixture approval. Neither current entry point ran.

Keep the plain-file installation requirement. State that the diagnostic guarantee assumes Node starts an entry point containing the link check. Distinguish a link that resolves (`cannot be used`) from a failure to resolve it (`cannot be read`). For an entry point that cannot start, require stopping and reporting the launch error. Mention in the guide that a link to an older entry point can run that version's checks. Cover the three rows above in the acceptance cases.

## Optional

### 2. P3 · Include a dependency loaded before the state module in the refresh tests

Line 52 covers scripts already in memory. The [replacement test](../../../../../tests/external-review/fingerprint.test.cjs#L331-L351) loads the state module first. That case now correctly asks for a new process. Add a second load order to the spec's tests so the implementation review checks when the first dependency was loaded.

I loaded only `lib/review-file.cjs` from `4d4b879` in a temporary copy, replaced the folder with `350157d` at the same path, then loaded `lib/state.cjs` for the first time. Its [initial snapshot](../../../../../skills/external-review/scripts/lib/state.cjs#L8-L18) saw the new files, while Node reused the old parser. With three heading cells and two separator cells in the round 2 recheck, both calls reported `656cfa765ad8`. The process counted two rounds and took the approval. The fresh CLI reported `review-invalid` and one round used.

The additional test is optional for the spec. The implementation still needs to satisfy line 52 for this case. Require the reused process to stop before counting the review.

## Evidence

- The installed reviewer state command returned round 9, reviewer turn, a review path and no problems. It listed no source documents. I read all eight answered spec reviews and the reopening record with `git show HEAD:<path>` and the design and supporting files with `git show 350157d:<path>`.
- On Node 20.20.2, `node --test tests/external-review/*.test.cjs` passed all 383 tests with no skips. `git diff --check 92552ce 350157d` and `diff -rq` between the installed and checked-out skills were clean.
- I ran the scripts from temporary Git archives against separate projects made with `makeRepo` and `reviewText`. Whole-folder and Markdown links worked. Missing, malformed and unequal fingerprints all refused without a turn or review path. I did not change either installation or repeat the live trial.

<!-- author-response -->
## Author response

| Finding | Decision | Where or why |
|---|---|---|
| 1 | fixed | "The fingerprint": the rule on links now names its two lines (`cannot be used` for a link that leads somewhere, `cannot be read` for one that leads nowhere), says that it holds whenever Node starts an entry script that has the check, and says what happens when an entry script cannot be started: no line of the script's own, the reviewer writes no review and passes on what Node printed. Non-goals: an entry script, or the `scripts` folder, linked to an older version runs that version's checks, and nothing can notice it. Tests: the three rows of the finding are acceptance cases. `reviewer.md` has the row for a script that could not be started, `skill-files.test.cjs` and `fingerprint.test.cjs` have the tests, and the install guide names the two started scripts |
| 2 | fixed | The rule for a process that keeps the scripts loaded says where its comparison starts: with the state module. A module loaded before it is outside, stated as a limit and pinned by a test in `fingerprint.test.cjs`, as the limit under Non-goals is. Only the commands, which start a new process each time, are part of the workflow; I did not extend the check to a load order that only a test harness can produce |
