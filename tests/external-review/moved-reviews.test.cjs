'use strict';
// A review that a commit moved from its old name into the folder of its document keeps
// the commit that added it, and its record lines keep theirs.

const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

const { makeRepo, SKILL_DIR } = require('./helpers/repo.cjs');

const { oldReviewName } = require(path.join(SKILL_DIR, 'scripts/lib/documents.cjs'));
const { firstCommit, commitOfLine } = require(path.join(SKILL_DIR, 'scripts/lib/state-checks.cjs'));

const lines = (count) => Array.from({ length: count }, (_, index) => `Line ${index + 1} of an ordinary text.`);
const text = (all) => `${all.join('\n')}\n`;

function commitAll(repo, message) {
  repo.commit(message);
  return repo.git('rev-parse', 'HEAD');
}

// --- The hard case: a move that changed most lines ---

const OLD = 'docs/a.review-1.md';
const NEW = 'docs/a/review-1.md';

const repo = makeRepo();
repo.write('docs/a.md', '# A\n');
repo.commit('the document');

const linked = Array.from({ length: 29 }, (_, index) =>
  (index < 25 ? `Finding ${index + 1} names [x](a.md) and says something about it.` : `Line ${index + 1} without a link.`));
repo.write(OLD, text([...linked, 'keeps: spec (first)']));
const ADDED = commitAll(repo, 'added');

repo.write(OLD, text([...linked, 'keeps: spec (first)', 'keeps: spec (second)']));
const LATER = commitAll(repo, 'later');

fs.mkdirSync(path.join(repo.dir, 'docs/a'));
repo.git('mv', OLD, NEW);
repo.write(NEW, fs.readFileSync(path.join(repo.dir, NEW), 'utf8').replaceAll('](a.md)', '](../a.md)'));
const MOVED = commitAll(repo, 'moved');

test('the fixture is the hard case: Git does not trace the move', () => {
  const followed = repo.git('log', '--follow', '--diff-filter=A', '--format=%H', 'HEAD', '--', NEW);
  assert.equal(followed.split('\n').at(-1), MOVED);
});

test('a moved review is dated by the commit that added its old name', () => {
  assert.equal(firstCommit(repo.dir, NEW), ADDED);
});

test('a record line of a moved review keeps its commit', () => {
  assert.equal(commitOfLine(repo.dir, NEW, 30), ADDED);
  assert.equal(commitOfLine(repo.dir, NEW, 31), LATER);
});

test('a record that a later edit pushed down is still found in the old file', () => {
  const [first, ...rest] = fs.readFileSync(path.join(repo.dir, NEW), 'utf8').split('\n');
  repo.write(NEW, [first, '', ...rest].join('\n'));
  repo.commit('a line more');
  assert.equal(commitOfLine(repo.dir, NEW, 31), ADDED);
  assert.equal(commitOfLine(repo.dir, NEW, 32), LATER);
});

// --- What is no move ---

test('a review that was never moved is dated by its own commit', () => {
  const r = makeRepo();
  r.write('docs/b.md', '# B\n');
  r.commit('the document');
  r.write('docs/b/review-1.md', text(lines(5)));
  const OWN = commitAll(r, 'own');
  assert.equal(firstCommit(r.dir, 'docs/b/review-1.md'), OWN);
  assert.equal(commitOfLine(r.dir, 'docs/b/review-1.md', 1), OWN);
});

test('a commit that keeps the old name is no move', () => {
  const r = makeRepo();
  r.write('docs/c.review-1.md', text(lines(5)));
  r.commit('old name');
  r.write('docs/c/review-1.md', text(lines(5)));
  const COPIED = commitAll(r, 'copied');
  assert.equal(firstCommit(r.dir, 'docs/c/review-1.md'), COPIED);
});

test('a review in the first commit of a repository', () => {
  const r = makeRepo();
  r.git('config', 'log.showRoot', 'false');
  r.git('checkout', '-q', '--orphan', 'fresh');
  r.write('docs/d/review-1.md', text(lines(5)));
  const ROOT = commitAll(r, 'root');
  assert.equal(r.git('rev-list', '--count', 'HEAD'), '1');
  assert.equal(firstCommit(r.dir, 'docs/d/review-1.md'), ROOT);
  assert.equal(commitOfLine(r.dir, 'docs/d/review-1.md', 1), ROOT);
});

// A reopening that deletes a file under the old name. Returns the two commits.
function reopened(r, stem, oldLines) {
  r.write(`docs/${stem}.md`, `# ${stem}\n`);
  r.write(`docs/${stem}.review-1.md`, text(lines(oldLines)));
  r.commit('old text');
  const review = `docs/${stem}/review-1.md`;
  const approval = lines(17).map((line) => `An approval. ${line}`);
  r.write(review, text(approval));
  const APPROVED = commitAll(r, 'approved');
  r.write(review, text([...approval, 'reopens: spec']));
  r.git('rm', '-q', '--', `docs/${stem}.review-1.md`);
  const REOPENED = commitAll(r, 'reopened');
  return { review, APPROVED, REOPENED };
}

test('a commit that only deletes the old name is no move', () => {
  const r = makeRepo();
  const { review, APPROVED, REOPENED } = reopened(r, 'e', 20);
  assert.equal(commitOfLine(r.dir, review, 18), REOPENED);
  assert.equal(firstCommit(r.dir, review), APPROVED);
});

test('the same with an old file of one line', () => {
  const r = makeRepo();
  const { review, REOPENED } = reopened(r, 'f', 1);
  assert.equal(commitOfLine(r.dir, review, 18), REOPENED);
});

// --- The name ---

test('the old name of a review', () => {
  assert.equal(oldReviewName('a/b/x/review-2.md'), 'a/b/x.review-2.md');
  assert.equal(oldReviewName('a/b/x/plan-review-3.md'), 'a/b/x.plan-review-3.md');
  assert.equal(oldReviewName('a/b/x/implementation-review-10.md'), 'a/b/x.implementation-review-10.md');
  for (const file of ['review-1.md', 'a/review-0.md', 'a/review-01.md', 'a/Review-1.md', 'a/notes.md', 'a/x.review-1.md']) {
    assert.equal(oldReviewName(file), null, file);
  }
});

// --- The state of a document whose review was moved ---

const { reviewText } = require('./helpers/repo.cjs');
const { computeState } = require(path.join(SKILL_DIR, 'scripts/lib/state.cjs'));
const { reviewPath } = require(path.join(SKILL_DIR, 'scripts/lib/documents.cjs'));

const SPEC = 'docs/superpowers/specs/2026-12-22-foo-design.md';
const OLD_REVIEW = 'docs/superpowers/specs/2026-12-22-foo-design.review-1.md';
const NEW_REVIEW = reviewPath('spec', SPEC, 1);
const specText = (limit) => `# Foo\n\nThe limit is ${limit}.\n`;
const codes = (state) => state.problems.map((problem) => problem.code);
const askSpec = (r, extra = {}) => computeState(r.dir, { role: 'author', phase: 'spec', document: SPEC, ...extra });

function project() {
  const r = makeRepo();
  r.write('.superpowers.review.json', '{}');
  r.write(SPEC, specText('5 MiB'));
  r.commit('documents');
  return r;
}

// An approval under the old name whose response fixed a P3, a later edit of the spec with
// its record, and the move, which rewrites 25 links. `alsoInMove` runs before that commit.
function movedApproval(alsoInMove = () => {}) {
  const r = project();
  const evidence = Array.from({ length: 25 }, (_, index) =>
    `Evidence ${index + 1}: see [the design](2026-12-22-foo-design.md) and what it says here.`);
  const review = reviewText({
    phase: 'spec', round: 1, commit: r.head(), verdict: 'approved', findings: [{ severity: 'P3', title: 'wording' }],
    response: { rows: [{ finding: 1, decision: 'fixed' }] },
  }).replace('Evidence.', evidence.join('\n'));
  r.write(OLD_REVIEW, review);
  r.write(SPEC, specText('5 MiB at most'));
  r.commit('response to review 1');
  r.write(SPEC, specText('5 MiB at the most'));
  fs.appendFileSync(path.join(r.dir, OLD_REVIEW), '\nkeeps: spec (wording)\n');
  r.commit('wording');

  fs.mkdirSync(path.join(r.dir, path.dirname(NEW_REVIEW)));
  r.git('mv', OLD_REVIEW, NEW_REVIEW);
  r.write(NEW_REVIEW, fs.readFileSync(path.join(r.dir, NEW_REVIEW), 'utf8')
    .replaceAll('](2026-12-22-foo-design.md)', '](../2026-12-22-foo-design.md)'));
  alsoInMove(r);
  const moved = commitAll(r, 'moved');
  const followed = r.git('log', '--follow', '--diff-filter=A', '--format=%H', 'HEAD', '--', NEW_REVIEW);
  assert.equal(followed.split('\n').at(-1), moved, 'the fixture is not the hard case');
  return r;
}

test('an approval with a fixed P3 and a later record survives the move', () => {
  const s = askSpec(movedApproval());
  assert.equal(s.phases.spec.approved, true);
  assert.equal(s.phases.spec.used, 1);
  assert.deepEqual(codes(s), ['wrong-phase']);
});

test('an edit of the spec in the moving commit is not approved', () => {
  const s = askSpec(movedApproval((r) => r.write(SPEC, specText('50 MiB'))));
  assert.ok(codes(s).includes('unrecorded-change'), codes(s).join());
  assert.equal(s.phases.spec.approved, false);
});

const approval = (r) => reviewText({ phase: 'spec', round: 1, commit: r.head(), verdict: 'approved', response: true });

test('a reopening whose commit deletes an old file still asks for round 2', () => {
  const r = project();
  r.write(OLD_REVIEW, text(lines(20)));
  r.commit('old text');
  r.write(NEW_REVIEW, approval(r));
  r.commit('approved');
  assert.equal(askSpec(r).phases.spec.approved, true);
  fs.appendFileSync(path.join(r.dir, NEW_REVIEW), '\nreopens: spec\n');
  r.git('rm', '-q', '--', OLD_REVIEW);
  r.commit('reopened');
  const s = askSpec(r, { commit: r.head() });
  assert.deepEqual([s.round, s.turn], [2, 'reviewer']);
  assert.equal(s.phases.spec.reopened, true);
  assert.equal(s.phases.spec.approved, false);
});

test('the folder of the only answered review is deleted in the working tree', () => {
  const r = project();
  r.write(NEW_REVIEW, approval(r));
  r.commit('approved');
  const folder = path.dirname(NEW_REVIEW);
  const check = (name) => {
    const s = askSpec(r);
    assert.equal(s.phases.spec.used, 1, name);
    assert.ok(codes(s).includes('earlier-review-dirty'), `${name}: ${codes(s).join()}`);
  };
  fs.rmSync(path.join(r.dir, folder), { recursive: true });
  check('deleted');
  r.git('rm', '-r', '-q', '--', folder);
  check('deletion staged');
});
