'use strict';
// The folder of a document's reviews has the document's name without ".md". A document
// whose name leaves no folder name of its own is refused before any review is listed.

const test = require('node:test');
const assert = require('node:assert/strict');
const { spawnSync } = require('node:child_process');
const fs = require('node:fs');
const path = require('node:path');

const { makeRepo, ownSkill, SKILL_DIR } = require('./helpers/repo.cjs');
const { autoProject, run } = require('./helpers/auto-project.cjs');
const { fakeCodex } = require('./helpers/fake-codex.cjs');

const { computeState, RequestError } = require(path.join(SKILL_DIR, 'scripts/lib/state.cjs'));

const REFUSAL = /can have no reviews: its file name must end in "\.md" and must not start with a dot/;
const BROKEN_LINK = '[spec](../../.git.md';
const readFolder = fs.readdirSync;

const r = makeRepo();
r.write('.superpowers.review.json', '{}');
for (const name of ['a.txt', '.md', '..md', '.git.md', 'a.MD', 'good.md']) r.write(`docs/${name}`, '# A document\n');
r.write('docs/plans/p.md', '# Plan\n\n**Spec:** [spec](../.git.md)\n');
r.write('docs/plans/gone.md', '# Plan\n\n**Spec:** [spec](../../.git.md)\n');
r.write('docs/plans/broken.md', `# Plan\n\n**Spec:** ${BROKEN_LINK}\n`);
r.write('docs/plans/missing.md', '# Plan\n\n**Spec:** [spec](../missing.md)\n');
r.write('docs/plans/none.md', '# Plan\n\n**Spec:** none, this is a small fix\n');
r.commit('documents');

const request = (role, phase, document) =>
  ({ role, phase, document, ...(role === 'reviewer' ? { skill: ownSkill } : {}) });
const ask = (role, phase, document) => computeState(r.dir, { ...request(role, phase, document), commit: r.head() });
const codes = (state) => state.problems.map((problem) => problem.code);
const inFixture = (file) => path.join(r.dir, file);

// Everything that could show a folder or a file made for a review.
function listing() {
  const named = (folder) => readFolder(inFixture(folder), { recursive: true }).filter((name) => /review-1\.md$/.test(name));
  return JSON.stringify([
    r.git('status', '--porcelain', '--untracked-files=all'),
    readFolder(inFixture('docs'), { recursive: true }).sort(),
    named('.git'),
  ]);
}

// Collects the folders that are listed from here on.
function listedFolders(t) {
  const listed = [];
  t.mock.method(fs, 'readdirSync', (target, ...rest) => {
    listed.push(path.resolve(String(target)));
    return readFolder(target, ...rest);
  });
  return listed;
}

function assertNotListed(listed, folders) {
  for (const folder of folders) assert.ok(!listed.includes(inFixture(folder)), `${folder} was listed`);
}

test('a document whose name allows no folder is refused, for both roles', (t) => {
  const before = listing();
  const listed = listedFolders(t);
  for (const document of ['docs/a.txt', 'docs/.md', 'docs/..md', 'docs/.git.md', 'docs/a.MD']) {
    for (const role of ['author', 'reviewer']) {
      assert.throws(() => ask(role, 'spec', document),
        (error) => error instanceof RequestError && REFUSAL.test(error.message), `${role} ${document}`);
    }
  }
  assertNotListed(listed, ['docs/a.txt', 'docs', 'docs/.git', 'docs/a.MD']);
  t.mock.restoreAll();
  assert.equal(listing(), before);
});

test('the rule holds for the spec that a plan names, there or not', (t) => {
  const listed = listedFolders(t);
  for (const plan of ['docs/plans/p.md', 'docs/plans/gone.md']) {
    for (const role of ['author', 'reviewer']) assert.throws(() => ask(role, 'plan', plan), REFUSAL, `${role} ${plan}`);
  }
  assertNotListed(listed, ['docs/.git', '.git']);
});

test('the refusal for the spec of a plan says which plan named it', () => {
  const rule = 'can have no reviews: its file name must end in ".md" and must not start with a dot';
  const cases = [
    ['docs/plans/p.md', 'docs/.git.md'],
    ['docs/plans/gone.md', '.git.md'],
    ['docs/plans/none.md', 'none, this is a small fix'],
  ];
  for (const [plan, spec] of cases) {
    for (const role of ['author', 'reviewer']) {
      assert.throws(() => ask(role, 'plan', plan),
        { message: `the spec ${spec}, named by the plan ${plan}, ${rule}` }, `${role} ${plan}`);
    }
  }
  // The requested document itself is named as before, a spec and a plan alike.
  assert.throws(() => ask('author', 'spec', 'docs/.git.md'), { message: `the document docs/.git.md ${rule}` });
  assert.throws(() => ask('author', 'plan', 'docs/a.txt'), { message: `the document docs/a.txt ${rule}` });
});

// A project of its own: a plan with such a name makes every request for its spec fail.
const other = makeRepo();
other.write('.superpowers.review.json', '{}');
other.write('docs/good.md', '# A document\n');
other.write('docs/plans/.git.md', '# Plan\n\n**Spec:** `docs/good.md`\n');
other.write('docs/plans/ok.md', '# Plan\n\n**Spec:** `docs/good.md`\n');
other.write('docs/plans/unread.md', `# Plan\n\n**Spec:** ${BROKEN_LINK}\n`);
other.write('docs/plans/.unread.md', `# Plan\n\n**Spec:** ${BROKEN_LINK}\n`);
other.commit('documents');
const askOther = (role, phase, document) =>
  computeState(other.dir, { ...request(role, phase, document), commit: other.head() });

test('the rule holds for every other plan of the spec', (t) => {
  const listed = listedFolders(t);
  for (const role of ['author', 'reviewer']) {
    assert.throws(() => askOther(role, 'spec', 'docs/good.md'),
      /the plan docs\/plans\/\.git\.md, [^\n]* can have no reviews/, role);
  }
  for (const folder of ['docs/plans/.git', 'docs/good']) {
    assert.ok(!listed.includes(path.join(other.dir, folder)), `${folder} was listed`);
  }
});

test('a plan with a forbidden name stops a document request for its spec', (t) => {
  const listed = listedFolders(t);
  for (const role of ['author', 'reviewer']) {
    assert.throws(() => askOther(role, 'document', 'docs/good.md'),
      /the plan docs\/plans\/\.git\.md, [^\n]* can have no reviews/, role);
  }
  for (const folder of ['docs/plans/.git', 'docs/good']) {
    assert.ok(!listed.includes(path.join(other.dir, folder)), `${folder} was listed`);
  }
});

test('the refusal for another plan of the spec says which spec it belongs to', () => {
  const rule = 'can have no reviews: its file name must end in ".md" and must not start with a dot';
  const ofSpec = `the plan docs/plans/.git.md, of the spec docs/good.md, ${rule}`;
  for (const role of ['author', 'reviewer']) {
    assert.throws(() => askOther(role, 'spec', 'docs/good.md'), { message: ofSpec }, `${role} spec`);
    assert.throws(() => askOther(role, 'plan', 'docs/plans/ok.md'), { message: ofSpec }, `${role} plan`);
  }
  // Two plans with the same link that cannot be read have no spec to name.
  assert.throws(() => askOther('author', 'plan', 'docs/plans/unread.md'),
    { message: `the document docs/plans/.unread.md ${rule}` });
});

test('the command line prints one line and exits with 2', () => {
  const result = spawnSync(process.execPath, [path.join(SKILL_DIR, 'scripts/state.cjs'),
    '--role', 'author', '--phase', 'spec', '--document', 'docs/.git.md', '-C', r.dir], { encoding: 'utf8' });
  assert.deepEqual([result.status, result.stdout], [2, '']);
  assert.match(result.stderr, /^state\.cjs: the document docs\/\.git\.md can have no reviews: [^\n]*\n$/);
});

test('the harness starts nothing', async () => {
  const project = autoProject();
  project.write('docs/a.txt', '# A document\n');
  project.commit('a document');
  const fake = fakeCodex({ review: {} });
  await assert.rejects(run(project, fake, { document: 'docs/a.txt' }),
    { message: 'the document docs/a.txt can have no reviews: its file name must end in ".md" and must not start with a dot' });
  assert.equal(fake.calls(), 0);
});

test('a good name passes', () => {
  assert.equal(ask('author', 'spec', 'docs/good.md').reviewFile, 'docs/good/review-1.md');
});

const withoutCommit = (plan) => computeState(r.dir, request('author', 'plan', plan));

test('a missing spec with a good name is missing, not refused', () => {
  assert.deepEqual(codes(withoutCommit('docs/plans/missing.md')), ['artifact-missing']);
  for (const role of ['author', 'reviewer']) {
    assert.deepEqual(codes(ask(role, 'plan', 'docs/plans/missing.md')), ['inputs-missing'], role);
  }
});

test('a link that cannot be read is missing, and no folder is listed for it', (t) => {
  const listed = listedFolders(t);
  const s = withoutCommit('docs/plans/broken.md');
  assert.deepEqual(codes(s), ['artifact-missing']);
  assert.ok(s.problems[0].message.includes(BROKEN_LINK), s.problems[0].message);
  for (const role of ['author', 'reviewer']) ask(role, 'plan', 'docs/plans/broken.md');
  assertNotListed(listed, ['.git']);
});
