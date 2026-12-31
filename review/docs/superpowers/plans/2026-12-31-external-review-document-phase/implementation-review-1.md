---
phase: implementation
round: 1
commit: 32c7d53
base: 7c1dbb5
verdict: changes-required
open: { P0: 0, P1: 0, P2: 2, P3: 3 }
upheld: []
---
# Single-document external review – First review of the implementation

I reviewed all 41 files in `7c1dbb5..32c7d53` against the [design](../../specs/2026-12-30-external-review-document-phase-design.md) and [plan](../2026-12-31-external-review-document-phase.md) at `32c7d53`. The two-round workflow stopped at approval in both harness directions, and the feature states I compared matched the base. Two cases let a review or approval stand when it should be questioned.

## Before approval

### 1. P2 · A symlinked draft drops its listed sources from the verdict

I committed `drafts/issue.md` as a symlink to the tracked `drafts/real.md`. The latter had a purpose and `**Sources:** [log](log.md)`. Both roles listed `drafts/log.md` and returned `problems: []` while the log was missing. I then committed the log, left a valid document review waiting, committed a change to the log alone and asked as author with the original reviewed commit. The review was still valid. With the same draft as a regular file I got `inputs-missing` and then `review-stale`, as the design requires at line 67.

In `skills/external-review/scripts/lib/state.cjs:500–506`, the working-tree read follows the link. The committed reads in `inputs.cjs:28–34,54–59` see only the link text, as does `git show HEAD:drafts/issue.md`, which printed `real.md`. The reviewer therefore gets metadata from a different file than the one the scripts check.

Refuse a symlink as the document before reading its metadata and direct the caller to the tracked Markdown path. Check the Git entry mode as well as the working path. Test both roles and the regular-file control. This concerns the draft itself, separate from the accepted limit on its review folder.

### 2. P2 · A phase after the reason escapes the mixed-record check

After an answered approval I edited the draft and appended `keeps: document (wording only), spec` to the latest response in the same commit. `check-review.cjs` returned `responseErrors: []` and the state kept `approved: true`. With `reopens: document (revised), spec` the state set `reopened: true`. Putting both names before the reason instead gave the expected response error and `unrecorded-change`.

The parser in `skills/external-review/scripts/lib/review-file.cjs:240–250` stops at the closing parenthesis. The new phase check sees only `document`. Plan line 17 requires a mixed line to yield no record. Require the parser to consume the entire line, report an unmatched suffix as a response error and skip that record. Cover both suffix cases in the parser and state tests, keeping valid parenthesized reasons working.

## Optional

### 3. P3 · Distinguish the two Codex installations in the refresh advice

`skills/external-review/author.md:539,986–993` and `review/docs/install.md:160` direct an older reviewer to the plugin refresh. The [trial](../../../../../tests/external-review/scenarios/document-command.md) at lines 55–57 records why that did not refresh the active copy on this host. This review also loaded the plain folder under `~/.codex/skills/superpowers/`, and the documented plugin cache path was absent. Qualify the plugin steps by installation type and mention refreshing the actual skill folder for a plain copy. Keep the refresh in the human partner's hands.

### 4. P3 · Explain what moving a draft's reviews preserves

`review/docs/install.md:221` recommends moving the folder with a renamed draft to keep its reviews out of plan discovery. After moving both an approved draft and its folder, I got `approval-invalid` at the new path because the reviewed commit lacked that path. Mention that moving the folder preserves the files but the previous approval does not transfer, as the design explains at line 96.

### 5. P3 · Include Document in the automatic start message template

`skills/external-review/author.md:611–613` lists all four phases. The template at line 620 still offers only `<Spec|Plan|Implementation>`. Add `Document` there and check the template alongside the prose in `tests/external-review/skill-files.test.cjs:377–383`.

## Evidence

- Read both documents with `git show 32c7d53:<path>` and inspected `git diff 7c1dbb5 32c7d53`. `git diff --check 7c1dbb5 32c7d53` passed.
- Ran `node --test tests/external-review/*.test.cjs` on Node 24.21.0 and Git 2.43.0. All 700 passed, none skipped. `node review/scripts/check-pointers.cjs` found all four pointers and `bash tests/skill-size/test-skill-size.sh` passed.
- Used throwaway Git repositories with the test helpers, `state.cjs` and `check-review.cjs` for the cases above. Compared 48 author and reviewer states for spec, plan and implementation with the scripts exported from `7c1dbb5`. All matched apart from the fingerprint. The old CLI refused `--phase document` with exit 2 and the documented three-phase message.
- Ran `runReviewer` with `fakeClaude` and `fakeCodex` through a P2, its fix and a confirming approval. Both rounds in both directions were clean. Both committed trial reviews validated with answers and no response errors. The trial's state showed approval and no phase due.
- I inspected the recorded session results. I did not repeat the live sessions, change any installation or run on Node 20.

<!-- author-response -->
## Author response

| Finding | Decision | Where or why |
|---|---|---|
| 1 | fixed | Confirmed. `fillDocumentState` in `scripts/lib/state.cjs` refuses a document that is a link in the working tree or in `HEAD`, for both roles, before its lines are read. Test "a document that is a link" in `document-state.test.cjs`, with the file it leads to as the control. |
| 2 | fixed | Confirmed, also for a feature's review. `parseRecords` in `scripts/lib/review-file.cjs` reads the whole line: text after the reason is a response error and gives no record. Tests in `review-file.test.cjs` and `document-state.test.cjs`, with reasons that hold parentheses. |
| 3 | fixed | The last section of `author.md` and "A single document" in `review/docs/install.md` tell a plugin copy from a plain skill folder, and leave the refresh to the human partner. |
| 4 | fixed | The limit in `review/docs/install.md` says that a moved folder keeps the files and not the approval. |
| 5 | fixed | The template in section 13 of `author.md` names Document, and `skill-files.test.cjs` checks it. |
