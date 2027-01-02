'use strict';
// What the harness reports after a run that is not clean, and what it moves away.

const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { reviewText, SKILL_DIR } = require('./helpers/repo.cjs');
const {
  SPEC, PLAN, autoProject, ask, askSpec, codes, specReviewPath, answer, run,
  DRAFT, documentProject, askDocument, documentReviewPath,
} = require('./helpers/auto-project.cjs');
const { fakeCodex, fakeClaude } = require('./helpers/fake-codex.cjs');
const { liveLock } = require(path.join(SKILL_DIR, 'scripts/lib/lock.cjs'));

const REVIEW = specReviewPath(1);
const FOLDER = path.dirname(REVIEW);
const GOOD = 'Review 1 of the spec: approved. P0: 0, P1: 0, P2: 0, P3: 0.';
const REFUSAL = 'skill-mismatch: this CLI runs external-review 81c2d07e55aa, the command expects 3f9a2c1b04de.';
const P2 = { severity: 'P2', title: 'wrong' };
const UNCHANGED = { status: [], head: null, branch: null, review: null };

const added = (line) => ({ line, change: 'added' });
const removed = (line) => ({ line, change: 'removed' });

const inProject = (r, file) => path.join(r.dir, file);
const fullHead = (r) => r.git('rev-parse', 'HEAD');
const goodReview = (r) => reviewText({ phase: 'spec', round: 1, commit: r.head(), verdict: 'approved' });
const isThere = (file) => fs.lstatSync(file, { throwIfNoEntry: false }) !== undefined;
const messageOf = (result, code) => result.reasons.find((reason) => reason.code === code).message;

// A shell command as a behavior of the stand-in, run by Git in the top folder.
const shell = (command) => ['-c', `alias.do=!${command}`, 'do'];

function assertNotClean(r, result, reasons, name) {
  assert.deepEqual([result.outcome, result.clean], ['ended', false], name);
  assert.deepEqual(result.reasons.map((reason) => reason.code), reasons, name);
  assert.equal(liveLock(r.dir), null, name);
}

function assertMoved(r, result, text, name) {
  assert.equal(isThere(inProject(r, result.reviewFile)), false, name);
  assert.equal(result.moved, path.join(result.logFolder, path.basename(result.reviewFile)), name);
  assert.equal(fs.readFileSync(result.moved, 'utf8'), text, name);
}

function assertNotMoved(r, result, name) {
  assert.equal(result.moved, null, name);
  assert.ok(isThere(inProject(r, result.reviewFile)), name);
  assert.equal(isThere(path.join(result.logFolder, path.basename(result.reviewFile))), false, name);
}

function assertRoundOneIsDue(r, name) {
  const state = askSpec(r);
  assert.deepEqual([state.turn, state.round, state.phases.spec.used, codes(state)], ['reviewer', 1, 0, []], name);
}

test('a run that is not clean names every reason, and its review is moved to the log folder', async () => {
  const other = (from, to) => GOOD.replace(from, to);
  // The behavior, the reasons, and for each reason what its message names.
  const cases = {
    'exit 7': [{ review: {}, exit: 7 }, { 'exit-code': ['7'] }],
    'a signal': [{ review: {}, signal: 'SIGKILL' }, { signal: ['SIGKILL'] }],
    'a late refusal': [{ review: false, lastMessage: REFUSAL }, { refused: [REFUSAL], 'no-valid-review': [REVIEW] }],
    'a refusal with a review left': [{ review: {}, lastMessage: REFUSAL }, { refused: [REFUSAL] }],
    'no last message': [{ review: {}, lastMessage: null }, { 'no-last-message': [] }],
    'an empty one': [{ review: {}, lastMessage: '' }, { 'no-last-message': ['empty'] }],
    'no closing line': [{ review: {}, lastMessage: 'Done.' }, { 'no-closing-line': [GOOD] }],
    'another verdict': [{ review: {}, lastMessage: other('approved', 'changes-required') },
      { 'closing-line-differs': [GOOD, other('approved', 'changes-required')] }],
    'other counts': [{ review: {}, lastMessage: other('P3: 0', 'P3: 1') },
      { 'closing-line-differs': [GOOD, other('P3: 0', 'P3: 1')] }],
    'another round': [{ review: {}, lastMessage: other('Review 1', 'Review 2') },
      { 'closing-line-differs': [GOOD, other('Review 1', 'Review 2')] }],
    'another phase': [{ review: {}, lastMessage: other('of the spec', 'of the plan') },
      { 'closing-line-differs': [GOOD, other('of the spec', 'of the plan')] }],
    twice: [{ review: {}, lastMessage: '{line}\n{line}' }, { 'closing-line-repeated': [GOOD] }],
    'twice, and once with another verdict': [
      { review: {}, lastMessage: `{line}\n${other('approved', 'changes-required')}` },
      { 'closing-line-repeated': ['2'], 'closing-line-differs': [GOOD, other('approved', 'changes-required')] }],
    'an invalid review': [{ review: { verdict: 'approved', findings: [P2] } },
      { 'no-valid-review': [REVIEW, 'verdict is approved, but open and upheld require changes-required'] }],
    'no review': [{ review: false, lastMessage: GOOD }, { 'no-valid-review': [REVIEW] }],
    'no review, and the line of another round': [{ review: false, lastMessage: other('Review 1', 'Review 2') },
      { 'closing-line-differs': [other('Review 1', 'Review 2')], 'no-valid-review': [REVIEW] }],
    'a response in it': [{ review: { response: true } }, { 'review-answered': [REVIEW] }],
    'exit 7 and a wrong line': [{ review: {}, exit: 7, lastMessage: other('P3: 0', 'P3: 1') },
      { 'exit-code': ['7'], 'closing-line-differs': [GOOD, other('P3: 0', 'P3: 1')] }],
  };
  for (const [name, [behavior, reasons]] of Object.entries(cases)) {
    const r = autoProject();
    const result = await run(r, fakeCodex(behavior));
    assertNotClean(r, result, Object.keys(reasons), name);
    for (const [code, parts] of Object.entries(reasons)) {
      const message = messageOf(result, code);
      for (const part of parts) assert.ok(message.includes(part), `${name}: ${message}`);
    }
    assert.deepEqual(result.changed, UNCHANGED, name);
    if (behavior.review) {
      const { verdict = 'approved', findings, response } = behavior.review;
      assertMoved(r, result, reviewText({ phase: 'spec', round: 1, commit: r.head(), verdict, findings, response }), name);
    } else {
      assert.equal(result.moved, null, name);
      assert.equal(isThere(inProject(r, REVIEW)), false, name);
    }
    assert.equal(isThere(inProject(r, FOLDER)), false, name);
    assert.equal(r.git('status', '--porcelain'), '', name);
    assertRoundOneIsDue(r, name);
  }
});

// --- The folder of the reviews ---

test('a folder that a failed run created without a review is removed', async () => {
  const r = autoProject();
  // The stand-in's PATH has Node and no mkdir.
  const makeFolder = shell(`node -e "require('node:fs').mkdirSync('${FOLDER}', { recursive: true })"`);
  const result = await run(r, fakeCodex({ review: false, lastMessage: GOOD, git: [makeFolder] }));
  assertNotClean(r, result, ['no-valid-review']);
  assert.equal(result.moved, null);
  assert.equal(isThere(inProject(r, FOLDER)), false);
});

test('a folder that was there before the run stays', async () => {
  const empty = autoProject();
  fs.mkdirSync(inProject(empty, FOLDER), { recursive: true });
  const first = await run(empty, fakeCodex({ review: {}, exit: 7 }));
  assertNotClean(empty, first, ['exit-code']);
  assertMoved(empty, first, goodReview(empty));
  assert.deepEqual(fs.readdirSync(inProject(empty, FOLDER)), []);

  const r = autoProject();
  const one = await run(r, fakeCodex({ review: { verdict: 'changes-required', findings: [P2] } }));
  assert.equal(one.clean, true);
  answer(r, REVIEW, [{ finding: 1, decision: 'fixed' }]);
  const second = await run(r, fakeCodex({ review: {}, exit: 7 }));
  assertNotClean(r, second, ['exit-code']);
  assert.deepEqual([second.round, second.moved], [2, path.join(second.logFolder, path.basename(specReviewPath(2)))]);
  assert.deepEqual(fs.readdirSync(inProject(r, FOLDER)), [path.basename(REVIEW)]);
});

test('a second file in a new folder stays, with the folder', async () => {
  const r = autoProject();
  const second = `${FOLDER}/second.txt`;
  const result = await run(r, fakeCodex({ review: {}, exit: 7, edit: { path: second, text: 'x\n' } }));
  assertNotClean(r, result, ['exit-code', 'project-changed']);
  assertMoved(r, result, goodReview(r));
  assert.equal(fs.readFileSync(inProject(r, second), 'utf8'), 'x\n');
});

test('changes to the project make the run not clean and are listed', async () => {
  const mergeOther = [['checkout', '-q', 'main'], ['merge', '-q', '--no-ff', '-m', 'merge', 'other']];
  const branchOther = (r) => {
    r.git('checkout', '-q', '-b', 'other');
    r.write('other.txt', 'other\n');
    r.commit('other');
    r.git('checkout', '-q', 'main');
  };
  const reviewInMerge = {
    git: [['merge', '-q', '--no-ff', '--no-commit', 'other'], ['add', '--', REVIEW], ['commit', '-q', '-m', 'merge']],
  };
  const assertInMerge = (r, from) => {
    const to = fullHead(r);
    assert.equal(r.git('rev-list', '--no-walk', '--count', '--merges', 'HEAD'), '1');
    return { head: { from, to }, review: { path: REVIEW, index: true, commit: to } };
  };
  // prepare(r) runs before the harness, expected(r, <HEAD before the run>) after it.
  const cases = {
    'a) an edit to a tracked file': {
      behavior: { edit: { path: 'README.md', text: 'edited\n' } },
      expected: () => ({ status: [added(' M README.md')] }),
    },
    'b) a new untracked file': {
      behavior: { edit: { path: 'notes.txt', text: 'notes\n' } },
      expected: () => ({ status: [added('?? notes.txt')] }),
    },
    'c) the review staged': {
      behavior: { stage: [REVIEW] },
      stays: `A  ${REVIEW}`,
      expected: () => ({ status: [added(`A  ${REVIEW}`)], review: { path: REVIEW, index: true, commit: null } }),
    },
    'd) the review committed': {
      behavior: { commit: [REVIEW] },
      stays: '',
      expected: (r, from) => ({
        head: { from, to: fullHead(r) }, review: { path: REVIEW, index: true, commit: fullHead(r) },
      }),
    },
    'd) the review committed and taken out of the index': {
      behavior: { commit: [REVIEW], git: [['rm', '-q', '--cached', '--', REVIEW]] },
      stays: `D  ${REVIEW}\n?? ${REVIEW}`,
      expected: (r, from) => ({
        status: [added(`D  ${REVIEW}`)],
        head: { from, to: fullHead(r) },
        review: { path: REVIEW, index: false, commit: fullHead(r) },
      }),
    },
    'e) a new branch at the same commit': {
      behavior: { git: [['checkout', '-q', '-b', 'other']] },
      expected: () => ({ branch: { from: 'refs/heads/main', to: 'refs/heads/other' } }),
    },
    'f) a detached HEAD': {
      behavior: { git: [['checkout', '-q', '--detach']] },
      expected: () => ({ branch: { from: 'refs/heads/main', to: null } }),
    },
    'g) an untracked file removed': {
      prepare: (r) => r.write('scratch.txt', 'was there before\n'),
      behavior: { remove: 'scratch.txt' },
      expected: () => ({ status: [removed('?? scratch.txt')] }),
    },
    'h) the review committed on a new branch that is merged': {
      behavior: {
        git: [['checkout', '-q', '-b', 'other'], ['add', '--', REVIEW], ['commit', '-q', '-m', 'review'], ...mergeOther],
      },
      stays: '',
      expected: (r, from) => {
        const commit = r.git('rev-parse', 'other');
        assert.notEqual(commit, fullHead(r));
        return { head: { from, to: fullHead(r) }, review: { path: REVIEW, index: true, commit } };
      },
    },
    'i) the review added in a merge commit': {
      prepare: branchOther,
      behavior: reviewInMerge,
      stays: '',
      expected: assertInMerge,
    },
    'i) the same with log.diffMerges off': {
      prepare: (r) => {
        branchOther(r);
        r.git('config', 'log.diffMerges', 'off');
      },
      behavior: reviewInMerge,
      stays: '',
      expected: assertInMerge,
    },
    'j) a branch renamed to one with the same short name': {
      prepare: (r) => {
        r.git('tag', 'main');
        assert.equal(r.git('symbolic-ref', '--short', 'HEAD'), 'heads/main');
      },
      behavior: { git: [['branch', '-m', 'heads/main']] },
      expected: (r, from) => {
        assert.equal(r.git('symbolic-ref', '--short', 'HEAD'), 'heads/main');
        assert.equal(fullHead(r), from);
        return { branch: { from: 'refs/heads/main', to: 'refs/heads/heads/main' } };
      },
    },
    'k) two renamed files that swap their contents': {
      prepare: (r) => {
        const lines = (word) => Array.from({ length: 20 }, (_, n) => `${word} ${n}\n`).join('');
        r.write('a.txt', lines('apple'));
        r.write('b.txt', lines('brick'));
        r.commit('two files');
        fs.renameSync(inProject(r, 'a.txt'), inProject(r, 'c.txt'));
        fs.renameSync(inProject(r, 'b.txt'), inProject(r, 'd.txt'));
        r.git('add', '-N', '--', 'c.txt', 'd.txt');
      },
      behavior: { git: [shell('mv c.txt swap.txt && mv d.txt c.txt && mv swap.txt d.txt')] },
      expected: () => ({
        status: [
          removed(' R c.txt <- a.txt'), removed(' R d.txt <- b.txt'),
          added(' R c.txt <- b.txt'), added(' R d.txt <- a.txt'),
        ],
      }),
    },
  };
  for (const [name, { prepare, behavior, stays, expected }] of Object.entries(cases)) {
    const r = autoProject();
    prepare?.(r);
    const from = fullHead(r);
    const text = goodReview(r);
    const result = await run(r, fakeCodex({ review: {}, ...behavior }));
    assert.deepEqual(result.changed, { ...UNCHANGED, ...expected(r, from) }, name);
    assertNotClean(r, result, ['project-changed'], name);
    if (stays === undefined) {
      assertMoved(r, result, text, name);
    } else {
      assertNotMoved(r, result, name);
      assert.equal(fs.readFileSync(inProject(r, REVIEW), 'utf8'), text, name);
      assert.equal(r.git('status', '--porcelain', '--untracked-files=all'), stays, name);
    }
  }
});

test('the message about a changed project names what changed', async () => {
  const messageAfter = async (r, behavior) =>
    messageOf(await run(r, fakeCodex({ review: {}, ...behavior })), 'project-changed');

  const switched = await messageAfter(autoProject(),
    { git: [['checkout', '-q', '-b', 'other']], edit: { path: 'notes.txt', text: 'notes\n' } });
  assert.ok(switched.endsWith(': 1 difference in git status; the branch from main to other'), switched);
  const detached = await messageAfter(autoProject(), { git: [['checkout', '-q', '--detach']] });
  assert.ok(detached.endsWith(': the branch from main to a detached HEAD'), detached);

  const r = autoProject();
  const from = fullHead(r);
  const committed = await messageAfter(r, { commit: [REVIEW] });
  const to = fullHead(r);
  assert.ok(committed.endsWith(`: HEAD from ${from} to ${to}; ${REVIEW} is in the commit ${to}`), committed);
});

test('a file name that is not valid UTF-8 is compared by its bytes', {
  skip: process.platform !== 'linux' && 'only Linux is sure to take file names that are not valid UTF-8',
}, async () => {
  const r = autoProject();
  const text = goodReview(r);
  const nameWith = (byte) => Buffer.concat([Buffer.from(`${r.dir}/scratch-`), Buffer.from([byte])]);
  fs.writeFileSync(nameWith(0xe9), 'scratch\n');
  const result = await run(r, fakeCodex({
    review: {}, git: [shell(String.raw`mv "$(printf 'scratch-\351')" "$(printf 'scratch-\340')"`)],
  }));
  assert.ok(fs.existsSync(nameWith(0xe0)));
  assert.deepEqual(result.changed,
    { ...UNCHANGED, status: [removed(String.raw`?? scratch-\xe9`), added(String.raw`?? scratch-\xe0`)] });
  assertNotClean(r, result, ['project-changed']);
  assertMoved(r, result, text);
});

test('a branch name that is not valid UTF-8 is compared by its bytes', {
  skip: process.platform !== 'linux' && 'only Linux is sure to take file names that are not valid UTF-8',
}, async () => {
  const renameTo = (name) => shell(`git branch -m "$(printf '${name}')"`);
  const cases = [
    [String.raw`topic-\351`, String.raw`topic-\340`, String.raw`topic-\xe9`, String.raw`topic-\xe0`],
    ['grüße', String.raw`topic-\340`, 'grüße', String.raw`topic-\xe0`],
  ];
  for (const [before, after, from, to] of cases) {
    const r = autoProject();
    r.git(...renameTo(before));
    const text = goodReview(r);
    const result = await run(r, fakeCodex({ review: {}, git: [renameTo(after)] }));
    assert.deepEqual(result.changed,
      { ...UNCHANGED, branch: { from: `refs/heads/${from}`, to: `refs/heads/${to}` } });
    assertNotClean(r, result, ['project-changed']);
    const message = messageOf(result, 'project-changed');
    assert.ok(message.endsWith(`: the branch from ${from} to ${to}`), message);
    assertMoved(r, result, text);
  }
});

test('a detached HEAD: staying there is clean, a switch to a branch at the same commit is not', async () => {
  const detached = () => {
    const r = autoProject();
    r.git('checkout', '-q', '--detach');
    return r;
  };
  const stays = await run(detached(), fakeCodex({ review: {} }));
  assert.deepEqual([stays.outcome, stays.clean, stays.changed], ['ended', true, UNCHANGED]);

  const r = detached();
  const text = goodReview(r);
  const result = await run(r, fakeCodex({ review: {}, git: [['checkout', '-q', 'main']] }));
  assert.deepEqual(result.changed, { ...UNCHANGED, branch: { from: null, to: 'refs/heads/main' } });
  assertNotClean(r, result, ['project-changed']);
  assertMoved(r, result, text);
});

test('what was changed before the run and stayed is not listed', async () => {
  const r = autoProject();
  r.write('code.js', '1;\n');
  r.commit('code');
  r.write('README.md', 'edited\n');
  r.write('code.js', '2;\n');
  r.git('add', '--', 'code.js');
  r.write('scratch.txt', 'scratch\n');
  const before = r.git('status', '--porcelain');
  assert.deepEqual(before.split('\n').sort(), [' M README.md', '?? scratch.txt', 'M  code.js']);

  const result = await run(r, fakeCodex({ review: {} }));
  assert.deepEqual([result.outcome, result.clean, result.reasons, result.moved], ['ended', true, [], null]);
  assert.deepEqual(result.changed, UNCHANGED);
  assert.ok(isThere(inProject(r, REVIEW)));
});

test('a review path that an ignore rule covers', async () => {
  const cases = {
    'a) a good run': { behavior: {}, reasons: ['review-not-listed'] },
    'b) exit 7': { behavior: { exit: 7 }, reasons: ['exit-code', 'review-not-listed'] },
    'c) exit 7, and the review staged': {
      behavior: { exit: 7, git: [['add', '-f', '--', REVIEW]] },
      reasons: ['exit-code', 'project-changed'],
      tracked: () => ({ path: REVIEW, index: true, commit: null }),
    },
    'd) exit 7, and the review committed': {
      behavior: { exit: 7, git: [['add', '-f', '--', REVIEW], ['commit', '-q', '-m', 'review']] },
      reasons: ['exit-code', 'project-changed'],
      tracked: (r) => ({ path: REVIEW, index: true, commit: fullHead(r) }),
    },
    'exit 7, and the review committed and taken out of the index': {
      behavior: {
        exit: 7,
        git: [['add', '-f', '--', REVIEW], ['commit', '-q', '-m', 'review'], ['rm', '-q', '--cached', '--', REVIEW]],
      },
      reasons: ['exit-code', 'project-changed'],
      tracked: (r) => ({ path: REVIEW, index: false, commit: fullHead(r) }),
    },
  };
  for (const [name, { behavior, reasons, tracked }] of Object.entries(cases)) {
    const r = autoProject();
    fs.appendFileSync(inProject(r, '.git/info/exclude'), 'review-*.md\n');
    const text = goodReview(r);
    const result = await run(r, fakeCodex({ review: {}, ...behavior }));
    assertNotClean(r, result, reasons, name);
    if (tracked) {
      assert.deepEqual(result.changed.review, tracked(r), name);
      assertNotMoved(r, result, name);
      continue;
    }
    assert.deepEqual(result.changed, UNCHANGED, name);
    const message = messageOf(result, 'review-not-listed');
    for (const part of [REVIEW, 'git status', 'ignore rule']) assert.ok(message.includes(part), message);
    assertMoved(r, result, text, name);
    assertRoundOneIsDue(r, name);
  }
});

// With this setting Git takes the new file for the committed one: neither git status nor
// git ls-files lists it, and git commit refuses it.
test('a review that Git takes for a committed file with other case is not clean and stays', {
  skip: process.platform !== 'linux' && 'only Linux is sure to tell file names apart by their case',
}, async () => {
  const cases = [[{}, ['review-not-listed']], [{ exit: 7 }, ['exit-code', 'review-not-listed']]];
  for (const [behavior, reasons] of cases) {
    const r = autoProject();
    const other = REVIEW.replace('/review-', '/Review-');
    r.write(other, 'other\n');
    r.commit('a file with other case');
    r.git('config', 'core.ignoreCase', 'true');
    const text = goodReview(r);
    const result = await run(r, fakeCodex({ review: {}, ...behavior }));
    const name = JSON.stringify(behavior);
    assertNotClean(r, result, reasons, name);
    assert.deepEqual(result.changed, UNCHANGED, name);
    const message = messageOf(result, 'review-not-listed');
    for (const part of [REVIEW, 'git status', 'stays in the project']) assert.ok(message.includes(part), message);
    assert.equal(message.includes('ignore rule'), false, message);
    assertNotMoved(r, result, name);
    assert.equal(fs.readFileSync(inProject(r, REVIEW), 'utf8'), text, name);
    assert.equal(fs.readFileSync(inProject(r, other), 'utf8'), 'other\n', name);
  }
});

test('a folder at the review path is not moved', async () => {
  const r = autoProject();
  const inside = `${REVIEW}/other.txt`;
  const result = await run(r, fakeCodex({ edit: { path: inside, text: 'other\n' }, exit: 7 }));
  assertNotClean(r, result, ['exit-code', 'no-last-message', 'no-valid-review', 'project-changed']);
  assertNotMoved(r, result);
  assert.equal(fs.readFileSync(inProject(r, inside), 'utf8'), 'other\n');
});

test('a link at the review path is not moved, wherever it leads', async () => {
  const outside = fs.realpathSync(fs.mkdtempSync(path.join(os.tmpdir(), 'outside-')));
  const target = path.join(outside, 'review.md');
  const cases = [
    [{ link: { path: REVIEW, target } }, ['no-valid-review']],
    [{ link: { path: REVIEW, target }, exit: 7 }, ['exit-code', 'no-valid-review']],
    [{ link: { path: REVIEW, target: 'nowhere' } }, ['no-valid-review']],
  ];
  for (const [behavior, reasons] of cases) {
    const r = autoProject();
    const text = goodReview(r);
    const review = { path: path.relative(r.dir, target), text };
    const result = await run(r, fakeCodex({ review, ...behavior }));
    const name = JSON.stringify(behavior);
    assertNotClean(r, result, reasons, name);
    assert.ok(messageOf(result, 'no-valid-review').includes('link'), name);
    assert.deepEqual(result.changed, UNCHANGED, name);
    assertNotMoved(r, result, name);
    assert.equal(fs.readlinkSync(inProject(r, REVIEW)), behavior.link.target, name);
    assert.equal(fs.readFileSync(target, 'utf8'), text, name);
  }
});

test('a move that fails is a reason, and the result is returned', async () => {
  const r = autoProject();
  const text = goodReview(r);
  const result = await run(r, fakeCodex({ review: {}, removeLogFolder: true, exit: 7 }));
  assertNotClean(r, result, ['exit-code', 'no-last-message', 'move-failed']);
  const message = messageOf(result, 'move-failed');
  for (const part of [REVIEW, 'ENOENT']) assert.ok(message.includes(part), message);
  assertNotMoved(r, result);
  assert.equal(fs.readFileSync(inProject(r, REVIEW), 'utf8'), text);
});

test('the review is also moved to a log folder on another file system', async (t) => {
  const r = autoProject();
  const text = goodReview(r);
  const rename = fs.renameSync;
  t.mock.method(fs, 'renameSync', (from, to) => {
    if (from !== inProject(r, REVIEW)) return rename(from, to);
    throw Object.assign(new Error('EXDEV: cross-device link not permitted'), { code: 'EXDEV' });
  });
  const result = await run(r, fakeCodex({ review: {}, exit: 7 }));
  assertNotClean(r, result, ['exit-code']);
  assertMoved(r, result, text);
});

test('a review that was answered and committed is no review of the round', async () => {
  const r = autoProject();
  const result = await run(r, fakeCodex({ review: { response: true }, commit: [REVIEW] }));
  assertNotClean(r, result, ['no-valid-review', 'review-answered', 'project-changed']);
  assert.ok(messageOf(result, 'no-valid-review').includes('round 1 of the spec'));
  assertNotMoved(r, result);
});

test('a first implementation review of a shorter range is not clean', async () => {
  const r = autoProject({ config: { mode: { spec: 'off', plan: 'off', implementation: 'auto' } }, plans: [PLAN] });
  const base = r.head();
  r.write('code.js', '1;\n');
  const later = r.commit('code');
  r.write('code.js', '2;\n');
  const head = r.commit('more code');
  const range = { commit: undefined, base, head };
  const result = await run(r, fakeCodex({ review: { base: later } }), { phase: 'implementation', document: PLAN, ...range });
  assertNotClean(r, result, ['no-valid-review']);
  assert.ok(messageOf(result, 'no-valid-review').includes(`base ${later} is not the expected base`));
  assertMoved(r, result,
    reviewText({ phase: 'implementation', round: 1, commit: head, base: later, verdict: 'approved' }));
  const state = ask(r, 'implementation', PLAN, range);
  assert.deepEqual([state.turn, state.round, codes(state)], ['reviewer', 1, []]);
});

// --- Claude Code as the reviewer ---
// With Codex as the author's CLI the reviewer is claude, whose last message is the result
// of its last result line.

const SANDBOX_ERROR = 'Error: sandbox required but unavailable: bubblewrap (bwrap) not installed\n';

test('sandbox startup failure preserves stderr and consumes no round', async () => {
  for (const stderr of [SANDBOX_ERROR, 'socat not installed\n',
    'AppArmor: loopback: Permission denied\nTry failIfUnavailable=false\n']) {
    const r = autoProject();
    const fake = fakeClaude({ results: [{ isError: true }], stderr, exit: 1 }, { review: {} });
    const result = await run(r, fake, { cli: 'codex' });
    assertNotClean(r, result, ['reviewer-error', 'exit-code', 'no-last-message', 'no-valid-review']);
    assert.equal(result.errorOutput, stderr);
    assert.equal(fake.calls(), 1);
    assert.equal(result.moved, null);
    assert.deepEqual(result.changed, UNCHANGED);
    assert.equal(r.git('status', '--porcelain'), '');
    assertRoundOneIsDue(r);
    assert.equal((await run(r, fake, { cli: 'codex' })).clean, true);
    assert.deepEqual(fake.argv(2), fake.argv(1));
  }
});

test('sandbox exception keeps review and Git checks and is never remembered by the harness', async () => {
  for (const edit of [false, true]) {
    const r = autoProject();
    const bad = edit ? { review: {}, edit: { path: 'README.md', text: 'changed\n' } }
      : { review: {}, lastMessage: 'Done.' };
    const fake = fakeClaude(bad, { review: {} });
    const result = await run(r, fake, { cli: 'codex' }, { unsandboxedClaudeFor: 'feature:' + SPEC });
    assertNotClean(r, result, [edit ? 'project-changed' : 'no-closing-line']);
    assertMoved(r, result, goodReview(r));
    assert.equal(fake.calls(), 1);
    assertRoundOneIsDue(r);
    const enabled = args => JSON.parse(args[args.indexOf('--settings') + 1]).sandbox.enabled;
    assert.equal(enabled(fake.argv(1)), false);
    if (!edit) {
      assert.equal((await run(r, fake, { cli: 'codex' })).clean, true);
      assert.equal(enabled(fake.argv(2)), true);
    }
  }
});

test('claude: runs that are not clean', async () => {
  const cases = {
    'a result line with is_error': [{ results: [{ text: '{line}', isError: true }] }, ['reviewer-error']],
    'no result line': [{ lastMessage: null }, ['no-last-message']],
    'a result without the closing line': [{ lastMessage: 'Done.' }, ['no-closing-line']],
    'a sandbox that is missing': [{ results: [{ isError: true }], stderr: SANDBOX_ERROR, exit: 1 },
      ['reviewer-error', 'exit-code', 'no-last-message']],
    'an error first and the closing line last': [{ results: [{ text: 'API Error: 400', isError: true }, { text: '{line}' }] },
      ['reviewer-error']],
    'the closing line first and a follow-up last': [{ results: [{ text: '{line}' }, { text: 'The background command has ended.' }] },
      ['no-closing-line']],
  };
  for (const [name, [behavior, reasons]] of Object.entries(cases)) {
    const r = autoProject();
    const fake = fakeClaude({ review: {}, ...behavior });
    const result = await run(r, fake, { cli: 'codex' });
    assertNotClean(r, result, reasons, name);
    assertMoved(r, result, goodReview(r), name);
  }
});

test('claude: the reasons say what the reviewer reported', async () => {
  const r = autoProject();
  const result = await run(r, fakeClaude({ review: {}, results: [{ isError: true }], stderr: SANDBOX_ERROR, exit: 1 }), { cli: 'codex' });
  assert.equal(messageOf(result, 'reviewer-error'), 'result line 1 of 1 reports an error (error_during_execution)');
  assert.equal(result.errorOutput, SANDBOX_ERROR);
  assert.deepEqual(result.exit, { code: 1, signal: null });
  assert.equal(result.lastMessage, null);
});

test('claude: a progress message first and the closing line last is clean', async () => {
  const r = autoProject();
  const fake = fakeClaude({ review: {}, results: [{ text: 'The tests run in the background.' }, { text: '{line}' }] });
  const result = await run(r, fake, { cli: 'codex' });
  assert.deepEqual([result.outcome, result.clean, result.reasons, result.moved], ['ended', true, [], null]);
  assert.equal(result.lastMessage, GOOD);
  assert.ok(isThere(inProject(r, REVIEW)));
});

// --- A single document ---

const DOCUMENT_GOOD = 'Review 1 of the document: approved. P0: 0, P1: 0, P2: 0, P3: 0.';

test('a document: a closing line with another verdict or other counts is not clean', async () => {
  const lines = [
    DOCUMENT_GOOD.replace('approved', 'changes-required').replace('P2: 0', 'P2: 1'),
    DOCUMENT_GOOD.replace('P3: 0', 'P3: 2'),
  ];
  for (const lastMessage of lines) {
    const r = documentProject();
    const fake = fakeCodex({ review: {}, lastMessage });
    const result = await run(r, fake, { phase: 'document', document: DRAFT });
    assertNotClean(r, result, ['closing-line-differs'], lastMessage);
    assert.ok(messageOf(result, 'closing-line-differs').includes(DOCUMENT_GOOD), lastMessage);
    assertMoved(r, result, reviewText({ phase: 'document', round: 1, commit: r.head(), verdict: 'approved' }), lastMessage);
    assert.equal(result.reviewFile, documentReviewPath(1));
    assert.equal(isThere(inProject(r, documentReviewPath(1))), false);
  }
});

test('a document: a run that also edits another file is not clean, and the folder is gone', async () => {
  const r = documentProject();
  const fake = fakeCodex({ review: {}, edit: { path: 'README.md', text: 'edited\n' } });
  const result = await run(r, fake, { phase: 'document', document: DRAFT });
  assert.equal(result.clean, false);
  assert.ok(result.reasons.some((reason) => reason.code === 'project-changed'), JSON.stringify(result.reasons));
  assert.equal(isThere(inProject(r, documentReviewPath(1))), false);
  assert.equal(isThere(inProject(r, path.dirname(documentReviewPath(1)))), false);
  assert.equal(askDocument(r).turn, 'reviewer');
});
