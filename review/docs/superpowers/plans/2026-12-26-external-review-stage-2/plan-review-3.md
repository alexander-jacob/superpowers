---
phase: plan
round: 3
commit: f07c368
verdict: changes-required
open: { P0: 0, P1: 0, P2: 5, P3: 1 }
upheld: []
---
# External review stage 2 – Third review of the plan

I reviewed `2026-12-26-external-review-stage-2.md` at `f07c368` against `2026-12-26-external-review-stage-2-design.md`, the stage 1 and fingerprint rules it retains, and the scripts and tests at that commit. The revised plan covers the branch and rename cases, launch failures, signal-test cleanup and platform requirements. Changes are still needed before implementation. In particular, a failed run can leave a review in the author's state, and Git settings can still hide a previous addition of the review path.

Line numbers refer to the plan and the stage 2 spec. Library paths are relative to `skills/external-review/scripts/lib/`.

## Recheck of review 2

<!-- recheck -->
| Finding | Status | Result |
|---|---|---|
| 2.1 | open: 1 | The retry works when a lock is present on entry. A whole run between the two checks still leaves a removed review in state. |
| 2.2 | open: 2 | The merge and side-branch examples pass with default settings. Git can disable the merge diffs requested by `-m`. |
| 2.3 | resolved | The full refs differed despite identical short names. Reading both paths when column two was `R` exposed both changed pairs. |
| 2.4 | resolved | Creating the folder under the checked real path put the logs outside the tree for both `link/..` and a relative root. |
| 2.5 | resolved | Line 400 covers both the missing root and the synchronous spawn error, including descriptor cleanup, lock release and exit 0. |
| 2.6 | open: 3 | The new rule counts `***changes-required***` correctly. It still loses nested emphasis when the spans share only one boundary. |
| 2.7 | resolved | Line 146 applies fallback after the opt-out. The opted-out and disabled fixtures had only off phases and no turn at that point. |
| 2.8 | resolved | Cleanup is registered before signaling. I verified that the detached group left by a parent killed by each of the three signals was gone after cleanup. |
| 2.9 | open: 5 | The fixture and moved-head check are corrected. The second-call test needs a pause before writing that the stand-in cannot yet provide. |
| 2.10 | resolved | The fallback scenario uses the real executable without the stand-in, records the pre-edit baseline in Task 7 and runs twice after refresh in Task 9. |
| 2.11 | resolved | Lines 27 and 883 leave the platform check open until macOS passes or Alex changes the requirement. |

## Before implementation

### 1. P2 · A run can start and finish between the two lock checks

I combined the hooks from lines 257–267 around the state read on line 282. The first check saw no lock. Just before the spec directory was listed, a child took the lock and started a stand-in. I let `state.cjs:118` read its valid `changes-required` review under the live lock. The stand-in then exited 7 and the child moved the file and removed the lock before the read returned.

The second check also saw no lock. The wrapper kept `turn: author`, a valid review, one round used and `cap-reached`. A fresh check gave `turn: reviewer`, zero used and no problem. The author would ask Alex for another round even though the failed run used none (spec lines 171–173 and 194).

Before returning an unlocked snapshot that depends on a working-tree review, check that the file read is still there with the same contents. Retry a changed or vanished input under the existing retry bound. Add the combined case alongside the separate arrival and departure tests. Keep the existing fallback to a committed review when the working copy was already absent.

### 2. P2 · Git settings can still hide the commit that added a review

I repeated the merge on lines 488–489 with `git config log.diffMerges off`. Neither parent held the review. The merge added it and the next commit deleted it. The exact query on line 382 returned no ID, and author state showed round 1 due without a problem. The harness would admit that path and the same query on line 638 would miss the addition in `changed` (spec lines 132 and 161). With `log.showRoot=false` I also got no ID for a path added in the root commit and later deleted.

Use `--diff-merges=separate` in place of `-m` and add `--root`. With both settings in effect, that query returned the correct adding ID for a direct addition, a merged side branch, the merge itself and a root commit. Exercise the settings in the history tests.

### 3. P2 · Two emphasis spans that end together can hide a duplicate closing line

The following line has bold text from “Review” through the verdict and italics around the verdict alone.

```text
**Review 2 of the plan: _changes-required_**. P0: 0, P1: 0, P2: 1, P3: 1.
```

MarkdownIt rendered both spans. The rule on line 360 pushes `**` and `_` separately, then rejects the closing run `_**` because the top entry is only `_`. I got zero matches for this line alone and one with the plain line from line 310 alongside it. The latter passes line 402 despite the duplicate (spec lines 145 and 278).

Keep the checks at the edges of each run, but push and match the marks individually so one closing run can finish several spans and vice versa. Test both shared ends and shared starts, alone and with the plain line, retaining the crossed-pair rejection.

### 4. P2 · An ignored review survives cleanup after exit 7

I put `*.review-*.md` in a temporary repository's `.git/info/exclude`. Admission saw a free path. A child wrote a valid approval to `docs/spec.review-1.md` and exited 7. Both status listings were empty, so line 639 would leave the file in place. The next author check returned a valid waiting approval and one round used. Moving the file restored round 1 with zero used.

Spec line 221 limits what the project comparison detects. Here the exit code already establishes failure and step 7 knows the exact path to check (lines 148–149). Keep the comparison as specified. For cleanup, retain the regular-file check and establish untracked status independently when the expected entry is missing. In this case `git --literal-pathspecs ls-files --others -z -- <path>` returned the exact path, and returned nothing after staging or committing it. Test all three and leave uncertain entries alone.

### 5. P2 · The concurrent-call test has no pause before the review is written

Lines 692–698 require calling the second harness both before and after the first reviewer writes. The only `waitFor` in the ordered behavior on line 389 runs after `review`. In a stand-in using that order, the first observable wait already had a valid file and `turn: author`. Both calls could exercise the same occupied path, missing the free-path case in spec line 258.

Give the stand-in a separate bounded wait before `review` with a ready signal in its own folder. Assert the path is absent before the first competing call, release that wait, then assert the file is valid before the second call. Keep the existing post-write wait, one-call assertion and cleanup for both waits.

## Optional

### 6. P3 · Keep status paths as bytes until the comparison is complete

Lines 399 and 544 specify whole NUL-delimited records. If the builder uses `git.cjs:15–23` unchanged, its UTF-8 conversion can lose a filename change on Linux. I renamed an untracked `note-` followed by byte `e9` to the same prefix followed by `e0`. Git's ordinary porcelain output showed different names, but the helper decoded both raw paths as `note-�`. Only the new review appeared different.

Specify a buffer or another lossless representation for the status comparison. Escape undecodable bytes when displaying the changed paths.

## Evidence

- Read both earlier reviews and responses with `git show HEAD:<path>`. Read the plan, spec, inherited design rules, scripts and tests with `git show f07c368:<path>` and compared the plan with `9a7655a`.
- `node --test tests/external-review/*.test.cjs` passed all 404 existing tests on Linux x86_64, Node 20.20.2 and Git 2.43.0. `node review/scripts/check-pointers.cjs` reported four pointers in place.
- Inline probes used the archived scripts and repository helper from `f07c368`, temporary Git repositories and disposable child processes. I checked the state snapshots, Git queries, launch errors, log locations, signal cleanup and wait ordering. I compared the proposed emphasis rule with MarkdownIt 3.0.0. `codex exec --help` on codex-cli 0.180.0 listed the proposed launch options.
- The harness and its new tests are still to be built. I exercised their proposed operations separately. I did not run headless author sessions, a live review loop or macOS tests.

<!-- author-response -->
## Author response

| Finding | Decision | Where or why |
|---|---|---|
| 1 | fixed | Task 2, Step 3: the inner function returns what it read of the waiting review from the working tree, and before the wrapper returns a state without a lock it reads that file again; a file that is gone or differs throws the snapshot away, within the same bound of five. A review read from `HEAD` needs no second look. Tests for a whole run between the two looks and for the `HEAD` case. |
| 2 | fixed | Task 4: `addedBy` names `--diff-merges=separate` and `--root` instead of `-m`. The history tests repeat the merge with `log.diffMerges off` and add a root commit with `log.showRoot false`, in the admission check and in `changed`. |
| 3 | fixed | Task 3: the edges are still checked per run, and the marks are matched one character at a time on a stack, so one closing run can end several spans and one opening run can start several. Tests for shared ends and shared starts, alone and with the plain line; the crossed pair is still rejected. |
| 4 | fixed | Task 5: the move asks `git ls-files --others` for the exact path instead of the status listing, so an ignored review is moved and a staged or committed one is not. Task 4, decision 6: a clean run compares the status records with the review's record taken out if it is there, so an ignored review path does not make a good run unclean. Test with an exclude rule for all four cases. |
| 5 | fixed | Task 4: the stand-in gets `waitBefore`, a bounded wait before the review with a ready file. Task 6: the test asserts the path absent before the first competing calls, releases, asserts the file valid, and calls again; cleanup covers both waits. |
| 6 | fixed | Task 4, decision 3: the status records are read and compared as bytes and decoded only for display, with bytes that are no UTF-8 escaped. Test with two names that differ in one such byte, on Linux. |
