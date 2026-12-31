---
phase: plan
round: 1
commit: 1a6e1a8
verdict: changes-required
open: { P0: 0, P1: 0, P2: 8, P3: 1 }
upheld: []
---
# Single-document external review – First review of the plan

I reviewed [the plan](../2026-12-31-external-review-document-phase.md) at `1a6e1a8` against [the approved design](../../specs/2026-12-30-external-review-document-phase-design.md), its inherited rules and the scripts and tests at that commit. The separate chain and review paths fit the design. The proposed parser can change a feature's approval, the role lookup misses a name check, and the author instructions can lose a source between rounds. Several test steps also need corrections before implementation.

## Before the implementation

### 1. P2 · A mixed record can start preserving a feature approval

Lines 69 and 145 expand the `PHASES` used by `review-file.cjs:241–249`. That parser accepts a list only when every name is known. I approved a spec, then changed it and appended `keeps: spec, document (wording only)` to its response in the same commit. At `1a6e1a8` the feature reported `unrecorded-change`. With Task 1's phase list, the same history gave `phases.spec.approved: true` and made the plan due. Filtering the feature loop alone misses this because `state-checks.cjs:274–283` takes any record that includes `spec`.

Keep the phase vocabulary for feature records separate from that for document records. Reject mixed lists as a whole. Test this history and the equivalent `reopens` case against line 16's compatibility requirement. Also preserve the three-name diagnostic for an invalid feature review header if the JSON is to remain identical (`review-file.cjs:67,99`).

### 2. P2 · The role lookup can list a forbidden review folder

Lines 257, 326 and 347 check the requested file's name, then use `listReviews` on plans found by `plansOfSpec`. That helper returns paths without checking their names. With a valid `drafts/issue.md` and a committed `.git.md` containing `**Spec:** [draft](drafts/issue.md)`, the proposed lookup listed the repository's `.git` directory twice. The feature path refused the same plan before listing it (`state.cjs:417–434`).

Apply `nameFault` to each inferred plan before listing its reviews, as required by [stage 4](../../specs/2026-12-29-external-review-stage-4-design.md) line 68. Extend `document-name.test.cjs:101–122` to check refusal and the absence of a directory read for both roles on a document request. Check the requested name before the missing-file return too, so a missing invalid name gets the same request error.

### 3. P2 · The author checks the intended sources only before round 1

Line 438 puts both preparation and verification under “Before round 1”. The design distinguishes the initial edit at line 63 from the check before each command or harness start at line 65. In a two-round fixture I removed the crash-log link while fixing a P2 and kept the steps link. Round 2 was due with no problem. Changing the log while that review waited left it valid. The script can see only the sources still listed.

Keep preparation before round 1. Require the author to compare the resolved purpose and sources with the intended scope before every request, including retries, and show both above the command or start line. Test a missing intended source on the second round. In automatic mode the comparison must precede launch, including a fast run that skips the start message (`author.md:584–597`).

### 4. P2 · Six existing config tests fail with the fourth default

Line 151 allows changing only a phase error message. With Task 1's defaults I got six failures in `tests/external-review/config.test.cjs` — `defaults`, `mode as one value`, `mode per phase, one missing`, `maxCycles partly given`, `only in main worktree` and `worktree wins`. These compare the complete parsed config, before `describeConfig` filters it.

Name the six tests in Task 1 as the design requires at line 133. Extend `all` at line 13 and the explicit expectations at lines 50, 60 and 65 for `document`. Keep the three-phase feature state assertions in `state-turns.test.cjs:825–841`.

### 5. P2 · The proposed closing line fails the harness check

Line 117 expects `Review 2 of the document: approved. P2: 0, P3: 1.` to parse. After adding the fourth phase, `closingLines` returned `[]` for it. The reviewer must supply all four counts (`closing-line.cjs:7–8`), or `judgment.cjs:89–96` reports `no-closing-line`.

Use `Review 2 of the document: approved. P0: 0, P1: 0, P2: 0, P3: 1.` in the positive test. This parsed with the expected phase and counts.

### 6. P2 · The new problem codes break the suite three tasks before the guides change

Task 3 introduces both codes at line 259 and requires a green suite at lines 301–304. `skill-files.test.cjs:15–21,50–65` checks both the codes reported in the source and their explanations in the guides. With literal reports I got `"purpose-missing" is not in the list`. Adding both codes to `CODES` then gave `"purpose-missing" is not explained`. Task 6's five additions also leave the list unchanged.

Schedule the list update and both guides' code rows with the reports, including the required baseline before changing the text. Alternatively, explicitly defer the explanation check for just those two codes until Task 6 and require full coverage there. Adjust the expected failing tests and the per-task rule accordingly.

### 7. P2 · The source test misses the existing line and can report the wrong failure

The design at line 130 calls for adding a crash log to an existing sources line and changing each target independently during a wait. Lines 198–215 test input selection. Line 276 exercises only the log on its own. Also, `askDocument` at line 251 defaults to the new HEAD after the edit. With that argument the inherited `readPending` reported `review-invalid` for a commit mismatch and skipped the stale check (`state.cjs:140–162`).

Start with the steps link, append the log link to that line and assert both resolved paths. Save the reviewed commit. In separate cases commit only a change to the steps or the log, then call `askDocument(r, { commit })` with that saved id and assert `review-stale` naming the changed file. This worked for each source in the inherited spec path. Also exercise a duplicate purpose alone through the state script for both roles. Line 275 covers only duplicate sources.

### 8. P2 · The copy test stops before the confirming review

Line 340 checks that round 2 is due. It never writes or validates that review. The design at lines 126 and 129 requires a confirming round on the copy. A broken lookup of the copy's previous review would pass the planned assertions and fail only when the second review arrives (`state.cjs:147–149`, `review-file.cjs:288–307`).

Give the copy a purpose, commit the P2 fix with the first response, and check the reviewer's round 2 path and `earlierReviews`. Write the approving review with a recheck of `1.1`, validate it, answer and commit it. Assert approval and no due phase on both sides, with the original still at round 1 and no waiting review. In the inherited path the same round 2 was invalid without its recheck and valid with it.

## Optional

### 9. P3 · Spell out which parts of fingerprint recovery apply to an older reviewer

Line 444 points to the differing-fingerprint steps. Those currently require showing two values and saying either side could be behind (`author.md:534–554`). The three-phase CLI returned exit 2 with no fingerprint. The design at lines 111–115 identifies the reviewer as the older copy in this case. Have the author say that and reuse just the refresh and same-round retry steps. Include that diagnosis in the scenario at line 464.

## Evidence

- Read committed files with `git show 1a6e1a8:<path>` and checked callers and tests with `git grep`. Script references above are under `skills/external-review/scripts/lib/` unless indicated otherwise.
- Ran `node --test --test-reporter=tap --test-concurrency=3 tests/external-review/*.test.cjs` in a temporary clone at `1a6e1a8` with Node 24.21.0 and Git 2.43.0. All 634 passed, none skipped.
- Used a separate temporary export for the phase-list, config, closing-line and problem-code probes. The config tests passed 23 of 29 with the planned defaults. Used throwaway repositories for the approval, path, source and recheck cases. The source and recheck cases used the existing spec behavior the plan reuses.
- Ran the current `state.cjs` with `--phase document` and verified the three-phase error. The new phase is proposed. I did not run live document sessions or the trial.

<!-- author-response -->
## Author response

| Finding | Decision | Where or why |
|---|---|---|
| 1 | fixed | Verified in `review-file.cjs`. `parseReview` takes the phase names from its caller and defaults to the three of a feature, so a feature review reads and reports as today and a mixed list is no record in either kind of file. New global constraint, the interface and the tests in Task 1, the callers in Tasks 1 and 3. |
| 2 | fixed | Task 4: `rolesInFeatures` checks `nameFault` for every plan before it lists reviews, with a test in `document-name.test.cjs` for both roles. Task 3: the name rule now comes before the missing-file return, and its test asks for a file that does not exist too. |
| 3 | fixed | Task 6, `author.md`: preparation stays before round 1, the comparison of purpose and sources comes before every request, also a later round, a retry and a start of the harness. New scenario `document-source-lost`. |
| 4 | fixed | Verified in `config.test.cjs`. Task 1, Step 4 names the six tests, the helper `all` and the three expectations, and keeps the three-phase assertions of `state-turns.test.cjs`. |
| 5 | fixed | Verified in `closing-line.cjs`. The test line has all four counts. |
| 6 | fixed | Verified in `skill-files.test.cjs`. Task 3 adds both codes to `CODES` and a list `NOT_YET_EXPLAINED` that the explanation test skips; Task 6 removes the list with the rows of the guides, so the texts change in one task with their baseline. |
| 7 | fixed | Task 3: the sources test starts from an existing line, saves the reviewed commit and asks with it, and has one case per source. `metadata-duplicate` is also tested for a duplicate purpose alone, for both roles. |
| 8 | fixed | Task 4: the copy test goes through the confirming round, with and without the recheck, to the approval on both sides. |
| 9 | fixed | Task 6: the row says that the reviewer's copy is the older one and which steps of the recovery it takes; the scenario expects that diagnosis. |
