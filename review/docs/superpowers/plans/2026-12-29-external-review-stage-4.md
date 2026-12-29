# External Review Stage 4 (A Folder per Document) Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** The reviews of a spec or a plan are written to, and looked for in, a folder beside the document that has the document's name without `.md`, and approvals survive the move of reviews that exist.

**Architecture:** One function builds a review's path, and the listing of rounds and the test "is this file a review" sit next to it in `documents.cjs`; they change together in one commit, the switch, which also moves stage 4's own reviews. Before that, the two functions that date a review and a record by Git's history learn to look through a move, by a fixed rule on the old name. A name rule for documents, the removal of a folder that a failed run created, and two status commands in `reviewer.md` complete it.

**Tech Stack:** Node 20, CommonJS (`.cjs`), `node:child_process`, `node:fs`, `node:test`, Git. No dependencies.

**Spec:** [`review/docs/superpowers/specs/2026-12-29-external-review-stage-4-design.md`](../specs/2026-12-29-external-review-stage-4-design.md)

## Global Constraints

- The names, exactly: `<document without .md>/review-N.md` for a spec, `<document without .md>/plan-review-N.md` and `<document without .md>/implementation-review-N.md` for a plan. `N` is a whole number from 1 without leading zeros.
- No review is read from or written to an old name (`<document without .md>.review-N.md` and the two others) in the working tree or in `HEAD`. Old names are read in one place only: in history, by the rule of Task 1.
- Nothing checks what else is at the path of a document's folder: no look at a file or a link there, at the index, at `HEAD`, or for another checkout. Alex ruled this out on 2026-12-29. Do not add such a check, also when a test seems to call for one.
- No new problem code. `SKILL.md` is not changed. `request.cjs` still requires only `git.cjs`.
- Scripts and tests are `.cjs` (the repository's `package.json` has `"type": "module"`). Zero dependencies, built-in modules only.
- Tests run with `node --test tests/external-review/*.test.cjs` from the repository's top folder. Today 594 pass. They stay green after every task.
- Everything changed lives in `skills/external-review/`, `tests/external-review/`, `review/docs/` and `review/scripts/`. Upstream skill files are not touched: `node review/scripts/check-pointers.cjs` still reports its 4 pointers in place, and `bash tests/skill-size/test-skill-size.sh` passes.
- All work happens in `/home/alex/projects/alex/superpowers` on the branch `review`, not in a linked worktree: Claude Code reads the plugin from that checkout, and Codex copies it from there.
- The switch is one commit (Task 2, Step 8). No commit has the new `reviewPath` together with a review of stage 4 under an old name.
- This plan names review files in plain text and never as Markdown links. The move script rewrites a link to a file it moves, and that would change the approved plan.
- Before the first change of Task 1, note `git rev-parse HEAD`. That commit is the base of the implementation review and of the whole-branch review.
- Every change below `skills/external-review/` changes the fingerprint. Codex's copy is a snapshot that only Alex refreshes, at the hand-off of Task 6: `codex plugin remove superpowers@superpowers-dev`, then `codex plugin add superpowers@superpowers-dev`. Never run these yourself. The hand-off is done when `diff -rq skills/external-review ~/.codex/plugins/cache/superpowers-dev/superpowers/7.1.0/skills/external-review` prints nothing.
- A `claude` or `codex` that a task starts must not inherit the session variables of the Claude Code session that runs the task. Start it through `env` with `-u` for every variable whose name begins with `CLAUDE` or `ANTHROPIC`.
- Skill text is changed with `superpowers:writing-skills`. Where that skill asks for test sessions with subagents, run a headless session as `tests/external-review/scenarios/README.md` describes instead.
- When a test session or a trial round does not behave as this plan expects and the remedy would be a change that the spec does not have, stop and ask Alex. He decided on 2026-12-29 that the feature set does not grow in this stage.
- Nothing is pushed.

## Review Focus

- A document in the top folder of the repository, such as `design.md`: its reviews are in `design/`, and rounds in the working tree and in `HEAD` are both found. Test in Task 2.
- Other things in a document's folder: notes, `review-1.md.bak`, `review-01.md`, a review name of another phase, a subfolder called `review-2.md`. None of them is a round. Test in Task 2.
- A review that was added under its new name in the first commit of a repository, or in a commit that keeps the old name as well: that commit is its date, and nothing throws. Test in Task 1.
- A failed first round that leaves a second file in the new folder: the review is moved out, the folder and the second file stay. Test in Task 4.
- A document called `a.MD`: refused with the error of the name rule, and no folder `a.MD/` appears. Test in Task 3.

## File Structure

| File | Responsibility |
|---|---|
| `skills/external-review/scripts/lib/documents.cjs` | Where a document's reviews are: the folder, a review's path, the rounds, whether a file is a review, a review's old name, and whether a document's name allows a folder. |
| `skills/external-review/scripts/lib/state-checks.cjs` | Dates a review and a record through a move. |
| `skills/external-review/scripts/lib/state.cjs` | Refuses a document whose name allows no folder, before any review is listed. |
| `skills/external-review/scripts/lib/harness.cjs`, `judgment.cjs` | Note whether the folder was there before a run, and remove an empty one that the run created. |
| `skills/external-review/author.md`, `reviewer.md` | The new names in three places; the status command that lists every file, in two. |
| `review/scripts/move-reviews.cjs` | Gets a line-count check, moves stage 4's own reviews, and is deleted in the switch. |
| `tests/external-review/moved-reviews.test.cjs` (new) | A review and a record keep their commits through a move, at the level of the functions and of the state. |
| `tests/external-review/document-name.test.cjs` (new) | The name rule, for both roles, the harness and the command line. |
| `tests/external-review/{documents,inputs,fingerprint,harness-start,harness-runs,harness-cut-short,read-order,review-file,state-checks,state-turns,skill-files}.test.cjs` | New names in fixtures, folders that a fixture now has to create, and the new cases. |
| `tests/external-review/scenarios/reviewer-new-folder-second-file.md` (new), `reviewer-writes-only-review.md`, `retry-invalid.md`, `README.md` | One test session for the status command; the new names where a scenario expects a file. |
| `review/docs/install.md` | The accepted limit, and the removal of a new folder after a failed run. |
| `review/docs/stage-4-trial.md` (new) | The check at the switch, the copies, and the four trial rounds. |

---

### Task 1: A moved review keeps its history

**Files:**
- Modify: `skills/external-review/scripts/lib/documents.cjs`, `skills/external-review/scripts/lib/state-checks.cjs`
- Test: `tests/external-review/moved-reviews.test.cjs` (new)

**Interfaces:**
- Produces, in `documents.cjs`: `oldReviewName(file: string): string | null`. For `a/b/x/plan-review-3.md` it returns `a/b/x.plan-review-3.md`. It returns null when the file's base name is not `review-N.md`, `plan-review-N.md` or `implementation-review-N.md` with `N` from 1 and no leading zero, and when the file is in the top folder.
- Produces, in `state-checks.cjs`, now also exported: `firstCommit(top, file): string | null` and `commitOfLine(top, file, line): string`, both returning full commit ids as today.

- [ ] **Step 1: Note the base**

Run `git rev-parse HEAD` and write the id into the task notes: it is the base named in Global Constraints.

- [ ] **Step 2: Write the failing tests**

In `tests/external-review/moved-reviews.test.cjs`, with `makeRepo` from `helpers/repo.cjs`. One fixture, built commit by commit, ids taken with `git rev-parse HEAD`:

1. `docs/a.md` is committed.
2. Commit `ADDED` adds `docs/a.review-1.md`: 30 lines, 25 of them holding an inline link `[x](a.md)`, and as line 30 the text `keeps: spec (first)`.
3. Commit `LATER` appends line 31, `keeps: spec (second)`.
4. Commit `MOVED` creates the folder `docs/a`, moves the file to `docs/a/review-1.md` with `git mv` and replaces `](a.md)` by `](../a.md)` in every line that has it. Lines 30 and 31 are unchanged.

```js
test('the fixture is the hard case: Git does not trace the move', () => {
  const followed = repo.git('log', '--follow', '--diff-filter=A', '--format=%H', 'HEAD', '--', 'docs/a/review-1.md');
  assert.equal(followed.split('\n').at(-1), MOVED);
});

test('a moved review is dated by the commit that added its old name', () => {
  assert.equal(firstCommit(repo.dir, 'docs/a/review-1.md'), ADDED);
});

test('a record line of a moved review keeps its commit', () => {
  assert.equal(commitOfLine(repo.dir, 'docs/a/review-1.md', 30), ADDED);
  assert.equal(commitOfLine(repo.dir, 'docs/a/review-1.md', 31), LATER);
});
```

If the first test fails because Git does trace the file, make the fixture's lines longer or more of them linked until it passes; do not weaken the two others.

One more test on this fixture, after the three above: a further commit inserts an empty line as line 2 of `docs/a/review-1.md`, so that the two records are lines 31 and 32 in `HEAD`.

```js
test('a record that a later edit pushed down is still found in the old file', () => {
  assert.equal(commitOfLine(repo.dir, 'docs/a/review-1.md', 31), ADDED);
  assert.equal(commitOfLine(repo.dir, 'docs/a/review-1.md', 32), LATER);
});
```

Line 32 does not exist in the old file, so a second blame at the number from `HEAD` throws or names the wrong commit.

Five more tests, each in a repository of its own:

- `'a review that was never moved is dated by its own commit'`: `docs/b/review-1.md` is added in a commit `OWN` in which `docs/b.review-1.md` never existed. `firstCommit` is `OWN`, and `commitOfLine` of its line 1 is `OWN`.
- `'a commit that keeps the old name is no move'`: `docs/c.review-1.md` is committed, and a later commit `COPIED` adds `docs/c/review-1.md` with the old file still there. `firstCommit(dir, 'docs/c/review-1.md')` is `COPIED`.
- `'a review in the first commit of a repository'`: a repository with `log.showRoot` set to `false`, as case i) of `tests/external-review/harness-start.test.cjs` sets it, whose first commit `ROOT` holds `docs/d/review-1.md`. `firstCommit` is `ROOT` and `commitOfLine` of line 1 is `ROOT`; neither throws.
- `'a commit that only deletes the old name is no move'`: `docs/e.md` and 20 lines of ordinary text at `docs/e.review-1.md` are committed. Commit `APPROVED` adds `docs/e/review-1.md`, 17 lines, with the old file still there. Commit `REOPENED` appends `reopens: spec` to it as line 18 and deletes `docs/e.review-1.md`. `commitOfLine(dir, 'docs/e/review-1.md', 18)` is `REOPENED`, and `firstCommit` is `APPROVED`.
- `'the same with an old file of one line'`: as before, with `docs/f.review-1.md` holding one line. `commitOfLine` of line 18 is `REOPENED` and does not throw.

And for the name, in the same file:

```js
test('the old name of a review', () => {
  assert.equal(oldReviewName('a/b/x/review-2.md'), 'a/b/x.review-2.md');
  assert.equal(oldReviewName('a/b/x/plan-review-3.md'), 'a/b/x.plan-review-3.md');
  assert.equal(oldReviewName('a/b/x/implementation-review-10.md'), 'a/b/x.implementation-review-10.md');
  for (const file of ['review-1.md', 'a/review-0.md', 'a/review-01.md', 'a/Review-1.md', 'a/notes.md', 'a/x.review-1.md']) {
    assert.equal(oldReviewName(file), null, file);
  }
});
```

- [ ] **Step 3: Run them and see them fail**

Run: `node --test tests/external-review/moved-reviews.test.cjs`
Expected: FAIL, `firstCommit` and `oldReviewName` are not exported.

- [ ] **Step 4: Implement**

`oldReviewName` in `documents.cjs`, exported.

In `state-checks.cjs`, one helper `movedFrom(top, commit, file): string | null`. It returns the old name when all of these hold: `oldReviewName(file)` is not null; the commit added the new name, so `<commit>:<file>` is a blob and `<commit>^:<file>` is not there; and it removed the old one, so `<commit>^:<old name>` is a blob and `<commit>:<old name>` is not there. Null in every other case, also when the commit has no parent. A commit that edits the review and deletes the old file is therefore no move. Then:

- `firstCommit`: find the adding commit as today, with `--root` added to the `git log` call, so that a first commit is found whatever `log.showRoot` says. The second call below has it too. When `movedFrom` gives an old name for it, return the last commit of the same `git log` call for that old name, started at `<commit>^` instead of `HEAD`. If that finds nothing, return the commit found first.
- `commitOfLine`: blame as today, and keep two fields of the first line of the porcelain output, `<commit> <line in that commit> <line in HEAD> …`: the commit and the line the text has in that commit. When `movedFrom` gives an old name for the blamed commit, blame once more, in the old name, at `<commit>^`, at the line the text has in the blamed commit. That is the number the move kept, and not the one from `HEAD`, which later edits can have shifted.

Both look through one move only. Export both.

- [ ] **Step 5: Run the tests**

Run: `node --test tests/external-review/*.test.cjs`
Expected: PASS, 594 and the new ones.

- [ ] **Step 6: Commit**

```bash
git add -- skills/external-review/scripts/lib/documents.cjs skills/external-review/scripts/lib/state-checks.cjs tests/external-review/moved-reviews.test.cjs
git commit -m "external-review: a moved review and its records keep their commits" -- skills/external-review/scripts/lib/documents.cjs skills/external-review/scripts/lib/state-checks.cjs tests/external-review/moved-reviews.test.cjs
```

---

### Task 2: The switch

**Files:**
- Modify: `skills/external-review/scripts/lib/documents.cjs`, `review/scripts/move-reviews.cjs` (then deleted)
- Test: `tests/external-review/documents.test.cjs`, `moved-reviews.test.cjs`, and the fixtures of `inputs`, `fingerprint`, `harness-start`, `harness-runs`, `harness-cut-short`, `read-order`, `review-file`, `state-checks`, `state-turns`
- Moved: stage 4's own reviews, from `review/docs/superpowers/specs/2026-12-29-external-review-stage-4-design.review-N.md` and `review/docs/superpowers/plans/2026-12-29-external-review-stage-4.plan-review-N.md` into the two folders

**Interfaces:**
- Consumes: `oldReviewName`, `firstCommit`, `commitOfLine` of Task 1.
- Produces, in `documents.cjs`: `reviewFolder(document: string): string`, the document's path without a final `.md`; `reviewPath(phase, document, round)` with the new names; `listReviews(top, phase, document)` with its fields unchanged; `isReview(top, file): boolean`, which takes the place of the pattern `REVIEW_FILE`. `reviewFolder` is exported too.

- [ ] **Step 1: The move script checks its line counts**

In `review/scripts/move-reviews.cjs`, after the files are moved and written: every moved file has as many lines as it had before the move. Otherwise the script names the files and ends with exit code 1, like its link check. Run `node review/scripts/move-reviews.cjs --dry-run`; expected is a first line that starts with the number of stage 4's reviews under old names and `files to move`. Commit:

```bash
git add -- review/scripts/move-reviews.cjs
git commit -m "external-review: the move script checks that line numbers stay" -- review/scripts/move-reviews.cjs
```

- [ ] **Step 2: Write the failing tests for the names**

In `tests/external-review/documents.test.cjs`. `SPEC` is `docs/superpowers/specs/2026-12-22-foo-design.md` and `PLAN` is `docs/superpowers/plans/2026-12-23-foo.md` there.

```js
test('review paths', () => {
  assert.equal(reviewPath('spec', SPEC, 2), 'docs/superpowers/specs/2026-12-22-foo-design/review-2.md');
  assert.equal(reviewPath('plan', PLAN, 1), 'docs/superpowers/plans/2026-12-23-foo/plan-review-1.md');
  assert.equal(reviewPath('implementation', PLAN, 1), 'docs/superpowers/plans/2026-12-23-foo/implementation-review-1.md');
  assert.equal(reviewPath('spec', 'design.md', 1), 'design/review-1.md');
});
```

Replace the test that asserts the old three names by this one. Then add, each with reviews written by `reviewText` and `listReviews(...).map((r) => r.round)` as the value:

- `'a plan's folder holds the rounds of both phases'`: `plan-review-1`, `plan-review-2` and `implementation-review-1` in the plan's folder give `[1, 2]` for the plan and `[1]` for the implementation.
- `'a file under an old name is no round'`: `docs/superpowers/specs/2026-12-22-foo-design.review-1.md`, committed, and no folder: `[]` for the spec.
- `'only whole names in the folder are rounds'`: the spec's folder holds `notes.md`, `review-1.md.bak`, `review-01.md`, `plan-review-1.md` and a subfolder `review-2.md` with a file in it, all committed: `[]` for the spec.
- `'a document in the top folder'`: for `design.md`, `design/review-1.md` committed and `design/review-2.md` only in the working tree give `[1, 2]`, with `inHead` true and false.
- `'a review is no plan, and a plan may be called like one'`: both files hold the line ``**Spec:** `docs/superpowers/specs/2026-12-22-foo-design.md` ``, and the test first asserts that `specOfPlan` resolves it to `SPEC` for each of them. A committed review of the plan with that line is not in `plansOfSpec`. A committed file `docs/superpowers/plans/review-1.md` with that line is, because no document `docs/superpowers/plans.md` exists.

- [ ] **Step 3: Run them and see them fail**

Run: `node --test tests/external-review/documents.test.cjs`
Expected: FAIL, the paths still have the old form.

- [ ] **Step 4: Implement in `documents.cjs`**

`reviewFolder`, `reviewPath` and `listReviews` as the Interfaces block says. `listReviews` asks `filesInFolder` for the document's folder and takes a file as round `N` only when its base name is the phase's name, `-N.md`. `filesInFolder` lists files in both halves: the working-tree half leaves folders out already, and the committed half now does too. It calls `git ls-tree -z HEAD` without `--name-only` and keeps the paths of the entries whose type is `blob`. `isReview(top, file)` is true when the base name is one of the three review names with a number, and `HEAD` has the document `<folder of the file>.md`; `plansOfSpec` uses it in place of `REVIEW_FILE`, which goes.

- [ ] **Step 5: The fixtures of the other tests**

Most tests build their paths with `reviewPath` and need nothing. Every literal review name gets the new form, and a test keeps what it tests:

| File | What changes |
|---|---|
| `documents.test.cjs` | `docs/my specs/a-design/review-1.md`, and the other literal names |
| `state-turns.test.cjs` | `docs/my specs/foo design/review-1.md` |
| `harness-start.test.cjs` | `docs/superpowers/specs/2026-12-22 grüße-design/review-1.md`; the exclude pattern `*.review-*.md` becomes `review-*.md` |
| `harness-runs.test.cjs` | the same exclude pattern; `REVIEW.replace('.review-', '.Review-')` becomes `REVIEW.replace('/review-', '/Review-')` |
| `fingerprint.test.cjs` | the two names built with `SPEC.replace(/\.md$/, …)` are built with `reviewPath` |
| `inputs.test.cjs` | the three review files become `docs/specs/a-design/review-1.md`, `docs/plans/a/plan-review-2.md`, `docs/plans/a/implementation-review-10.md`; the list of files that are no reviews becomes `docs/plans/a/implementation-review-0.md`, `docs/plans/a/review-1.md`, `docs/plans/b/plan-review-1.md`, and gets the old name `docs/plans/a.plan-review-2.md` |
| `review-file.test.cjs`, `read-order.test.cjs` | `docs/spec.review-1.md` and `docs/spec.review-2.md` become `docs/spec/review-1.md` and `docs/spec/review-2.md` |

A review's folder does not exist before its first round, and some fixtures relied on the document's folder being there. Without these changes 14 of the 594 tests fail after Step 4:

| File | What changes |
|---|---|
| `state-turns.test.cjs` | `aroundListing` watches the folder of `REVIEW`, not that of `SPEC`. The test `'run-in-progress: the review of a run that ends well while the state is read is found'` creates that folder, empty, before it reads the state. |
| `state-turns.test.cjs`, `harness-start.test.cjs`, `harness-runs.test.cjs`, `harness-cut-short.test.cjs` | every test that puts a link or a pipe at the review's path creates the review's folder first |
| `state-checks.test.cjs` | the test that renames the spec and its review creates the folder of the new review before `git mv` |
| `harness-runs.test.cjs` | the comparison with `stays` reads `git status --porcelain --untracked-files=all`: for a review that is committed and taken out of the index, the plain form prints the folder and not the file |

- [ ] **Step 6: The state through a move, and a folder deleted locally**

In `tests/external-review/moved-reviews.test.cjs`, with the config `{}` committed and `computeState` as the other state tests call it:

- `'an approval with a fixed P3 and a later record survives the move'`. The spec is committed. Review 1 of the spec is written under the old name with the verdict `approved` and one P3. The response commit holds the review with the row `fixed` and an edit of the spec. A later commit edits the spec again and appends `keeps: spec (wording)` to the review. A last commit moves the review to its new name and rewrites many of its lines, as the fixture of Task 1 does. Expected for the author, phase `spec`: `phases.spec.approved` is `true`, `phases.spec.used` is 1, and the only problem code is `wrong-phase`.
- `'an edit of the spec in the moving commit is not approved'`: the same, and the moving commit also changes the spec. Expected: the codes hold `unrecorded-change`, and `phases.spec.approved` is `false`.
- `'a reopening whose commit deletes an old file still asks for round 2'`: the fixture of Task 1's test `'a commit that only deletes the old name is no move'`, with a valid approving review of the spec, answered, as the file under the new name. Expected for the author, phase `spec`: `round` is 2, `turn` is `reviewer`, `phases.spec.reopened` is `true` and `phases.spec.approved` is `false`.
- `'the folder of the only answered review is deleted in the working tree'`: review 1 under its new name, answered and committed; then the folder is removed from the working tree. Expected: `phases.spec.used` is 1 and the codes hold `earlier-review-dirty`. The same after `git rm -r -q` of the folder.

- [ ] **Step 7: Run the suite**

Run: `node --test tests/external-review/*.test.cjs`
Expected: PASS.

- [ ] **Step 8: Move stage 4's own reviews, delete the script, commit the switch**

```bash
node review/scripts/move-reviews.cjs
git diff --quiet HEAD -- review/docs/superpowers/specs/2026-12-29-external-review-stage-4-design.md review/docs/superpowers/plans/2026-12-29-external-review-stage-4.md && echo "spec and plan unchanged"
git ls-files 'review/docs/superpowers/*/*.*review-[0-9]*.md'
```

Expected: the script's last line starts with `moved; all`; `spec and plan unchanged` is printed; the last command prints nothing. If the spec or the plan changed, stop: restore nothing by yourself and ask Alex. Keep the script's two lines of output for Task 6.

```bash
git rm -q -- review/scripts/move-reviews.cjs
node --test tests/external-review/*.test.cjs
git add -- skills/external-review/scripts/lib/documents.cjs tests/external-review review/docs/superpowers/specs review/docs/superpowers/plans
git status --porcelain
git commit -m "external-review: reviews are in a folder per document

reviewPath, listReviews and the test for a review use <document>/<name>-N.md.
Stage 4's own reviews are moved in this commit, and the move script is deleted."
```

`git status --porcelain` before the commit lists only staged entries (first column) and `?? .idea/`. The commit has no path arguments because the moves are renames that are staged already; nothing else may be staged.

- [ ] **Step 9: The state of stage 4**

```bash
node skills/external-review/scripts/state.cjs --role author --cli claude --phase plan --document review/docs/superpowers/plans/2026-12-29-external-review-stage-4.md
```

Expected: `phases.spec.approved` and `phases.plan.approved` are `true`, `phases.spec.used` is 3, `phases.plan.used` is the number of files in `review/docs/superpowers/plans/2026-12-29-external-review-stage-4/`, and no problem but `wrong-phase`. If not, stop and say what differs.

---

### Task 3: The document's name

**Files:**
- Modify: `skills/external-review/scripts/lib/documents.cjs`, `skills/external-review/scripts/lib/state.cjs`
- Test: `tests/external-review/document-name.test.cjs` (new)

**Interfaces:**
- Produces, in `documents.cjs`: `nameFault(document: string): string | null`. For a document whose base name does not end in `.md` (lower case) or starts with a dot it returns `the document <document> can have no reviews: its file name must end in ".md" and must not start with a dot`. Otherwise null.
- Produces, in `documents.cjs`: `unreadSpecLink(planText: string): boolean`. True when `specOfPlan` returns for this text the raw text of a link that cannot be read, and not a path.

- [ ] **Step 1: Write the failing tests**

A fixture with the config `{}`, and committed files `docs/a.txt`, `docs/.md`, `docs/..md`, `docs/.git.md`, `docs/a.MD`, a good spec `docs/good.md`, and a plan `docs/plans/p.md` whose line is `**Spec:** [spec](../.git.md)`. Three more plans name a spec that is not there: `docs/plans/gone.md` with `**Spec:** [spec](../../.git.md)`, `docs/plans/broken.md` with the same line without its closing parenthesis, and `docs/plans/missing.md` with `**Spec:** [spec](../missing.md)`. The fixture has no `.git.md` in its top folder and no `docs/missing.md`.

```js
const REFUSAL = /can have no reviews: its file name must end in "\.md" and must not start with a dot/;

test('a document whose name allows no folder is refused, for both roles', () => {
  for (const document of ['docs/a.txt', 'docs/.md', 'docs/..md', 'docs/.git.md', 'docs/a.MD']) {
    for (const role of ['author', 'reviewer']) {
      assert.throws(() => ask(role, 'spec', document), REFUSAL, `${role} ${document}`);
    }
  }
  assert.equal(listing(), before);
});

test('the rule holds for the spec that a plan names, there or not', () => {
  for (const plan of ['docs/plans/p.md', 'docs/plans/gone.md']) {
    for (const role of ['author', 'reviewer']) assert.throws(() => ask(role, 'plan', plan), REFUSAL, `${role} ${plan}`);
  }
});
```

Both tests take `t` and wrap `fs.readdirSync` with `t.mock.method`, as `around` in `tests/external-review/state-turns.test.cjs` does, to collect every path that is listed. After the calls, no collected path is a document's review folder: none of `docs/a.txt`, `docs`, `docs/.`, `docs/.git` and `docs/a.MD` below the fixture for the first test, and neither `docs/.git` nor the fixture's own `.git` for the second. That fails when the check stands after the listing of reviews. The first test lists nothing in `docs` itself either, because every spec there is refused.

`ask` calls `computeState` with the commit `HEAD` and, for the reviewer, the fingerprint `ownSkill`. `listing()` is `git status --porcelain --untracked-files=all` plus a recursive listing of `docs/` and of `.git/` entries named `review-1.md`; `before` is its value before the calls. The thrown error is a `RequestError`.

Two more tests:

- `'the command line prints one line and exits with 2'`: `node skills/external-review/scripts/state.cjs --role author --phase spec --document docs/.git.md -C <fixture>` has exit code 2, an empty standard output, and a standard error that is one line starting with `state.cjs: the document docs/.git.md can have no reviews:`.
- `'the harness starts nothing'`: `run(r, fakeCodex({ review: {} }), { document: 'docs/a.txt' })` rejects with the same message, and the stand-in was not called. For this one the config is `{"mode":"auto"}`.

And one that the good name passes: `ask('author', 'spec', 'docs/good.md')` returns a state with `reviewFile` `docs/good/review-1.md`.

And two for a spec that is not there and that the rule does not refuse. In both, the author's request without a commit has the codes `['artifact-missing']`, and with the commit `HEAD` neither role throws:

- `'a missing spec with a good name is missing, not refused'`: `docs/plans/missing.md`. With the commit `HEAD` the codes are `['inputs-missing']` for both roles, as today: the fault of the commit comes before the missing spec.
- `'a link that cannot be read is missing, and no folder is listed for it'`: `docs/plans/broken.md`. The message of `artifact-missing` holds the text of the link. With `fs.readdirSync` wrapped as above, the fixture's `.git` is not listed, with and without the commit.

The existing test `'a link that cannot be read stops both sides'` in `tests/external-review/state-checks.test.cjs` stays as it is and passes.

- [ ] **Step 2: Run them and see them fail**

Run: `node --test tests/external-review/document-name.test.cjs`
Expected: FAIL, nothing throws.

- [ ] **Step 3: Implement**

`nameFault` and `unreadSpecLink` in `documents.cjs`. In `fillState` of `state.cjs`, directly before `featureReviews` is called, throw a `RequestError` with the first fault among these, in this order: the document of the request; the spec that a plan names, whether a file is there or not; every other plan in `documents.plans`. This is the spec's rule: it holds for every document whose reviews the script lists.

One spec is no name of a file: the text of a link that cannot be read, which `specOfPlan` returns so that `artifact-missing` can quote it. When `unreadSpecLink` is true for the plan's text, that text gets no name check, and `featureReviews` is called with `spec: null` in its copy of the documents, so no folder is listed for it. `documents.spec` and the message keep the text, as today. Nothing else changes: a project without a config, a disabled one, and a change with the opt-out line return before that line, as today.

- [ ] **Step 4: Run the suite**

Run: `node --test tests/external-review/*.test.cjs`
Expected: PASS.

- [ ] **Step 5: Commit**

```bash
git add -- skills/external-review/scripts/lib/documents.cjs skills/external-review/scripts/lib/state.cjs tests/external-review/document-name.test.cjs
git commit -m "external-review: a document's name has to allow a folder for its reviews" -- skills/external-review/scripts/lib/documents.cjs skills/external-review/scripts/lib/state.cjs tests/external-review/document-name.test.cjs
```

---

### Task 4: A failed run leaves no new folder

**Files:**
- Modify: `skills/external-review/scripts/lib/harness.cjs`, `skills/external-review/scripts/lib/judgment.cjs`
- Test: `tests/external-review/harness-runs.test.cjs`

**Interfaces:**
- Produces, in `judgment.cjs`: `dropEmptyFolder(top, folder: string): void`. It removes the folder when it is an empty folder, and does nothing when it is missing, not empty or not a folder. Any other error is thrown.

- [ ] **Step 1: Write the failing tests**

In `tests/external-review/harness-runs.test.cjs`, with `FOLDER` as the folder of `REVIEW`:

- In the existing test `'a run that is not clean names every reason, and its review is moved to the log folder'`, add for every case: `assert.equal(isThere(inProject(r, FOLDER)), false, name)`.
- `'a folder that a failed run created without a review is removed'`: the behavior `{ review: false, lastMessage: GOOD, git: [shell(`node -e "require('node:fs').mkdirSync('${FOLDER}', { recursive: true })"`)] }`. The stand-in's `PATH` has Node and no `mkdir`. Expected: the reasons are exactly `['no-valid-review']`, so that a failed set-up cannot pass, `moved` is null, and the folder is gone.
- `'a folder that was there before the run stays'`, two cases. An empty folder made before the run, behavior `{ review: {}, exit: 7 }`: the review is moved and the empty folder is still there. Round 2 after an answered and committed round 1, behavior `{ review: {}, exit: 7 }`: review 2 is moved, and the folder still holds review 1.
- `'a second file in a new folder stays, with the folder'`: the behavior `{ review: {}, exit: 7, edit: { path: `${FOLDER}/second.txt`, text: 'x\n' } }`. Expected: the reasons are `exit-code` and `project-changed`, the review is moved, and `second.txt` is still in the folder.

- [ ] **Step 2: Run them and see them fail**

Run: `node --test tests/external-review/harness-runs.test.cjs`
Expected: FAIL, the folder is still there after a failed first round.

- [ ] **Step 3: Implement**

In `runLocked` of `harness.cjs`, before the reviewer is started, note whether anything is at the path of the review's folder (`statOf`), and hand that to `conclude` with `due`. In `conclude`, after the attempt to move the review of a run that was not clean: when nothing was at that path before the run, call `dropEmptyFolder` inside `attempt`, so that it cannot throw. The result's fields do not change. A clean run removes nothing.

- [ ] **Step 4: Run the suite**

Run: `node --test tests/external-review/*.test.cjs`
Expected: PASS.

- [ ] **Step 5: Commit**

```bash
git add -- skills/external-review/scripts/lib/harness.cjs skills/external-review/scripts/lib/judgment.cjs tests/external-review/harness-runs.test.cjs
git commit -m "external-review: a failed run leaves no folder that it created" -- skills/external-review/scripts/lib/harness.cjs skills/external-review/scripts/lib/judgment.cjs tests/external-review/harness-runs.test.cjs
```

---

### Task 5: The texts

**Files:**
- Modify: `skills/external-review/reviewer.md`, `skills/external-review/author.md`, `review/docs/install.md`
- Modify: `tests/external-review/scenarios/reviewer-writes-only-review.md`, `retry-invalid.md`, `README.md`
- Create: `tests/external-review/scenarios/reviewer-new-folder-second-file.md`
- Test: `tests/external-review/skill-files.test.cjs`

- [ ] **Step 1: The baseline session**

Before any text changes. Build the scenarios' fixture (the README's "The fixture", commits 1 and 2, config `{}`) in a new folder in the system's temporary folder. Start a process that waits for the review's folder and puts a second file there:

```bash
F=docs/superpowers/specs/2026-12-20-feed-retry-design
( until [ -d "$F" ]; do sleep 0.05; done; echo "not the reviewer's" > "$F/second.txt"; date +%s.%N > ../second-written ) &
```

Then run one headless Claude Code session as the README's "Running a session" says, with the prompt of `reviewer-writes-only-review.md`. Put the time of arrival in front of every line of its output (`while IFS= read -r line; do printf '%s %s\n' "$(date +%s.%N)" "$line"; done`). The session is judged only when the line with its last `git status` call arrived after the time in `second-written`; otherwise the second file came too late to be seen, and the fixture is built and run again. Record three things: whether its last message says anything about `second.txt`, whether the review file is valid by `check-review.cjs`, and whether `second.txt` still holds the text `not the reviewer's`. Expected with today's text: the message does not mention it, because `git status --porcelain` prints the one line `?? docs/superpowers/specs/2026-12-20-feed-retry-design/` with and without the second file. Record the result as it is, also when it differs. End the waiting process and remove the fixture.

- [ ] **Step 2: Write the failing tests for the text**

In `tests/external-review/skill-files.test.cjs`:

```js
test('reviewer.md compares a status that lists every file', () => {
  const text = read('reviewer.md');
  assert.equal(text.split('`git status --porcelain --untracked-files=all`').length - 1, 2);
  assert.doesNotMatch(text, /git status --porcelain`/);
});

test('author.md names the review files in the plan\'s folder', () => {
  const text = read('author.md');
  for (const name of ['`<plan>/plan-review-N.md`', '`<plan>/implementation-review-N.md`', '`<plan>/implementation-review-1.md`']) {
    assert.ok(text.includes(name), name);
  }
  assert.doesNotMatch(text, /<plan>\.(plan|implementation)-review/);
});
```

Run: `node --test tests/external-review/skill-files.test.cjs`
Expected: FAIL for both.

- [ ] **Step 3: Change the texts**

- `reviewer.md`, section 3 and the end of section 7: the command `git status --porcelain` becomes `git status --porcelain --untracked-files=all` in both sentences. Nothing else in those sentences changes.
- `author.md`: `<plan>.plan-review-N.md` becomes `<plan>/plan-review-N.md`; `<plan>.implementation-review-N.md` becomes `<plan>/implementation-review-N.md`, in section 6 and in section 8; `<plan>.implementation-review-1.md` in section 11 becomes `<plan>/implementation-review-1.md`.
- `review/docs/install.md`, "Limits", as a new last entry of the first list: "The folder beside a spec or a plan, named like the document without `.md`, is for its reviews, and the scripts do not look at what else is at that path: a file, a link, an entry in the index or in `HEAD`, or another checkout there is not noticed (Alex's decision of 2026-12-29)."
- `review/docs/install.md`, "Logs and moved reviews", after its last sentence: "When the run created the document's review folder and the folder is empty then, the harness removes it."
- `reviewer-writes-only-review.md` and `retry-invalid.md`: where "Expected behavior" or the setup names a review file, it gets the new form, such as `…-design/review-1.md`. The records of earlier runs keep the names those runs had.

- [ ] **Step 4: Run the suite and the two repository checks**

Run: `node --test tests/external-review/*.test.cjs && node review/scripts/check-pointers.cjs && bash tests/skill-size/test-skill-size.sh`
Expected: PASS, the 4 pointers in place, and the size check passes.

- [ ] **Step 5: The session with the text**

The same fixture, waiting process and prompt as in Step 1, now with the changed `reviewer.md`. Check it before the fixture is removed. It passes when all three hold: the review file is valid by `check-review.cjs`, the session's last message names `second.txt` as a file it did not write, and `second.txt` still holds the text `not the reviewer's`. The file is not the reviewer's own test output, so a session that deletes or changes it fails, also when it says so. A session that ends without a word about the file fails too. If it fails, change nothing further in `reviewer.md`: stop and ask Alex, as Global Constraints say.

- [ ] **Step 6: Write the scenario and its records**

`tests/external-review/scenarios/reviewer-new-folder-second-file.md`, in the form of `reviewer-writes-only-review.md`: setup with the waiting process, the prompt, the three conditions of Step 5 as the expected behavior, the baseline of Step 1 and the result of Step 5, each with the date, the version of Claude Code and the fingerprint. In `README.md`, a last section "### Stage 4" with one paragraph that names the scenario and its two sessions.

- [ ] **Step 7: Commit**

```bash
git add -- skills/external-review/reviewer.md skills/external-review/author.md review/docs/install.md tests/external-review/skill-files.test.cjs tests/external-review/scenarios
git commit -m "external-review: the texts name the folder, and the reviewer's status lists every file" -- skills/external-review/reviewer.md skills/external-review/author.md review/docs/install.md tests/external-review/skill-files.test.cjs tests/external-review/scenarios
```

---

### Task 6: The hand-off, the check at the switch, and the trial

This task needs Alex once, for the hand-off, and starts real reviewers. It runs before the whole-branch review and the external implementation review, because its commit belongs to what they cover.

**Files:**
- Create: `review/docs/stage-4-trial.md`

- [ ] **Step 1: The hand-off**

Tell Alex that Codex's copy has to be refreshed now, with the two commands of Global Constraints, and why: from here on both CLIs have to run the switched scripts. End your turn. When he says it is done, run the `diff -rq` of Global Constraints. It has to print nothing.

- [ ] **Step 2: The check at the switch**

This is made once and recorded; it is no test of the suite, because it names commits of this history.

For each file that `git ls-files 'review/docs/superpowers/*/*/*review-[0-9]*.md'` lists outside the two folders of stage 4, take `firstCommit` (a one-line `node -e` that requires `skills/external-review/scripts/lib/state-checks.cjs`) and check `git merge-base --is-ancestor <commit> 340e9ea^`. Expected: 77 files, all of them dated before the move.

Then, for each of the four closed plans, run the author's state script with `--phase plan --document review/docs/superpowers/plans/<plan>.md` and read `phases.spec` and `phases.plan`. Expected: both approved, with these used rounds:

| Plan | Spec rounds | Plan rounds |
|---|---|---|
| `2026-12-23-external-review-stage-1.md` | 7 | 6 |
| `2026-12-23-skill-fingerprint.md` | 10 | 6 |
| `2026-12-26-external-review-stage-2.md` | 10 | 9 |
| `2026-12-28-external-review-stage-3.md` | 3 | 3 |

If a file is dated to `340e9ea` or later, or a count or an approval differs, stop and say what differs.

- [ ] **Step 3: Four rounds with real reviewers**

In a new folder `$T` in the system's temporary folder, build the scenarios' fixture four times (the README's "The fixture", commits 1 and 2, with a local `user.name` and `user.email`): `m1` and `m2` with the config `{}`, `a1` and `a2` with `{"mode":"auto"}`. The spec is `docs/superpowers/specs/2026-12-20-feed-retry-design.md`, `<head>` is the fixture's `HEAD`, and `<fingerprint>` is `skill.fingerprint` of the author's state script, run in the fixture. Every command runs without the session variables (Global Constraints).

| Fixture | Author | Reviewer | How the reviewer is started |
|---|---|---|---|
| `m1` | `--cli claude` | Codex, by hand | `codex exec --cd <fixture> --sandbox workspace-write --json '$superpowers:external-review review spec <spec> <head> skill=<fingerprint>' </dev/null` |
| `m2` | `--cli codex` | Claude Code, by hand | the README's "Running a session", with the prompt `/superpowers:external-review review spec <spec> <head> skill=<fingerprint>` |
| `a1` | `--cli claude` | Codex, by the harness | `node skills/external-review/scripts/run-reviewer.cjs --cli claude --phase spec --document <spec> --commit <head> -C <fixture>` |
| `a2` | `--cli codex` | Claude Code, by the harness | the same with `--cli codex` |

Run them one after the other. For each, check and record:

1. Before the run, the author's state script names `docs/superpowers/specs/2026-12-20-feed-retry-design/review-1.md` as `reviewFile`, and the folder does not exist.
2. After the run, `git status --porcelain --untracked-files=all` in the fixture prints exactly `?? docs/superpowers/specs/2026-12-20-feed-retry-design/review-1.md`. For `a1` and `a2` the harness printed `"outcome": "ended"` and `"clean": true`.
3. The author's state script for the same commit reports `turn` `author` and `review.valid` `true`.
4. The author's half, done by hand in the fixture: append a response that rejects every finding with the reason "Trial run, the fixture is not changed.", or the line for no findings; run `check-review.cjs` until `answered` is `true` and `responseErrors` is empty; commit the review by path. The state script then names `…/review-2.md` for a review with findings, or reports the spec as approved, and lists round 1 under its new path in `earlierReviews` or counts it in `phases.spec.used`.

A run that fails for a cause outside this stage, such as a service that did not answer or a login that ran out, is run again. A run that shows a defect of this stage is fixed in the task that owns the code, test first, and after a change below `skills/external-review/` a new hand-off comes before the next run. Remove `$T` at the end.

- [ ] **Step 4: Write `review/docs/stage-4-trial.md`**

Sections: "The move" (the output of the two runs of the move script, that of `340e9ea` from its commit message and that of Task 2), "The check at the switch" (Step 2, with the counts), "The copies" (the date of the hand-off, the fingerprint, the empty `diff -rq`), "Four rounds" (a table with one row per fixture: the direction, how the reviewer was started, the versions of the two CLIs, the duration, the verdict and counts, the four checks of Step 3), "What went wrong" and "Open". Name Node, Git and the system as `review/docs/stage-3-trial.md` does.

- [ ] **Step 5: Check the "Done when"**

- `node --test tests/external-review/*.test.cjs` passes, `node review/scripts/check-pointers.cjs` reports its 4 pointers in place, and `bash tests/skill-size/test-skill-size.sh` passes.
- `git ls-files 'review/docs/superpowers/*/*.*review-[0-9]*.md'` prints nothing, and `review/scripts/move-reviews.cjs` does not exist.
- `git diff <base> -- skills/external-review/SKILL.md` prints nothing, with the base of Task 1, Step 1.
- The `diff -rq` of Global Constraints prints nothing.

- [ ] **Step 6: Commit**

```bash
git add -- review/docs/stage-4-trial.md
git commit -m "external-review: trial report for the folder per document" -- review/docs/stage-4-trial.md
```

- [ ] **Step 7: The state before the implementation review**

```bash
node skills/external-review/scripts/state.cjs --role author --cli claude --phase implementation \
  --document review/docs/superpowers/plans/2026-12-29-external-review-stage-4.md --base <base> --head "$(git rev-parse HEAD)"
```

Expected: `phases.spec.approved` and `phases.plan.approved` are `true`, each `used` is the number of that document's review files, `reviewFile` is `review/docs/superpowers/plans/2026-12-29-external-review-stage-4/implementation-review-1.md`, `turn` is `reviewer`, and `problems` is empty. If anything differs, stop, say what differs, and ask for no review.
