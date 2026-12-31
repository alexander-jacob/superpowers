---
phase: spec
round: 1
commit: 8ac2b96
verdict: changes-required
open: { P0: 0, P1: 0, P2: 4, P3: 0 }
upheld: []
---
# Single-document external review – First review of the spec

I reviewed [the design](../2026-12-30-external-review-document-phase-design.md) at `8ac2b96` against its intent, the designs it inherits and the existing scripts and tests. It lists no additional sources. Separate review names work for an unchanged file. The design needs rules for edits to shared files, competing source lines, a refused automatic run and a reviewer that predates the new phase.

## Before the plan

### 1. P2 · Adding the purpose alone can block an approved feature

Lines 16–18 and 46 promise independent rounds even when one file serves both roles. Line 62 has the author write a comment before round 1. The limit at line 82 covers implementation changes, but the problem starts earlier.

In a test repository I committed approving reviews for `drafts/issue.md` as a spec and for a plan that references it. Implementation was due. Committing only the purpose comment made the spec due and produced two `unrecorded-change` problems, one for each approval. Adding `drafts/issue/document-review-1.md` left both problems in place. The plan covers the spec too (`skills/external-review/scripts/lib/inputs.cjs:26–35`), and the feature reads records from its own reviews (`state-checks.cjs:88–96,274–284`).

Distinguish independent rounds from edits to shared inputs. Reuse an existing purpose where possible. For an already approved spec, tell the author how to settle the affected feature approvals under [stage 1](../2026-12-22-external-review-design.md) lines 298–302 when adding metadata or applying fixes. Offer a separate draft if the feature must stay untouched. Test this order of events. In the fixture, recording the comment-only edit with `keeps` in the spec and plan responses preserved both approvals.

### 2. P2 · A second Sources line silently drops evidence from the review

Lines 52–66 allow metadata in the body and in a comment. The author writes the comment, but `documents.cjs:130–135,236–240` reads only the first `**Sources:**` line. With `**Sources:** [steps](steps.md)` in the draft and `**Sources:** [log](log.md)` in an appended comment, the inherited spec check still called a waiting review valid after I changed only `log.md`. Prepending the comment instead lost coverage of `steps.md`.

Have the author reconcile existing fields before writing the comment and verify that `documents.purpose` and `documents.sources` match the intended review before printing the command or launching the harness. Test a draft with an existing sources line and a new crash log. A change to either intended source must make the review stale.

### 3. P2 · The automatic refusal procedure requires a spec

Lines 17, 71 and 87 leave the author with conflicting instructions after a rejected request to run the harness. The third option in [the install guide](../../../install.md) line 215 and `tests/external-review/skill-files.test.cjs:218–252` requires committing an opt-out line to the spec and checking `documents.optOut`. A standalone draft has no spec. Applying the procedure to the draft cannot turn off the document phase. In the shared-file fixture, committing that line instead switched all three feature phases off.

Define what “go on without it” means for a refused document review. For example, end this request as unreviewed, write no opt-out line and leave future requests and feature settings alone. Exercise that reply in a refused automatic session.

### 4. P2 · An older reviewer rejects the phase before checking the fingerprint

The command at lines 43–46 can reach a cached stage 4 copy. In `request.cjs:12,18–23,88–90,128–130` the phase check runs first. With a different valid fingerprint, this checkout returned exit 2 and `state.cjs: phase must be one of spec, plan, implementation` for `document`. The same call for `spec` returned `skill-mismatch`. The [fingerprint design](../2026-12-23-skill-fingerprint-design.md) lines 114–119 treats a phase error as a reason to print the command again. Repeating it cannot update that copy.

For a correctly issued document command, have the author recognize that three-phase error, explain how to check and refresh the installed copies, and wait before retrying the same round. Cover the error in manual and automatic recovery. The fix has to work with the old reviewer already installed.

## Evidence

- Read the committed documents and code with `git show 8ac2b96:<path>` and checked the refusal scenarios with `git grep`.
- Ran `node --test --test-reporter=tap --test-concurrency=3 tests/external-review/*.test.cjs` in a temporary clone at `8ac2b96` with Node 24.21.0 and Git 2.43.0. All 634 tests passed, with none skipped.
- Ran `computeState` and `state.cjs` in throwaway Git repositories. The source checks used the existing spec path that line 61 adopts. With a single source line, changing the log produced `review-stale`. The new phase is still a proposal. I did not run live reviewer sessions.

<!-- author-response -->
## Author response

| Finding | Decision | Where or why |
|---|---|---|
| 1 | fixed | Verified in `inputs.cjs` and `state-checks.cjs`. New section "A file with two roles": `documents.alsoReviewedAs`, one question before the first edit, `keeps` or `reopens` in the feature's own review files, or a copy of the draft. Goal 2 reworded, the test for this order of events added to "Done when". A document that is a source of a spec is named under "Limit". |
| 2 | fixed | Verified in `documents.cjs`: only the first line is read. "What the document is checked against": at most one line of each kind, the new problem `metadata-duplicate`, existing lines are kept and extended, and the author compares `documents.purpose` and `documents.sources` with what is intended before the command or the start. Test added. |
| 3 | fixed | Verified in `install.md` and `author.md` section 13. New section "A refused automatic run": no opt-out line, nothing committed, "This document is not reviewed.", nothing recorded for later requests or for a feature. Scenario added. |
| 4 | fixed | Verified in `request.cjs`: the phase check runs before the fingerprint check. New section "A reviewer that predates the phase": the author recognizes the three-phase error, asks for a refresh as for differing fingerprints and prints no command, in `manual` and after an `auto` run. Test and scenario added. |
