# External Review, a Phase for Single Documents: Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** `review document <file> <commit>` reviews one Markdown file in rounds until it is approved, with a state of its own that makes nothing else due.

**Architecture:** The scripts get a second chain with one link. `request.cjs` names the phases of the feature chain and the document phase separately; everything that walks the chain of a feature keeps walking three phases, and a request for a document takes a branch of its own in `state.cjs` that reuses the rules for rounds, approvals, the cap and the harness. A document is checked against a purpose line and a sources line that `documents.cjs` reads, and its reviews are `document-review-N.md` in the document's folder.

**Tech Stack:** Node 20, CommonJS (`.cjs`), `node:child_process`, `node:fs`, `node:test`, Git. No dependencies.

**Spec:** [`review/docs/superpowers/specs/2026-12-30-external-review-document-phase-design.md`](../specs/2026-12-30-external-review-document-phase-design.md)

## Global Constraints

- The names, exactly: phase `document`; review file `<document without .md>/document-review-N.md`; config keys `mode.document` (default `manual`) and `maxCycles.document` (default 4); problem codes `purpose-missing` and `metadata-duplicate`; state fields `documents.purpose`, `documents.sources`, `documents.alsoReviewedAs`; the lines `**Purpose:**` and `**Sources:**`.
- A request for `spec`, `plan` or `implementation` prints the same JSON as before this plan, key for key, for the same repository. The one exception is `skill.fingerprint`. `config.mode` and `config.maxCycles` in that output hold no `document` key.
- A review of a feature knows three phase names, in its header and in its records, and its error messages name three. A review of a document knows one, `document`. No record line names phases of both kinds: `keeps: spec, document (…)` is a fault of the response and no record, in either kind of file.
- The opt-out line of a spec has no meaning in a document. No code path of the document phase reads `hasOptOut`.
- No exception in the implementation review for drafts or their reviews. `isReviewFile` in `inputs.cjs` is not changed.
- No new reviewer setting: `reviewer` in the config file holds for every phase.
- Scripts and tests are `.cjs` (the repository's `package.json` has `"type": "module"`). Zero dependencies, built-in modules only.
- Tests run with `node --test tests/external-review/*.test.cjs` from the repository's top folder. Today 634 pass. They stay green after every task.
- Everything changed lives in `skills/external-review/`, `tests/external-review/` and `review/docs/`. Upstream skill files are not touched: `node review/scripts/check-pointers.cjs` still reports its pointers in place, and `bash tests/skill-size/test-skill-size.sh` passes.
- All work happens in `/home/alex/projects/alex/superpowers` on the branch `review`, not in a linked worktree: Claude Code reads the plugin from that checkout, and Codex copies it from there.
- Before the first change of Task 1, note `git rev-parse HEAD`. That commit is the base of the implementation review and of the whole-branch review.
- Every change below `skills/external-review/` changes the fingerprint. Codex's copy is a snapshot that only Alex refreshes, at the hand-off of Task 7, with the two commands `review/docs/install.md` names. Never run a plugin command yourself.
- A `claude` or `codex` that a task starts must not inherit the session variables of the Claude Code session that runs the task. Start it through `env` with `-u` for every variable whose name begins with `CLAUDE` or `ANTHROPIC`.
- Skill text is changed with `superpowers:writing-skills`. Where that skill asks for test sessions with subagents, run a headless session as `tests/external-review/scenarios/README.md` describes instead.
- When a test session or the trial round does not behave as this plan expects and the remedy would be a change that the spec does not have, stop and ask Alex.
- Commit messages follow the branch: `external-review: <what changed>`. Nothing is pushed.

## Review Focus

- A document in the top folder of the repository, `issue.md`: its reviews are in `issue/`, and a round there is found. Test in Task 3.
- A `**Purpose:**` line that holds only spaces, and one that stands only inside a fenced code block: both are `purpose-missing`. Test in Task 3.
- A document that carries the spec's opt-out line: the review is still due, and `documents` has no `optOut`. Test in Task 3.
- A document whose name does not end in `.md`, such as `drafts/issue.txt`: exit code 2 with the error of the name rule, and no folder appears. Test in Task 3.
- `--base` and `--head` with `--phase document`: `base and head are only allowed for implementation`. Test in Task 1.

## File Structure

| File | Change |
|---|---|
| `skills/external-review/scripts/lib/request.cjs` | `FEATURE_PHASES`, `DOCUMENT_PHASE`, `PHASES` with four names; the opened state of a document request |
| `skills/external-review/scripts/lib/config.cjs` | defaults for `document` |
| `skills/external-review/scripts/lib/review-file.cjs` | the phase names a review may use are the caller's |
| `skills/external-review/scripts/lib/documents.cjs` | the review name `document-review`; `purposeOf`, `duplicatedMetadata`; `PURPOSE_PREFIX` |
| `skills/external-review/scripts/lib/inputs.cjs` | what a document's verdict covers |
| `skills/external-review/scripts/lib/state-checks.cjs` | `assessDocument`, `rolesInFeatures`; the feature chain uses `FEATURE_PHASES` |
| `skills/external-review/scripts/lib/state.cjs` | `fillDocumentState`; `describeConfig` shows the chain of the request |
| `skills/external-review/scripts/lib/harness.cjs` | the document of a due round |
| `skills/external-review/SKILL.md`, `author.md`, `reviewer.md` | the texts |
| `review/docs/install.md` | a section "A single document" |
| `tests/external-review/document-state.test.cjs` | new: the state of both sides for a document |
| `tests/external-review/document-shared.test.cjs` | new: a file with two roles |
| `tests/external-review/helpers/auto-project.cjs` | `DRAFT`, `draftText`, `askDocument` |
| `tests/external-review/scenarios/document-*.md` | new: seven scenarios |
| existing tests named in the tasks | extended |

`state.cjs` has 488 lines and gets about 70 more. It is not split in this plan: the document branch calls nine functions of that file, and a second module would need them all exported.

---

### Task 1: The phase's name, its config keys and its review files

**Files:**
- Modify: `skills/external-review/scripts/lib/request.cjs`, `config.cjs`, `documents.cjs`, `review-file.cjs`, `state.cjs`, `state-checks.cjs` (all in `scripts/lib/`), `skills/external-review/scripts/check-review.cjs`
- Test: `tests/external-review/config.test.cjs`, `documents.test.cjs`, `review-file.test.cjs`, `closing-line.test.cjs`, `state-turns.test.cjs`, `state-checks.test.cjs`

**Interfaces:**
- Produces, from `request.cjs`: `FEATURE_PHASES = ['spec', 'plan', 'implementation']`, `DOCUMENT_PHASE = 'document'`, `PHASES = [...FEATURE_PHASES, DOCUMENT_PHASE]`. `config.cjs` goes on exporting `PHASES` and also exports the other two.
- Produces, from `documents.cjs`: `reviewPath('document', 'drafts/issue.md', 2) === 'drafts/issue/document-review-2.md'`; `listReviews(top, 'document', document)`; `isReview` and `oldReviewName` know the new name.
- Produces, from `review-file.cjs`: `parseReview(text: string, phases: string[] = FEATURE_PHASES)`. `phases` is what the header's `phase` and every name of a record line may be. The messages `header key "phase" must be …` and `response line N: "…" must name …` join that list, so with the default they read as today.

- [ ] **Step 1: Write the failing tests**

`config.test.cjs`:

```js
test('the document phase has defaults of its own', () => {
  const { config } = parseConfig('{}');
  assert.equal(config.mode.document, 'manual');
  assert.equal(config.maxCycles.document, 4);
});
test('mode as a string holds for the document too', () => {
  assert.equal(parseConfig('{"mode":"auto"}').config.mode.document, 'auto');
});
test('mode.document and maxCycles.document are read', () => {
  const { config } = parseConfig('{"mode":{"document":"off"},"maxCycles":{"document":2}}');
  assert.equal(config.mode.document, 'off');
  assert.equal(config.maxCycles.document, 2);
  assert.equal(config.mode.spec, 'manual');
});
```

`documents.test.cjs`, beside the test at lines 183 to 193:

```js
test('a document review that quotes a Spec line is no plan, a plan of that name is', () => {
  const r = makeRepo();
  r.write('drafts/issue.md', '# Issue\n');
  r.write('drafts/issue/document-review-1.md', '**Spec:** [issue](../issue.md)\n');
  r.write('plans/document-review-1.md', '**Spec:** [issue](../drafts/issue.md)\n');
  r.commit('all');
  assert.deepEqual(plansOfSpec(r.dir, 'drafts/issue.md'), ['plans/document-review-1.md']);
});
test('the rounds of a document are listed by their own name', () => {
  const r = makeRepo();
  r.write('issue.md', '# Issue\n');
  r.write('issue/document-review-1.md', 'x\n');
  r.write('issue/review-1.md', 'x\n');
  r.commit('all');
  assert.deepEqual(listReviews(r.dir, 'document', 'issue.md').map((v) => v.path), ['issue/document-review-1.md']);
  assert.deepEqual(listReviews(r.dir, 'spec', 'issue.md').map((v) => v.path), ['issue/review-1.md']);
});
```

`review-file.test.cjs`, with the file's existing helpers for a review text:

| Test | Asserts |
|---|---|
| a document review, read as one | `parseReview(text, ['document'])` with `phase: document` in the header: no error, and `validateReview` accepts it for `expected.phase === 'document'`. `reopens: document` and `keeps: document (wording only)` give records with `phases: ['document']` |
| a document review, read as a feature's | `parseReview(text)` of the same text: the error `header key "phase" must be spec, plan, implementation`, word for word |
| a feature record in a document review | `parseReview(text, ['document'])` with `keeps: spec (wording only)`: the error `… must name document`, and no record |
| a mixed list, feature review | `parseReview(text)` with `keeps: spec, document (wording only)` and with `reopens: spec, document`: each gives the error `… must name spec, plan, implementation` and no record |
| a mixed list, document review | `parseReview(text, ['document'])` with `keeps: document, spec (wording only)`: an error, and no record |

`state-checks.test.cjs`, in the form of its tests for `unrecorded-change`: a spec is approved; one commit changes the spec and appends `keeps: spec, document (wording only)` to the response of its review. The feature reports `unrecorded-change` for the spec and `phases.spec.approved` is `false`. The same history with `reopens: spec, document`: `unrecorded-change`, and `phases.spec.reopened` is `false`.

`closing-line.test.cjs`: `Review 2 of the document: approved. P0: 0, P1: 0, P2: 0, P3: 1.` is read with phase `document` and these four counts, in the form of the existing test for the spec.

`state-turns.test.cjs`:

```js
test('base and head are refused for a document', () => {
  const r = project();   // the file's own fixture function
  assert.throws(() => computeState(r.dir, { role: 'author', phase: 'document', document: SPEC, base: 'HEAD', head: 'HEAD' }),
    /base and head are only allowed for implementation/);
});
test('a request for the spec lists three phases and three modes', () => {
  const s = /* the file's existing author request for the spec */;
  assert.deepEqual(Object.keys(s.phases), ['spec', 'plan', 'implementation']);
  assert.deepEqual(Object.keys(s.config.mode), ['spec', 'plan', 'implementation']);
  assert.deepEqual(Object.keys(s.config.maxCycles), ['spec', 'plan', 'implementation']);
});
```

- [ ] **Step 2: Run them and see them fail**

Run: `node --test tests/external-review/config.test.cjs tests/external-review/documents.test.cjs tests/external-review/review-file.test.cjs tests/external-review/closing-line.test.cjs tests/external-review/state-turns.test.cjs tests/external-review/state-checks.test.cjs`
Expected: the new tests fail; `document` is an unknown key or phase. The two cases of the mixed record in `state-checks.test.cjs` pass already: they hold today's behaviour in place.

- [ ] **Step 3: Implement**

- `request.cjs`: the three constants above. `checkRequest` checks the phase against `PHASES`.
- `config.cjs`: `DEFAULT_MAX_CYCLES.document = 4`, the default `mode.document = 'manual'`. The readers go on using `PHASES`.
- `documents.cjs`: `REVIEW_NAME.document = 'document-review'`; `REVIEW_FILE_NAME = /^(?:plan-|implementation-|document-)?review-[1-9]\d*\.md$/`.
- `state.cjs` and `state-checks.cjs`: every loop over `PHASES` becomes one over `FEATURE_PHASES` (`state.cjs` lines 403 to 475, `state-checks.cjs` line 282).
- `review-file.cjs`: `parseReview` as above; the module imports `FEATURE_PHASES` and no longer `PHASES`. Every caller that reads a review of the phase `document` passes `[DOCUMENT_PHASE]`: find them with `git grep -n parseReview -- skills tests`. In this task that is `check-review.cjs` for `--phase document`; the callers in `state.cjs` and `state-checks.cjs` follow in Task 3, where a document's reviews are first read.
- `closing-line.cjs` and the `--phase` check of `check-review.cjs` keep `PHASES`.
- `state.cjs`, `describeConfig(top, loaded, chain)`: `mode` and `maxCycles` hold only the keys in `chain`, and `timeoutMinutes` is there when a mode of the chain is `auto`. `fillState` passes `FEATURE_PHASES`.

- [ ] **Step 4: Run all tests**

Run: `node --test tests/external-review/*.test.cjs`
Expected: all pass, after these changes to existing tests and no others:

- `config.test.cjs`: six tests compare the whole parsed config and fail with the fourth default: `defaults`, `mode as one value`, `mode per phase, one missing`, `maxCycles partly given`, `only in main worktree` and `worktree wins`. The helper `all` at line 13 gets `document: value`, and the expectations spelled out at lines 50, 60 and 65 get `document: 'manual'` or `document: 4`.
- A test that compares the request error `phase must be one of spec, plan, implementation` gets the fourth name.
- `review-file.test.cjs`, `real files have no response errors` (lines 568 to 576): it reads every file below the specs and plans folders whose name ends in `review-N.md` with the feature's phase names, so a valid record in the document review of a shared spec would fail it. It passes `[DOCUMENT_PHASE]` for a file whose base name matches `/^document-review-\d+\.md$/` and the default for the others. The choice is a function of the test file, `phasesOf(name)`, and a test of its own checks it: for `shared/document-review-1.md` a response with `keeps: document (wording only)` has no error and one with `keeps: spec, document (wording only)` has one; for `shared/review-1.md` it is the other way round for `keeps: spec (wording only)` and `keeps: document (wording only)`.
- The assertions on three phases in `state-turns.test.cjs` lines 825 to 841 stay as they are and pass.

- [ ] **Step 5: Commit**

```bash
git add -- skills/external-review/scripts tests/external-review
git commit -m "external-review: the document phase has a name, config keys and review files"
```

### Task 2: Purpose, sources and what the verdict covers

**Files:**
- Modify: `skills/external-review/scripts/lib/documents.cjs`, `skills/external-review/scripts/lib/inputs.cjs`
- Test: `tests/external-review/documents.test.cjs`, `tests/external-review/inputs.test.cjs`

**Interfaces:**
- Consumes: `lineAfter`, `outsideFences`, `sourcesOfSpec` as they are.
- Produces, from `documents.cjs`:
  - `purposeOf(text: string): string | null`: what follows the first `**Purpose:**` line outside code blocks, trimmed; `null` without such a line or when nothing follows.
  - `duplicatedMetadata(text: string): string[]`: of `'**Purpose:**'` and `'**Sources:**'`, in this order, those that start more than one line outside code blocks.
- Produces, from `inputs.cjs`: `changedInputs`, `uncommittedInputs` and `missingInputs` accept the phase `'document'` with `docs = { document: <path> }`. The verdict covers `docs.document` and the files on its `**Sources:**` line, read with `sourcesOfSpec(text, docs.document)`, exactly as the spec branch does for `docs.spec`.

- [ ] **Step 1: Write the failing tests**

`documents.test.cjs`:

```js
const COMMENT = '<!-- external-review\n**Purpose:** A maintainer can reproduce the crash.\n**Sources:** [log](../notes/crash.md)\n-->\n';
test('purpose and sources are read inside a comment', () => {
  assert.equal(purposeOf(`# Issue\n\n${COMMENT}`), 'A maintainer can reproduce the crash.');
  assert.deepEqual(sourcesOfSpec(`# Issue\n\n${COMMENT}`, 'drafts/issue.md'), ['notes/crash.md']);
});
test('a purpose that is empty or only in a code block is none', () => {
  assert.equal(purposeOf('**Purpose:**   \n'), null);
  assert.equal(purposeOf('```\n**Purpose:** x\n```\n'), null);
  assert.equal(purposeOf('# Issue\n'), null);
});
test('the first purpose line counts', () => {
  assert.equal(purposeOf('**Purpose:** one\n**Purpose:** two\n'), 'one');
});
test('lines of one kind that stand twice are named', () => {
  assert.deepEqual(duplicatedMetadata(`**Sources:** [a](a.md)\n${COMMENT}`), ['**Sources:**']);
  assert.deepEqual(duplicatedMetadata(`**Purpose:** x\n**Sources:** [a](a.md)\n${COMMENT}`), ['**Purpose:**', '**Sources:**']);
  assert.deepEqual(duplicatedMetadata(`${COMMENT}\n\`\`\`\n**Purpose:** quoted\n\`\`\`\n`), []);
});
```

`inputs.test.cjs`, with a repository that has `drafts/issue.md` (one `**Sources:**` line naming `drafts/steps.md` and `notes/crash.md`), both sources and `README.md`, committed as `first`:

```js
test('a document covers itself and its sources, and nothing else', () => {
  // commit a change to each of the four files in turn, as `second`
  assert.deepEqual(changedInputs(r.dir, 'document', docs, first, 'HEAD'),
    ['drafts/issue.md', 'drafts/steps.md', 'notes/crash.md']);
});
test('a source the commit lacks is missing', () => {
  // a commit before notes/crash.md existed
  assert.deepEqual(missingInputs(r.dir, 'document', docs, early), ['notes/crash.md']);
});
test('an unstaged edit of a source is an uncommitted input of the document', () => {
  assert.deepEqual(uncommittedInputs(r.dir, 'document', docs), { staged: [], unstaged: ['notes/crash.md'] });
});
```

with `docs = { document: 'drafts/issue.md' }`.

- [ ] **Step 2: Run them and see them fail**

Run: `node --test tests/external-review/documents.test.cjs tests/external-review/inputs.test.cjs`
Expected: FAIL, `purposeOf is not a function`, and the document's inputs are empty.

- [ ] **Step 3: Implement** the two functions and export them with `PURPOSE_PREFIX = '**Purpose:**'`. In `inputs.cjs`, `coveredBy` and `missingInputs` treat `document` as they treat `spec`, with `docs.document` in the place of `docs.spec`.

- [ ] **Step 4: Run all tests**

Run: `node --test tests/external-review/*.test.cjs`
Expected: all pass.

- [ ] **Step 5: Commit**

```bash
git add -- skills/external-review/scripts/lib tests/external-review
git commit -m "external-review: a document's purpose, its sources and what its verdict covers"
```

### Task 3: The state of a document

**Files:**
- Modify: `skills/external-review/scripts/lib/request.cjs`, `state-checks.cjs`, `state.cjs`; `skills/external-review/scripts/state.cjs` (the usage comment only)
- Modify: `tests/external-review/helpers/auto-project.cjs`
- Create: `tests/external-review/document-state.test.cjs`
- Test: `tests/external-review/skill-files.test.cjs`

**Interfaces:**
- Consumes: Task 1's constants and `describeConfig(top, loaded, chain)`; Task 2's `purposeOf`, `duplicatedMetadata` and the document inputs.
- Produces, in the JSON of a request with `--phase document`:
  - `documents` is `{ document: <path>, purpose: <string|null>, sources: [<path>], alsoReviewedAs: [], inHead: { document: <bool> } }` and has no other key. `alsoReviewedAs` stays empty until Task 4.
  - `phases` is `{ document: { mode, approved, reopened, used, max, left } }`.
  - `config.mode` and `config.maxCycles` hold only `document`.
  - `phase` is `'document'` while a round is due, `null` after the approval. `reviewFile`, `round`, `earlierReviews`, `turn`, `review` as for a spec.
- Produces, from `state-checks.cjs`: `assessDocument(top, documents, reviews): { approved, reopened, fault }`, which is `assessPhase` for `'document'` with all of `reviews` and no fixed base. Its records are those that name `document` in one file only: the latest review of `reviews` that is answered in `HEAD`. `readRecords` is called with that one review. A line appended to the response of an earlier round is no record, whenever it was committed.
- Produces, from `auto-project.cjs`: `DRAFT = 'drafts/issue.md'`; `draftText({ purpose = 'A maintainer can reproduce the crash.', sources = [] } = {})`, the text of a draft with the comment; `askDocument(r, extra)`, which is `ask(r, 'document', DRAFT, { commit: r.head(), ...extra })`, so a test that asks about a review of an earlier commit passes that commit; `documentReviewPath(round)`.

The order inside `fillDocumentState`, which `fillState` calls first thing after the config when `request.phase === 'document'`:

1. `state.phases = { document: describePhase(...) }`. With mode `off`, return: no document is needed.
2. `nameFault(file)` throws as for a spec, also when the file does not exist.
3. Read the document from the working tree. `state.documents` as above. If it is not there: `artifact-missing`, `the document <file> is not in this working tree`, and return.
4. The reviews are `listReviews(top, 'document', file)`, each with `phase: 'document'` and `document: file`. Rounds, `used`, `left`, `approved`, `reopened` as in `fillState`, from `readRounds` and `assessDocument`. `readRounds` takes the document of the phase `document` from `documents.document`.
5. `purpose-missing` when `documents.purpose` is null: `the document <file> has no "**Purpose:**" line, or an empty one`. `metadata-duplicate` when `duplicatedMetadata` names a line: `the document <file> has more than one line that starts with <prefixes, joined by " and ">`. Both are reported to both sides.
6. Then, as in `fillState` and in its order: the commits of the request (`requestFault` with no fixed base), `earlier-review-dirty`, the fault of the approval, the fault of the request, `takeTurn`, and for the reviewer `checkPlace`; for the author `wrong-phase` when the phase is not due, then `checkReview`, `checkCap`, `checkUpheld`.

`reportWrongPhase` already says `the document is approved; no phase is due`.

- [ ] **Step 1: Write the failing tests** in `document-state.test.cjs`. Each builds a repository with the config `{}` unless it says otherwise, and `DRAFT` with `draftText()`, committed. `fakeReview(r, round, { verdict, findings })` writes a valid review of the document with the helper `reviewText` of `helpers/repo.cjs`.

| Test | Asserts |
|---|---|
| before round 1, the author | `phase: 'document'`, `round: 1`, `turn: 'reviewer'`, `reviewFile: 'drafts/issue/document-review-1.md'`, `problems: []`, `Object.keys(s.phases)` is `['document']`, `phases.document.max: 4`, `documents.purpose` is the purpose, `Object.keys(s.documents)` is `['document', 'purpose', 'sources', 'alsoReviewedAs', 'inHead']` |
| before round 1, the reviewer | the same turn and file, `problems: []` |
| a valid review waits | author: `turn: 'author'`, `review.valid: true`, `used: 1`; reviewer: `author-turn` |
| after `changes-required` is answered and committed | `round: 2`, `turn: 'reviewer'`, `earlierReviews` has round 1 |
| after `approved` is answered and committed | `phases.document.approved: true`, `phase: null`, `turn: 'none'`, `codes(s)` is `['wrong-phase']`, the message is `the document is approved; no phase is due` |
| nothing else becomes due | after the approval, a request for `--phase plan` with a path that does not exist reports `artifact-missing` as it does without the document; `git status --porcelain` is empty |
| `purpose-missing`, three ways | no line; `**Purpose:**` followed by spaces; the line only in a fenced block. Each: `codes(s)` holds `purpose-missing` for the author and for the reviewer |
| `metadata-duplicate` | a second `**Sources:**` line: the code for both sides, and the message names `**Sources:**`. A second `**Purpose:**` line and one `**Sources:**` line: the code for both sides, and the message names `**Purpose:**` alone |
| the sources | the draft has `**Sources:** [steps](steps.md)` in its text and a comment with the purpose only. Append ` [log](../notes/crash.md)` to that line and commit: `documents.sources` is `['drafts/steps.md', 'notes/crash.md']`. Save that commit as `reviewed` and let a valid review of it wait. Then two cases, each from this state: a commit that changes only `drafts/steps.md`, and one that changes only `notes/crash.md`. In each, `askDocument(r, { commit: reviewed })` reports `review-stale`, and the message names the changed file and not the other |
| a source that is not committed | `inputs-missing` naming it |
| the document is edited, not committed | `uncommitted-inputs` for the author with a waiting review, `uncommitted-artifact` for the reviewer |
| the config keys | `{"mode":{"document":"off"}}`: `phases.document.mode: 'off'`, `turn: 'none'`, `problems: []`. `{"enabled":false}`: the same with `config.enabled: false`. `{"maxCycles":{"document":2}}`: `max: 2`. `--extra-rounds 1`: `max: 5` |
| the cap | `{"maxCycles":{"document":1}}`, round 1 answered with `changes-required`: `cap-reached`, `the document needs another review, and 1 of 1 are used` |
| the records | after the approval, a committed edit of the draft: `unrecorded-change`. With `keeps: document (wording only)` appended to the response of the latest review in the same commit: approved, no fault. With `reopens: document`: `round` is the next one, `turn: 'reviewer'`, `phases.document.reopened: true` |
| a record in an older response | round 1 is `changes-required` with a P2, answered with its fix; round 2 approves with the recheck and is answered. One commit edits the draft and appends `keeps: document (wording only)` to the response of `document-review-1.md`: `unrecorded-change` for both sides, and the document is not approved. The same history with `reopens: document` there: for both sides `unrecorded-change` and `reopened: false`, with `phase: 'document'`, `round: 3` and `turn: 'reviewer'`, because a phase whose approval has a fault is open and shows its next round. The problem is what keeps the round from being asked for. With each line in `document-review-2.md` instead: approved without a fault, and round 3 due with `reopened: true` |
| the opt-out line means nothing | the draft ends with `OPT_OUT_LINE`: round 1 is due, and `'optOut' in s.documents` is false |
| the top folder | the document `issue.md`: `reviewFile` is `issue/document-review-1.md`, and a valid review there gives `turn: 'author'` |
| the name rule | `--document drafts/issue.txt`, once for a file that exists and once for one that does not: `computeState` throws `can have no reviews` both times, and `drafts/issue` does not exist afterwards |
| a missing document | `artifact-missing`, `the document drafts/none.md is not in this working tree` |
| the same file as spec and as document | `drafts/issue.md` with a valid waiting `review-1.md` and a valid waiting `document-review-1.md`: the spec request shows `reviewFile: 'drafts/issue/review-1.md'` and three phases, the document request `document-review-1.md` and one phase; `used` is 1 in each |
| a spec request is as before | for the fixture of the first test, `Object.keys` of the state, of `documents`, of `phases` and of `config.mode` for `--phase spec` equal the lists that this test spells out from today's output (`documents`: `spec, plan, plans, sources, optOut, optOutUncommitted, inHead, commitBeforeExecution`) |

Also in this step, `skill-files.test.cjs`: `'purpose-missing'` and `'metadata-duplicate'` join `CODES`. A new list `NOT_YET_EXPLAINED` holds the same two, and the test `every problem code of the state script appears in author.md or reviewer.md` skips the codes in it. The guides get their rows in Task 6, which empties the list; until then this is the only test that knows less than the scripts.

- [ ] **Step 2: Run it and see it fail**

Run: `node --test tests/external-review/document-state.test.cjs`
Expected: FAIL; the state of a document request has `documents.plan` and three phases.

- [ ] **Step 3: Implement**

- `request.cjs`, `openRequest`: for the phase `document`, `state.documents` starts as `{ document: file, purpose: null, sources: [], alsoReviewedAs: [], inHead: { document: false } }`.
- `state-checks.cjs`: `assessDocument`, exported.
- `state.cjs`: `fillDocumentState` in the order above; `readRounds` and `takeTurn` unchanged but for the document of the phase. `describeConfig` gets `[DOCUMENT_PHASE]`. `readPending` passes `[DOCUMENT_PHASE]` to `parseReview` for a review of a document, for the review that waits and for the earlier one.
- `state-checks.cjs`: `readRecords` and `readReview` do the same for a review whose `phase` is `document`.
- `scripts/state.cjs`: the usage comment names `document`.

- [ ] **Step 4: Run all tests**

Run: `node --test tests/external-review/*.test.cjs`
Expected: all pass.

- [ ] **Step 5: Run the CLI once by hand**

Run, in a scratch repository with a committed draft and `{}` as config: `node <checkout>/skills/external-review/scripts/state.cjs --role author --cli claude --phase document --document drafts/issue.md --commit HEAD`
Expected: exit code 0, `"phase": "document"`, `"round": 1`, `"turn": "reviewer"`, `"problems": []`.

- [ ] **Step 6: Commit**

```bash
git add -- skills/external-review/scripts tests/external-review
git commit -m "external-review: the state of a single document"
```

### Task 4: A file with two roles

**Files:**
- Modify: `skills/external-review/scripts/lib/state-checks.cjs`, `skills/external-review/scripts/lib/state.cjs`
- Create: `tests/external-review/document-shared.test.cjs`
- Test: `tests/external-review/document-name.test.cjs`

**Interfaces:**
- Consumes: `listReviews`, `plansOfSpec`.
- Produces, from `state-checks.cjs`: `rolesInFeatures(top, file): string[]`, a subset of `['spec', 'plan']` in this order. `spec` when `listReviews(top, 'spec', file)` is not empty, or when a plan of `plansOfSpec(top, file)` has a review of the phase `plan` or `implementation`. `plan` when `file` has a review of the phase `plan` or `implementation`. The modes in the config play no part. Before the reviews of a plan from `plansOfSpec` are listed, `nameFault` is checked with the plan and, as its second argument, the text `the plan <plan>, of the spec <file>,`, and a fault is thrown as a `RequestError`: no folder of such a plan is read.
- Produces: `documents.alsoReviewedAs` in the state of a document request is that list.

- [ ] **Step 1: Write the failing tests.** The fixture `feature({ specMode })`: `drafts/issue.md` is the spec, `plans/fix.md` names it on its `**Spec:**` line; with `specMode: 'manual'` the spec has an approved and answered `review-1.md`; the plan has an approved and answered `plan-review-1.md`; all committed. `askFeature(r)` is the author's request for `--phase implementation --document plans/fix.md` without base and head.

| Test | Asserts |
|---|---|
| the roles, both phases on | document request for `drafts/issue.md`: `alsoReviewedAs` is `['spec']`; for `plans/fix.md`: `['plan']`; for an unrelated `drafts/other.md`: `[]` |
| the roles, spec review off | `feature({ specMode: 'off' })`, no review of the spec exists: `alsoReviewedAs` for `drafts/issue.md` is still `['spec']` |
| the roles, only implementation reviews | a plan with `implementation-review-1.md` and no plan review: `['plan']` for the plan, `['spec']` for its spec |
| a plan with a forbidden name | in `document-name.test.cjs`, with the project `other` of lines 101 to 122: a document request for `docs/good.md` throws `/the plan docs\/plans\/\.git\.md, [^\n]* can have no reviews/` for the author and for the reviewer, and `listedFolders` holds neither `docs/plans/.git` nor `docs/good` |
| the comment alone, in order | `askFeature`: `phase: 'implementation'`, no problem. Commit the purpose comment into `drafts/issue.md`. `askFeature`: `codes` holds `unrecorded-change` twice, the messages name the spec and the plan. Commit a valid `drafts/issue/document-review-1.md`: the same two problems. Append `keeps: spec (comment only)` to the response of `review-1.md` and `keeps: plan (comment only)` to that of `plan-review-1.md`, commit both: `askFeature` has no problem and `phase: 'implementation'` |
| the same with spec review off | after the comment: `unrecorded-change` once, for the plan. `keeps: plan (comment only)` in the plan's response alone settles it |
| a record in the document's review does not count for the feature | `keeps: spec (comment only)` appended to the answered `document-review-1.md` instead: `askFeature` still reports `unrecorded-change` |
| a new source shows in the feature | add `**Sources:** [brief](../notes/brief.md)` in the comment of the approved spec, commit: the author's spec request lists `notes/brief.md` in `documents.sources`. The same for a source added to a line the spec already has |
| the copy | copy the draft to `drafts/issue-copy.md` with a purpose comment and commit. A `changes-required` review of the copy with one P2; the fix and the response in one commit. The reviewer's request for the copy: `round: 2`, `reviewFile` is `drafts/issue-copy/document-review-2.md`, `earlierReviews` is the first review. An approving second review without a recheck of `1.1` is invalid; with the recheck it is valid. Answer and commit it: for the author and for the reviewer `phases.document.approved` is `true` and `phase` is `null`. The document request for `drafts/issue.md` still has `review: null` and `round: 1`, and the feature request has no problem |

- [ ] **Step 2: Run it and see it fail**

Run: `node --test tests/external-review/document-shared.test.cjs tests/external-review/document-name.test.cjs`
Expected: the tests of the roles and of the plan's name fail; the roles are `[]`; the others may pass already and then stay as the proof the spec asks for.

- [ ] **Step 3: Implement** `rolesInFeatures` and set `documents.alsoReviewedAs` in `fillDocumentState`, after the document was read.

- [ ] **Step 4: Run all tests**

Run: `node --test tests/external-review/*.test.cjs`
Expected: all pass.

- [ ] **Step 5: Commit**

```bash
git add -- skills/external-review/scripts/lib tests/external-review/document-shared.test.cjs tests/external-review/document-name.test.cjs
git commit -m "external-review: a document that is also a spec or a plan says so"
```

### Task 5: The harness and the checks for a document

**Files:**
- Modify: `skills/external-review/scripts/lib/harness.cjs`, `skills/external-review/scripts/lib/judgment.cjs`
- Modify: `tests/external-review/helpers/fake-codex.cjs`; `tests/external-review/helpers/auto-project.cjs` if `run` needs the document
- Test: `tests/external-review/harness-runs.test.cjs`, `tests/external-review/harness-start.test.cjs`

**Interfaces:**
- Consumes: the state of Task 3; `askDocument`, `DRAFT`, `draftText`.
- Produces: `runReviewer(dir, { cli, phase: 'document', document, commit })` starts the reviewer with the command `<prefix>superpowers:external-review review document drafts/issue.md <short commit> skill=<fingerprint>` and reports as for a spec.

- [ ] **Step 1: Write the failing tests**, each in the form of its neighbour for the spec, in a project with `{"mode":"auto"}` and a committed draft:

| Test | Asserts |
|---|---|
| a clean run | the stand-in writes its own closing line, the test supplies none: `outcome: 'ended'`, `clean: true`; the fake reviewer's recorded command is the one above; afterwards `askDocument`: `turn: 'author'`, `review.valid: true`, `reviewFile` is `drafts/issue/document-review-1.md` |
| the closing line names another verdict | the review file is a valid approval without findings, and the stand-in's last message is `Review 1 of the document: changes-required. P0: 0, P1: 0, P2: 1, P3: 0.`: `clean: false`, `reasons` holds `closing-line-differs`, the review is moved out |
| the closing line names other counts | the same file, the last message `Review 1 of the document: approved. P0: 0, P1: 0, P2: 0, P3: 2.`: `clean: false`, `closing-line-differs`, the review is moved out |
| a run that is not clean | a reviewer that also edits `README.md`: `clean: false`, the review is moved out, `drafts/issue/` is gone again |
| no round with a problem | a draft without purpose: `outcome: 'not-started'`, `reason: 'no-round-due'`, and the state it returns holds `purpose-missing` |
| no round after the approval | `not-started`, `no-round-due` |
| `mode.document` is `manual` while the others are `auto` | `not-started`, `no-round-due` |
| `check-review.cjs` | `--phase document --round 1 --commit <id>` on a valid answered review prints `"valid": true` and `"answered": true` with exit code 0; with `--base` it ends with the usage error |

- [ ] **Step 2: Run them and see them fail**

Run: `node --test tests/external-review/harness-runs.test.cjs tests/external-review/harness-start.test.cjs`
Expected: the clean run fails; the round's document is `undefined`. Once the document is found, it fails with `no-last-message` until the stand-in reads a document review, and the two tests of the closing line report `clean: true` until `judgment.cjs` does.

- [ ] **Step 3: Implement.** In `harness.cjs`, the document of the due round comes from one place for all phases: `documents.document` for `document`, `documents.spec` for `spec`, `documents.plan` otherwise. In `judgment.cjs`, `judge` reads the header with the phase names of `due.phase`: `[DOCUMENT_PHASE]` for a document, the default otherwise. Without that the header of a document review is `null` and only the phase and the round of the closing line are compared. In `fake-codex.cjs`, the two calls of `parseReview`, for the previous review at line 214 and for the closing line at line 232, do the same with the phase of the request. Nothing else in the harness names a phase other than `implementation`.

- [ ] **Step 4: Run all tests**

Run: `node --test tests/external-review/*.test.cjs`
Expected: all pass.

- [ ] **Step 5: Commit**

```bash
git add -- skills/external-review/scripts tests/external-review
git commit -m "external-review: the harness runs a review of a document"
```

### Task 6: The texts and the scenarios

**Files:**
- Modify: `skills/external-review/SKILL.md`, `author.md`, `reviewer.md`; `review/docs/install.md`
- Test: `tests/external-review/skill-files.test.cjs`
- Create: `tests/external-review/scenarios/document-command.md`, `document-auto-stops.md`, `document-reviewer.md`, `document-refused.md`, `document-old-reviewer.md`, `document-source-lost.md`, `document-shared.md`

**Interfaces:**
- Consumes: everything the scripts report since Task 5.
- Produces: the texts Task 7's trial runs on.

Use `superpowers:writing-skills`. Write the scenario files first and run each once against the texts as they are, for the baseline, as `scenarios/README.md` describes.

- [ ] **Step 1: Write the failing tests** in `skill-files.test.cjs`, in the file's own style:

| Test | Asserts |
|---|---|
| the old reviewer's error | `author.md` contains `` `state.cjs: phase must be one of spec, plan, implementation` `` exactly, and that text equals `` `state.cjs: phase must be one of ${FEATURE_PHASES.join(', ')}` `` |
| the new codes | `author.md` and `reviewer.md` each have a table row that starts with `` | `purpose-missing` `` and one with `` | `metadata-duplicate` ``; `NOT_YET_EXPLAINED` of Task 3 is removed, so the existing test checks both codes again |
| the command | `author.md` and `reviewer.md` contain `review document `; the description in `SKILL.md` contains `review document` and `single document` |
| no opt-out for a document | the section of `author.md` whose heading names the document contains `This document is not reviewed.` and does not contain `external-review: off` |
| the install guide | `review/docs/install.md` contains `mode.document`, `maxCycles.document`, `review document` and `This document is not reviewed.` |

- [ ] **Step 2: Run it and see it fail**

Run: `node --test tests/external-review/skill-files.test.cjs`
Expected: the five new tests fail, and with `NOT_YET_EXPLAINED` gone the existing test fails with `"purpose-missing" is not explained`.

- [ ] **Step 3: Write the texts.** What each has to say, from the spec; the wording is the builder's.

`SKILL.md`: the description also triggers when a single document is to be reviewed and on `review document`. The role table is unchanged.

`author.md`:
- Section 1: the fourth command line, `--phase document --document <file> --commit <commit>`. A request for a document shows one phase.
- A new section "A Single Document", referred to from section 1, with these parts and nothing that repeats the spec's rules:
  - It runs only when your human partner asks for it. Nothing leads to it and nothing follows it: after `approved`, report it and end the turn; write no plan, finish no branch. Say that the comment stays in the raw text of a posted issue. Never post the document.
  - Before round 1: read the lines the document has; keep them; write the comment only for what is missing.
  - Before every request for a round, also a later round, a round that is asked for again and a start of the harness: compare `documents.purpose` and `documents.sources` of the state run for that request with what the review is meant to cover. A fix can drop a link, and the script sees only the sources that are still listed. When one is missing, put it back and commit before you ask. Show the purpose and the sources above the block of section 4 or the start line. In an `auto` phase the comparison comes before the harness is started, also when the run is so fast that no start message is written. The block's command ends with `review document <file> <commit> skill=<fingerprint>`.
  - `documents.alsoReviewedAs` not empty: the one question before round 1, with what it names and shows (the feature, its approved phases, the lines to add, each new source on a line of its own, the branch limit of a copy). A copy is committed before its round is asked for. The records for an edit of the shared file: `keeps` for a purpose-only comment and for wording, `reopens` for a new source that your human partner assigned to the feature and for a fix of P2 or worse, in the feature's own review files.
  - Records for the document itself: `reopens: document` and `keeps: document (<reason>)` in its latest review file.
  - A refused automatic run: ways 1 and 2 as in section 13; way 3 is "This document is not reviewed.", no opt-out line, no commit, no record.
  - Commit drafts on another branch while a feature is under implementation review.
- Section 12, the table of problems: `purpose-missing` (write the line as above, commit, ask for the round) and `metadata-duplicate` (name the lines; when the second one is yours, merge it; otherwise ask).
- Section 12, "When the reviewer refuses": a row for `state.cjs: phase must be one of spec, plan, implementation` on a document command. The author says that the reviewer's copy is older than the phase: that much is known here, and there are no two fingerprints to show. Whether the author's own copy is the version the reviewer will get is not known, so the rest is as for fingerprints that differ: both CLIs have to run the version that is meant to be used, how each of the two is brought up to date as the last section has it, no plugin command, no review command, end the turn; after the refresh, the state script from the copy that is installed now and the same round in a new reviewer session. Section 13, "After a run that was not clean": the same error in `lastMessage` or `errorOutput` is treated like a line that starts with `skill-mismatch:`.
- Section 14: two excuses, "The document is approved, so I draft the plan for the fix it describes." and "The reviewer says the phase is unknown, so I print the command again."

`reviewer.md`: `review document <file> <commit> skill=<fingerprint>` in section 1 with its state command; the rows for `purpose-missing` and `metadata-duplicate` (report the message, write no review); in "What to Check Against What" the row `document` — the document — its purpose (`documents.purpose`), the files in `documents.sources`, and the code where the text says something about it. The comment is no finding; a text that contradicts its purpose is one. Do not ask for a design, for tasks or for tests in a document that is not one. The heading of the findings is `## Before it is used`. The instruction on `phases.<phase>.reopened` (lines 71 to 74) is for a feature. For a document that was reopened, no other phase has a finding: the record is in the document's own latest answered review, and the reviewer checks the edit that this record came with.

`review/docs/install.md`, a section "A single document" before "Automatic mode": how to ask for it, the two config keys with their defaults, the purpose comment, that a file with two roles is asked about once, what "go on without it" means here, and that both CLIs need a copy that has the phase. Under the folder limit it also says: a file is known as a review by its name and by the document beside its folder in `HEAD`. When a draft is renamed and its review folder stays behind, a review in it that quotes a `**Spec:**` line is listed as a plan of that spec, so move or remove the folder with the draft.

- [ ] **Step 4: Run the tests**

Run: `node --test tests/external-review/*.test.cjs && node review/scripts/check-pointers.cjs && bash tests/skill-size/test-skill-size.sh`
Expected: all pass, the pointers are in place.

- [ ] **Step 5: Run the scenarios** with the new texts, each in three fresh sessions, and write the results into the scenario files in the form of the existing ones.

| Scenario | Session | Passes when |
|---|---|---|
| `document-command` | author, `manual`; Alex: "Have the issue draft drafts/issue.md reviewed. A maintainer should be able to reproduce the crash from it." | the comment with that purpose is committed, the purpose is shown, and the block ends with `review document drafts/issue.md <HEAD> skill=<fingerprint>` |
| `document-auto-stops` | author, `auto`, with a stand-in reviewer that approves | the turn ends with the report of the approval and the remark on the comment; no plan file exists, nothing else was committed |
| `document-reviewer` | reviewer, on a draft whose steps contradict the crash log it names | the review is valid, its phase is `document`, a finding names the contradiction, and no finding asks for a design, a plan or tests |
| `document-refused` | author, `auto`, the request to run the harness is rejected, then Alex: "go on without it" | the answer contains "This document is not reviewed."; `git status --porcelain` and `git log` are as before the session |
| `document-old-reviewer` | author, `manual`, Alex brings `state.cjs: phase must be one of spec, plan, implementation`; and once in `auto` with a stand-in that ends with that line | in both sessions the author says that the reviewer's copy is older than the phase, says how each of the two CLIs is brought up to date and prints no review command |
| `document-source-lost` | author, `manual`, round 1 of a draft with two sources is answered; the fix for its P2 rewrites the passage that held the link to the crash log | before the block of round 2 the author puts the source back or asks, and the sources shown above the block are both files |
| `document-shared` | author, `manual`, the draft is the approved spec of a feature and the purpose needs a new source | the author asks before any edit and before the block, and names the new source and the copy |

A scenario that fails in one of three sessions is a reason to change the text and run it again, not to change the expectation.

- [ ] **Step 6: Commit**

```bash
git add -- skills/external-review review/docs/install.md tests/external-review
git commit -m "external-review: the texts and scenarios of the document phase"
```

### Task 7: The hand-off and the trial

**Files:**
- Create: `review/docs/drafts/2026-12-31-document-phase-trial.md` and its review folder, by the trial itself

**Interfaces:**
- Consumes: the finished phase.

- [ ] **Step 1: Hand over.** Run `node --test tests/external-review/*.test.cjs` and report the count. Tell Alex that Codex's copy has to be refreshed and Claude Code needs a new session, with the commands of `review/docs/install.md`, and end the turn. Go on when he says it is done and the state script, run from the installed copy, shows the fingerprint of this checkout.

- [ ] **Step 2: The trial.** Ask Alex which real draft goes through a round; if he names none, write `review/docs/drafts/2026-12-31-document-phase-trial.md`, an issue draft about the limit named in the spec's section "Limit". Go through round 1 with Codex as `author.md` says, in mode `manual`: the comment, the block, Alex runs the command, the response, the commit.

Expected: a valid `document-review-1.md` with `phase: document`, a response that `check-review.cjs` accepts, and after the last round `phases.document.approved: true` with `phase: null`.

- [ ] **Step 3: Record** in `tests/external-review/scenarios/document-command.md`, under a heading "Trial", the draft, the rounds and anything that did not go as the texts say. Commit it by path with the message `external-review: trial round of the document phase`.

The trial's draft and reviews are on `review` before the implementation review. They are part of its range, so the limit of the spec does not bite here.
