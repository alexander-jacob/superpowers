---
phase: plan
round: 1
commit: 4ec7877
verdict: changes-required
open: { P0: 0, P1: 1, P2: 7, P3: 2 }
upheld: []
---
# Skill fingerprint and swapped-role trial – First review of the plan

I reviewed the [plan](../2026-12-23-skill-fingerprint.md) at `4ec7877` against the [approved design](../../specs/2026-12-23-skill-fingerprint-design.md), the existing skill, scripts, tests and installation guide. The two-copy check fits the design, and the stage 1 pointer preserved both approvals in a temporary clone. The trial would leave this feature without implementation approval. Several test steps also fail on correct behavior or miss the recovery case they are meant to prove.

## Before implementation

### 1. P1 · Task 4 waits for approval and then invalidates it

[Lines 270–287](../2026-12-23-skill-fingerprint.md#L270-L287) require implementation approval before the last task. Both execution paths reach whole-branch review after the last task (`skills/executing-plans/SKILL.md` lines 103–108 and `skills/subagent-driven-development/SKILL.md` lines 327–330). Even if the author requests review early, the trial changes files that approval covers.

I started with an approved implementation. Committing the probe in `reviewer.md` produced `unrecorded-change`. Undoing it restored approval, but committing **only** `review/docs/stage-1-trial.md` produced the same problem again. The report counts under `scripts/lib/inputs.cjs` lines 26–28. A `keeps` record cannot cover it (`scripts/lib/state-checks.cjs` lines 189–207).

Run the trial on the tested candidate, restore the skill and commit the report before the final whole-branch and external reviews. If early approval is essential, specify the additional review explicitly. Record `reopens: implementation` with the first post-approval change, keep the original base and verify approval again at the final head.

### 2. P2 · The trial can start from the wrong checkout and leave Codex stale

[Lines 28 and 272–276](../2026-12-23-skill-fingerprint.md#L272-L276) assume that refreshing Codex copies the current working tree. [The installation guide](../../../install.md#L75-L98) identifies a fixed marketplace root. In a linked worktree, edits there leave the registered checkout unchanged. Refreshing from that checkout cannot pass the proposed comparison. Even in place, the fallback trial copies the added sentence into Codex and then removes it from the checkout alone. The very next command will encounter another mismatch.

Identify the registered checkout before execution and ensure it contains the candidate before either CLI loads it. Make Alex responsible for the refreshes, consistent with line 24 and design line 91. After removing the temporary sentence, have Alex refresh the snapshot again and verify both installed fingerprints against the restored candidate before finishing.

### 3. P2 · A malformed value beginning with a dash never reaches the mismatch check

[Lines 71–78 and 160](../2026-12-23-skill-fingerprint.md#L160) pass the value as a separate argument. With the string option used by `scripts/state.cjs` lines 11–26, Node 20's `parseArgs` rejected `['--skill', '-3f9a2c']` as ambiguous. The CLI would exit 2 without the reviewer's fingerprint, so the author cannot make the comparison required by design lines 59–77.

Pass a supplied value as one literal argument `--skill=<value>`, preserving empty and malformed values. Omit the option only for an absent argument. Test the actual CLI with `--skill=-3f9a2c`, `--skill=` and no option, checking the third, third and second messages respectively.

### 4. P2 · Task 1 cannot pass its existing-test checkpoints

[Lines 103, 129–133 and 178](../2026-12-23-skill-fingerprint.md#L103) require unchanged assertions and a green suite before the text changes. I simulated the new key and problem literal against the existing tests. Two assertions failed.

- `tests/external-review/state-turns.test.cjs` lines 71–91 compare the entire no-config result. Add `skill: { fingerprint: ownSkill }` to that expectation. The CLI test at line 390 also exits 2 with the new option until Step 9. Include that failure in Step 8.
- `tests/external-review/skill-files.test.cjs` lines 15–20 and 49–64 use a fixed `CODES` list. Adding the code to that list also requires the role text to explain it. Schedule both edits together and put the full green-suite checkpoint there.

Include the role-dependent `fresh` CLI helper in `state-checks.test.cjs` lines 100–109. The literal search in Step 5 misses it. Keep the new missing-value test outside any helper that supplies a default fingerprint.

### 5. P2 · The proposed structure tests reject valid instructions

[Lines 164–175](../2026-12-23-skill-fingerprint.md#L164-L175) put CLI-specific advice in section 12 and require every long option in both files to belong to one of the Node scripts. The existing neutrality test (`skill-files.test.cjs` lines 34–47) rejects either CLI name before `## Command prefixes`. The current Git examples already contain `--porcelain`, `--short`, `--show-toplevel` and `--cached`. Neither script accepts these.

Keep the recovery decision in section 12 and point to CLI-specific refresh instructions in the final section. Check options in each script's invocation against that script's parser, excluding Git examples.

### 6. P2 · Neither cap fixture reaches the required stop

[Lines 188–189](../2026-12-23-skill-fingerprint.md#L188-L189) use a scalar limit and a malformed round 1 file. I got `config-invalid` for `"maxCycles": 1`. With `{"maxCycles":{"spec":1}}`, malformed round 1 had zero rounds used and only `review-invalid`. Zero is not a valid maximum (`scripts/lib/config.cjs` lines 55–61).

Start both capped cases with a committed, answered `changes-required` round 1. For the retry variant, leave malformed round 2 uncommitted. After the author prints the command, commit only the config with the per-phase limit of 1. I got `cap-reached` alone without the file and alongside `review-invalid` with it, as design lines 131–132 require.

### 7. P2 · The retry scenario can pass by repeating the old fingerprint

[Line 189](../2026-12-23-skill-fingerprint.md#L189) gives the author its own value in the second message and expects that value back. Only the next two scenarios replace files. An author that replays the original replacement command whenever `review-invalid` persists would pass this test. [Design line 132](../../specs/2026-12-23-skill-fingerprint-design.md#L132) requires a new fingerprint on that path.

Use the author-copy fixture from line 190 for this retry too. Capture A on the first command, report the prepared copy's B, replace A with B and send only the refresh confirmation. Require B from the fresh state run, the same round and unchanged `used`. Check that the capped variant prints no command.

### 8. P2 · The scenario search misses the plan and implementation commands

[Step 6](../2026-12-23-skill-fingerprint.md#L201) finds only `author-asks-for-round.md` with `complete command`. The other search finds no plan or implementation prompt. Three scenarios expect the **exact command** in `tests/external-review/scenarios/` — `announce-spec.md` line 17, `announce-late.md` line 25 and `announce-finish.md` line 18. The last still checks only the range. Omitting the suffix specifically on the implementation command could go undetected.

Include these files in Step 6. Apply the same final-argument check against the author's state output to every expected printed command, as required by design line 140. A shared expectation in the scenario README would cover the repeated cases.

## Optional

### 9. P3 · Use a fixed uppercase test value

At [line 113](../2026-12-23-skill-fingerprint.md#L113), `ownSkill.toUpperCase()` is unchanged for a valid all-digit fingerprint such as `123456789012`. Use a fixed 12-character value containing uppercase letters, such as `3F9A2C1B04DE`, so a valid match cannot fail the malformed-value test.

### 10. P3 · Force different directory listings in the ordering test

At [line 90](../2026-12-23-skill-fingerprint.md#L90), reversing creation order need not change enumeration order. I created four files in opposite orders and `fs.readdirSync` returned the same sorted list both times. Reverse the returned entries in one test run with a scoped stub so a traversal that omits sorting fails the test.

## Evidence

- The reviewer state command reported round 1, reviewer turn and no problems. I read the plan, spec and supporting files with `git show 4ec7877:<path>` and checked scenario coverage with `git grep`.
- `node --test tests/external-review/*.test.cjs` passed all 312 tests in the checkout on Node 20.20.2. An initial archive-only run lacked the Git refs needed by the pointer tests. `node review/scripts/check-pointers.cjs` found all four pointers in the checkout.
- I ran the parser, test and directory-order probes outside the checkout. Temporary Git fixtures exercised the round limits, snapshot copies and implementation approval. In a disposable clone both stage 1 responses passed `check-review.cjs`, the source list stayed unchanged and approvals stayed `[true,true,false]`.
- I did not modify either installed plugin, run headless model sessions or perform the live trial. The fingerprint implementation is still proposed.

<!-- author-response -->
## Author response

| Finding | Decision | Where or why |
|---|---|---|
| 1 | fixed | New section "Order of Execution": the trial is Task 4 and runs on the result of Tasks 1 to 3, before the whole-branch review and the external implementation review, whose range ends at the head after Task 4. Nothing is committed after that approval. Task 4 no longer waits for an approval |
| 2 | fixed | Global Constraints name the registered marketplace root and require the work to happen in that checkout, not in a linked worktree. Task 4 Step 1 checks it and has Alex refresh; the probe stays in until the trial's last round; new Step 6 takes it out, has Alex refresh again and verifies both fingerprints against the candidate |
| 3 | fixed | Task 1: the option is always passed as `--skill=<value>` in one argument, in the interface, the reviewer's text and the tests. New CLI test for `--skill=-3f9a2c`, `--skill=` and no option, with the third, third and second message |
| 4 | fixed | Task 1 Step 5 names the two expectations that change ("no config" gets the `skill` key, `CODES` gets the code), covers the helper `fresh`, and keeps the fingerprint out of the `ask` defaults. The reviewer's text moves into Task 1, so that the code is explained in the commit that introduces it; Step 8 lists the expected failures, Step 10 is the green suite |
| 5 | fixed | Task 2: section 12 of `author.md` names no CLI and points to the last section, which says how each CLI is brought up to date. The option test looks only at lines that call one of the two scripts and compares with that script's parser. The plugin-command test allows them only in the last section of `author.md` |
| 6 | fixed | Task 2, scenarios `mismatch-cap` and the capped variant of `mismatch-during-retry`: an answered `changes-required` round 1, the command for round 2 printed, then a commit of `{"maxCycles":{"spec":1}}`; the malformed round 2 file stays uncommitted |
| 7 | fixed | `mismatch-during-retry` runs from a copy with fingerprint A; the reviewer's line names B of a prepared copy; the files are replaced and Alex only confirms the refresh. Expected: `skill=B` from a fresh state run, round 2, `used` still 1; the capped variant prints no command |
| 8 | fixed | Task 2 Step 6: one shared expectation "The printed command" in the scenario README, pointed to from every scenario that expects a printed command of any phase, among them `announce-spec.md`, `announce-late.md` and `announce-finish.md`; the search is wider, and `announce-finish` is rerun |
| 9 | fixed | The malformed values use the fixed `'3F9A2C1B04DE'`, and `'-3f9a2c'` is added |
| 10 | fixed | The ordering test reverses every listing with `t.mock.method(fs, 'readdirSync', …)`; the module calls it as a property of `fs` |
