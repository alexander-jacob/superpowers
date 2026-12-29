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

- Reading the old names. The switch is hard: no project other than this one has reviews, so nothing needs both.
- A setting for where reviews go.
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

**The names.** `reviewPath` in `skills/external-review/scripts/lib/documents.cjs` builds the names of the table above. `listReviews` looks in the document's folder instead of beside the document, and counts a file as a round only when its whole name is the phase's name with a number. A missing folder means no rounds. The pattern that keeps a review from being taken for a plan (`REVIEW_FILE`) matches the new names.

**A document that does not end in `.md`.** Its folder would have the document's own name. The request is refused with an error that says so *(my call)*.

**The first round.** The folder does not exist before a document's first review. The reviewer creates it by writing the file. `reviewer.md` says so in one clause, if a test session shows that a reviewer stumbles without it *(my call)*.

**A review that is moved away.** After a run that was not clean, the harness moves the untracked review into the run's log folder. When that leaves the document's folder empty, the harness removes the folder, so that a failed first round leaves nothing behind *(my call)*.

**The skill's text.** `author.md` names the files in three places (`<plan>.plan-review-N.md`, `<plan>.implementation-review-N.md`). They get the new names. The pattern in `reviewer.md` that finds reopened phases (`'*review-*.md'`) matches the new names as it is.

**Stage 4's own reviews.** Its spec and plan are reviewed before the scripts change, so those reviews are written under the old names. The commit that switches the scripts also runs `review/scripts/move-reviews.cjs`, which moves them and fixes their links. That keeps the anti-goal out: no commit has the new scripts and the old names. The implementation review is then the first one written to the new place by a reviewer. The move script is deleted in the last commit of the stage *(my call)*.

## Tests

- `reviewPath` and `listReviews` for all three phases; a folder with rounds of both plan phases; a missing folder; a file under the old name beside the document, which is not a round.
- The other tests keep what they test and get the new names in their fixtures. The two that hide reviews with a Git exclude pattern get a pattern for the new names.
- One harness test for a first round: the folder is created with the review, and is gone again after a run that was not clean.
- A document that does not end in `.md` is refused.
- The two test scenarios that name a review file get the new names. One manual round and one automatic round are run in each direction and recorded in `review/docs/stage-4-trial.md`.

## Left to the builder

- How `REVIEW_FILE` tells a review from a plan that happens to be called `review-1.md`.
- Whether the empty folder is removed in `moveReview` or by its caller.
- The wording of the new error.

## My calls

- A document that does not end in `.md` is refused.
- The reviewer's text changes only if a test session shows the need.
- An empty folder is removed after a failed first round.
- The move script is deleted at the end of the stage.
- Paths of old reviews that finished plans and trial reports name in plain text keep the old names. They record what was done at the time.
