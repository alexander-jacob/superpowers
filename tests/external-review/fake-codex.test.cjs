'use strict';
// The stand-in for the reviewer CLI, before the tests of the harness rely on it.

const test = require('node:test');
const assert = require('node:assert/strict');
const { spawn, spawnSync } = require('node:child_process');
const { once } = require('node:events');
const fs = require('node:fs');
const path = require('node:path');
const { ownSkill } = require('./helpers/repo.cjs');
const { SPEC, autoProject, askSpec, codes, specReviewPath, answer } = require('./helpers/auto-project.cjs');
const { fakeCodex, fakeClaude, claudeArgs, waitForFile } = require('./helpers/fake-codex.cjs');

const P2 = { severity: 'P2', title: 'wrong' };

const messageFile = (fake) => path.join(fake.dir, 'last-message.txt');
const argumentsFor = (r, fake, phase, document, commits) => ['exec', '--cd', r.dir,
  '--output-last-message', messageFile(fake),
  `$superpowers:external-review review ${phase} ${document} ${commits} skill=${ownSkill}`];

function callFake(r, fake, ...request) {
  const result = spawnSync('codex', argumentsFor(r, fake, ...request), { env: fake.env, encoding: 'utf8' });
  assert.equal(result.error, undefined);
  return result;
}

test('two calls deliver two rounds, each for the commit it is called with', () => {
  const r = autoProject();
  const fake = fakeCodex({ review: { verdict: 'changes-required', findings: [P2] } }, { review: {} });
  assert.equal(callFake(r, fake, 'spec', SPEC, r.head()).status, 0);
  assert.equal(askSpec(r).review.verdict, 'changes-required');
  assert.equal(fs.readFileSync(messageFile(fake), 'utf8'),
    `Review 1 of the spec: changes-required. P0: 0, P1: 0, P2: 1, P3: 0.\nWritten to ${specReviewPath(1)}.`);
  answer(r, specReviewPath(1), [{ finding: 1, decision: 'fixed' }]);
  const first = fs.readFileSync(path.join(r.dir, specReviewPath(1)), 'utf8');

  assert.equal(callFake(r, fake, 'spec', SPEC, r.head()).status, 0);
  const state = askSpec(r);
  assert.deepEqual([state.round, state.turn, state.review.valid, state.review.verdict], [2, 'author', true, 'approved']);
  assert.deepEqual(codes(state), []);
  assert.equal(fs.readFileSync(path.join(r.dir, specReviewPath(1)), 'utf8'), first);
  assert.equal(fake.calls(), 2);
  assert.ok(fake.argv(2).at(-1).includes(` ${r.head()} skill=`));

  const beyond = spawnSync('codex', [], { env: fake.env, encoding: 'utf8' });
  assert.deepEqual([beyond.status, beyond.stderr], [99, 'no behavior left\n']);
});

// As the harness calls claude: in the top folder, with the command after -p.
function callFakeClaude(r, fake, phase, document, commits) {
  const prompt = `/superpowers:external-review review ${phase} ${document} ${commits} skill=${ownSkill}`;
  const result = spawnSync('claude', claudeArgs(prompt), { env: fake.env, cwd: r.dir, encoding: 'utf8' });
  assert.equal(result.error, undefined);
  return result;
}

const eventsOf = ({ stdout }) => stdout.split('\n').filter(Boolean).map((line) => JSON.parse(line));
const INIT = { type: 'system', subtype: 'init' };
const success = (result) => ({ type: 'result', subtype: 'success', is_error: false, result });

test('fakeClaude: two calls deliver two rounds, and the last message is a result line', () => {
  const r = autoProject();
  const fake = fakeClaude({ review: { verdict: 'changes-required', findings: [P2] } }, { review: {} });
  const first = callFakeClaude(r, fake, 'spec', SPEC, r.head());
  assert.equal(first.status, 0, first.stderr);
  assert.equal(askSpec(r).review.verdict, 'changes-required');
  assert.deepEqual(eventsOf(first), [INIT,
    success(`Review 1 of the spec: changes-required. P0: 0, P1: 0, P2: 1, P3: 0.\nWritten to ${specReviewPath(1)}.`)]);
  assert.equal(first.stdout.split('\n').length, 3); // two lines, each with its newline
  assert.equal(fake.cwd(1), r.dir);
  assert.equal(fs.existsSync(messageFile(fake)), false);
  answer(r, specReviewPath(1), [{ finding: 1, decision: 'fixed' }]);

  const second = callFakeClaude(r, fake, 'spec', SPEC, r.head());
  assert.equal(second.status, 0, second.stderr);
  const state = askSpec(r);
  assert.deepEqual([state.round, state.turn, state.review.valid, state.review.verdict], [2, 'author', true, 'approved']);
  assert.equal(fake.calls(), 2);
  assert.ok(fake.argv(2)[1].includes(` ${r.head()} skill=`));

  const beyond = spawnSync('claude', [], { env: fake.env, encoding: 'utf8' });
  assert.deepEqual([beyond.status, beyond.stderr], [99, 'no behavior left\n']);
});

test('fakeClaude: the result lines a behavior names, and none at all', () => {
  const LINE = 'Review 1 of the spec: approved. P0: 0, P1: 0, P2: 0, P3: 0.';
  const several = autoProject();
  const fake = fakeClaude({ review: {}, results: [{ text: 'a' }, { isError: true }, { text: '{line}' }] });
  assert.deepEqual(eventsOf(callFakeClaude(several, fake, 'spec', SPEC, several.head())), [INIT,
    success('a'), { type: 'result', subtype: 'error_during_execution', is_error: true }, success(LINE)]);

  const none = autoProject();
  const silent = callFakeClaude(none, fakeClaude({ review: {}, lastMessage: null }), 'spec', SPEC, none.head());
  assert.deepEqual([silent.status, eventsOf(silent)], [0, [INIT]]);
  assert.ok(fs.existsSync(path.join(none.dir, specReviewPath(1))));

  const own = autoProject();
  const text = callFakeClaude(own, fakeClaude({ review: {}, lastMessage: '**{line}**', exit: 3 }), 'spec', SPEC, own.head());
  assert.deepEqual([text.status, eventsOf(text)], [3, [INIT, success(`**${LINE}**`)]]);
});

test('what a call leaves in the project, and how it ends', () => {
  const r = autoProject();
  const fake = fakeCodex(
    { edit: { path: 'README.md', text: 'edited\n' }, stage: ['README.md'], lastMessage: 'Done.', stderr: 'oops', exit: 7 },
    { review: { path: 'other.md', text: 'no review\n' }, signal: 'SIGTERM' },
    { review: { verdict: 'approved' }, commit: [specReviewPath(1)], git: [['checkout', '-q', '--detach']], lastMessage: '**{line}**' },
  );
  const first = callFake(r, fake, 'spec', SPEC, r.head());
  assert.deepEqual([first.status, first.stderr], [7, 'oops']);
  assert.equal(fs.readFileSync(messageFile(fake), 'utf8'), 'Done.');
  assert.equal(r.git('status', '--porcelain'), 'M  README.md');
  fs.rmSync(messageFile(fake));

  assert.equal(callFake(r, fake, 'spec', SPEC, r.head()).signal, 'SIGTERM');
  assert.equal(fs.readFileSync(path.join(r.dir, 'other.md'), 'utf8'), 'no review\n');
  assert.equal(fs.existsSync(messageFile(fake)), false);

  assert.equal(callFake(r, fake, 'spec', SPEC, r.head()).status, 0);
  assert.equal(r.git('log', '-1', '--format=%s', '--', specReviewPath(1)), 'by the reviewer');
  assert.equal(r.git('rev-parse', '--abbrev-ref', 'HEAD'), 'HEAD');
  assert.equal(fs.readFileSync(messageFile(fake), 'utf8'), '**Review 1 of the spec: approved. P0: 0, P1: 0, P2: 0, P3: 0.**');
});

test('a call waits until it is released, and killAll ends one that is not', { timeout: 30000 }, async (t) => {
  const r = autoProject();
  const release = path.join(r.dir, '.git/release');
  const fake = fakeCodex(
    { waitBefore: release, review: {} },
    { waitFor: path.join(r.dir, '.git/never'), child: { delayMs: 60000, detached: true } },
    { waitFor: path.join(r.dir, '.git/never'), maxMs: 50 },
  );
  t.after(fake.killAll);
  const start = () => spawn('codex', argumentsFor(r, fake, 'spec', SPEC, r.head()), { env: fake.env, detached: true, stdio: 'ignore' });
  const review = path.join(r.dir, specReviewPath(1));

  const released = start();
  const exits = once(released, 'exit');
  await waitForFile(path.join(fake.dir, 'ready-1'), 10000);
  assert.equal(fs.existsSync(review), false);
  fs.writeFileSync(release, '');
  assert.deepEqual(await exits, [0, null]);
  assert.ok(fs.existsSync(review));

  const waiting = start();
  const killed = once(waiting, 'exit');
  await waitForFile(path.join(fake.dir, 'child-2'), 10000);
  await fake.killAll();
  assert.deepEqual(await killed, [null, 'SIGKILL']);
  assert.deepEqual(fake.pids(), [released.pid, waiting.pid]);
  const child = Number(fs.readFileSync(path.join(fake.dir, 'child-2'), 'utf8'));
  assert.throws(() => process.kill(-child, 0), { code: 'ESRCH' });

  assert.equal(callFake(r, fake, 'spec', SPEC, r.head()).status, 98);
});

// In a session of its own: a signal to group 0 would end the process that sends it, and
// one to group -1 every process of the user, so the ids are only noted here.
test('killAll signals only groups that a process id names', () => {
  const code = `
    const fs = require('node:fs');
    const path = require('node:path');
    const { fakeCodex } = require(process.argv[1]);
    const fake = fakeCodex();
    ['', '0', '-1', '1', '1.5', 'x', '4242'].forEach((text, index) => {
      fs.writeFileSync(path.join(fake.dir, 'child-' + (index + 1)), text);
    });
    const signaled = [];
    process.kill = (pid) => {
      signaled.push(pid);
      throw Object.assign(new Error('gone'), { code: 'ESRCH' });
    };
    fake.killAll().then(() => console.log(JSON.stringify(signaled)));`;
  const { stdout, stderr } = spawnSync(process.execPath,
    ['-e', code, require.resolve('./helpers/fake-codex.cjs')], { encoding: 'utf8', detached: true });
  assert.equal(stderr, '');
  assert.deepEqual(JSON.parse(stdout), [-4242]);
});

test('a process id is never seen half written', () => {
  const r = autoProject();
  const fake = fakeCodex({ child: { delayMs: 0, detached: true } });
  // Notes every direct write to a pid file in the stand-in.
  const spy = path.join(fake.dir, 'spy.cjs');
  fs.writeFileSync(spy, `
    const fs = require('node:fs');
    const { writeFileSync } = fs;
    fs.writeFileSync = (file, ...rest) => {
      if (/(?:pid|child)-\\d+$/.test(String(file))) fs.appendFileSync(${JSON.stringify(path.join(fake.dir, 'direct'))}, file + '\\n');
      return writeFileSync(file, ...rest);
    };`);
  // In quotes, with a backslash as the escape, the path is one value also with a space in it.
  const env = { ...fake.env, NODE_OPTIONS: `--require ${JSON.stringify(spy)}` };
  assert.equal(callFake(r, { ...fake, env }, 'spec', SPEC, r.head()).status, 0);
  assert.equal(fake.pids().length, 1);
  assert.ok(fs.existsSync(path.join(fake.dir, 'child-1')));
  assert.equal(fs.existsSync(path.join(fake.dir, 'direct')), false);
});

test('waiting for a file that does not come ends with an error', async () => {
  const file = path.join(fakeCodex().dir, 'never');
  await assert.rejects(waitForFile(file, 50), { message: `${file} is not there after 50 ms` });
});
