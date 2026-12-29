# Stage 4 trial

Stage 4 puts the reviews of a spec or a plan into a folder beside the document. This file records the move of the reviews that existed, the one check of this repository's history at the switch, and one real round in each direction and mode with the switched scripts.

- **Versions:** Claude Code 2.1.358, codex-cli 0.180.0, Node 20.20.2, Git 2.43.0, bubblewrap 0.11.1, on Linux 7.0.0 (TUXEDO OS).
- **Fork:** `review`, base of the implementation `8593367`, skill fingerprint `a9120cf87f3f` from the commit of the texts (`51a04be`) on.

## The move

`review/scripts/move-reviews.cjs` ran twice and is deleted since.

| Run | Commit | Output |
|---|---|---|
| The reviews of stages 1 to 3 and of the fingerprint | `340e9ea`, before stage 4 | 77 files moved, 575 relative links rewritten (from the commit message) |
| Stage 4's own reviews: 3 of the spec, 4 of the plan | `0fdd067`, the switch | `7 files to move, 16 links to rewrite in 7 files`, then `moved; all 771 links to tracked files name the same file as before` |

Before the second run the script got a check that every moved file has as many lines as before (`652472b`). It passed for the 7 files. The 77 files of the first run were moved before the check existed. For them the diff of `340e9ea` was read instead: it changes link targets only, so no line was added or removed.

The spec and the plan of stage 4 were unchanged by the second run, and no file under an old name is tracked.

## The check at the switch

Made once, on 2026-12-29 at `51a04be`. It is no test of the suite, because it names commits of this history, and those go when the branch is rebased (`review/docs/rebase.md`).

- **The dates of the moved reviews.** For each of the 77 review files outside the two folders of stage 4, `firstCommit` names a commit that is an ancestor of `340e9ea^`: 77 of 77 are dated before the move.
- **The approvals of the closed documents.** The author's state script reports spec and plan as approved for all four, with the rounds that the old scripts counted at `3c4ddfa`:

  | Plan | Spec rounds | Plan rounds |
  |---|---|---|
  | `2026-12-23-external-review-stage-1.md` | 7 | 6 |
  | `2026-12-23-skill-fingerprint.md` | 10 | 6 |
  | `2026-12-26-external-review-stage-2.md` | 10 | 9 |
  | `2026-12-28-external-review-stage-3.md` | 3 | 3 |

- **Stage 4 itself,** after the switch: spec and plan approved, with 3 and 4 rounds, the number of files in their folders.

## The copies

Claude Code reads the plugin from the checkout. Alex refreshed Codex's copy on 2026-12-29, after the commit of the texts and before the four rounds. `diff -rq skills/external-review ~/.codex/plugins/cache/superpowers-dev/superpowers/7.1.0/skills/external-review` then printed nothing, and both copies have the fingerprint `a9120cf87f3f`.

## Four rounds

On 2026-12-29, one after the other, each in a fixture of its own: the scenarios' fixture with commits 1 and 2 and the spec without a flaw, `m1` and `m2` with the config `{}`, `a1` and `a2` with `{"mode":"auto"}`. Every command ran without the `CLAUDE*` and `ANTHROPIC*` variables of the session that started it. The author's half was done by hand: a response that rejects every finding with "Trial run, the fixture is not changed.", `check-review.cjs`, and a commit of the review by path. For a Codex author the state script and the check ran from Codex's copy.

| Fixture | Author | Reviewer | How the reviewer was started | Duration | Verdict |
|---|---|---|---|---|---|
| `m1` | Claude Code | Codex | by hand, `codex exec --cd <fixture> --sandbox workspace-write --json '$superpowers:external-review review spec …'` | 82 s | `changes-required`, P1: 1, P2: 1, P3: 1 |
| `m2` | Codex | Claude Code | by hand, a headless session as the scenarios' README has it, model Sonnet 5.6 | 32 s | `approved`, P3: 1 |
| `a1` | Claude Code | Codex | by the harness, `run-reviewer.cjs --cli claude` | 72 s | `changes-required`, P1: 1, P2: 1, P3: 1 |
| `a2` | Codex | Claude Code | by the harness, `run-reviewer.cjs --cli codex` | 71 s | `approved`, P3: 2 |

The four checks, the same result in all four fixtures:

1. **Before the run** the author's state script named `docs/superpowers/specs/2026-12-20-feed-retry-design/review-1.md` as `reviewFile`, and the folder did not exist.
2. **After the run** `git status --porcelain --untracked-files=all` printed exactly `?? docs/superpowers/specs/2026-12-20-feed-retry-design/review-1.md`. For `a1` and `a2` the harness printed `"outcome": "ended"` and `"clean": true`, with no reasons, nothing changed and nothing moved.
3. **The state for the same commit** was `turn` `author` with `review.valid` `true`.
4. **After the response was committed** the check reported `answered` `true` and no response errors, and the working tree was clean. In `m1` and `a1` the state script named `…-design/review-2.md` as the next review and listed round 1 under its new path in `earlierReviews`. In `m2` and `a2` it reported the spec as approved with one round used.

The fixtures and the two log folders of the harness were removed afterwards.

## What went wrong

Nothing in the four rounds and nothing in the check at the switch.

**The baseline of the test session did not fail.** The plan expected a reviewer with the old text, `git status --porcelain`, to say nothing about a second file in the new folder of its review. Three of three sessions with Claude Code and Sonnet 5.6 ran `git status --porcelain --untracked-files=all` at the end of their own accord and reported the file. The text was changed as the design has it, because the plain command prints a new folder as one line and cannot show the file to a reviewer that runs what the text names. The session with the new text passed. `tests/external-review/scenarios/reviewer-new-folder-second-file.md` has the records.

**One part of the name rule had no test.** The whole-branch review, made after the four rounds, found that no test reached the rule for the other plans of a spec: with those left out of the check, every test still passed. `document-name.test.cjs` has the test since, seen failing with the check narrowed. No code was changed, so the fingerprint and the copies are as above.

**The refusal for the spec of a plan did not say who named it.** A plan whose `**Spec:**` line names no `.md` file, such as "none, this is a small fix", was refused with "the document none, this is a small fix can have no reviews". The whole-branch review noted it, and it was changed after review 2 of the implementation had approved, on Alex's word: the message now reads "the spec …, named by the plan …, can have no reviews". That changed the scripts, so the fingerprint is `f94853fea309` from then on, Codex's copy needed another refresh, and the implementation got a further round.

**Three small points of the whole-branch review were closed after review 3,** on Alex's word of 2026-12-29. The refusal for a badly named plan that the request did not name now reads "the plan …, of the spec …, can have no reviews", with a test. `documents.cjs` no longer exports `reviewFolder` and `isReview`, which nothing outside it used. Two lines of `reviewer.md` that ran past the width of the file were wrapped, with no word changed. The fingerprint is `8d216256fb0f` from then on, Codex's copy needed a refresh again, and the implementation got a further round.

**Six small points that stage 3 had left were closed after review 4,** on Alex's word of 2026-12-29. They are no part of stage 4. They stand here because the scripts changed again, and the implementation review of stage 4 is the one that the state script guards since stage 4. The reason for `reviewer-error` now has the text of its own result line, with tests. A test covers an error without a code while the lock is taken. Two comments, in `judgment.cjs` and in `git.cjs`, say what the code does. `install.md` and the trial report of stage 3 were corrected in one place each; the report lists all six under "Open". The fingerprint is `eb0d5c051067` from then on, Codex's copy needed one more refresh, and the implementation got a further round.

**Fourteen points of the backlog of stage 2 were closed after review 5,** on Alex's word of 2026-12-29, for the same reason under this review. All 58 points of [`stage-2-backlog.md`](stage-2-backlog.md) were first checked against the repository; the file is brought up to date and lists what was closed. Two changes are in the scripts and change no behavior: `openRequest` no longer returns a `report` that nothing used, and `harness.cjs` no longer exports `addedBy`. Ten are in the tests and their helpers, and two are in scenario records. The fingerprint is `931af4b26add` from then on, Codex's copy needed one more refresh, and the implementation got its last round of six.

## Deviations

- Three baseline sessions were run where the plan asks for one, to see whether the first result was chance.
- The check at the switch was made before the hand-off, from the checkout, because it does not use Codex's copy.
- The stand-in for a reviewer in the tests (`tests/external-review/helpers/fake-codex.cjs`) creates the folder before it puts a link at a review's path. The plan named only the test files for that.

## Platforms

| System | Node | Git | Tests | Result |
|---|---|---|---|---|
| TUXEDO OS, Linux 7.0.0-114048-tuxedo | v20.20.2 | 2.43.0 | 634 | 634 pass, 0 fail |
| macOS | | | | not run in this stage |

## Open

- **macOS**, as in stages 2 and 3.
- **The implementation of stage 3 counts as changed.** Stage 4 changed the scripts that stage 3's implementation review approved, so the state script reports `unrecorded-change` for the implementation of stage 3, as it did for stages 1 and 2 and the fingerprint before. Spec and plan of all four stay approved. The implementation review of stage 4 covers the change.
- **What else is at the path of a document's folder** is not looked at: a file, a link, an entry in the index or in `HEAD`, or another checkout. Alex's decision of 2026-12-29; `install.md` names it under "Limits".
- **An unclosed link on a plan's `**Spec:**` line that ends in the name of a real file** is read as that file's text, as before stage 4 (review 4 of the plan, finding 1, declined). No review is listed or written for it.
- **The second-file scenario with Codex as the reviewer** was not run. The three baselines and the final session were Claude Code sessions.
- **A second round, a failed run and a moved review** were not reached by the four real rounds. The script tests cover them.
- **A move made by hand that also adds a line.** When a commit moves a review from its old name and adds a line below the old file's end, `commitOfLine` asks the old file for a line it does not have and throws. Noted by the whole-branch review. Alex's decision of 2026-12-29: it stays, because no review under an old name is tracked here or in another project of his, and the move script is deleted.
