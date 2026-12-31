'use strict';
// The fixture of the harness tests, a project in automatic mode, and the queries they share.

const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');

const { checkForPath, makeRepo, reviewText, SKILL_DIR } = require('./repo.cjs');
const { computeState } = require(path.join(SKILL_DIR, 'scripts/lib/state.cjs'));
const { reviewPath } = require(path.join(SKILL_DIR, 'scripts/lib/documents.cjs'));

// The harness leaves its log folders behind. Here they go into a folder that is removed at
// the end, with everything else the tests and the processes they start put there. The
// variable can have changed by then, so it does not say what to remove.
const OWN_TMPDIR = fs.realpathSync(fs.mkdtempSync(path.join(os.tmpdir(), 'external-review-tests-')));
process.env.TMPDIR = OWN_TMPDIR;
process.on('exit', () => fs.rmSync(OWN_TMPDIR, { recursive: true, force: true }));
checkForPath(OWN_TMPDIR); // here, so that a test file ends with this one error

const CONFIG = '.superpowers.review.json';
const SPEC = 'docs/superpowers/specs/2026-12-22-foo-design.md';
const PLAN = 'docs/superpowers/plans/2026-12-23-foo.md';
const PLAN_TEXT = '# Plan\n\n**Spec:** [spec](../specs/2026-12-22-foo-design.md)\n';

const DRAFT = 'drafts/issue.md';

const codes = (state) => state.problems.map((problem) => problem.code);
const specReviewPath = (round) => reviewPath('spec', SPEC, round);
const documentReviewPath = (round) => reviewPath('document', DRAFT, round);

// A draft of an issue, with its purpose and its sources in the comment that the author adds.
// `sources` are paths as the draft links them. Without both there is no comment.
function draftText({ purpose = 'A maintainer can reproduce the crash.', sources = [] } = {}) {
  const lines = [];
  if (purpose !== null) lines.push(`**Purpose:** ${purpose}`);
  if (sources.length > 0) lines.push(`**Sources:** ${sources.map((source) => `[${source}](${source})`).join(' ')}`);
  const comment = lines.length === 0 ? '' : `\n<!-- external-review\n${lines.join('\n')}\n-->\n`;
  return `# The app crashes on start\n\nIt crashes.\n${comment}`;
}

// A repository with a README, the config, the spec and the given plans, committed.
function autoProject({ config = {}, plans = [], spec = '# Foo\n' } = {}) {
  const r = makeRepo();
  r.write('README.md', '# Project\n');
  r.write(CONFIG, JSON.stringify({ mode: 'auto', ...config }));
  r.write(SPEC, spec);
  for (const plan of plans) r.write(plan, PLAN_TEXT);
  r.commit('documents');
  return r;
}

// A repository with a README, the config and a committed draft of an issue, for the harness.
function documentProject({ config = {}, text = draftText() } = {}) {
  const r = makeRepo();
  r.write('README.md', '# Project\n');
  r.write(CONFIG, JSON.stringify({ mode: 'auto', ...config }));
  r.write(DRAFT, text);
  r.commit('draft');
  return r;
}

const ask = (r, phase, document, extra = {}) =>
  computeState(r.dir, { role: 'author', phase, document, ...extra });
const askSpec = (r, extra) => ask(r, 'spec', SPEC, { commit: r.head(), ...extra });
const askPlan = (r, extra) => ask(r, 'plan', PLAN, { commit: r.head(), ...extra });
const askDocument = (r, extra) => ask(r, 'document', DRAFT, { commit: r.head(), ...extra });

// The author's side of a round of the spec: one row per finding, and a commit of the
// review together with an edit of the spec.
function answer(r, file, rows) {
  const table = rows.map(({ finding, decision }) => `| ${finding} | ${decision} | Reason. |\n`).join('');
  fs.appendFileSync(path.join(r.dir, file), '\n<!-- author-response -->\n## Author response\n\n'
    + `| Finding | Decision | Where or why |\n|---|---|---|\n${table}`);
  fs.appendFileSync(path.join(r.dir, SPEC), '\nEdited.\n');
  return r.commit('answer', file, SPEC);
}

const P2 = { severity: 'P2', title: 'wrong' };

// A valid review of a document, of HEAD unless it names another commit.
function fakeReview(r, round, { verdict = 'approved', findings = [], document = DRAFT, ...rest } = {}) {
  const file = reviewPath('document', document, round);
  r.write(file, reviewText({ phase: 'document', round, commit: r.head(), verdict, findings, ...rest }));
  return file;
}

const edit = (r, file, line) => fs.appendFileSync(path.join(r.dir, file), `${line}\n`);

// Round 1 with a P2, answered with its fix in the draft.
function changesAnswered(r, options = {}) {
  const document = options.document ?? DRAFT;
  const file = fakeReview(r, 1, {
    verdict: 'changes-required', findings: [P2], response: { rows: [{ finding: 1, decision: 'fixed' }] }, ...options,
  });
  edit(r, document, '\nFixed.');
  r.commit('answer 1', file, document);
  return file;
}

// An approval of the round, answered.
function approvalAnswered(r, round, extra = {}) {
  const file = fakeReview(r, round, { response: true, ...extra });
  r.commit(`answer ${round}`, file);
  return file;
}

// The harness is loaded here and not above, so that the tests of the stand-in do without it.
function run(r, fake, extra = {}, options = {}) {
  const { runReviewer } = require(path.join(SKILL_DIR, 'scripts/lib/harness.cjs'));
  return runReviewer(r.dir, { cli: 'claude', phase: 'spec', document: SPEC, commit: r.head(), ...extra },
    { skillDir: SKILL_DIR, env: fake.env, ...options });
}

module.exports = {
  SPEC, PLAN, CONFIG, autoProject, ask, askSpec, askPlan, codes, specReviewPath, answer, run,
  DRAFT, draftText, askDocument, documentProject, documentReviewPath, fakeReview, edit, changesAnswered, approvalAnswered,
};
