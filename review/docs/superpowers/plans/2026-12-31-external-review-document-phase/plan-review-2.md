---
phase: plan
round: 2
commit: d08fbdb
verdict: changes-required
open: { P0: 0, P1: 0, P2: 2, P3: 2 }
upheld: []
---
# Single-document external review – Second review of the plan

I reviewed [the plan](../2026-12-31-external-review-document-phase.md) at `d08fbdb` against [the approved design](../../specs/2026-12-30-external-review-document-phase-design.md), its inherited rules and the scripts and tests at that commit. The revised plan settles the eight blocking findings from round 1. Two issues remain before implementation. The harness can accept a closing line that contradicts the review file, and the recovery instructions now cover only one of the two CLIs.

## Recheck of review 1

<!-- recheck -->
| Finding | Status | Result |
|---|---|---|
| 1.1 | resolved | Lines 17, 73 and 122–128 separate the phase lists. Both mixed records left the changed spec with `unrecorded-change` and neither approved nor reopened it. |
| 1.2 | resolved | Lines 276, 304, 350 and 360 cover a missing invalid name and require the inferred plan check before either folder is listed, for both roles. |
| 1.3 | resolved | Lines 464 and 491 require the source comparison on every request, including retries and fast automatic runs, and exercise a lost link before round 2. |
| 1.4 | resolved | Lines 168–170 identify the six config tests and preserve the feature state assertions. The revised config expectations passed with the fourth default. |
| 1.5 | resolved | The full line at 130 parsed as round 2 of the document with all four counts. Finding 1 below concerns the separate comparison with the file. |
| 1.6 | resolved | Lines 309 and 445 defer only the two explanations and restore the check with the guide changes. I verified the intermediate check with both code literals present. |
| 1.7 | resolved | Lines 295–296 cover each duplicate separately and save the reviewed commit. With the inherited spec rules, each source change gave `review-stale` naming just that source. |
| 1.8 | resolved | Line 365 follows the copy through the recheck and both roles' approval. In the inherited path the second review failed without the recheck and passed with it. |
| 1.9 | open: 2 | Lines 470 and 490 now identify the older reviewer correctly. The revised recovery drops the other CLI from the refresh instructions. |

## Before the implementation

### 1. P2 · The harness can accept the wrong verdict or counts for a document

Line 159 says every document reader must pass `[DOCUMENT_PHASE]`, but the caller list there and in Task 3 stops at the checker and the state scripts. Task 5 assigns only the path selection to the harness at lines 389–391 and 413. Two more readers use the feature default.

- `skills/external-review/scripts/lib/judgment.cjs:128` reads the header with `parseReview(text)`. A document header then gives `null`, exactly as line 123 requires. With no header, lines 89–93 compare only the phase and round. [Stage 2, line 149](../../specs/2026-12-26-external-review-stage-2-design.md) requires the verdict and counts to match too.
- `tests/external-review/helpers/fake-codex.cjs:231–235,295–298,324–329` uses that same default to build the closing line. The stand-in leaves no last message for Task 5's clean run. Supplying a matching message by hand would let that test pass while the first problem remains.

I ran the harness with both stand-ins, the new document path selection and a simulated state reporting a valid approval with zero findings. The default message gave `no-last-message`. An explicit line saying `changes-required` with one P2 gave `clean: true`, as did an approval claiming two P3s. With the document vocabulary in both readers the default run was clean and both mismatches gave `closing-line-differs` and moved the file.

Assign both files to Task 5. Use the requested phase from `due` in `judge` and from the request in the stand-in, including its previous-review read at line 214. Keep the clean test with the generated message and add separate wrong-verdict and wrong-count cases that assert the reason and the move.

### 2. P2 · The older-reviewer recovery omits the author's CLI

Line 470 limits the refresh advice to the reviewer, and line 490 changed the scenario from both CLIs to the reviewer alone. The [design, lines 111–115](../../specs/2026-12-30-external-review-document-phase-design.md) requires explaining how to bring **each** CLI to the intended version. The three-phase error establishes that the reviewer predates the phase. It says nothing about whether the author's copy matches the version the reviewer will install.

I checked this with three temporary copies. The three-phase reviewer exited 2 with the exact error. Two copies that both accepted the phase but differed in guide text produced `skill-mismatch` on retry with the first copy's fingerprint. Matching the two copies cleared that refusal.

Keep the new diagnosis and the instruction to print no command. Restore the steps for both CLIs from `skills/external-review/author.md:898–908` in the manual and automatic scenarios. After the refresh, use the installed copy's state for the same round in a fresh reviewer session.

## Optional

### 3. P3 · Task 4 leaves its new name check out of the commit

Lines 346 and 360 extend `document-name.test.cjs`. Neither the focused test command at 369 nor the `git add` paths at 382 include it. The full suite sees the local edit, but the Task 4 commit leaves it for Task 5's broad add at 423. Include that test file in both Task 4 commands. Likewise include `state-checks.test.cjs` from line 128 in the focused run at 150. Those two mixed-record cases should pass on the original code as compatibility checks.

### 4. P3 · A reopened document sends the reviewer looking for a different phase

Line 301 sets `phases.document.reopened` after `reopens: document`. Task 6's changes at line 473 leave `skills/external-review/reviewer.md:71–74` saying that a finding in another phase caused any reopening. For an edit recorded in the document's own latest response, there is no such finding. The repository-wide search already returns unrelated feature records in this checkout.

Scope that instruction to features. For a reopened document, use the record in its own committed review history and check the edit that led to the new round.

## Evidence

- Read the first review and response with `git show HEAD:<path>`, the plan, design and supporting files with `git show d08fbdb:<path>`, and the revision with `git diff 1a6e1a8 d08fbdb`. Checked parser callers and reopening records with `git grep`.
- Ran `node --test --test-reporter=tap --test-concurrency=3 tests/external-review/*.test.cjs` in a temporary clone at `d08fbdb` with Node 24.21.0 and Git 2.43.0. All 634 passed, none skipped.
- Used a separate temporary export for the targeted probes. The config and document suites passed 70 of 70 with the proposed defaults, expectations and review names. The guide checks passed 29 of 29 with the two code literals and the temporary explanation exception. Used throwaway repositories for mixed records, sources, shared approvals and the copy's confirming round.
- The harness probes used the repository's `runReviewer`, `fakeCodex` and `fakeClaude` with a stub for the proposed document state. The fingerprint probes changed only the accepted phase list and a guide byte between copies. I did not run live document sessions or the trial.

<!-- author-response -->
## Author response

| Finding | Decision | Where or why |
|---|---|---|
| 1 | fixed | Verified in `judgment.cjs` and `fake-codex.cjs`. Task 5 now changes both: `judge` and the stand-in read a document review with the document's phase name. The clean run uses the stand-in's own closing line, and two new tests give a wrong verdict and wrong counts and expect `closing-line-differs` and the move. |
| 2 | fixed | Task 6: the row keeps the diagnosis and prints no command, and names the refresh for both CLIs again, with the state script from the installed copy afterwards. The scenario expects that in the manual and in the automatic session. The sentence on section 13 is back in that bullet. |
| 3 | fixed | Task 4's focused run and its `git add` include `document-name.test.cjs`. Task 1's focused run includes `state-checks.test.cjs`, with the note that its two cases pass already. |
| 4 | fixed | Task 6, `reviewer.md`: the instruction on a reopened phase is scoped to features; for a document the reviewer goes by the record in its own latest answered review. |
