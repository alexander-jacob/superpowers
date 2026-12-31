---
phase: document
round: 1
commit: cb415e4
verdict: changes-required
open: { P0: 0, P1: 0, P2: 2, P3: 1 }
upheld: []
---
# An issue draft on a feature branch – First review of the document

I checked `2026-12-31-document-phase-trial.md` at `cb415e4` against its stated purpose, the [document phase design](../../superpowers/specs/2026-12-30-external-review-document-phase-design.md) and the state script at that commit.

The steps reproduce the reported `unrecorded-change`, and the advice to use another branch matches the design. The title misidentifies the state transition, and the explanation excludes two files that the implementation review covers.

## Before it is used

### 1. P2 · The explanation excludes the spec and plan from implementation coverage

Line 28 says the feature's spec and plan are exempt. In `skills/external-review/scripts/lib/inputs.cjs` lines 16–27, `isReviewFile` uses their paths to build the names of the feature's spec, plan and implementation **review files**. Only those review paths are excluded. Starting from the approved feature, I changed the spec alone and then, in a separate run, the plan alone. Each produced an implementation `unrecorded-change` naming the edited file.

This matters when weighing option 2. A maintainer could assume that reviewing a feature's spec or plan as a document cannot affect implementation coverage. The design explicitly includes both files under “A file with two roles” (line 92). Say that the implementation check counts all changed paths except the feature's own spec, plan and implementation review files. The draft and its document reviews both count.

### 2. P2 · The title calls an unrecorded change a reopening

The title and opening (lines 1 and 10) suggest that reviewing the draft reopens the implementation. At step 3, before any document review, I got `approved: false`, `reopened: false` and `unrecorded-change`. Committing the answered document review added a second path to the message and left both flags unchanged. Only after I committed `reopens: implementation` in the feature's review response did `reopened` become true and the problem clear (`skills/external-review/scripts/lib/state-checks.cjs` lines 237–270).

The title sends a maintainer looking for a trigger in the document review workflow and implies the reopening is already recorded. Use “Committing an issue draft after implementation approval triggers `unrecorded-change`” and mention `reopened: false` alongside the actual result on line 24.

## Optional

### 3. P3 · Clarify which commits option 2 would cover

At step 3 there is no `document-review-N.md` yet, so the proposed rule on line 33 cannot match the draft. The review file itself also matters. With the draft already present at implementation approval, committing just `drafts/issue/document-review-1.md` triggered the same problem. To make the comparison clearer, say when the exemption would start and whether it would also exclude the review files themselves.

## Evidence

I read the draft and its linked design with `git show cb415e4:<path>` and checked the branch advice in `skills/external-review/author.md` lines 973–974. I used `git archive cb415e4` and `tests/external-review/helpers/repo.cjs` to create temporary Git histories with `{}` as the config and committed, answered approvals for all three feature phases.

I ran `node <skill>/scripts/state.cjs --role author --phase implementation --document plans/a.md` without range arguments before and after each change. The baseline reported all three approvals. Editing only the implementation review's prose preserved approval. The draft, document review, spec, plan and reopening cases gave the results above. I used fixture reviews and did not run a second CLI or implement the proposed options.

<!-- author-response -->
## Author response

| Finding | Decision | Where or why |
|---|---|---|
| 1 | fixed | Verified in `inputs.cjs`: only the review files are left out. "Why" now says that the spec and the plan count, and the draft and its reviews too. |
| 2 | fixed | The title names `unrecorded-change`. "What happens" says that the commit of the draft is the trigger, and "Actual" gives `reopened: false` and what clears the problem. |
| 3 | fixed | Option 2 says when the exemption would start, that it would cover the review files, and what it would do to a spec or a plan of the feature. |
