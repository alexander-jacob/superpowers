'use strict';
// A file that is reviewed as a document can also be the spec or a plan of a feature. The state
// of the document says so, and an edit of such a file counts for the feature as for any spec.

const test = require('node:test');
const assert = require('node:assert/strict');
const path = require('node:path');
const { makeRepo, reviewText, ownSkill, SKILL_DIR } = require('./helpers/repo.cjs');
const {
  CONFIG, DRAFT, draftText, ask, askDocument, fakeReview, edit, changesAnswered, approvalAnswered,
} = require('./helpers/auto-project.cjs');

const { computeState } = require(path.join(SKILL_DIR, 'scripts/lib/state.cjs'));
const { reviewPath } = require(path.join(SKILL_DIR, 'scripts/lib/documents.cjs'));

const SPEC = DRAFT;
const PLAN = 'plans/fix.md';
const PLAN_TEXT = '# Plan\n\n**Spec:** [spec](../drafts/issue.md)\n';
const BARE_DRAFT = '# The app crashes on start\n\nIt crashes.\n';

// An approved and answered review of the feature, of HEAD.
function featureReview(r, phase, document) {
  const file = reviewPath(phase, document, 1);
  r.write(file, reviewText({ phase, round: 1, commit: r.head(), verdict: 'approved', response: true }));
  return file;
}

// `drafts/issue.md` is the spec, `plans/fix.md` the plan. The spec has an approved review
// unless its mode is off; the plan has one in every case.
function feature({ specMode = 'manual' } = {}) {
  const r = makeRepo();
  r.write(CONFIG, JSON.stringify({ mode: { spec: specMode } }));
  r.write(SPEC, BARE_DRAFT);
  r.write(PLAN, PLAN_TEXT);
  r.commit('documents');
  const files = [featureReview(r, 'plan', PLAN)];
  if (specMode === 'manual') files.push(featureReview(r, 'spec', SPEC));
  r.commit('reviews', ...files);
  return r;
}

const askFeature = (r, extra) => ask(r, 'implementation', PLAN, extra);
const roles = (r, document) =>
  computeState(r.dir, { role: 'author', phase: 'document', document, commit: r.head() }).documents.alsoReviewedAs;
const unrecorded = (s) => s.problems.filter((problem) => problem.code === 'unrecorded-change');
const COMMENT = `${BARE_DRAFT}\n<!-- external-review\n**Purpose:** A maintainer can reproduce the crash.\n-->\n`;

test('the roles, both phases on', () => {
  const r = feature();
  r.write('drafts/other.md', draftText());
  r.commit('another', 'drafts/other.md');
  assert.deepEqual(roles(r, SPEC), ['spec']);
  assert.deepEqual(roles(r, PLAN), ['plan']);
  assert.deepEqual(roles(r, 'drafts/other.md'), []);
});

test('the roles, spec review off', () => {
  const r = feature({ specMode: 'off' });
  assert.deepEqual(roles(r, SPEC), ['spec']);
});

test('the roles, only implementation reviews', () => {
  const r = makeRepo();
  r.write(CONFIG, '{}');
  r.write(SPEC, BARE_DRAFT);
  r.write(PLAN, PLAN_TEXT);
  r.write(reviewPath('implementation', PLAN, 1), 'Not read.\n');
  r.commit('a plan with an implementation review only');
  assert.deepEqual(roles(r, PLAN), ['plan']);
  assert.deepEqual(roles(r, SPEC), ['spec']);
});

// The comment of the draft is committed, and the review of the document too.
function commented(r) {
  r.write(SPEC, COMMENT);
  r.commit('the purpose', SPEC);
}

test('the comment alone, in order', () => {
  const r = feature();
  const before = askFeature(r);
  assert.equal(before.phase, 'implementation');
  assert.deepEqual(before.problems, []);

  commented(r);
  const afterComment = unrecorded(askFeature(r));
  assert.equal(afterComment.length, 2);
  assert.ok(afterComment.some((p) => p.message.startsWith('the spec ')), 'names the spec');
  assert.ok(afterComment.some((p) => p.message.startsWith('the plan ')), 'names the plan');

  const file = approvalAnswered(r, 1);
  assert.equal(unrecorded(askFeature(r)).length, 2, file);

  edit(r, reviewPath('spec', SPEC, 1), 'keeps: spec (comment only)');
  edit(r, reviewPath('plan', PLAN, 1), 'keeps: plan (comment only)');
  r.commit('records', reviewPath('spec', SPEC, 1), reviewPath('plan', PLAN, 1));
  const settled = askFeature(r);
  assert.deepEqual(settled.problems, []);
  assert.equal(settled.phase, 'implementation');
});

test('the same with spec review off', () => {
  const r = feature({ specMode: 'off' });
  commented(r);
  approvalAnswered(r, 1);
  const s = askFeature(r);
  assert.equal(unrecorded(s).length, 1);
  assert.ok(unrecorded(s)[0].message.startsWith('the plan '));
  edit(r, reviewPath('plan', PLAN, 1), 'keeps: plan (comment only)');
  r.commit('record', reviewPath('plan', PLAN, 1));
  assert.deepEqual(askFeature(r).problems, []);
});

test('a record in the review of the document does not count for the feature', () => {
  const r = feature();
  commented(r);
  const file = approvalAnswered(r, 1);
  edit(r, file, 'keeps: spec (comment only)');
  r.commit('wrong place', file);
  const found = unrecorded(askFeature(r));
  assert.equal(found.length, 2);
  assert.ok(found.some((p) => p.message.startsWith('the spec ')), 'names the spec');
  assert.ok(found.some((p) => p.message.startsWith('the plan ')), 'names the plan');
});

test('a new source shows in the feature', () => {
  const r = feature();
  r.write('notes/brief.md', 'Brief.\n');
  r.write(SPEC, `${COMMENT.replace('-->', '**Sources:** [brief](../notes/brief.md)\n-->')}`);
  r.commit('a source', 'notes/brief.md', SPEC);
  const spec = ask(r, 'spec', SPEC, { commit: r.head() });
  assert.ok(spec.documents.sources.includes('notes/brief.md'), JSON.stringify(spec.documents.sources));

  // A source added to a line that the spec already has.
  r.write('notes/more.md', 'More.\n');
  r.write(SPEC, fsRead(r, SPEC).replace('(../notes/brief.md)', '(../notes/brief.md) [more](../notes/more.md)'));
  r.commit('another source', 'notes/more.md', SPEC);
  const again = ask(r, 'spec', SPEC, { commit: r.head() });
  assert.deepEqual(again.documents.sources, ['notes/brief.md', 'notes/more.md']);
});

function fsRead(r, file) {
  return require('node:fs').readFileSync(path.join(r.dir, file), 'utf8');
}

test('the copy', () => {
  const r = feature();
  const COPY = 'drafts/issue-copy.md';
  const copyRequest = (role, extra = {}) =>
    computeState(r.dir, { role, phase: 'document', document: COPY, commit: r.head(),
      ...(role === 'reviewer' ? { skill: ownSkill } : {}), ...extra });
  r.write(COPY, `${fsRead(r, SPEC)}${COMMENT.slice(BARE_DRAFT.length)}`);
  r.commit('a copy', COPY);
  const first = changesAnswered(r, { document: COPY });
  assert.equal(first, reviewPath('document', COPY, 1));

  const reviewer = copyRequest('reviewer');
  assert.equal(reviewer.round, 2);
  assert.equal(reviewer.reviewFile, 'drafts/issue-copy/document-review-2.md');
  assert.deepEqual(reviewer.earlierReviews, [first]);

  const second = fakeReview(r, 2, { document: COPY });
  assert.equal(copyRequest('reviewer').review.valid, false);
  fakeReview(r, 2, { document: COPY, recheck: [{ id: '1.1', status: 'resolved' }] });
  assert.equal(copyRequest('reviewer').review.valid, true);
  approvalAnswered(r, 2, { document: COPY, recheck: [{ id: '1.1', status: 'resolved' }] });
  assert.equal(second, reviewPath('document', COPY, 2));

  for (const role of ['author', 'reviewer']) {
    const s = copyRequest(role);
    assert.equal(s.phases.document.approved, true, role);
    assert.equal(s.phase, null, role);
  }
  const other = askDocument(r);
  assert.equal(other.review, null);
  assert.equal(other.round, 1);
  assert.deepEqual(askFeature(r).problems, []);
});
