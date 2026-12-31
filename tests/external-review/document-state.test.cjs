'use strict';
// The state of both sides for a single document, which is reviewed apart from any feature.

const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { makeRepo, reviewText, ownSkill, SKILL_DIR } = require('./helpers/repo.cjs');
const {
  CONFIG, DRAFT, draftText, ask, askDocument, codes, documentReviewPath,
  fakeReview, edit, changesAnswered, approvalAnswered,
} = require('./helpers/auto-project.cjs');

const { computeState } = require(path.join(SKILL_DIR, 'scripts/lib/state.cjs'));
const { reviewPath, OPT_OUT_LINE } = require(path.join(SKILL_DIR, 'scripts/lib/documents.cjs'));

const PURPOSE = 'A maintainer can reproduce the crash.';

// A repository with the config and the draft, committed.
function project({ config = {}, text = draftText(), document = DRAFT } = {}) {
  const r = makeRepo();
  r.write(CONFIG, JSON.stringify(config));
  r.write(document, text);
  r.commit('draft');
  return r;
}

const askReviewer = (r, extra) =>
  computeState(r.dir, { role: 'reviewer', phase: 'document', document: DRAFT, commit: r.head(), skill: ownSkill, ...extra });

function approvedProject(options) {
  const r = project(options);
  approvalAnswered(r, 1);
  return r;
}

// Round 1 asks for changes, round 2 approves; both are answered.
function twoRounds() {
  const r = project();
  changesAnswered(r);
  approvalAnswered(r, 2, { recheck: [{ id: '1.1', status: 'resolved' }] });
  return r;
}

// One commit edits the draft and appends the line to the response of the review.
function editWithRecord(r, file, line) {
  edit(r, DRAFT, '\nReworded.');
  edit(r, file, line);
  r.commit('edit', DRAFT, file);
}

const messageOf = (s, code) => s.problems.find((problem) => problem.code === code)?.message;

test('before round 1, the author', () => {
  const s = askDocument(project());
  assert.equal(s.phase, 'document');
  assert.equal(s.round, 1);
  assert.equal(s.turn, 'reviewer');
  assert.equal(s.reviewFile, 'drafts/issue/document-review-1.md');
  assert.deepEqual(s.problems, []);
  assert.deepEqual(Object.keys(s.phases), ['document']);
  assert.equal(s.phases.document.max, 4);
  assert.equal(s.documents.purpose, PURPOSE);
  assert.deepEqual(Object.keys(s.documents), ['document', 'purpose', 'sources', 'alsoReviewedAs', 'inHead']);
  assert.deepEqual(s.documents.inHead, { document: true });
  assert.deepEqual(Object.keys(s.config.mode), ['document']);
  assert.deepEqual(Object.keys(s.config.maxCycles), ['document']);
});

test('before round 1, the reviewer', () => {
  const s = askReviewer(project());
  assert.equal(s.turn, 'reviewer');
  assert.equal(s.reviewFile, documentReviewPath(1));
  assert.deepEqual(s.problems, []);
});

test('a valid review waits', () => {
  const r = project();
  fakeReview(r, 1);
  const author = askDocument(r);
  assert.equal(author.turn, 'author');
  assert.equal(author.review.valid, true);
  assert.equal(author.phases.document.used, 1);
  assert.deepEqual(codes(askReviewer(r)), ['author-turn']);
});

test('after changes-required is answered and committed', () => {
  const r = project();
  const file = changesAnswered(r);
  const s = askDocument(r);
  assert.equal(s.round, 2);
  assert.equal(s.turn, 'reviewer');
  assert.deepEqual(s.earlierReviews, [file]);
  assert.deepEqual(s.problems, []);
});

test('after approved is answered and committed', () => {
  const s = askDocument(approvedProject());
  assert.equal(s.phases.document.approved, true);
  assert.equal(s.phase, null);
  assert.equal(s.turn, 'none');
  assert.deepEqual(codes(s), ['wrong-phase']);
  assert.equal(s.problems[0].message, 'the document is approved; no phase is due');
});

test('nothing else becomes due', () => {
  const r = approvedProject();
  const without = project();
  const plan = (repo) => ask(repo, 'plan', 'docs/none.md').problems;
  assert.deepEqual(codes({ problems: plan(r) }), ['artifact-missing']);
  assert.deepEqual(plan(r), plan(without));
  askDocument(r);
  assert.equal(r.git('status', '--porcelain'), '');
});

test('purpose-missing, three ways', () => {
  const texts = {
    'no line': draftText({ purpose: null }),
    'only spaces': '# Crash\n\n<!-- external-review\n**Purpose:**   \n-->\n',
    'only in a fenced block': '# Crash\n\n```\n**Purpose:** A maintainer can reproduce it.\n```\n',
  };
  for (const [name, text] of Object.entries(texts)) {
    const r = project({ text });
    for (const s of [askDocument(r), askReviewer(r)]) {
      assert.ok(codes(s).includes('purpose-missing'), name);
      assert.equal(s.documents.purpose, null, name);
      assert.equal(messageOf(s, 'purpose-missing'),
        'the document drafts/issue.md has no "**Purpose:**" line, or an empty one', name);
    }
  }
});

test('metadata-duplicate', () => {
  const twoSources = project({ text: `${draftText({ sources: ['a.md'] })}\n**Sources:** [b](b.md)\n` });
  for (const s of [askDocument(twoSources), askReviewer(twoSources)]) {
    assert.ok(codes(s).includes('metadata-duplicate'));
    assert.equal(messageOf(s, 'metadata-duplicate'),
      'the document drafts/issue.md has more than one line that starts with **Sources:**');
  }
  const twoPurposes = project({ text: `${draftText({ sources: ['a.md'] })}\n**Purpose:** Another one.\n` });
  for (const s of [askDocument(twoPurposes), askReviewer(twoPurposes)]) {
    const message = messageOf(s, 'metadata-duplicate');
    assert.match(message, /\*\*Purpose:\*\*/);
    assert.doesNotMatch(message, /\*\*Sources:\*\*/);
  }
});

test('the sources', () => {
  for (const changed of ['drafts/steps.md', 'notes/crash.md']) {
    const text = draftText().replace('It crashes.\n', 'It crashes.\n\n**Sources:** [steps](steps.md)\n');
    const r = makeRepo();
    r.write(CONFIG, '{}');
    r.write(DRAFT, text);
    r.write('drafts/steps.md', '1. Start it.\n');
    r.write('notes/crash.md', 'Segfault.\n');
    r.commit('draft');
    r.write(DRAFT, text.replace('(steps.md)', '(steps.md) [log](../notes/crash.md)'));
    r.commit('the log', DRAFT);
    const reviewed = r.head();
    assert.deepEqual(askDocument(r).documents.sources, ['drafts/steps.md', 'notes/crash.md']);
    fakeReview(r, 1);
    assert.equal(askDocument(r).turn, 'author');

    edit(r, changed, 'More.');
    r.commit('a source', changed);
    const s = askDocument(r, { commit: reviewed });
    assert.ok(codes(s).includes('review-stale'), changed);
    const message = messageOf(s, 'review-stale');
    const other = changed === 'drafts/steps.md' ? 'notes/crash.md' : 'drafts/steps.md';
    assert.ok(message.includes(changed), message);
    assert.ok(!message.includes(other), message);
  }
});

test('a source that is not committed', () => {
  const s = askDocument(project({ text: draftText({ sources: ['steps.md'] }) }));
  assert.deepEqual(codes(s), ['inputs-missing']);
  assert.match(messageOf(s, 'inputs-missing'), /drafts\/steps\.md/);
});

test('the document is edited, not committed', () => {
  const r = project();
  fakeReview(r, 1);
  edit(r, DRAFT, 'Not committed.');
  assert.deepEqual(codes(askDocument(r)), ['uncommitted-inputs']);
  assert.deepEqual(codes(askReviewer(r)), ['uncommitted-artifact']);
});

test('the config keys', () => {
  for (const config of [{ mode: { document: 'off' } }, { enabled: false }]) {
    const s = askDocument(project({ config }));
    assert.equal(s.phases.document.mode, 'off');
    assert.equal(s.turn, 'none');
    assert.deepEqual(s.problems, []);
    if (config.enabled === false) assert.equal(s.config.enabled, false);
  }
  assert.equal(askDocument(project({ config: { maxCycles: { document: 2 } } })).phases.document.max, 2);
  assert.equal(askDocument(project(), { extraRounds: 1 }).phases.document.max, 5);
});

test('the cap', () => {
  const r = project({ config: { maxCycles: { document: 1 } } });
  changesAnswered(r);
  const s = askDocument(r);
  assert.deepEqual(codes(s), ['cap-reached']);
  assert.equal(s.problems[0].message, 'the document needs another review, and 1 of 1 are used');
});

test('the records', () => {
  const unrecorded = approvedProject();
  edit(unrecorded, DRAFT, '\nReworded.');
  unrecorded.commit('edit', DRAFT);
  assert.deepEqual(codes(askDocument(unrecorded)), ['unrecorded-change']);

  const kept = approvedProject();
  editWithRecord(kept, documentReviewPath(1), 'keeps: document (wording only)');
  const s = askDocument(kept);
  assert.equal(s.phases.document.approved, true);
  assert.deepEqual(codes(s), ['wrong-phase']);

  const reopened = approvedProject();
  editWithRecord(reopened, documentReviewPath(1), 'reopens: document');
  const t = askDocument(reopened);
  assert.equal(t.round, 2);
  assert.equal(t.turn, 'reviewer');
  assert.equal(t.phases.document.reopened, true);
  assert.deepEqual(t.problems, []);
});

test('a record with a phase after its reason', () => {
  const kept = approvedProject();
  editWithRecord(kept, documentReviewPath(1), 'keeps: document (wording only), spec');
  for (const s of [askDocument(kept), askReviewer(kept)]) {
    assert.ok(codes(s).includes('unrecorded-change'), codes(s).join());
    assert.equal(s.phases.document.approved, false);
  }

  const reopened = approvedProject();
  editWithRecord(reopened, documentReviewPath(1), 'reopens: document (revised), spec');
  const t = askDocument(reopened);
  assert.equal(t.phases.document.reopened, false);
  assert.ok(codes(t).includes('unrecorded-change'), codes(t).join());
});

test('a record that hides a phase or does not close its reason', () => {
  const lines = [
    'keeps: document (wording only), spec (typo)', 'reopens: document (revised), spec (new source)',
    'keeps: document (wording only', 'reopens: document (revised',
    'keeps: document (removed `(`), spec (removed `)`)', 'reopens: document (removed `(`), spec (removed `)`)',
  ];
  for (const line of lines) {
    const r = approvedProject();
    editWithRecord(r, documentReviewPath(1), line);
    for (const s of [askDocument(r), askReviewer(r)]) {
      assert.ok(codes(s).includes('unrecorded-change'), `${line}: ${codes(s).join()}`);
      assert.equal(s.phases.document.approved, false, line);
      assert.equal(s.phases.document.reopened, false, line);
    }
  }
});

test('a record whose reason quotes a parenthesis', () => {
  const kept = approvedProject();
  editWithRecord(kept, documentReviewPath(1), 'keeps: document (removed the stray `)` in the reference to step 2)');
  for (const s of [askDocument(kept), askReviewer(kept)]) {
    assert.equal(s.phases.document.approved, true);
    assert.deepEqual(codes(s), ['wrong-phase']);
  }
});

test('a link beside a file whose name starts with a colon', () => {
  const r = makeRepo();
  r.write(CONFIG, '{}');
  // At the top folder: only there Git reads the colon as the start of a pathspec.
  r.write(':report.md', draftText());
  fs.symlinkSync(':report.md', path.join(r.dir, 'report.md'));
  r.git('add', '--', 'report.md');
  r.commit('draft');
  const request = (document) => ({ role: 'author', phase: 'document', document, commit: r.head() });
  assert.deepEqual(computeState(r.dir, request(':report.md')).problems, []);
  assert.throws(() => computeState(r.dir, request('report.md')), /is a link/);
});

test('a file where a folder of the document\'s path should be', () => {
  const r = makeRepo();
  r.write(CONFIG, '{}');
  r.write('drafts', 'no folder\n');
  r.commit('a file');
  assert.deepEqual(codes(askDocument(r)), ['artifact-missing']);
  assert.deepEqual(codes(askReviewer(r)), ['artifact-missing']);
});

// The scripts read a committed link as its target's path, and the working tree as the target.
test('a document that is a link', () => {
  const r = makeRepo();
  r.write(CONFIG, '{}');
  r.write('drafts/real.md', draftText());
  fs.symlinkSync('real.md', path.join(r.dir, DRAFT));
  r.git('add', '--', DRAFT);
  r.commit('draft');
  const refusal = { message: `the document ${DRAFT} is a link; name the Markdown file it leads to` };
  assert.throws(() => askDocument(r), refusal);
  assert.throws(() => askReviewer(r), refusal);

  // Committed as a link, a regular file in the working tree.
  fs.rmSync(path.join(r.dir, DRAFT));
  fs.writeFileSync(path.join(r.dir, DRAFT), draftText());
  assert.throws(() => askDocument(r), refusal);
  assert.throws(() => askReviewer(r), refusal);

  // The file it leads to is reviewed as any other.
  const real = { role: 'author', phase: 'document', document: 'drafts/real.md', commit: r.head() };
  assert.deepEqual(computeState(r.dir, real).problems, []);
});

test('a record in an older response', () => {
  const kept = twoRounds();
  editWithRecord(kept, documentReviewPath(1), 'keeps: document (wording only)');
  for (const s of [askDocument(kept), askReviewer(kept)]) {
    assert.deepEqual(codes(s), ['unrecorded-change']);
    assert.equal(s.phases.document.approved, false);
  }

  const reopened = twoRounds();
  editWithRecord(reopened, documentReviewPath(1), 'reopens: document');
  for (const s of [askDocument(reopened), askReviewer(reopened)]) {
    assert.deepEqual(codes(s), ['unrecorded-change']);
    assert.equal(s.phases.document.reopened, false);
    assert.equal(s.phase, 'document');
    assert.equal(s.round, 3);
    assert.equal(s.turn, 'reviewer');
  }

  const keptInLatest = twoRounds();
  editWithRecord(keptInLatest, documentReviewPath(2), 'keeps: document (wording only)');
  const s = askDocument(keptInLatest);
  assert.equal(s.phases.document.approved, true);
  assert.deepEqual(codes(s), ['wrong-phase']);

  const reopenedInLatest = twoRounds();
  editWithRecord(reopenedInLatest, documentReviewPath(2), 'reopens: document');
  const t = askDocument(reopenedInLatest);
  assert.deepEqual(t.problems, []);
  assert.equal(t.round, 3);
  assert.equal(t.turn, 'reviewer');
  assert.equal(t.phases.document.reopened, true);
});

test('the opt-out line means nothing', () => {
  const s = askDocument(project({ text: `${draftText()}\n${OPT_OUT_LINE}\n` }));
  assert.equal(s.phase, 'document');
  assert.equal(s.round, 1);
  assert.equal(s.turn, 'reviewer');
  assert.deepEqual(s.problems, []);
  assert.equal('optOut' in s.documents, false);
});

test('the top folder', () => {
  const r = project({ document: 'issue.md' });
  const top = (repo) => ask(repo, 'document', 'issue.md', { commit: repo.head() });
  assert.equal(top(r).reviewFile, 'issue/document-review-1.md');
  fakeReview(r, 1, { document: 'issue.md' });
  assert.equal(top(r).turn, 'author');
});

test('the name rule', () => {
  const r = project({ document: 'drafts/issue.txt' });
  for (const document of ['drafts/issue.txt', 'drafts/other.txt']) {
    assert.throws(() => ask(r, 'document', document, { commit: r.head() }), /can have no reviews/, document);
    assert.equal(fs.existsSync(path.join(r.dir, 'drafts/issue')), false, document);
  }
});

test('a missing document', () => {
  const s = ask(project(), 'document', 'drafts/none.md');
  assert.deepEqual(codes(s), ['artifact-missing']);
  assert.equal(s.problems[0].message, 'the document drafts/none.md is not in this working tree');
});

test('the same file as spec and as document', () => {
  const r = project();
  r.write(reviewPath('spec', DRAFT, 1), reviewText({ phase: 'spec', round: 1, commit: r.head(), verdict: 'approved' }));
  fakeReview(r, 1);
  const spec = ask(r, 'spec', DRAFT, { commit: r.head() });
  assert.equal(spec.reviewFile, 'drafts/issue/review-1.md');
  assert.deepEqual(Object.keys(spec.phases), ['spec', 'plan', 'implementation']);
  assert.equal(spec.phases.spec.used, 1);
  const document = askDocument(r);
  assert.equal(document.reviewFile, 'drafts/issue/document-review-1.md');
  assert.deepEqual(Object.keys(document.phases), ['document']);
  assert.equal(document.phases.document.used, 1);
});

test('a spec request is as before', () => {
  const r = project();
  const s = ask(r, 'spec', DRAFT, { commit: r.head() });
  assert.deepEqual(Object.keys(s), [
    'skill', 'config', 'reviewer', 'request', 'documents', 'phases', 'phase', 'round', 'reviewFile',
    'earlierReviews', 'turn', 'review', 'problems',
  ]);
  assert.deepEqual(Object.keys(s.documents),
    ['spec', 'plan', 'plans', 'sources', 'optOut', 'optOutUncommitted', 'inHead', 'commitBeforeExecution']);
  assert.deepEqual(Object.keys(s.phases), ['spec', 'plan', 'implementation']);
  assert.deepEqual(Object.keys(s.config.mode), ['spec', 'plan', 'implementation']);
  assert.deepEqual(Object.keys(s.config.maxCycles), ['spec', 'plan', 'implementation']);
});
