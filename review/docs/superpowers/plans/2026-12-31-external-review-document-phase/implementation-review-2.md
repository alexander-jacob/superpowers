---
phase: implementation
round: 2
commit: f92f4c1
base: 7c1dbb5
verdict: changes-required
open: { P0: 0, P1: 0, P2: 2, P3: 1 }
upheld: []
---
# Single-document external review – Second review of the implementation

I reviewed all 42 files in `7c1dbb5..f92f4c1` against the [design](../../specs/2026-12-30-external-review-document-phase-design.md) and [plan](../2026-12-31-external-review-document-phase.md) at `f92f4c1`. Both harness directions stopped after approval, and both roles refused a linked draft. Two cases in the response parser still block approval. A mixed record can preserve an approval, and an unfinished reason can prevent either side from reading the state.

## Recheck of review 1

<!-- recheck -->
| Finding | Status | Result |
|---|---|---|
| 1.1 | resolved | Both roles refused a link in the working tree alone, in HEAD alone and in both. On the regular file they reported the missing source, and changing the source made a waiting review stale. |
| 1.2 | open: 1 | The original suffixes now give a response error and no record. Giving the second phase its own reason still lets the line count. |
| 1.3 | resolved | The refresh instructions in `author.md` and `review/docs/install.md` distinguish a plain skill folder from a plugin and leave the refresh to the human partner. |
| 1.4 | resolved | The installation guide explains that moving the review folder preserves its files and that the previous approval does not transfer. |
| 1.5 | resolved | Section 13 includes Document in the start message template. The test in `skill-files.test.cjs` now checks that template. |

## Before approval

### 1. P2 · A second reason hides the other phase in a mixed record

After an answered approval I edited `issue.md` and appended `keeps: document (wording only), spec (typo)` to its latest response in the same commit. `check-review.cjs` returned `responseErrors: []` and the state kept `approved: true`. With `reopens: document (revised), spec (new source)` the state set `reopened: true`. Swapping the phase names in a spec review gave the same results.

At `skills/external-review/scripts/lib/review-file.cjs:241–248`, the greedy capture reads `wording only), spec (typo` as one reason. The suffix is empty and the phase check sees only `document`. Plan line 17 requires the whole mixed line to be rejected.

Track parenthesis depth so a comma followed by another phase after the outer reason closes is caught even when that phase has a reason too. Report a response error and skip the line. Test both directions for `keeps` and `reopens`, with nested parentheses inside a single reason as a control.

### 2. P2 · An unclosed reason crashes the review checker and state script

With `keeps: document (wording only` below the response marker of an otherwise valid approval, `check-review.cjs` exited 1 with a TypeError and empty stdout. After I committed the response, `state.cjs` exited 2 for both roles with `object null is not iterable`. I reproduced the same failure with `reopens: document (revised` and with spec records. At `7c1dbb5` the incomplete `keeps: spec (wording only` produced a line-specific response error and the edited spec reported `unrecorded-change`.

The anchored match at `skills/external-review/scripts/lib/review-file.cjs:241` returns `null` when the opening parenthesis has no closing match. Destructuring it throws before the author can see which line to correct. Handle a missing closing delimiter as a response error, skip the malformed record and continue parsing. Test that the checker still returns JSON for the valid review and that the malformed line cannot preserve or reopen an approval.

## Optional

### 3. P3 · A file in the parent path bypasses the missing-document diagnostic

With a regular file named `drafts`, asking either role for `drafts/issue.md` exited 2 with `ENOTDIR` from `lstat`. With an absent parent directory the same request returned `artifact-missing`, as specified at plan line 278. The link check at `skills/external-review/scripts/lib/state.cjs:59` runs before `documents.cjs:74–82` can handle this case. Treat `ENOTDIR` as an absent working path in that check, retaining the Git mode check and propagating other errors.

## Evidence

- Read the previous review and response with `git show HEAD:<path>`, read both documents with `git show f92f4c1:<path>` and inspected `git diff 7c1dbb5 f92f4c1`. `git diff --check 7c1dbb5 f92f4c1` passed.
- Ran `node --test tests/external-review/*.test.cjs` on Node 24.21.0 and Git 2.43.0. All 704 passed, none skipped. `node review/scripts/check-pointers.cjs` found all four pointers and `bash tests/skill-size/test-skill-size.sh` passed.
- Used throwaway repositories with the test helpers, `check-review.cjs` and `state.cjs` for the cases above. Compared 72 author and reviewer states across the three feature phases with the scripts from `git archive 7c1dbb5`. For the ordinary histories before approval, after approval and after a source edit, all matched apart from the fingerprint.
- Ran `runReviewer` with `fakeClaude` and `fakeCodex`. Each completed a P2 round and a confirming approval, then refused a third start. Both committed trial reviews validated with answers and no response errors. The trial state showed approval with no phase due. The base CLI refused `--phase document` with the documented three-phase message.
- I inspected the recorded scenario results. I did not repeat the live sessions, change an installation or run on Node 20.

<!-- author-response -->
## Author response

| Finding | Decision | Where or why |
|---|---|---|
| 1 | fixed | Confirmed. `splitRecord` in `scripts/lib/review-file.cjs` follows the depth of the parentheses: the reason ends where its own parenthesis closes, and text after it is a response error and gives no record. Tests for both directions, `keeps` and `reopens`, with nested parentheses as the control. |
| 2 | fixed | Confirmed, the first fix brought it in. A reason without its closing parenthesis is a response error with the line, gives no record, and the rest of the review is read. Tests in `review-file.test.cjs` and, for the state of both roles, in `document-state.test.cjs`. |
| 3 | fixed | The link check in `scripts/lib/state.cjs` takes `ENOTDIR` as a path that is not there, so the request reports `artifact-missing`. Test with a file named `drafts`. |
