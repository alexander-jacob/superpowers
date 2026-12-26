'use strict';
// The stand-in for the reviewer CLI, before the tests of the harness rely on it.

const test = require('node:test');
const assert = require('node:assert/strict');
const { spawn, spawnSync } = require('node:child_process');
const { once } = require('node:events');
const fs = require('node:fs');
const path = require('node:path');
const { setTimeout: sleep } = require('node:timers/promises');
const { ownSkill } = require('./helpers/repo.cjs');
const { SPEC, autoProject, askSpec, codes, specReviewPath, answer } = require('./helpers/auto-project.cjs');
const { fakeCodex } = require('./helpers/fake-codex.cjs');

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
  const appears = async (file) => {
    while (!fs.existsSync(file)) await sleep(20);
  };
  const review = path.join(r.dir, specReviewPath(1));

  const released = start();
  const exits = once(released, 'exit');
  await appears(path.join(fake.dir, 'ready-1'));
  assert.equal(fs.existsSync(review), false);
  fs.writeFileSync(release, '');
  assert.deepEqual(await exits, [0, null]);
  assert.ok(fs.existsSync(review));

  const waiting = start();
  const killed = once(waiting, 'exit');
  await appears(path.join(fake.dir, 'child-2'));
  await fake.killAll();
  assert.deepEqual(await killed, [null, 'SIGKILL']);
  assert.deepEqual(fake.pids(), [released.pid, waiting.pid]);
  const child = Number(fs.readFileSync(path.join(fake.dir, 'child-2'), 'utf8'));
  assert.throws(() => process.kill(-child, 0), { code: 'ESRCH' });

  assert.equal(callFake(r, fake, 'spec', SPEC, r.head()).status, 98);
});
