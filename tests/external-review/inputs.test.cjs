'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const { makeRepo } = require('./helpers/repo.cjs');
const {
  changedInputs, uncommittedInputs, missingInputs,
} = require('../../skills/external-review/scripts/lib/inputs.cjs');

const SPEC = 'docs/specs/a-design.md';
const PLAN = 'docs/plans/a.md';
const BRIEF = 'docs/prompts/brief.md';
const DOCS = { spec: SPEC, plan: PLAN };
const SPEC_ONLY = { spec: SPEC, plan: null };
const NOTHING = { staged: [], unstaged: [] };

const specText = (...sources) => {
  const links = sources.map((s) => `[${s}](../prompts/${s})`).join(', ');
  return `# Design\n\n**Sources:** ${links}\n\nBody.\n`;
};

// A committed spec with one source, brief.md, and the commit that holds them.
function specRepo(t, source = 'brief.md') {
  const repo = makeRepo();
  t.after(() => repo.cleanup());
  repo.write(`docs/prompts/${source}`, 'Uploads up to 5 MiB.\n');
  repo.write(SPEC, specText(source));
  return { repo, from: repo.commit('spec') };
}

// Spec, plan, code and config, all committed.
function featureRepo(t) {
  const { repo } = specRepo(t);
  repo.write(PLAN, '# Plan\n\n**Spec:** [spec](../specs/a-design.md)\n');
  repo.write('upload.js', 'const limit = 5;\n');
  repo.write('.superpowers.review.json', '{}\n');
  return { repo, from: repo.commit('plan and code') };
}

test('spec: a changed source counts', (t) => {
  const { repo, from } = specRepo(t);
  repo.write(BRIEF, 'Uploads up to 10 MiB.\n');
  const to = repo.commit('limit');
  assert.deepEqual(changedInputs(repo.dir, 'spec', SPEC_ONLY, from, to), [BRIEF]);
});

test('spec: a file not on the Sources line does not count', (t) => {
  const { repo, from } = specRepo(t);
  repo.write('docs/prompts/note.md', 'Unrelated.\n');
  const to = repo.commit('note');
  assert.deepEqual(changedInputs(repo.dir, 'spec', SPEC_ONLY, from, to), []);
});

test('spec: a plan committed later does not count', (t) => {
  const { repo, from } = specRepo(t);
  repo.write(PLAN, '# Plan\n');
  const to = repo.commit('plan');
  assert.deepEqual(changedInputs(repo.dir, 'spec', DOCS, from, to), []);
});

test('spec: a file added to the Sources line counts when it changed', (t) => {
  const { repo } = specRepo(t);
  repo.write('docs/prompts/more.md', 'One.\n');
  const from = repo.commit('more');
  repo.write('docs/prompts/more.md', 'Two.\n');
  repo.write(SPEC, specText('brief.md', 'more.md'));
  const to = repo.commit('link more');
  assert.deepEqual(changedInputs(repo.dir, 'spec', SPEC_ONLY, from, to),
    ['docs/prompts/more.md', SPEC]);
});

test('spec: a file dropped from the Sources line still counts', (t) => {
  const { repo, from } = specRepo(t);
  repo.write(BRIEF, 'Uploads up to 10 MiB.\n');
  repo.write(SPEC, '# Design\n\nBody.\n');
  const to = repo.commit('unlink');
  assert.deepEqual(changedInputs(repo.dir, 'spec', SPEC_ONLY, from, to), [BRIEF, SPEC]);
});

test('plan: a changed spec counts', (t) => {
  const { repo, from } = featureRepo(t);
  repo.write(SPEC, `${specText('brief.md')}More.\n`);
  const to = repo.commit('spec');
  assert.deepEqual(changedInputs(repo.dir, 'plan', DOCS, from, to), [SPEC]);
});

test('plan: an unrelated commit does not count', (t) => {
  const { repo, from } = featureRepo(t);
  repo.write('upload.js', 'const limit = 10;\n');
  repo.write(BRIEF, 'Uploads up to 10 MiB.\n');
  const to = repo.commit('code');
  assert.deepEqual(changedInputs(repo.dir, 'plan', DOCS, from, to), []);
});

test('implementation: a code commit counts', (t) => {
  const { repo, from } = featureRepo(t);
  repo.write('upload.js', 'const limit = 10;\n');
  const to = repo.commit('code');
  assert.deepEqual(changedInputs(repo.dir, 'implementation', DOCS, from, to), ['upload.js']);
});

test('implementation: the review files of the feature do not count', (t) => {
  const { repo, from } = featureRepo(t);
  repo.write('docs/specs/a-design/review-1.md', 'Review.\n');
  repo.write('docs/plans/a/plan-review-2.md', 'Review.\n');
  repo.write('docs/plans/a/implementation-review-10.md', 'Review.\n');
  const to = repo.commit('reviews');
  assert.deepEqual(changedInputs(repo.dir, 'implementation', DOCS, from, to), []);
});

test('implementation: files that only look like review files count', (t) => {
  const { repo, from } = featureRepo(t);
  const others = [
    'docs/plans/a.plan-review-2.md',
    'docs/plans/a/implementation-review-0.md',
    'docs/plans/a/review-1.md',
    'docs/plans/b/plan-review-1.md',
  ];
  for (const file of others) repo.write(file, 'Text.\n');
  const to = repo.commit('others');
  assert.deepEqual(changedInputs(repo.dir, 'implementation', DOCS, from, to), others);
});

test('implementation: a changed spec counts', (t) => {
  const { repo, from } = featureRepo(t);
  repo.write(SPEC, `${specText('brief.md')}More.\n`);
  const to = repo.commit('spec');
  assert.deepEqual(changedInputs(repo.dir, 'implementation', DOCS, from, to), [SPEC]);
});

for (const phase of ['spec', 'plan', 'implementation']) {
  test(`${phase}: a staged edit to the spec is listed`, (t) => {
    const { repo } = featureRepo(t);
    repo.write(SPEC, `${specText('brief.md')}More.\n`);
    repo.git('add', SPEC);
    assert.deepEqual(uncommittedInputs(repo.dir, phase, DOCS), { staged: [SPEC], unstaged: [] });
  });

  test(`${phase}: an unstaged edit to the spec is listed`, (t) => {
    const { repo } = featureRepo(t);
    repo.write(SPEC, `${specText('brief.md')}More.\n`);
    assert.deepEqual(uncommittedInputs(repo.dir, phase, DOCS), { staged: [], unstaged: [SPEC] });
  });
}

test('spec: a source linked only in the working copy is listed', (t) => {
  const { repo } = specRepo(t);
  repo.write('docs/prompts/more.md', 'One.\n');
  repo.commit('more');
  repo.write('docs/prompts/more.md', 'Two.\n');
  repo.write(SPEC, specText('brief.md', 'more.md'));
  assert.deepEqual(uncommittedInputs(repo.dir, 'spec', SPEC_ONLY),
    { staged: [], unstaged: ['docs/prompts/more.md', SPEC] });
});

test('spec: a source unlinked only in the working copy is still listed', (t) => {
  const { repo } = specRepo(t);
  repo.write(BRIEF, 'Uploads up to 10 MiB.\n');
  repo.write(SPEC, '# Design\n\nBody.\n');
  assert.deepEqual(uncommittedInputs(repo.dir, 'spec', SPEC_ONLY),
    { staged: [], unstaged: [BRIEF, SPEC] });
});

test('implementation: an untracked file is not listed', (t) => {
  const { repo } = featureRepo(t);
  repo.write('new.js', 'new\n');
  assert.deepEqual(uncommittedInputs(repo.dir, 'implementation', DOCS), NOTHING);
});

test('implementation: an uncommitted config edit is listed', (t) => {
  const { repo } = featureRepo(t);
  repo.write('.superpowers.review.json', '{ "enabled": false }\n');
  assert.deepEqual(uncommittedInputs(repo.dir, 'implementation', DOCS),
    { staged: [], unstaged: ['.superpowers.review.json'] });
});

test('a rewrite with the same content is not an edit', (t) => {
  const { repo } = featureRepo(t);
  repo.write(SPEC, specText('brief.md'));
  assert.deepEqual(uncommittedInputs(repo.dir, 'implementation', DOCS), NOTHING);
});

test('a conflicted path is listed once', (t) => {
  const { repo } = featureRepo(t);
  repo.git('checkout', '-q', '-b', 'other');
  repo.write('upload.js', 'const limit = 6;\n');
  repo.commit('six');
  repo.git('checkout', '-q', 'main');
  repo.write('upload.js', 'const limit = 7;\n');
  repo.commit('seven');
  assert.throws(() => repo.git('merge', 'other'));
  const { unstaged } = uncommittedInputs(repo.dir, 'implementation', DOCS);
  assert.deepEqual(unstaged, ['upload.js']);
});

test('missing inputs: implementation without the plan or the spec', (t) => {
  const { repo, from } = specRepo(t);
  assert.deepEqual(missingInputs(repo.dir, 'implementation', DOCS, from), [PLAN]);
  repo.git('rm', '-q', SPEC);
  repo.write(PLAN, '# Plan\n');
  const to = repo.commit('plan only');
  assert.deepEqual(missingInputs(repo.dir, 'implementation', DOCS, to), [SPEC]);
});

test('missing inputs: the spec phase needs the spec and its sources, not the plan', (t) => {
  const { repo, from } = specRepo(t);
  assert.deepEqual(missingInputs(repo.dir, 'spec', DOCS, from), []);
  repo.git('rm', '-q', BRIEF);
  const to = repo.commit('drop brief');
  assert.deepEqual(missingInputs(repo.dir, 'spec', DOCS, to), [BRIEF]);
  repo.git('rm', '-q', SPEC);
  const gone = repo.commit('drop spec');
  assert.deepEqual(missingInputs(repo.dir, 'spec', DOCS, gone), [SPEC]);
});

test('missing inputs: the commit counts, not the working tree', (t) => {
  const { repo, from } = specRepo(t);
  repo.write(PLAN, '# Plan\n');
  assert.deepEqual(missingInputs(repo.dir, 'plan', DOCS, from), [PLAN]);
});

test('a renamed source, committed, is listed under its old name', (t) => {
  const { repo, from } = specRepo(t);
  repo.git('mv', BRIEF, 'docs/prompts/old-brief.md');
  const to = repo.commit('rename');
  assert.deepEqual(changedInputs(repo.dir, 'spec', SPEC_ONLY, from, to), [BRIEF]);
});

test('a renamed source, staged, is listed under its old name', (t) => {
  const { repo } = specRepo(t);
  repo.git('mv', BRIEF, 'docs/prompts/old-brief.md');
  assert.deepEqual(uncommittedInputs(repo.dir, 'spec', SPEC_ONLY),
    { staged: [BRIEF], unstaged: [] });
});

for (const name of ['über.md', 'the brief.md']) {
  const link = encodeURI(name);
  const file = `docs/prompts/${name}`;

  test(`a source named "${name}" is listed unquoted`, (t) => {
    const repo = makeRepo();
    t.after(() => repo.cleanup());
    repo.write(file, 'One.\n');
    repo.write(SPEC, specText(link));
    const from = repo.commit('spec');
    repo.write(file, 'Two.\n');
    assert.deepEqual(uncommittedInputs(repo.dir, 'spec', SPEC_ONLY),
      { staged: [], unstaged: [file] });
    const to = repo.commit('edit');
    assert.deepEqual(changedInputs(repo.dir, 'spec', SPEC_ONLY, from, to), [file]);
  });
}

const ISSUE = 'drafts/issue.md';
const STEPS = 'drafts/steps.md';
const CRASH = 'notes/crash.md';
const DOC = { document: ISSUE };
const issueText = '# Issue\n\n**Sources:** [steps](steps.md), [crash](../notes/crash.md)\n';

// A committed document with two sources and an unrelated file, and that commit.
function documentRepo(t) {
  const repo = makeRepo();
  t.after(() => repo.cleanup());
  repo.write(ISSUE, issueText);
  repo.write(STEPS, 'Step one.\n');
  repo.write(CRASH, 'Crash log.\n');
  repo.write('README.md', 'Readme.\n');
  return { repo, first: repo.commit('first') };
}

test('a document covers itself and its sources, and nothing else', (t) => {
  const { repo, first } = documentRepo(t);
  repo.write(ISSUE, `${issueText}\nMore.\n`);
  repo.write(STEPS, 'Step two.\n');
  repo.write(CRASH, 'Crash log 2.\n');
  repo.write('README.md', 'Readme 2.\n');
  repo.commit('second');
  assert.deepEqual(changedInputs(repo.dir, 'document', DOC, first, 'HEAD'), [ISSUE, STEPS, CRASH].sort());
});

test('a source the commit lacks is missing', (t) => {
  const repo = makeRepo();
  t.after(() => repo.cleanup());
  repo.write(ISSUE, issueText);
  repo.write(STEPS, 'Step one.\n');
  const early = repo.commit('early');
  repo.write(CRASH, 'Crash log.\n');
  repo.commit('crash');
  assert.deepEqual(missingInputs(repo.dir, 'document', DOC, early), [CRASH]);
  assert.deepEqual(missingInputs(repo.dir, 'document', DOC, 'HEAD'), []);
});

test('an unstaged edit of a source is an uncommitted input of the document', (t) => {
  const { repo } = documentRepo(t);
  repo.write(CRASH, 'Edited.\n');
  assert.deepEqual(uncommittedInputs(repo.dir, 'document', DOC), { staged: [], unstaged: [CRASH] });
});
