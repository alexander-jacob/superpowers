'use strict';
// How the harness starts a round, and what it reports after a clean run.

const test = require('node:test');
const assert = require('node:assert/strict');
const { execFileSync, spawn, spawnSync } = require('node:child_process');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { makeRepo, reviewText, ownSkill, SKILL_DIR } = require('./helpers/repo.cjs');
const {
  SPEC, PLAN, CONFIG, autoProject, ask, askSpec, codes, specReviewPath, answer, run,
} = require('./helpers/auto-project.cjs');
const { fakeCodex, fakeClaude, claudeArgs } = require('./helpers/fake-codex.cjs');
const { lockFile, claimFile, liveLock } = require(path.join(SKILL_DIR, 'scripts/lib/lock.cjs'));

const RUN = path.join(SKILL_DIR, 'scripts/run-reviewer.cjs');
const P2 = { severity: 'P2', title: 'wrong' };
const UNCHANGED = { status: [], head: null, branch: null, review: null };

const LINE = (round, phase, verdict, [P0, P1, P2s, P3]) =>
  `Review ${round} of the ${phase}: ${verdict}. P0: ${P0}, P1: ${P1}, P2: ${P2s}, P3: ${P3}.`;

const fullHead = (r) => r.git('rev-parse', 'HEAD');
const inProject = (r, file) => path.join(r.dir, file);
const readReview = (r, round = 1) => fs.readFileSync(inProject(r, specReviewPath(round)), 'utf8');
const outsideFolder = () => fs.realpathSync(fs.mkdtempSync(path.join(os.tmpdir(), 'outside-')));

function writeGoodReview(r) {
  r.write(specReviewPath(1), reviewText({ phase: 'spec', round: 1, commit: r.head(), verdict: 'approved' }));
}

function command(fake, args, { env, ...options } = {}) {
  return spawnSync(process.execPath, [RUN, ...args], { env: { ...fake.env, ...env }, encoding: 'utf8', ...options });
}

const specArguments = (r) => ['--cli', 'claude', '--phase', 'spec', '--document', SPEC, '--commit', r.head()];

function assertClean(result) {
  assert.equal(result.outcome, 'ended');
  assert.equal(result.clean, true);
  assert.deepEqual(result.reasons, []);
  assert.equal(result.moved, null);
  assert.deepEqual(result.changed, UNCHANGED);
}

function assertNotStarted(r, fake, result, reason) {
  assert.deepEqual([result.outcome, result.reason], ['not-started', reason]);
  assert.equal(fake.calls(), 0);
}

// Nothing was started and nothing was left.
function assertStartFailed(r, fake, result, ...parts) {
  assert.equal(result.outcome, 'start-failed');
  for (const part of parts) assert.ok(result.error.includes(part), result.error);
  assert.equal(fake.calls(), 0);
  assert.equal(liveLock(r.dir), null);
  assert.equal(r.git('status', '--porcelain'), '');
}

function assertWrongCall({ status, stdout, stderr }, ...parts) {
  assert.equal(status, 2, stderr);
  assert.equal(stdout, '');
  assert.match(stderr, /^run-reviewer\.cjs: [^\n]+\n$/);
  for (const part of parts) assert.ok(stderr.includes(part), stderr);
}

// --- Clean runs ---

test('a clean run', async () => {
  const r = autoProject({ config: { reviewer: { codex: { model: 'm', effort: 'high' } } } });
  const fake = fakeCodex({ review: {}, stderr: 'a warning' });
  const result = await run(r, fake);
  assertClean(result);
  assert.deepEqual([result.phase, result.round, result.reviewFile], ['spec', 1, specReviewPath(1)]);
  assert.deepEqual(result.exit, { code: 0, signal: null });
  assert.equal(result.lastMessage, `${LINE(1, 'spec', 'approved', [0, 0, 0, 0])}\nWritten to ${specReviewPath(1)}.`);
  assert.equal(result.errorOutput, 'a warning');
  assert.ok(fs.existsSync(inProject(r, specReviewPath(1))));
  assert.ok(!result.logFolder.startsWith(r.dir));
  assert.deepEqual(fs.readdirSync(result.logFolder).sort(), ['events.jsonl', 'last-message.txt', 'stderr.txt']);
  assert.deepEqual(fake.argv(1), ['exec', '--cd', r.dir, '--sandbox', 'workspace-write', '--model', 'm', '--effort', 'high',
    '--json', '--output-last-message', path.join(result.logFolder, 'last-message.txt'),
    `$superpowers:external-review review spec ${SPEC} ${r.head()} skill=${ownSkill}`]);
  assert.equal(liveLock(r.dir), null);
  assert.deepEqual(codes(askSpec(r)), []);
  assert.equal(askSpec(r).turn, 'author');
});

test('clean with the verdict in bold, and without model and effort', async () => {
  const r = autoProject();
  const line = LINE(1, 'spec', '**approved**', [0, 0, 0, 0]);
  const fake = fakeCodex({ review: {}, lastMessage: `Finished.\n\n${line}\n` });
  assertClean(await run(r, fake));
  assert.equal(fake.argv(1).includes('--model'), false);
  assert.equal(fake.argv(1).includes('--effort'), false);
});

test('the reviewer\'s settings are passed as they stand, also empty ones', async () => {
  const r = autoProject({ config: { reviewer: { codex: { model: '', effort: '' }, claude: { model: 'opus' } } } });
  const fake = fakeCodex({ review: {} });
  assertClean(await run(r, fake));
  const args = fake.argv(1);
  assert.deepEqual(args.slice(args.indexOf('--model'), args.indexOf('--json')), ['--model', '', '--effort', '']);
  assert.equal(args.includes('opus'), false);
});

test('two rounds through the harness', async () => {
  const r = autoProject();
  const fake = fakeCodex({ review: { verdict: 'changes-required', findings: [P2] } }, { review: {} });
  const first = await run(r, fake);
  assertClean(first);
  assert.equal(first.round, 1);
  answer(r, specReviewPath(1), [{ finding: 1, decision: 'fixed' }]);
  const answered = readReview(r);

  const second = await run(r, fake);
  assertClean(second);
  assert.deepEqual([second.round, second.reviewFile], [2, specReviewPath(2)]);
  assert.ok(fake.argv(2).at(-1).includes(` ${r.head()} skill=`));
  assert.equal(readReview(r), answered);
  assert.equal(askSpec(r).review.verdict, 'approved');
});

test('the implementation command names base..head in short form', async () => {
  const r = autoProject({ config: { mode: { spec: 'off', plan: 'off', implementation: 'auto' } }, plans: [PLAN] });
  const [base, fullBase] = [r.head(), fullHead(r)];
  r.write('code.js', '1;\n');
  const head = r.commit('code');
  const fake = fakeCodex({ review: {} });
  const result = await run(r, fake,
    { phase: 'implementation', document: PLAN, commit: undefined, base: fullBase, head: fullHead(r) });
  assertClean(result);
  assert.equal(fake.argv(1).at(-1),
    `$superpowers:external-review review implementation ${PLAN} ${base}..${head} skill=${ownSkill}`);
});

test('a good review that brings cap-reached or upheld is clean and stays', async () => {
  const capped = autoProject({ config: { maxCycles: { spec: 1 } } });
  assertClean(await run(capped, fakeCodex({ review: { verdict: 'changes-required', findings: [P2] } })));
  assert.ok(fs.existsSync(inProject(capped, specReviewPath(1))));
  assert.deepEqual(codes(askSpec(capped)), ['cap-reached']);

  const r = autoProject();
  const refuses = { verdict: 'changes-required', findings: [P2] };
  const fake = fakeCodex({ review: refuses }, { review: { ...refuses, upheld: ['1.1'] } });
  assertClean(await run(r, fake));
  answer(r, specReviewPath(1), [{ finding: 1, decision: 'rejected' }]);
  assertClean(await run(r, fake));
  assert.ok(fs.existsSync(inProject(r, specReviewPath(2))));
  assert.deepEqual(codes(askSpec(r)), ['upheld']);
});

test('paths with a space and a non-ASCII character', async () => {
  const document = 'docs/superpowers/specs/2026-12-22 grüße-design.md';
  const r = autoProject();
  r.write(document, '# Grüße\n');
  r.commit('another spec');
  const fake = fakeCodex({ review: {} });
  const result = await run(r, fake, { document });
  assertClean(result);
  assert.equal(result.reviewFile, 'docs/superpowers/specs/2026-12-22 grüße-design.review-1.md');
  assert.ok(fake.argv(1).at(-1).includes(` review spec ${document} ${r.head()} `));
});

test('called from a subfolder', async () => {
  const r = autoProject();
  const fake = fakeCodex({ review: {} });
  assertClean(await run({ ...r, dir: inProject(r, 'docs') }, fake));
  assert.deepEqual(fake.argv(1).slice(0, 3), ['exec', '--cd', r.dir]);

  const other = autoProject();
  const second = fakeCodex({ review: {} });
  const { status, stdout, stderr } = command(second, specArguments(other), { cwd: inProject(other, 'docs') });
  assert.equal(status, 0, stderr);
  assertClean(JSON.parse(stdout));
  assert.deepEqual(second.argv(1).slice(0, 3), ['exec', '--cd', other.dir]);
});

// --- Runs that are not clean ---

const GOOD = LINE(1, 'spec', 'approved', [0, 0, 0, 0]);

test('a run that misses a condition is not clean', async () => {
  const cases = {
    'an exit code': { review: {}, exit: 7 },
    'a signal': { review: {}, signal: 'SIGKILL' },
    'no last message': { review: {}, lastMessage: null },
    'no closing line': { review: {}, lastMessage: 'Done.' },
    'the closing line twice': { review: {}, lastMessage: '{line}\n{line}' },
    'another round': { review: {}, lastMessage: GOOD.replace('Review 1', 'Review 2') },
    'another phase': { review: {}, lastMessage: GOOD.replace('spec', 'plan') },
    'another verdict': { review: {}, lastMessage: GOOD.replace('approved', 'changes-required') },
    'other counts': { review: {}, lastMessage: GOOD.replace('P3: 0', 'P3: 1') },
    'no review': { review: false, lastMessage: GOOD },
    'an invalid review': { review: { findings: [P2] } },
    'a response in the review': { review: { response: true } },
  };
  for (const [name, behavior] of Object.entries(cases)) {
    const r = autoProject();
    const fake = fakeCodex(behavior);
    const result = await run(r, fake);
    assert.deepEqual([result.outcome, result.clean], ['ended', false], name);
    assert.deepEqual(result.changed, UNCHANGED, name);
    assert.equal(fake.calls(), 1, name);
    assert.equal(liveLock(r.dir), null, name);
  }
});

test('a review that git status does not list is not clean', async () => {
  const r = autoProject();
  fs.appendFileSync(inProject(r, '.git/info/exclude'), '*.review-*.md\n');
  const result = await run(r, fakeCodex({ review: {} }));
  assert.deepEqual([result.outcome, result.clean], ['ended', false]);
  assert.deepEqual(result.changed, UNCHANGED);
});

test('a link at the review path that leads to a valid review is not clean', async () => {
  const r = autoProject();
  const target = path.join(outsideFolder(), 'review.md');
  const text = reviewText({ phase: 'spec', round: 1, commit: r.head(), verdict: 'approved' });
  const link = specReviewPath(1);
  const result = await run(r, fakeCodex({ review: { path: path.relative(r.dir, target), text }, link: { path: link, target } }));
  assert.equal(result.lastMessage.split('\n')[0], GOOD);
  assert.deepEqual([result.outcome, result.exit.code, result.clean], ['ended', 0, false]);
  assert.deepEqual(result.changed, UNCHANGED);
  assert.equal(fs.readlinkSync(inProject(r, link)), target);
  assert.equal(askSpec(r).review.valid, true);
});

test('a run that changes the project is not clean, and changed lists what it did', async () => {
  const review = specReviewPath(1);
  const added = (line) => ({ line, change: 'added' });
  const cases = [
    [{ edit: { path: 'README.md', text: 'edited\n' } }, () => ({ status: [added(' M README.md')] })],
    [{ git: [['mv', 'README.md', 'LIES MICH.md']] }, () => ({ status: [added('R  LIES MICH.md <- README.md')] })],
    [{ remove: 'scratch.txt' }, () => ({ status: [{ line: '?? scratch.txt', change: 'removed' }] })],
    [{ stage: [review] }, () => ({ status: [added(`A  ${review}`)], review: { path: review, index: true, commit: null } })],
    [{ commit: [review] }, (from, to) => ({ head: { from, to }, review: { path: review, index: true, commit: to } })],
    [{ git: [['checkout', '-q', '-b', 'other']] }, () => ({ branch: { from: 'refs/heads/main', to: 'refs/heads/other' } })],
    [{ git: [['checkout', '-q', '--detach']] }, () => ({ branch: { from: 'refs/heads/main', to: null } })],
  ];
  for (const [behavior, expected] of cases) {
    const r = autoProject();
    r.write('scratch.txt', 'was there before\n');
    const from = fullHead(r);
    const result = await run(r, fakeCodex({ review: {}, ...behavior }));
    const name = JSON.stringify(behavior);
    assert.deepEqual([result.outcome, result.clean], ['ended', false], name);
    assert.deepEqual(result.changed, { ...UNCHANGED, ...expected(from, fullHead(r)) }, name);
  }
});

// --- Not started ---

test('not started: no round is due', async () => {
  for (const config of [{ mode: 'manual' }, { mode: 'off' }, { mode: 'auto', enabled: false }]) {
    const r = autoProject({ config });
    const fake = fakeCodex({ review: {} });
    const result = await run(r, fake);
    assertNotStarted(r, fake, result, 'no-round-due');
    assert.equal(result.state.phase, config.mode === 'manual' ? 'spec' : null);
    assert.equal('headMoved' in result || 'reviewPath' in result, false);
    assert.equal(liveLock(r.dir), null);
  }
});

test('not started: an invalid config, another phase, a problem', async () => {
  const cases = [
    [autoProject({ config: { mode: 'sometimes' } }), {}, ['config-invalid']],
    [autoProject({ plans: [PLAN] }), { phase: 'plan', document: PLAN }, []],
    [autoProject(), { commit: '0123456' }, ['inputs-missing']],
  ];
  for (const [r, extra, problems] of cases) {
    const fake = fakeCodex({ review: {} });
    const result = await run(r, fake, extra);
    assertNotStarted(r, fake, result, 'no-round-due');
    assert.deepEqual(codes(result.state), problems);
    assert.equal(liveLock(r.dir), null);
  }
});

test('not started: the requested commit is not HEAD', async () => {
  const r = autoProject();
  const [old, requested] = [r.head(), fullHead(r)];
  r.write(CONFIG, JSON.stringify({ mode: 'auto', maxCycles: { spec: 9 } }));
  r.commit('config');
  const fake = fakeCodex({ review: {} });
  const result = await run(r, fake, { commit: old });
  assertNotStarted(r, fake, result, 'no-round-due');
  assert.deepEqual(result.headMoved, { requested, head: fullHead(r) });
  assert.equal('reviewPath' in result, false);
});

test('not started: the head moved and a valid review of the new head waits', async () => {
  const r = autoProject();
  const [old, requested] = [r.head(), fullHead(r)];
  r.write(CONFIG, JSON.stringify({ mode: 'auto', maxCycles: { spec: 9 } }));
  r.commit('config');
  writeGoodReview(r);
  const text = readReview(r);
  const fake = fakeCodex({ review: {} });
  const result = await run(r, fake, { commit: old });
  assertNotStarted(r, fake, result, 'no-round-due');
  assert.deepEqual(result.headMoved, { requested, head: fullHead(r) });
  assert.equal(readReview(r), text);
  assert.deepEqual([result.state.review.valid, result.state.review.replaceable], [false, true]);
  const now = askSpec(r, { commit: undefined });
  assert.deepEqual([now.review.valid, now.turn], [true, 'author']);
});

test('not started: the review path is not free, and the result says where', async () => {
  const file = specReviewPath(1);
  const addedIn = (r) => `commit ${fullHead(r)}`;
  const removeIn = (r) => {
    r.git('rm', '-q', '--', file);
    r.commit('without the review');
  };
  // The review is added in the merge commit itself, and deleted by the next commit.
  const addedInMerge = (r) => {
    r.git('checkout', '-q', '-b', 'other');
    r.write('other.txt', 'other\n');
    r.commit('other');
    r.git('checkout', '-q', 'main');
    r.git('merge', '-q', '--no-ff', '--no-commit', 'other');
    writeGoodReview(r);
    r.commit('merge');
    const found = addedIn(r);
    assert.equal(r.git('rev-list', '--no-walk', '--count', '--merges', 'HEAD'), '1');
    removeIn(r);
    return [found];
  };
  const cases = {
    'a) untracked': (r) => {
      writeGoodReview(r);
      return ['working tree'];
    },
    'b) staged and removed from the working tree': (r) => {
      writeGoodReview(r);
      r.git('add', '--', file);
      fs.rmSync(inProject(r, file));
      return ['index'];
    },
    'c) committed and deleted by a later commit': (r) => {
      writeGoodReview(r);
      r.commit('review');
      const found = addedIn(r);
      removeIn(r);
      return [found];
    },
    'd) staged and present': (r) => {
      writeGoodReview(r);
      r.git('add', '--', file);
      return ['working tree', 'index'];
    },
    'e) added and deleted on a side branch that was merged': (r) => {
      r.git('checkout', '-q', '-b', 'other');
      writeGoodReview(r);
      r.commit('review');
      const found = addedIn(r);
      removeIn(r);
      r.git('checkout', '-q', 'main');
      r.write('unrelated.txt', 'unrelated\n');
      r.commit('unrelated');
      r.git('merge', '-q', '--no-ff', '-m', 'merge', 'other');
      const state = askSpec(r);
      assert.deepEqual([state.turn, state.round, codes(state)], ['reviewer', 1, []]);
      return [found];
    },
    'f) a folder with a file in it': (r) => {
      r.write(`${file}/inside.txt`, 'inside\n');
      return ['working tree'];
    },
    'g) added in a merge commit': addedInMerge,
    'h) the same with log.diffMerges off': (r) => {
      r.git('config', 'log.diffMerges', 'off');
      return addedInMerge(r);
    },
    'i) added in the root commit, with log.showRoot false': (r) => {
      r.git('config', 'log.showRoot', 'false');
      r.git('checkout', '-q', '--orphan', 'fresh');
      r.write(file, 'a review\n');
      r.commit('root');
      assert.equal(r.git('rev-list', '--count', 'HEAD'), '1');
      const found = addedIn(r);
      removeIn(r);
      return [found];
    },
  };
  for (const [name, prepare] of Object.entries(cases)) {
    const r = autoProject();
    const found = prepare(r);
    const status = r.git('status', '--porcelain', '--untracked-files=all');
    const fake = fakeCodex({ review: {} });
    const result = await run(r, fake);
    assertNotStarted(r, fake, result, 'no-round-due');
    assert.deepEqual(result.reviewPath, { path: file, found }, name);
    assert.equal('headMoved' in result, false, name);
    assert.equal(liveLock(r.dir), null, name);
    // What was in the way is still there.
    assert.equal(r.git('status', '--porcelain', '--untracked-files=all'), status, name);
  }
});

test('not started: a run is in progress, also when a valid review is already there', async (t) => {
  const r = autoProject();
  const other = spawn(process.execPath, ['-e', 'process.stdin.resume()'], { stdio: ['pipe', 'ignore', 'ignore'] });
  t.after(() => other.kill('SIGKILL'));
  const lock = lockFile(r.dir);
  const held = JSON.stringify({ pid: other.pid, started: '2026-12-26T10:00:00.000Z' });
  fs.writeFileSync(lock, held);
  writeGoodReview(r);
  const fake = fakeCodex({ review: {} });
  const result = await run(r, fake);
  assertNotStarted(r, fake, result, 'run-in-progress');
  assert.deepEqual(codes(result.state), ['run-in-progress']);
  assert.ok(fs.existsSync(inProject(r, specReviewPath(1))));
  assert.equal(fs.readFileSync(lock, 'utf8'), held);
});

test('not started: a lock that is a link leading nowhere is named, and stays', async () => {
  const r = autoProject();
  const lock = lockFile(r.dir);
  fs.symlinkSync('nowhere', lock);
  const problems = [{
    code: 'run-in-progress', message: `the lock ${lock} cannot be read; if no reviewer is running, remove it`,
  }];
  assert.deepEqual(askSpec(r).problems, problems);
  const fake = fakeCodex({ review: {} });
  const result = await run(r, fake);
  assertNotStarted(r, fake, result, 'run-in-progress');
  assert.deepEqual(result.state.problems, problems);
  assert.equal(fs.readlinkSync(lock), 'nowhere');
});

test('a call that gets the lock just after a clean review was left starts nothing and moves nothing', async () => {
  const r = autoProject();
  assertClean(await run(r, fakeCodex({ review: {} })));
  const text = readReview(r);
  const fake = fakeCodex({ review: {} });
  const result = await run(r, fake);
  assertNotStarted(r, fake, result, 'no-round-due');
  assert.equal(result.state.review.valid, true);
  assert.equal(readReview(r), text);
  assert.equal(liveLock(r.dir), null);
});

// The next look of the author would report the claim, and hide the review of such a run.
test('not started: a claim that a crash has left', async () => {
  const r = autoProject();
  const claim = claimFile(r.dir);
  fs.writeFileSync(claim, '');
  const old = new Date(Date.now() - 11000);
  fs.utimesSync(claim, old, old);
  const fake = fakeCodex({ review: {} });
  const result = await run(r, fake);
  assertNotStarted(r, fake, result, 'no-round-due');
  assert.deepEqual(codes(result.state), ['run-in-progress']);
  assert.ok(result.state.problems[0].message.includes(claim));
  assert.ok(fs.existsSync(claim));
  assert.equal(fs.existsSync(lockFile(r.dir)), false);
});

// --- Start failed ---

test('start-failed: the temporary folder lies inside the project', async () => {
  const r = autoProject();
  const inside = inProject(r, 'tmp');
  fs.mkdirSync(inside); // empty, so git status does not show it
  const link = path.join(outsideFolder(), 'link');
  fs.symlinkSync(inside, link);
  for (const tmpdir of [inside, link, r.dir]) {
    const fake = fakeCodex({ review: {} });
    const result = await run(r, fake, {}, { tmpdir });
    const folder = tmpdir === r.dir ? r.dir : inside;
    assertStartFailed(r, fake, result);
    assert.equal(result.error,
      `the temporary folder ${folder} lies inside the project; set TMPDIR to a folder outside it`);
    assert.deepEqual(fs.readdirSync(inside), []);
  }
});

test('start-failed: the log root is the folder that was checked', async () => {
  // a) The system follows the link and goes up from its target; a path that is only
  //    normalized would lead into the project.
  const r = autoProject();
  const outside = outsideFolder();
  fs.mkdirSync(path.join(outside, 'child'));
  fs.symlinkSync(path.join(outside, 'child'), inProject(r, 'link'));
  r.commit('a link');
  const result = await run(r, fakeCodex({ review: {} }), {}, { tmpdir: `${r.dir}/link/..` });
  assertClean(result);
  assert.equal(path.dirname(result.logFolder), outside);
  assert.equal(r.git('status', '--porcelain', '--untracked-files=all'), `?? ${specReviewPath(1)}`);

  // b) A relative one is meant from the folder the harness is started in.
  const other = autoProject();
  const start = outsideFolder();
  fs.mkdirSync(path.join(start, 'logs'));
  const { status, stdout, stderr } = command(fakeCodex({ review: {} }), [...specArguments(other), '-C', other.dir],
    { cwd: start, env: { TMPDIR: 'logs' } });
  assert.equal(status, 0, stderr);
  assertClean(JSON.parse(stdout));
  assert.equal(path.dirname(JSON.parse(stdout).logFolder), path.join(start, 'logs'));
});

test('start-failed instead of exit 2 for failures between the lock and the reviewer', () => {
  const missing = path.join(outsideFolder(), 'missing');
  const cases = [
    [{}, { TMPDIR: missing }, missing],
    [{ reviewer: { codex: { model: 'a\u0000b' } } }, {}, 'null bytes'],
  ];
  for (const [config, env, part] of cases) {
    const r = autoProject({ config });
    const fake = fakeCodex({ review: {} });
    const { status, stdout, stderr } = command(fake, [...specArguments(r), '-C', r.dir], { env });
    assert.deepEqual([status, stderr], [0, '']);
    assertStartFailed(r, fake, JSON.parse(stdout), part);
  }
});

test('start-failed: a reviewer that gets no process id', async () => {
  const r = autoProject();
  const fake = fakeCodex({ review: {} });
  const result = await run(r, { env: { ...fake.env, PATH: outsideFolder() } });
  assertStartFailed(r, fake, result, 'codex', 'ENOENT');
});

// --- The command line ---

test('a call without the author\'s CLI is a wrong call', async () => {
  const r = autoProject();
  const fake = fakeCodex({ review: {} });
  await assert.rejects(run(r, fake, { cli: undefined }), /CLI/);
  assertWrongCall(command(fake, [...specArguments(r).slice(2), '-C', r.dir]), 'CLI');
  assert.equal(fake.calls(), 0);
  assert.equal(liveLock(r.dir), null);
});

test('a Git folder that cannot be written: exit 2, the system\'s error, and the sandbox as one possible cause', { skip: process.getuid() === 0 }, () => {
  const r = autoProject();
  const fake = fakeClaude({ review: {} });
  const gitFolder = path.join(r.dir, '.git');
  fs.chmodSync(gitFolder, 0o555);
  try {
    const { status, stdout, stderr } = command(fake, ['--cli', 'codex', '--phase', 'spec', '--document', SPEC, '--commit', r.head(), '-C', r.dir]);
    assert.equal(status, 2, stderr);
    assert.equal(stdout, '');
    const start = `run-reviewer.cjs: the lock could not be written: EACCES: permission denied, open '${path.join(gitFolder, 'external-review.lock.')}`;
    assert.ok(stderr.startsWith(start), stderr);
    assert.match(stderr.slice(start.length), /^[0-9a-f-]+'\. No reviewer was started\. One possible cause is a sandbox that protects the Git folder; if this command ran inside one, run it outside the sandbox\.\n$/);
  } finally {
    fs.chmodSync(gitFolder, 0o755);
  }
  assert.equal(fake.calls(), 0);
  assert.equal(r.git('status', '--porcelain'), '');
  assert.equal(liveLock(r.dir), null);
});

test('the command line: prints JSON and exits 0, exits 2 without a commit and for an unknown option', () => {
  const r = autoProject({ config: { maxCycles: { spec: 1 } }, plans: [PLAN] });
  const fake = fakeCodex({ review: { verdict: 'changes-required', findings: [P2] } }, { review: {} });
  const call = (...args) => command(fake, [...args, '-C', r.dir]);
  const withoutCommit = specArguments(r).slice(0, -2);
  assertWrongCall(call(...withoutCommit), 'commit');
  assertWrongCall(call(...withoutCommit, '--phase', 'implementation', '--document', PLAN), 'base');
  assertWrongCall(call(...specArguments(r), '--role', 'author'), '--role');
  assertWrongCall(call(...specArguments(r), '--extra-rounds', 'x'), '--extra-rounds');
  assertWrongCall(command(fake, [...specArguments(r), '-C', inProject(r, 'nowhere')]), 'is not a folder');
  assert.equal(fs.existsSync(lockFile(r.dir)), false);
  assert.equal(fake.calls(), 0);

  const { status, stdout, stderr } = call(...specArguments(r));
  assert.deepEqual([status, stderr], [0, '']);
  assertClean(JSON.parse(stdout));

  // The cap is reached, and one more round is granted.
  answer(r, specReviewPath(1), [{ finding: 1, decision: 'fixed' }]);
  assert.deepEqual(codes(JSON.parse(call(...specArguments(r)).stdout).state), ['cap-reached']);
  assertClean(JSON.parse(call(...specArguments(r), '--extra-rounds', '1').stdout));
});

test('the command line takes base and head', () => {
  const r = autoProject({ config: { mode: { spec: 'off', plan: 'off', implementation: 'auto' } }, plans: [PLAN] });
  const base = r.head();
  r.write('code.js', '1;\n');
  const head = r.commit('code');
  const { stdout, stderr } = command(fakeCodex({ review: {} }), ['--cli', 'claude', '--phase', 'implementation',
    '--document', PLAN, '--base', base, '--head', head, '-C', r.dir]);
  assert.equal(stderr, '');
  assertClean(JSON.parse(stdout));
  assert.equal(ask(r, 'implementation', PLAN, { base, head }).turn, 'author');
});

test('the harness refuses to run as a link', () => {
  const r = autoProject();
  const fake = fakeCodex({ review: {} });
  for (const linked of ['scripts/run-reviewer.cjs', 'scripts/lib/harness.cjs', 'scripts/lib']) {
    const [b, c] = [1, 2].map(() => {
      const copy = path.join(outsideFolder(), 'external-review');
      fs.cpSync(SKILL_DIR, copy, { recursive: true });
      return copy;
    });
    const [file, target] = [b, c].map((copy) => path.join(copy, linked));
    fs.rmSync(file, { recursive: true });
    fs.symlinkSync(target, file);
    const result = spawnSync(process.execPath,
      [path.join(b, 'scripts/run-reviewer.cjs'), ...specArguments(r), '-C', r.dir], { env: fake.env, encoding: 'utf8' });
    assertWrongCall(result,
      `run-reviewer.cjs: the skill folder cannot be used: ${file} is a link (${target}), and links below scripts/ are not supported\n`);
  }
  assert.equal(fake.calls(), 0);
  assert.equal(fs.existsSync(lockFile(r.dir)), false);
});

test('the harness of a copy names the fingerprint of the copy', () => {
  const r = autoProject();
  const copy = path.join(outsideFolder(), 'external-review');
  fs.cpSync(SKILL_DIR, copy, { recursive: true });
  fs.appendFileSync(path.join(copy, 'reviewer.md'), '\nOne more line.\n');
  const fake = fakeCodex({ review: {} });
  const env = { ...fake.env, FAKE_CODEX_STATE: path.join(copy, 'scripts/state.cjs') };
  const { status, stdout } = spawnSync(process.execPath,
    [path.join(copy, 'scripts/run-reviewer.cjs'), ...specArguments(r), '-C', r.dir], { env, encoding: 'utf8' });
  assert.equal(status, 0);
  assertClean(JSON.parse(stdout));
  assert.equal(fake.argv(1).at(-1).includes(ownSkill), false);
});

// --- Claude Code as the reviewer ---
// With Codex as the author's CLI the reviewer is claude.

test('claude: a clean run', async () => {
  const r = autoProject({ config: { reviewer: { claude: { model: 'm', effort: 'high' }, codex: { model: 'other' } } } });
  const fake = fakeClaude({ review: {}, stderr: 'a warning' });
  const result = await run(r, fake, { cli: 'codex' });
  assertClean(result);
  assert.deepEqual([result.phase, result.round, result.reviewFile], ['spec', 1, specReviewPath(1)]);
  assert.equal(result.lastMessage, `${LINE(1, 'spec', 'approved', [0, 0, 0, 0])}\nWritten to ${specReviewPath(1)}.`);
  assert.equal(result.errorOutput, 'a warning');
  assert.deepEqual(fs.readdirSync(result.logFolder).sort(), ['events.jsonl', 'stderr.txt']);
  assert.deepEqual(fake.argv(1), claudeArgs(`/superpowers:external-review review spec ${SPEC} ${r.head()} skill=${ownSkill}`,
    '--model', 'm', '--effort', 'high'));
  assert.equal(fake.cwd(1), r.dir);
  assert.equal(askSpec(r, { cli: 'codex' }).turn, 'author');
});

test('claude: called from a subfolder, a path with a space, and the closing line in a code fence', async () => {
  const document = 'docs/superpowers/specs/2026-12-22 grüße-design.md';
  const r = autoProject();
  r.write(document, '# Grüße\n');
  r.commit('another spec');
  const fake = fakeClaude({ review: {}, lastMessage: 'Done.\n\n```\n{line}\nWritten.\n```\n' });
  const { runReviewer } = require(path.join(SKILL_DIR, 'scripts/lib/harness.cjs'));
  const result = await runReviewer(path.join(r.dir, 'docs'),
    { cli: 'codex', phase: 'spec', document, commit: r.head() }, { skillDir: SKILL_DIR, env: fake.env });
  assertClean(result);
  assert.equal(fake.cwd(1), r.dir);
  assert.equal(fake.argv(1)[1], `/superpowers:external-review review spec ${document} ${r.head()} skill=${ownSkill}`);
});

test('claude: two rounds through the harness', async () => {
  const r = autoProject();
  const fake = fakeClaude({ review: { verdict: 'changes-required', findings: [P2] } }, { review: {} });
  const first = await run(r, fake, { cli: 'codex' });
  assertClean(first);
  assert.equal(first.round, 1);
  answer(r, specReviewPath(1), [{ finding: 1, decision: 'fixed' }]);
  const answered = readReview(r);

  const second = await run(r, fake, { cli: 'codex' });
  assertClean(second);
  assert.deepEqual([second.round, second.reviewFile], [2, specReviewPath(2)]);
  // The command is the argument after -p.
  assert.ok(fake.argv(2)[1].includes(` ${r.head()} skill=`));
  assert.equal(readReview(r), answered);
  assert.equal(askSpec(r, { cli: 'codex' }).review.verdict, 'approved');
});

// Git starts programs that its config names: a monitor whenever it reads the index, a hook
// when it rewrites the index, a filter when it has to read a file again. The harness may run
// outside a sandbox, and the config of a checkout can name a file of the project.

// Git runs a program from its config through a shell, so a path is quoted for one there.
const forShell = (text) => `'${text.replaceAll("'", "'\\''")}'`;

// A program for Git to start that leaves a line in a file outside the project. The file's
// path reaches the script in a variable, so that it may hold any character.
function tracer(lines = 'exit 1') {
  const folder = outsideFolder();
  const marker = path.join(folder, 'ran');
  const program = path.join(folder, 'program.sh');
  fs.writeFileSync(program, `#!/bin/sh\necho ran >> "$TRACE_MARKER"\n${lines}\n`, { mode: 0o755 });
  return {
    marker, program, command: forShell(program), env: { TRACE_MARKER: marker },
    ran: () => fs.existsSync(marker), reset: () => fs.rmSync(marker, { force: true }),
  };
}

// Git has to start the program in the fixture as it stands, or a test that sees no start shows nothing.
function assertFixtureStarts(r, trace, env = {}) {
  trace.reset();
  spawnSync('git', ['status'], { cwd: r.dir, env: { ...process.env, ...trace.env, ...env } });
  assert.ok(trace.ran(), 'the fixture is wrong: Git did not start the program');
  trace.reset();
}

// A file whose time has changed makes Git read it again and rewrite the index. Git compares
// whole seconds, so every call gives a time of its own. The time lies ahead: such a file
// Git reads again on every look, also after the harness has looked.
let touches = 0;
function touch(r, file) {
  touches += 1;
  const time = new Date(Date.now() + 3_600_000 + touches * 10_000);
  fs.utimesSync(inProject(r, file), time, time);
}

const codexArgs = (r) => ['--cli', 'codex', '--phase', 'spec', '--document', SPEC, '--commit', r.head(), '-C', r.dir];

function withMonitor(r) {
  const trace = tracer();
  r.git('config', 'core.fsmonitor', trace.command);
  assertFixtureStarts(r, trace);
  return trace;
}

test('a monitor that the Git config of the checkout names is not started when no reviewer starts', () => {
  const r = autoProject();
  const fake = fakeCodex({ review: {} });
  const trace = withMonitor(r);
  const { status, stdout, stderr } = command(fake, codexArgs(r), { env: trace.env });
  assert.equal(trace.ran(), false, 'the harness started the monitor');
  assert.equal(status, 0, stderr);
  assert.equal(JSON.parse(stdout).outcome, 'start-failed');
});

test('a monitor that the Git config of the checkout names is not started in a clean run, also not by the reviewer', () => {
  const r = autoProject();
  const fake = fakeClaude({ review: {}, git: [['status']] });
  const trace = withMonitor(r);
  const { status, stdout, stderr } = command(fake, codexArgs(r), { env: trace.env });
  assert.equal(trace.ran(), false, 'the harness or the reviewer started the monitor');
  assert.equal(status, 0, stderr);
  assertClean(JSON.parse(stdout));
});

test('the reviewer starts no monitor either when it gets an environment of its own', async () => {
  const r = autoProject();
  const fake = fakeClaude({ review: {}, git: [['status']] });
  const trace = withMonitor(r);
  const result = await run(r, fake, { cli: 'codex' }, { env: { ...fake.env, ...trace.env } });
  assert.equal(trace.ran(), false, 'the harness or the reviewer started the monitor');
  assertClean(result);
});

// A Git command hands its -c options down to what it starts, and they come before every
// other setting of the environment.
test('a monitor that a calling Git command hands down is not started, by the harness or the reviewer', () => {
  const r = autoProject();
  const trace = tracer();
  const handedDown = { GIT_CONFIG_PARAMETERS: forShell(`core.fsmonitor=${trace.command}`) };
  assertFixtureStarts(r, trace, handedDown);
  for (const fake of [fakeCodex({ review: {} }), fakeClaude({ review: {}, git: [['status']] })]) {
    const { status, stderr } = command(fake, codexArgs(r), { env: { ...trace.env, ...handedDown } });
    assert.equal(status, 0, stderr);
    assert.equal(trace.ran(), false, 'the monitor was started');
  }
});

test('a hook in the folder that the Git config names is not started, by the harness or the reviewer', () => {
  const r = autoProject();
  const trace = tracer('exit 0');
  const hooks = path.join(outsideFolder(), 'hooks');
  fs.mkdirSync(hooks);
  fs.copyFileSync(trace.program, path.join(hooks, 'post-index-change'));
  fs.chmodSync(path.join(hooks, 'post-index-change'), 0o755);
  r.git('config', 'core.hooksPath', hooks);
  touch(r, 'README.md');
  assertFixtureStarts(r, trace);
  for (const fake of [fakeCodex({ review: {} }), fakeClaude({ review: {}, git: [['status']] })]) {
    touch(r, 'README.md');
    const { status, stderr } = command(fake, codexArgs(r), { env: trace.env });
    assert.equal(status, 0, stderr);
    assert.equal(trace.ran(), false, 'the hook was started');
  }
});

// A filter cannot be switched off: without it, files that are stored through it count as
// changed. So nothing starts when the checkout's own config names one.
function withFilter(r, trace, ...where) {
  r.write('.gitattributes', '*.md filter=trace\n');
  r.commit('attributes');
  r.git('config', ...where, 'filter.trace.clean', trace.command);
}

test('with a filter program in the checkout\'s Git config nothing is started, and the filter is not run', () => {
  const r = autoProject();
  const trace = tracer('cat');
  withFilter(r, trace);
  touch(r, 'README.md');
  assertFixtureStarts(r, trace);
  touch(r, 'README.md');
  const fake = fakeClaude({ review: {} });
  const { status, stdout, stderr } = command(fake, codexArgs(r), { env: trace.env });
  assert.equal(status, 2, stdout);
  assert.equal(stdout, '');
  assert.match(stderr, /^run-reviewer\.cjs: the Git config of this checkout names a program for Git to run on files, filter\.trace\.clean\. /);
  assert.match(stderr, /Nothing was started\./);
  assert.equal(trace.ran(), false, 'the filter was run');
  assert.equal(fake.calls(), 0);
  assert.equal(liveLock(r.dir), null);
});

test('a filter program that a calling Git command hands down stops the start as well', () => {
  const r = autoProject();
  const fake = fakeClaude({ review: {} });
  const env = { GIT_CONFIG_PARAMETERS: "'filter.trace.process=/bin/cat'" };
  const { status, stderr } = command(fake, codexArgs(r), { env });
  assert.equal(status, 2);
  assert.match(stderr, /filter\.trace\.process/);
  assert.equal(fake.calls(), 0);
});

// Git looks into the working tree of a submodule with that submodule's own config, which
// the config of the checkout around it does not show.
function withSubmodule(r, inner, name = 'lib') {
  r.git('-c', 'protocol.file.allow=always', 'submodule', '--quiet', 'add', inner.dir, name);
  r.git('-c', 'protocol.file.allow=always', 'submodule', '--quiet', 'update', '--init', '--recursive');
  r.commit('submodule');
}

function repoWithFilteredFile() {
  const inner = makeRepo();
  inner.write('.gitattributes', '*.md filter=trace\n');
  inner.write('README.md', 'inner\n');
  inner.commit('inner');
  return inner;
}

const gitIn = (dir, ...args) => execFileSync('git', args, { cwd: dir, encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'] });

// The same without a reviewer on the PATH, and with one.
function assertRefused(r, trace, env, pattern) {
  for (const fake of [fakeCodex({ review: {} }), fakeClaude({ review: {} })]) {
    const { status, stdout, stderr } = command(fake, codexArgs(r), { env: { ...trace.env, ...env } });
    assert.equal(status, 2, stdout);
    assert.equal(stdout, '');
    assert.match(stderr, pattern);
    assert.match(stderr, /Nothing was started\./);
    assert.equal(trace.ran(), false, 'the filter was run');
    assert.equal(fake.calls(), 0);
    assert.equal(liveLock(r.dir), null);
  }
}

test('with a filter program in the Git config of a submodule nothing is started, and the filter is not run', () => {
  const r = autoProject();
  const trace = tracer('cat');
  withSubmodule(r, repoWithFilteredFile());
  assertClean(JSON.parse(command(fakeClaude({ review: {} }), codexArgs(r)).stdout));
  gitIn(inProject(r, 'lib'), 'config', 'filter.trace.clean', trace.command);
  touch(r, 'lib/README.md');
  assertFixtureStarts(r, trace);
  touch(r, 'lib/README.md');
  assertRefused(r, trace, {}, /^run-reviewer\.cjs: the Git config of this checkout names a program for Git to run on files, filter\.trace\.clean in the submodule lib\. /);
});

test('a filter program in a submodule of a submodule stops the start as well', () => {
  const r = autoProject();
  const trace = tracer('cat');
  const middle = makeRepo();
  withSubmodule(middle, repoWithFilteredFile(), 'deep');
  withSubmodule(r, middle);
  gitIn(inProject(r, 'lib/deep'), 'config', 'filter.trace.clean', trace.command);
  touch(r, 'lib/deep/README.md');
  assertFixtureStarts(r, trace);
  touch(r, 'lib/deep/README.md');
  assertRefused(r, trace, {}, /filter\.trace\.clean in the submodule lib\/deep\. /);
});

test('a submodule whose Git config cannot be read stops the start', () => {
  const r = autoProject();
  withSubmodule(r, repoWithFilteredFile());
  fs.writeFileSync(path.join(gitIn(inProject(r, 'lib'), 'rev-parse', '--absolute-git-dir').trim(), 'config'), '[filter "trace"\n');
  const fake = fakeClaude({ review: {} });
  const { status, stderr } = command(fake, codexArgs(r));
  assert.equal(status, 2);
  assert.match(stderr, /^run-reviewer\.cjs: the Git config of the submodule lib could not be read/);
  assert.match(stderr, /Nothing was started\./);
  assert.equal(fake.calls(), 0);
});

test('a change that the reviewer makes in a submodule is still found', () => {
  const r = autoProject();
  withSubmodule(r, repoWithFilteredFile());
  const edit = { path: 'lib/README.md', text: 'changed\n' };
  const result = JSON.parse(command(fakeClaude({ review: {}, edit }), codexArgs(r)).stdout);
  assert.deepEqual([result.outcome, result.clean], ['ended', false]);
  assert.deepEqual(result.reasons.map((reason) => reason.code), ['project-changed']);
});

// git config reads the file that GIT_CONFIG names and nothing else, and no other command of
// Git looks at that variable.
test('a filter program in the checkout\'s Git config is found also when GIT_CONFIG names another file', () => {
  const r = autoProject();
  const trace = tracer('cat');
  withFilter(r, trace);
  touch(r, 'README.md');
  assertFixtureStarts(r, trace);
  touch(r, 'README.md');
  const empty = path.join(outsideFolder(), 'empty');
  fs.writeFileSync(empty, '');
  assertRefused(r, trace, { GIT_CONFIG: empty }, /names a program for Git to run on files, filter\.trace\.clean\. /);
});

test('a filter in the person\'s own Git config, and one without a program, do not stop the start', () => {
  const r = autoProject();
  const trace = tracer('cat');
  const own = path.join(outsideFolder(), 'gitconfig');
  fs.writeFileSync(own, '');
  withFilter(r, trace, '--file', own);
  r.git('config', 'filter.empty.clean', '');
  const fake = fakeClaude({ review: {} });
  const { status, stdout, stderr } = command(fake, codexArgs(r), { env: { ...trace.env, GIT_CONFIG_GLOBAL: own } });
  assert.equal(status, 0, stderr);
  assertClean(JSON.parse(stdout));
});

test('the settings for Git stand after those that the environment hands down, and leave it as it is', () => {
  const { scriptGitEnv, reviewerGitEnv } = require(path.join(SKILL_DIR, 'scripts/lib/git.cjs'));
  const env = { A: '1' };
  assert.deepEqual(reviewerGitEnv(env), { A: '1', GIT_OPTIONAL_LOCKS: '0', GIT_CONFIG_PARAMETERS: "'core.fsmonitor=false'" });
  assert.deepEqual(scriptGitEnv(env),
    { A: '1', GIT_OPTIONAL_LOCKS: '0', GIT_CONFIG_PARAMETERS: `'core.fsmonitor=false' 'core.hooksPath=${os.devNull}'` });
  assert.deepEqual(env, { A: '1' });
  assert.equal('GIT_CONFIG' in scriptGitEnv({ GIT_CONFIG: '/x' }), false, 'git config would read that file alone');
  assert.equal(reviewerGitEnv({ GIT_CONFIG_PARAMETERS: "'core.fsmonitor=/x' 'a.b'='it'\\''s'" }).GIT_CONFIG_PARAMETERS,
    "'core.fsmonitor=/x' 'a.b'='it'\\''s' 'core.fsmonitor=false'");
});

test('a run leaves the environment of its own process as it was, after a clean run and after a failed start', async () => {
  const before = { ...process.env };
  const r = autoProject();
  assertClean(await run(r, fakeClaude({ review: {} }), { cli: 'codex' }));
  assert.deepEqual({ ...process.env }, before);
  const other = autoProject();
  assert.equal((await run(other, fakeCodex({ review: {} }), { cli: 'codex' })).outcome, 'start-failed');
  assert.deepEqual({ ...process.env }, before);
  const refused = autoProject();
  refused.git('config', 'filter.trace.clean', '/bin/cat');
  await assert.rejects(run(refused, fakeClaude({ review: {} }), { cli: 'codex' }), /filter\.trace\.clean/);
  assert.deepEqual({ ...process.env }, before);
});

test('claude: start-failed without claude on the PATH', async () => {
  const r = autoProject();
  const fake = fakeCodex({ review: {} });
  assertStartFailed(r, fake, await run(r, fake, { cli: 'codex' }), 'claude', 'ENOENT');
});
