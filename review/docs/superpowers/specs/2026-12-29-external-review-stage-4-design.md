# External review, stage 4 (a folder per document): design

Builds on [stage 1](2026-12-22-external-review-design.md), the [skill fingerprint](2026-12-23-skill-fingerprint-design.md), [stage 2](2026-12-26-external-review-stage-2-design.md) and [stage 3](2026-12-28-external-review-stage-3-design.md). All four stay in force. Where this document says nothing, they hold.

Items marked *(my call)* were decided by the design's author, not by Alex. Everything else Alex decided in the brainstorming conversation of 2026-12-29.

## Intent

Every review round is a file next to the document it reviews. After three stages the specs folder held 4 specs among 34 entries and the plans folder 4 plans among 51. A developer who opens either folder no longer sees which specs and plans exist.

Stage 4 gives each document a folder of its own for its reviews. The specs and plans folders then list documents again, with one folder beside each.

## Goals

- The review of round N is written to, and looked for in, these places only:

  | Phase | Document | Review file |
  |---|---|---|
  | spec | `specs/<spec>.md` | `specs/<spec>/review-N.md` |
  | plan | `plans/<plan>.md` | `plans/<plan>/plan-review-N.md` |
  | implementation | `plans/<plan>.md` | `plans/<plan>/implementation-review-N.md` |

  The folder is the document's path without `.md`. The document's name is not repeated in the file name.
- Everything else about a review is unchanged: its header, its checks, the rounds, the response, the commits, the commands, manual and automatic mode in both directions.
- The reviews of stage 4 itself end up in the new places, like those of stages 1 to 3.

## Non-goals

- Reviews under the old names. The switch is hard: no project other than this one has reviews, so nothing needs both. A file under an old name in the working tree or in `HEAD` is not a round. The old names are read in one place only, in the history of a review that was moved (see [A moved review keeps its history](#a-moved-review-keeps-its-history)).
- A setting for where reviews go.
- A check of what else is at the path of a document's folder: a file or a link there, an entry in the index or in `HEAD`, another checkout. Alex ruled on 2026-12-29 that this is outside the stage. The folder beside a document belongs to its reviews, and `review/docs/install.md` names the limit.
- Any change to where specs and plans themselves are written, or to the upstream skills that write them.

## Anti-goal

A commit in which the scripts look in one place and a document's reviews are in the other. The state script would then report an approved phase as not reviewed, or count fewer rounds than were used.

## Approaches

1. **One change, all of it reviewed.** The script switch and the move of the old reviews go through the three phases together. Consistent at every commit, but the implementation reviewer reads about 100 moved files in every round.
2. **Move the old files first, then switch the scripts.** A script moves the existing reviews and rewrites their links, as a plain commit. Stage 4 is then the script switch alone. *Chosen by Alex:* the folders are tidy at once, and the review rounds are spent on the small part.
3. **Like 1, with review switched off for this change.** Fastest, but the scripts every later review depends on would change without a second reader.

Not considered further: a migration command shipped with the skill (no other project needs one), and moving the files without fixing their links.

The first half of approach 2 is done: commit `340e9ea` moved the 77 reviews of stages 1 to 3 with `review/scripts/move-reviews.cjs` and rewrote 575 relative links. Until stage 4 lands, the scripts do not see those rounds. All three stages are closed, so nothing asks for them.

## What gets built

### The names

`reviewPath` in `skills/external-review/scripts/lib/documents.cjs` builds the names of the table above. `listReviews` looks in the document's folder instead of beside the document, and counts a file as a round only when its whole name is the phase's name with a number. As today, each phase counts the files with its name that are in the working tree or in `HEAD`. A phase has no rounds when neither holds such a file, whether the folder is there or not: it can be there empty, or with the rounds of the plan when the first review of the implementation is due. The pattern that keeps a review from being taken for a plan (`REVIEW_FILE`) matches the new names.

### A moved review keeps its history

The scripts date a review by the commit that added its file, and a record by the commit that wrote its line (`firstCommit` and `commitOfLine` in `state-checks.cjs`). After a move, both would name the commit that moved the file. An approval whose response fixed a P3 would then count as invalid, and an edit to the spec made in the moving commit would count as approved.

So both look through a move. They do it by a fixed rule and not by Git's rename detection, which loses a file when the move changed many of its links: it does not trace 10 of the 77 files of `340e9ea`. *(my call)*

- A commit **moved** a review when it added the file under the new name, and removed the file under that review's old name, `<document without .md>.<file name>`, which its parent had.
- The commit that added a moved review is the one that added the old name, looked for from that parent on.
- A record line that Git blames on the moving commit is blamed again in the parent, in the old file, at the same line number.

`review/scripts/move-reviews.cjs` rewrites links inside lines, so line numbers stay. It checks that every file it moved has as many lines as before, and stops when one has not.

### The document's name

The folder's name is the document's file name without `.md`. So the state script refuses, for author and reviewer alike, a document whose file name does not end in `.md` or starts with a dot. It is an error of the request, like a request that names no document: one line and exit code 2, with no new problem code and no new text in the skill. The rule keeps out the names that leave no folder name of their own, such as `.md` and `..md`, and `.git.md`, whose folder would be Git's. It holds for every document whose reviews the script lists, so also for the spec that a plan names on its `**Spec:**` line.

Nothing else about the folder's path is checked (see [Non-goals](#non-goals)). `review/docs/install.md` gets one sentence under "Limits": the folder beside a document is for its reviews, and the scripts do not look at what else is there.

### The first round

The reviewer creates the folder when it is missing, by writing the file. It is missing before a document's first review.

`reviewer.md` tells the reviewer to compare `git status --porcelain` before and after its work. For a new folder that prints one line, `?? <folder>/`, whatever is in the folder, so the reviewer could not see a second file there. Both places in `reviewer.md` get `git status --porcelain --untracked-files=all`, which lists each file, as the harness already does (`statusRecords` in `project-changes.cjs`).

### After a run that was not clean

Today the harness moves the untracked review into the run's log folder. In addition it notes before it starts the reviewer whether the document's folder exists. After a run that was not clean, and after the attempt to move the review, it removes the folder when the folder did not exist before the run and is empty now, also when there was no file to move. A folder that existed before the run, or that holds anything, stays. *(my call)*

### The skill's text

- `author.md` names the files in three places (`<plan>.plan-review-N.md`, `<plan>.implementation-review-N.md`). They get the new names.
- `reviewer.md` gets the two status commands above. Its pattern that finds reopened phases (`'*review-*.md'`) matches the new names as it is.

### Stage 4's own reviews

Its spec and plan are reviewed before the scripts change, so those reviews are written under the old names. One commit, the switch, changes the scripts, runs `review/scripts/move-reviews.cjs` for those reviews, and deletes that script. The stage 4 plan names the reviews that will move in plain text and not as links, because the script rewrites a link to a moved file, and that would change an approved plan. Before the switch is committed, the author checks that the script left the spec and the plan as they were. No commit has the new scripts and the old names, which keeps the anti-goal out, and the script is gone before the first review of the implementation: a deletion after the approval would be a change to an approved implementation. *(my call)*

### Before the first request after the switch

The switch changes the scripts only in the checkout it is committed in. Claude Code reads the fork in place, from the checkout its plugin points to, and Codex works from a copy (`review/docs/install.md`). Two copies that are both behind have the same fingerprint, agree with each other, and would both look for stage 4's reviews under the old names: the spec would count as not reviewed.

So stage 4 is implemented in the checkout that Claude Code reads the plugin from, on the branch `review`, as stages 1 to 3 were, and not in a linked worktree *(my call)*. After the switch commit and before the implementation review is asked for:

1. Alex refreshes Codex's copy, and `diff -rq` shows it equal to `skills/external-review` in the checkout.
2. The author's state script, run for the implementation, reports the spec and the plan as approved, with as many used rounds as each has review files, and names `plans/<plan>/implementation-review-1.md` as the review file.

When either is not so, the author stops and says what differs. It asks for no review.

## Tests

- `reviewPath` and `listReviews` for all three phases; a folder with rounds of both plan phases; a missing folder; a file under the old name beside the document, which is not a round.
- A document whose only answered review is committed, with the folder deleted in the working tree: the round still counts and `earlier-review-dirty` is reported, also when the deletion is staged.
- A moved review, in a repository built for the test: an approval whose response fixed a P3 stays approved after the move; a record keeps its commit; an edit to the spec in the moving commit is reported as `unrecorded-change`. One of the moved files has so many changed links that `git log --follow` does not trace it.
- The document's name: a request for a document without `.md`, for `.md`, `..md` and `.git.md` is refused with the error, for both roles, and nothing is written or listed. So is a request for a plan whose `**Spec:**` line names a spec `.git.md`.
- The harness, first round, run not clean: a folder that the run created is gone afterwards, when the review was moved out and when no review was written. A folder that was there before the run stays, empty or with earlier rounds.
- The other tests keep what they test and get the new names in their fixtures. The two that hide reviews with a Git exclude pattern get a pattern for the new names.
- The two test scenarios that name a review file get the new names. One test session checks that a reviewer whose first review opens a new folder reports a second file in that folder. One manual round and one automatic round are run in each direction and recorded in `review/docs/stage-4-trial.md`.

One check is made once, at the switch, and recorded in the trial report. It is no test of the suite, because it names commits of this history, and those go when the branch is rebased (`review/docs/rebase.md`): each of the 77 reviews moved in `340e9ea` is dated to an earlier commit, and spec and plan of the four closed documents are approved with the rounds that the old scripts counted at `3c4ddfa`, the last commit before the move: 7 and 6 for stage 1, 10 and 6 for the fingerprint, 10 and 9 for stage 2, 3 and 3 for stage 3. The test with the repository built for it, above, is the one that stays.

## Left to the builder

- How `REVIEW_FILE` tells a review from a plan that happens to be called `review-1.md`.
- Where in the harness the folder is noted and removed.
- The wording of the error for a document's name.

## My calls

- A moved review is dated through the move by a fixed rule on the old name, not by Git's rename detection.
- A document whose name does not end in `.md` or starts with a dot is refused as an error of the request.
- A folder that a run created is removed after a run that was not clean, when it is empty.
- The move script is deleted in the switch commit.
- Stage 4 is implemented in the checkout that Claude Code reads the plugin from, not in a linked worktree.
- Paths of old reviews that finished plans and trial reports name in plain text keep the old names. They record what was done at the time.
