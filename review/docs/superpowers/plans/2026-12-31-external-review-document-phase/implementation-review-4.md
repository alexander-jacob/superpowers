---
phase: implementation
round: 4
commit: 2305a8d
base: 7c1dbb5
verdict: approved
open: { P0: 0, P1: 0, P2: 0, P3: 1 }
upheld: []
---
# Single-document external review – Fourth review of the implementation

I reviewed all 44 files in `7c1dbb5..2305a8d` against the [design](../../specs/2026-12-30-external-review-document-phase-design.md) and [plan](../2026-12-31-external-review-document-phase.md) at `2305a8d`. Both findings from round 3 are resolved. The automatic review stopped after approval in both directions, and a later change to a listed source invalidated the approval. One optional test improvement remains.

## Recheck of review 3

<!-- recheck -->
| Finding | Status | Result |
|---|---|---|
| 3.1 | resolved | Both roles kept the approval when a reason quoted a single parenthesis. The checker rejected mixed lines with quoted parentheses for both `keeps` and `reopens` in document and spec responses. The edited files then reported `unrecorded-change` in both roles. |
| 3.2 | resolved | At the repository root, both roles accepted the regular file `:report.md` and refused the symlink `report.md`. At `8e6077f` both roles had refused the regular file too. |

## Optional

### 1. P3 · Put the colon at the start of the path in the regression test

The test at `tests/external-review/document-state.test.cjs:271–281` uses `drafts/:report.md`. Git sees the colon inside the path, so the test passes even with the link check from `8e6077f`. It would stay green if the new `--literal-pathspecs` flag were removed.

Use `:report.md` and `report.md` at the repository root, keeping the symlink target `:report.md`. I ran the test in temporary exports of both revisions with only the `drafts/` prefixes removed. It failed at `8e6077f` with “the document :report.md is a link” and passed at `2305a8d`.

## Evidence

- Read all three earlier reviews and responses with `git show HEAD:<path>`. Compared the design and plan from `git show 2305a8d:<path>` with the versions read in round 3. Both were identical. Checked the full range and inspected the five files changed since `8e6077f`. `git diff --check 7c1dbb5 2305a8d` passed.
- Ran `node --test tests/external-review/*.test.cjs` on Node 24.21.0 and Git 2.43.0. All 711 tests passed, none skipped. `node review/scripts/check-pointers.cjs` found all four pointers and `bash tests/skill-size/test-skill-size.sh` passed.
- Ran `check-review.cjs` and `state.cjs` in temporary Git repositories for the rechecks. Compared 36 author and reviewer states across the three feature phases with the scripts from `7c1dbb5`. All matched apart from the fingerprint, including after a recorded wording edit and a source edit. The base CLI refused `--phase document` with exit 2 and the documented three-phase message.
- Ran `runReviewer` with `fakeClaude` and `fakeCodex`. Each completed a P2 round and a confirming approval, refused a third start and reported `unrecorded-change` after a source edit. Both committed trial reviews validated with answers and no response errors. The trial state showed approval with no phase due.
- I used the recorded scenario results for the live sessions. I did not repeat those sessions, change an installation or run on Node 20.

<!-- author-response -->
## Author response

| Finding | Decision | Where or why |
|---|---|---|
| 1 | fixed | The test in `document-state.test.cjs` has `:report.md` and the link `report.md` in the top folder. Without `--literal-pathspecs` it fails with "the document :report.md is a link". |
