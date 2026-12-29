'use strict';
// Runs that the harness ends itself, and failures around a run that was started.
// Every test that leaves a stand-in waiting registers its cleanup before anything can fail.

const test = require('node:test');
const assert = require('node:assert/strict');
const { spawn, spawnSync } = require('node:child_process');
const { once } = require('node:events');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { reviewText, SKILL_DIR } = require('./helpers/repo.cjs');
const {
  SPEC, PLAN, CONFIG, autoProject, askSpec, askPlan, codes, specReviewPath, run,
} = require('./helpers/auto-project.cjs');
const { fakeCodex, waitForFile } = require('./helpers/fake-codex.cjs');
const { lockFile, liveLock } = require(path.join(SKILL_DIR, 'scripts/lib/lock.cjs'));

const RUN = path.join(SKILL_DIR, 'scripts/run-reviewer.cjs');
const REVIEW = specReviewPath(1);
const UNCHANGED = { status: [], head: null, branch: null, review: null };
const WARNING = 'a process outside the reviewer\'s process group may still be running and may still change files';

// No test waits longer than this, whatever goes wrong.
const LIMITED = { timeout: 45000 };
const TOGETHER = { ...LIMITED, concurrency: true };
const AS_ROOT = process.getuid?.() === 0 && 'root reads and writes whatever the mode is';

const NO_PIPES = process.platform === 'win32' && 'Windows has no named pipes in folders';
const inProject = (r, file) => path.join(r.dir, file);
const isThere = (file) => fs.lstatSync(file, { throwIfNoEntry: false }) !== undefined;
const goodReview = (r) => reviewText({ phase: 'spec', round: 1, commit: r.head(), verdict: 'approved' });
const reasonCodes = (result) => result.reasons.map((reason) => reason.code);
const messageOf = (result, code) => result.reasons.find((reason) => reason.code === code).message;
const outsideFolder = () => fs.realpathSync(fs.mkdtempSync(path.join(os.tmpdir(), 'outside-')));
const shell = (command) => ['-c', `alias.do=!${command}`, 'do'];

// A stand-in whose processes are ended after the test. One that startCommand() uses gets
// its cleanup there.
function standIn(t, ...behaviors) {
  const fake = fakeCodex(...behaviors);
  t.after(() => fake.killAll());
  return fake;
}

function copyOfSkill() {
  const copy = path.join(outsideFolder(), 'external-review');
  fs.cpSync(SKILL_DIR, copy, { recursive: true });
  return copy;
}

const specArguments = (r) => ['--cli', 'claude', '--phase', 'spec', '--document', SPEC, '--commit', r.head(), '-C', r.dir];

function command(r, fake, { script = RUN, env } = {}) {
  return spawnSync(process.execPath, [script, ...specArguments(r)],
    { env: { ...fake.env, ...env }, encoding: 'utf8', timeout: 30000, killSignal: 'SIGKILL' });
}

// The command line as a process beside the test. `ended` is a promise of how it ended.
// `preload` is code that runs in it before the script. `releases` are the files that the
// stand-in waits for. The cleanup is one hook, because a hook that throws keeps the later
// ones from running: the harness first, so that it starts nothing after the groups are
// ended, and `check` last.
function startCommand(t, r, fake, { preload, releases = [], check = () => {} } = {}) {
  const before = [];
  if (preload) {
    before.push('--require', path.join(outsideFolder(), 'preload.cjs'));
    fs.writeFileSync(before[1], preload);
  }
  const child = spawn(process.execPath, [...before, RUN, ...specArguments(r)],
    { env: fake.env, stdio: ['ignore', 'pipe', 'pipe'] });
  const output = { stdout: '', stderr: '' };
  const ended = once(child, 'close').then(([code, signal]) => ({ code, signal, ...output }));
  t.after(async () => {
    child.kill('SIGKILL');
    await ended;
    for (const release of releases) fs.writeFileSync(release, '');
    await fake.killAll();
    check();
  });
  for (const name of ['stdout', 'stderr']) {
    child[name].setEncoding('utf8').on('data', (text) => { output[name] += text; });
  }
  return { child, ended };
}

function resultOf({ code = null, status = code, stdout, stderr }) {
  assert.deepEqual([status, stderr], [0, '']);
  return JSON.parse(stdout);
}

function assertGroupIsGone(fake) {
  const pids = fake.pids();
  assert.equal(pids.length, 1);
  assert.ok(pids[0] > 1);
  assert.throws(() => process.kill(-pids[0], 0), { code: 'ESRCH' });
}

function assertCut(r, fake, result, outcome) {
  assert.deepEqual([result.outcome, result.clean], [outcome, false]);
  assert.equal(result.reasons[0].code, outcome);
  assert.equal(result.warning, WARNING);
  assert.equal(liveLock(r.dir), null);
  assertGroupIsGone(fake);
}

function assertMoved(r, result, text = goodReview(r)) {
  assert.equal(isThere(inProject(r, REVIEW)), false);
  assert.equal(result.moved, path.join(result.logFolder, path.basename(REVIEW)));
  assert.equal(fs.readFileSync(result.moved, 'utf8'), text);
}

function assertNotMoved(r, result) {
  assert.equal(result.moved, null);
  assert.ok(isThere(inProject(r, REVIEW)));
}

function assertRoundOneIsDue(r) {
  const state = askSpec(r);
  assert.deepEqual([state.turn, state.round, codes(state)], ['reviewer', 1, []]);
}

async function timed(action) {
  const start = performance.now();
  const result = await action();
  return { result, duration: performance.now() - start };
}

// --- The process group and the timeout ---

test('the harness waits for the reviewer\'s process group', LIMITED, async (t) => {
  const r = autoProject();
  const fake = standIn(t, { review: {}, child: { delayMs: 2000, edit: { path: 'README.md', text: 'edited\n' } } });
  const { result, duration } = await timed(() => run(r, fake));
  assert.deepEqual([result.outcome, result.clean], ['ended', false]);
  assert.deepEqual(reasonCodes(result), ['project-changed']);
  assert.deepEqual(result.changed, { ...UNCHANGED, status: [{ line: ' M README.md', change: 'added' }] });
  assert.equal('warning' in result || 'timeoutMinutes' in result, false);
  assert.ok(duration >= 2000, `${duration} ms`);
  assertGroupIsGone(fake);
});

test('timed-out: the group is ended, also a child that outlives the reviewer', TOGETHER, async (t) => {
  const kill = t.mock.method(process, 'kill');
  // The signals that the harness sent to the group of the stand-in.
  const sentTo = (fake) => kill.mock.calls.map((call) => call.arguments)
    .filter(([pid, signal]) => pid === -fake.pids()[0] && signal !== 0).map(([, signal]) => signal);

  const cases = {
    'a) a reviewer that does not end': async (t) => {
      const r = autoProject({ config: { timeoutMinutes: 7 } });
      const fake = standIn(t, { sleepMs: 60000 });
      const { result, duration } = await timed(() => run(r, fake, {}, { timeoutMs: 1000 }));
      assertCut(r, fake, result, 'timed-out');
      assert.equal(result.timeoutMinutes, 7);
      assert.ok(messageOf(result, 'timed-out').includes('7 min'));
      assert.equal(result.moved, null);
      assert.ok(duration >= 1000 && duration < 10000, `${duration} ms`);
    },
    'b) a child that outlives the reviewer': async (t) => {
      const r = autoProject();
      const fake = standIn(t, { review: {}, child: { delayMs: 60000 } });
      const result = await run(r, fake, {}, { timeoutMs: 3000 });
      assertCut(r, fake, result, 'timed-out');
      assert.deepEqual(result.exit, { code: 0, signal: null });
      assert.deepEqual(reasonCodes(result), ['timed-out']);
      assertMoved(r, result);
    },
    'c) a valid review is moved': async (t) => {
      const r = autoProject();
      const fake = standIn(t, { review: {}, sleepMs: 60000 });
      const result = await run(r, fake, {}, { timeoutMs: 3000 });
      assertCut(r, fake, result, 'timed-out');
      assert.deepEqual(result.changed, UNCHANGED);
      assertMoved(r, result);
      assertRoundOneIsDue(r);
    },
    'd) a reviewer that ignores SIGTERM': async (t) => {
      const r = autoProject();
      const fake = standIn(t, { ignoreSigterm: true, review: {}, sleepMs: 60000 });
      const { result, duration } = await timed(() => run(r, fake, {}, { timeoutMs: 3000 }));
      assertCut(r, fake, result, 'timed-out');
      assert.deepEqual(result.exit, { code: null, signal: 'SIGKILL' });
      assert.deepEqual(sentTo(fake), ['SIGTERM', 'SIGKILL']);
      assert.ok(duration >= 3000 + 5000, `${duration} ms`);
      assertMoved(r, result);
    },
    'e) a reviewer that ends at SIGTERM': async (t) => {
      const r = autoProject();
      const fake = standIn(t, { sleepMs: 60000 });
      const { result, duration } = await timed(() => run(r, fake, {}, { timeoutMs: 1000 }));
      assertCut(r, fake, result, 'timed-out');
      assert.deepEqual(result.exit, { code: null, signal: 'SIGTERM' });
      assert.deepEqual(sentTo(fake), ['SIGTERM']);
      assert.ok(duration < 1000 + 2000, `${duration} ms`);
    },
    // The harness looks at the group while the child lives, and again after pollMs. The
    // child ends in between, and so does the time: the signal finds no group, and the run
    // ended by itself.
    'the group is already gone when the time is up': async (t) => {
      const r = autoProject();
      const fake = standIn(t, { review: {}, child: { delayMs: 2000 } });
      const result = await run(r, fake, {}, { timeoutMs: 5000, pollMs: 7000 });
      assert.deepEqual(sentTo(fake), ['SIGTERM']);
      assert.deepEqual([result.outcome, result.clean, result.reasons], ['ended', true, []]);
    },
  };
  await Promise.all(Object.entries(cases).map(([name, check]) => t.test(name, LIMITED, check)));
});

test('a detached child is not waited for, and the result warns', LIMITED, async (t) => {
  const r = autoProject();
  const fake = standIn(t, { child: { detached: true, delayMs: 30000 }, sleepMs: 60000 });
  const { result, duration } = await timed(() => run(r, fake, {}, { timeoutMs: 3000 }));
  assertCut(r, fake, result, 'timed-out');
  assert.ok(duration < 10000, `${duration} ms`);
  const child = Number(fs.readFileSync(path.join(fake.dir, 'child-1'), 'utf8'));
  assert.ok(child > 1);
  assert.equal(process.kill(child, 0), true);
});

test('a timeout that is longer than a timer can be is not up at once', LIMITED, async (t) => {
  const r = autoProject({ config: { timeoutMinutes: 100000 } });
  const result = await run(r, standIn(t, { review: {} }));
  assert.deepEqual([result.outcome, result.clean], ['ended', true]);
});

// Runs the harness with a timeout of 100,000 minutes, where every wait of more than a day is
// up at once, except the one with the number `lasting`: at its start the file `release` is written.
// Returns the result and those waits in ms.
async function runWithShortDays(t, behavior, { release, lasting }) {
  const r = autoProject({ config: { timeoutMinutes: 100000 } });
  const waits = path.join(outsideFolder(), 'waits');
  const { ended } = startCommand(t, r, fakeCodex(behavior), { releases: [release], preload: `
    const fs = require('node:fs');
    const timers = require('node:timers/promises');
    const { setTimeout: sleep } = timers;
    let count = 0;
    timers.setTimeout = (ms, ...rest) => {
      if (ms <= 24 * 60 * 60000) return sleep(ms, ...rest);
      fs.appendFileSync(${JSON.stringify(waits)}, ms + ' ');
      count += 1;
      if (count !== ${lasting}) return sleep(0, ...rest);
      fs.writeFileSync(${JSON.stringify(release)}, '');
      return sleep(ms, ...rest);
    };
  ` });
  const result = resultOf(await ended);
  return { result, waits: fs.readFileSync(waits, 'utf8').trim().split(' ').map(Number) };
}

const LONGEST_TIMER_MS = 2147483647;

test('a timeout that is longer than a timer can be: the reviewer goes on after the first timer', LIMITED, async (t) => {
  const release = path.join(outsideFolder(), 'release');
  const { result, waits } = await runWithShortDays(t, { review: {}, waitFor: release, maxMs: 30000 },
    { release, lasting: 2 });
  assert.deepEqual([result.outcome, result.clean, result.reasons], ['ended', true, []]);
  assert.deepEqual(waits, [LONGEST_TIMER_MS, LONGEST_TIMER_MS]);
});

test('a timeout that is longer than a timer can be ends the reviewer when all of it is up', LIMITED, async (t) => {
  const release = path.join(outsideFolder(), 'release');
  const { result, waits } = await runWithShortDays(t, { waitFor: release, maxMs: 30000 }, { release, lasting: 0 });
  assert.deepEqual([result.outcome, result.clean, result.timeoutMinutes], ['timed-out', false, 100000]);
  assert.deepEqual(waits, [LONGEST_TIMER_MS, LONGEST_TIMER_MS, 100000 * 60000 - 2 * LONGEST_TIMER_MS]);
});

// The timers of the harness run 15 times as fast here, and its signals to the group do not
// arrive, so the reviewer goes on and the process of the harness has to end all the same.
test('the timeout of the config, and a group that SIGKILL does not end', LIMITED, async (t) => {
  const r = autoProject({ config: { timeoutMinutes: 1 } });
  const fake = fakeCodex({ review: {}, sleepMs: 60000 });
  const { ended } = startCommand(t, r, fake, { preload: `
    const timers = require('node:timers/promises');
    const { setTimeout: sleep } = timers;
    timers.setTimeout = (ms, ...rest) => sleep(ms / 15, ...rest);
    const { kill } = process;
    process.kill = (pid, signal) => (pid < 0 && signal !== 0 ? true : kill.call(process, pid, signal));
  ` });
  const { result, duration } = await timed(async () => resultOf(await ended));
  assert.deepEqual([result.outcome, result.clean, result.timeoutMinutes], ['timed-out', false, 1]);
  assert.deepEqual(reasonCodes(result), ['timed-out', 'group-not-ended', 'no-last-message']);
  assert.ok(messageOf(result, 'group-not-ended').includes(String(fake.pids()[0])));
  assert.deepEqual(result.exit, { code: null, signal: null });
  assert.equal(result.warning, WARNING);
  assert.ok(duration >= (60000 + 5000 + 10000) / 15, `${duration} ms`);
  assert.equal(process.kill(-fake.pids()[0], 0), true);
  assertMoved(r, result);
  assert.equal(liveLock(r.dir), null);
});

// --- Signals to the harness ---

test('harness-ended: SIGTERM, SIGINT and SIGHUP end the group and still give a result', TOGETHER, async (t) => {
  await Promise.all(['SIGTERM', 'SIGINT', 'SIGHUP'].map((signal) => t.test(signal, LIMITED, async (t) => {
    const r = autoProject();
    const release = path.join(outsideFolder(), 'release');
    const fake = fakeCodex({ review: {}, waitFor: release, maxMs: 30000 });
    const { child, ended } = startCommand(t, r, fake,
      { releases: [release], check: () => assertGroupIsGone(fake) });
    await waitForFile(inProject(r, REVIEW), 15000);
    child.kill(signal);
    const result = resultOf(await ended);
    assertCut(r, fake, result, 'harness-ended');
    assert.ok(messageOf(result, 'harness-ended').includes(signal));
    assert.equal('timeoutMinutes' in result, false);
    assert.equal(fs.existsSync(lockFile(r.dir)), false);
    assertMoved(r, result);
  })));
});

test('a signal while the run is judged does not cost the result', LIMITED, async (t) => {
  const r = autoProject();
  const fake = fakeCodex({ review: {} });
  // The harness calls this form of git status before the run and after it.
  const { ended } = startCommand(t, r, fake, { preload: `
    const processes = require('node:child_process');
    const { execFileSync } = processes;
    let calls = 0;
    processes.execFileSync = (file, args, options) => {
      if (args[0] === 'status' && args.includes('--untracked-files=all') && options.encoding === 'buffer') {
        calls += 1;
        if (calls === 2) {
          process.kill(process.pid, 'SIGTERM');
          process.stderr.write('signalled');
        }
      }
      return execFileSync(file, args, options);
    };
  ` });
  const { stderr, ...rest } = await ended;
  assert.equal(stderr, 'signalled');
  const result = resultOf({ ...rest, stderr: '' });
  assert.deepEqual([result.outcome, result.clean], ['ended', true]);
  assert.equal(fs.existsSync(lockFile(r.dir)), false);
});

test('the handlers for the signals are removed after a run, also after one that did not start', LIMITED, async (t) => {
  const r = autoProject();
  const count = () => ['SIGTERM', 'SIGINT', 'SIGHUP'].map((signal) => process.listenerCount(signal));
  const before = count();
  await run(r, standIn(t, {}), {}, { platform: 'win32' });
  assert.deepEqual(count(), before);
  await run(r, standIn(t, { review: {} }));
  assert.deepEqual(count(), before);
});

// --- A second session ---

test('while the reviewer runs, a second author session sees run-in-progress and not the review', LIMITED, async (t) => {
  const r = autoProject({ plans: [PLAN] });
  const releases = ['release-1', 'release-2'].map((name) => path.join(outsideFolder(), name));
  const fake = fakeCodex({ waitBefore: releases[0], review: {}, waitFor: releases[1], maxMs: 30000, exit: 7 });
  const { child, ended } = startCommand(t, r, fake, { releases });
  const compete = () => {
    assert.deepEqual(codes(askSpec(r)), ['run-in-progress']);
    assert.ok(codes(askPlan(r)).includes('run-in-progress'));
    const second = resultOf(command(r, fake));
    assert.deepEqual([second.outcome, second.reason], ['not-started', 'run-in-progress']);
    assert.equal(fake.calls(), 1);
  };

  await waitForFile(path.join(fake.dir, 'ready-1'), 15000);
  assert.equal(isThere(inProject(r, REVIEW)), false);
  compete();
  assert.equal(isThere(inProject(r, REVIEW)), false);

  fs.writeFileSync(releases[0], '');
  await waitForFile(inProject(r, REVIEW), 15000);
  const unlocked = askSpec(r, { ownLockPid: child.pid });
  assert.deepEqual([unlocked.review.valid, unlocked.turn, codes(unlocked)], [true, 'author', []]);
  compete();
  assert.equal(fs.readFileSync(inProject(r, REVIEW), 'utf8'), goodReview(r));

  fs.writeFileSync(releases[1], '');
  const result = resultOf(await ended);
  assert.deepEqual([result.outcome, result.clean, reasonCodes(result)], ['ended', false, ['exit-code']]);
  assertMoved(r, result);
  assertRoundOneIsDue(r);
});

const lockOf = (r) => JSON.parse(fs.readFileSync(lockFile(r.dir), 'utf8'));

const stateCommand = (r) => spawnSync(process.execPath, [path.join(SKILL_DIR, 'scripts/state.cjs'), '--role', 'author',
  '--phase', 'spec', '--document', SPEC, '--commit', r.head(), '-C', r.dir],
{ encoding: 'utf8', timeout: 30000, killSignal: 'SIGKILL' });

test('a run in progress is reported also when its review cannot be read', { ...LIMITED, skip: AS_ROOT }, async (t) => {
  const r = autoProject();
  const text = goodReview(r);
  const release = path.join(outsideFolder(), 'release');
  const fake = fakeCodex({
    review: {}, git: [shell(`chmod 000 ${REVIEW} && touch .git/unreadable`)], waitFor: release, maxMs: 30000, exit: 7,
  });
  const { child, ended } = startCommand(t, r, fake, { releases: [release] });
  await waitForFile(inProject(r, '.git/unreadable'), 15000);

  const { pid, started } = lockOf(r);
  assert.equal(pid, child.pid);
  const problems = [{
    code: 'run-in-progress',
    message: `a reviewer run started at ${started} is in progress in this working tree (lock ${lockFile(r.dir)}, `
      + `process ${pid}); the look at the project failed: EACCES: permission denied, open '${inProject(r, REVIEW)}'`,
  }];
  const state = resultOf(stateCommand(r));
  assert.deepEqual(state.problems, problems);
  assert.deepEqual([state.turn, state.round, state.reviewFile, state.review], ['none', null, null, null]);
  assert.deepEqual(resultOf(command(r, fake)), { outcome: 'not-started', reason: 'run-in-progress', state });
  assert.equal(fake.calls(), 1);
  assert.deepEqual(lockOf(r), { pid, started });

  fs.writeFileSync(release, '');
  const result = resultOf(await ended);
  assert.deepEqual([result.outcome, result.clean, result.exit.code], ['ended', false, 7]);
  assert.deepEqual(reasonCodes(result), ['check-failed', 'exit-code']);
  fs.chmodSync(result.moved, 0o644);
  assertMoved(r, result, text);
  assertRoundOneIsDue(r);
});

test('a run in progress is reported also when HEAD cannot be read', { ...LIMITED, skip: AS_ROOT }, async (t) => {
  const r = autoProject();
  const branch = inProject(r, '.git/refs/heads/main');
  const release = path.join(outsideFolder(), 'release');
  const fake = fakeCodex({ waitBefore: release, review: {}, maxMs: 30000 });
  const { ended } = startCommand(t, r, fake, { releases: [release] });
  await waitForFile(path.join(fake.dir, 'ready-1'), 15000);
  const { pid, started } = lockOf(r);
  const [asState, asHarness] = [[path.join(SKILL_DIR, 'scripts/state.cjs'), '--role', 'author'], [RUN]]
    .map((script) => [...script, ...specArguments(r)]);
  const call = (args) => spawnSync(process.execPath, args,
    { env: fake.env, encoding: 'utf8', timeout: 30000, killSignal: 'SIGKILL' });

  fs.chmodSync(branch, 0o000);
  const state = resultOf(call(asState));
  assert.deepEqual(state.problems, [{
    code: 'run-in-progress',
    message: `a reviewer run started at ${started} is in progress in this working tree (lock ${lockFile(r.dir)}, `
      + `process ${pid}); the look at the project failed: the repository has no commit yet`,
  }]);
  assert.deepEqual([state.turn, state.round, state.reviewFile, state.review], ['none', null, null, null]);
  assert.deepEqual(resultOf(call(asHarness)), { outcome: 'not-started', reason: 'run-in-progress', state });
  assert.equal(fake.calls(), 1);

  fs.chmodSync(branch, 0o644);
  fs.writeFileSync(release, '');
  const result = resultOf(await ended);
  assert.deepEqual([result.outcome, result.clean, result.reasons], ['ended', true, []]);

  // Without a run it is an error, as before.
  fs.chmodSync(branch, 0o000);
  for (const [args, name] of [[asState, 'state.cjs'], [asHarness, 'run-reviewer.cjs']]) {
    const { status, stdout, stderr } = call(args);
    assert.deepEqual([status, stdout, stderr], [2, '', `${name}: the repository has no commit yet\n`]);
  }
  assert.equal(fake.calls(), 1);
  assert.equal(fs.existsSync(lockFile(r.dir)), false);
});

test('a run in progress is reported also when no lock can be written', { ...LIMITED, skip: AS_ROOT }, async (t) => {
  const r = autoProject();
  const release = path.join(outsideFolder(), 'release');
  const fake = fakeCodex({ waitBefore: release, review: {}, maxMs: 30000 });
  t.after(() => fs.chmodSync(inProject(r, '.git'), 0o755));
  const { ended } = startCommand(t, r, fake, { releases: [release] });
  await waitForFile(path.join(fake.dir, 'ready-1'), 15000);
  const { started } = lockOf(r);

  fs.chmodSync(inProject(r, '.git'), 0o555);
  const second = resultOf(command(r, fake));
  assert.deepEqual([second.outcome, second.reason], ['not-started', 'run-in-progress']);
  assert.deepEqual(codes(second.state), ['run-in-progress']);
  assert.ok(second.state.problems[0].message.includes(started));
  assert.equal(fake.calls(), 1);

  fs.chmodSync(inProject(r, '.git'), 0o755);
  fs.writeFileSync(release, '');
  const result = resultOf(await ended);
  assert.deepEqual([result.outcome, result.clean, result.reasons], ['ended', true, []]);
  assert.equal(fs.existsSync(lockFile(r.dir)), false);
});

// --- Start failed ---

test('start-failed: codex is not on the PATH', LIMITED, async () => {
  const r = autoProject();
  const result = await run(r, { env: { ...process.env, PATH: outsideFolder() } });
  assert.deepEqual(Object.keys(result), ['outcome', 'error']);
  assert.equal(result.outcome, 'start-failed');
  assert.match(result.error, /ENOENT/);
  assert.equal(fs.existsSync(lockFile(r.dir)), false);
  assertRoundOneIsDue(r);
});

test('start-failed on Windows', LIMITED, async (t) => {
  const r = autoProject();
  const fake = standIn(t, { review: {} });
  const tmpdir = outsideFolder();
  const result = await run(r, fake, {}, { platform: 'win32', tmpdir });
  assert.equal(result.outcome, 'start-failed');
  assert.match(result.error, /Windows/);
  assert.equal(fake.calls(), 0);
  assert.deepEqual(fs.readdirSync(tmpdir), []);
  assert.equal(fs.existsSync(lockFile(r.dir)), false);
});

// --- Failures after the start ---

test('a log that cannot be closed after the start does not cost the run', LIMITED, async (t) => {
  const r = autoProject();
  const fake = standIn(t, { review: {} });
  const { openSync, closeSync } = fs;
  const logs = new Set();
  let failures = 0;
  t.mock.method(fs, 'openSync', (file, flags, ...rest) => {
    const opened = openSync(file, flags, ...rest);
    if (flags === 'w' && /(?:events\.jsonl|stderr\.txt)$/.test(file)) logs.add(opened);
    return opened;
  });
  t.mock.method(fs, 'closeSync', (opened) => {
    closeSync(opened);
    if (!logs.delete(opened)) return;
    failures += 1;
    throw Object.assign(new Error('EIO: i/o error, close'), { code: 'EIO' });
  });
  const result = await run(r, fake);
  assert.equal(failures, 2);
  assert.deepEqual([result.outcome, result.clean], ['ended', true]);
  assert.equal(liveLock(r.dir), null);
});

test('a last message that cannot be read is not called missing', LIMITED, async (t) => {
  const r = autoProject();
  const result = await run(r, standIn(t, { review: {}, lastMessageFolder: true, lastMessage: null }));
  assert.deepEqual([result.outcome, result.clean, result.lastMessage], ['ended', false, null]);
  assert.deepEqual(reasonCodes(result), ['check-failed']);
  assert.match(messageOf(result, 'check-failed'), /EISDIR/);
  assertMoved(r, result);
});

test('a failure of the second look keeps the outcome and moves the review', LIMITED, (t) => {
  const r = autoProject();
  const copy = copyOfSkill();
  const broken = path.join(copy, 'scripts/lib/documents.cjs');
  const fake = standIn(t, { review: {}, breakFile: broken });
  const result = resultOf(command(r, fake, {
    script: path.join(copy, 'scripts/run-reviewer.cjs'), env: { FAKE_CODEX_STATE: path.join(copy, 'scripts/state.cjs') },
  }));
  assert.equal(fake.calls(), 1);
  assert.deepEqual([result.outcome, result.clean], ['ended', false]);
  assert.deepEqual(reasonCodes(result), ['check-failed']);
  const message = messageOf(result, 'check-failed');
  assert.ok(message.includes(`the skill folder cannot be read: ${broken}`), message);
  assert.deepEqual(result.changed, UNCHANGED);
  assertMoved(r, result);
  assert.equal(fs.existsSync(lockFile(r.dir)), false);
});

test('a review file that cannot be read', { ...LIMITED, skip: AS_ROOT }, async (t) => {
  const r = autoProject();
  const text = goodReview(r);
  const fake = standIn(t, { review: {}, git: [shell(`chmod 000 ${REVIEW}`)], exit: 7 });
  let result;
  t.after(() => {
    for (const file of [inProject(r, REVIEW), result?.moved]) if (file && isThere(file)) fs.chmodSync(file, 0o644);
  });
  result = await run(r, fake);
  assert.deepEqual([result.outcome, result.clean, result.exit.code], ['ended', false, 7]);
  assert.deepEqual(reasonCodes(result), ['check-failed', 'exit-code']);
  const message = messageOf(result, 'check-failed');
  for (const part of ['EACCES', REVIEW]) assert.ok(message.includes(part), message);
  assert.deepEqual(result.changed, UNCHANGED);
  assert.notEqual(result.moved, null);
  fs.chmodSync(result.moved, 0o644);
  assertMoved(r, result, text);
  assert.equal(liveLock(r.dir), null);
  assertRoundOneIsDue(r);
});

// Nothing ever writes to the pipe, so a harness that opens it is killed by command().
test('a named pipe at the review path does not hold up the result', { ...LIMITED, skip: NO_PIPES }, (t) => {
  const r = autoProject();
  // A review's folder is not there before its first round, and mkfifo makes none.
  fs.mkdirSync(path.dirname(inProject(r, REVIEW)), { recursive: true });
  const fake = standIn(t, { git: [shell(`mkfifo ${REVIEW}`)], lastMessage: 'Done.', exit: 7 });
  const result = resultOf(command(r, fake));
  assert.deepEqual([result.outcome, result.clean, result.exit.code], ['ended', false, 7]);
  assert.deepEqual(reasonCodes(result), ['exit-code', 'no-closing-line', 'no-valid-review']);
  assert.ok(messageOf(result, 'no-valid-review').includes('not a regular file'));
  assert.deepEqual(result.changed, UNCHANGED);
  assertNotMoved(r, result);
  assert.ok(fs.lstatSync(inProject(r, REVIEW)).isFIFO());
  assert.equal(fs.existsSync(lockFile(r.dir)), false);

  const next = resultOf(command(r, fake));
  assert.deepEqual([next.outcome, next.reason], ['not-started', 'no-round-due']);
  assert.deepEqual(next.reviewPath, { path: REVIEW, found: ['working tree'] });
  assert.equal(fake.calls(), 1);
});

test('a named pipe in place of the config does not hold up the result', { ...LIMITED, skip: NO_PIPES }, (t) => {
  const r = autoProject();
  const text = goodReview(r);
  const fake = standIn(t, { review: {}, remove: CONFIG, git: [shell(`mkfifo ${CONFIG}`)], exit: 7 });
  const result = resultOf(command(r, fake));
  assert.deepEqual([result.outcome, result.clean, result.exit.code], ['ended', false, 7]);
  assert.deepEqual(reasonCodes(result), ['exit-code', 'no-valid-review', 'project-changed']);
  assert.ok(messageOf(result, 'no-valid-review').includes(`${CONFIG}: it is not a regular file`));
  assert.deepEqual(result.changed.status.map(({ line, change }) => [line.slice(3), change]), [[CONFIG, 'added']]);
  assertMoved(r, result, text);
  assert.ok(fs.lstatSync(inProject(r, CONFIG)).isFIFO());
  assert.equal(fs.existsSync(lockFile(r.dir)), false);
});

// This setting makes git status fail, and neither git log nor git ls-files.
const NO_STATUS = ['config', 'status.showUntrackedFiles', 'bogus'];

test('without a look at the project, only a review that is in no commit is moved', LIMITED, async (t) => {
  const failed = async (...git) => {
    const r = autoProject();
    const result = await run(r, standIn(t, { review: {}, git }));
    assert.deepEqual([result.outcome, result.clean, result.changed], ['ended', false, null]);
    assert.ok(reasonCodes(result).includes('check-failed'));
    assert.equal(liveLock(r.dir), null);
    return { r, result };
  };

  const untracked = await failed(NO_STATUS);
  assert.ok(messageOf(untracked.result, 'check-failed').includes('status'));
  assert.equal(reasonCodes(untracked.result).includes('move-failed'), false);
  assertMoved(untracked.r, untracked.result);

  const staged = await failed(['add', '--', REVIEW], NO_STATUS);
  assertNotMoved(staged.r, staged.result);

  // The file is not in the index, so only the history tells.
  const committed = await failed(['add', '--', REVIEW], ['commit', '-q', '-m', 'review'],
    ['rm', '-q', '--cached', '--', REVIEW], NO_STATUS);
  assertNotMoved(committed.r, committed.result);
  assert.equal(reasonCodes(committed.result).includes('move-failed'), false);

  // On a branch without a commit the history cannot be asked either.
  const unborn = await failed(['checkout', '-q', '--orphan', 'fresh']);
  assertNotMoved(unborn.r, unborn.result);
  const message = messageOf(unborn.result, 'move-failed');
  assert.ok(message.startsWith(`${REVIEW} stays in the project`), message);
});

// Makes one of the harness's own calls of git symbolic-ref fail, the first or the second.
const failingBranchLookup = (failing) => `
  const processes = require('node:child_process');
  const { execFileSync } = processes;
  let calls = 0;
  processes.execFileSync = (file, args, options) => {
    if (args[0] === 'symbolic-ref') {
      calls += 1;
      if (calls === ${failing}) {
        throw Object.assign(new Error('failed'), { status: 128, stderr: 'fatal: unable to read HEAD' });
      }
    }
    return execFileSync(file, args, options);
  };
`;

test('a failed look at the branch after the run does not pass for a detached HEAD', LIMITED, async (t) => {
  const r = autoProject();
  r.git('checkout', '-q', '--detach');
  const text = goodReview(r);
  const fake = fakeCodex({ review: {}, git: [['checkout', '-q', 'main']] });
  const { ended } = startCommand(t, r, fake, { preload: failingBranchLookup(2) });
  const result = resultOf(await ended);
  assert.equal(r.git('symbolic-ref', 'HEAD'), 'refs/heads/main');
  assert.deepEqual([result.outcome, result.clean, result.changed], ['ended', false, null]);
  assert.deepEqual(reasonCodes(result), ['check-failed']);
  assert.ok(messageOf(result, 'check-failed').includes('unable to read HEAD'));
  assertMoved(r, result, text);
  assert.equal(fs.existsSync(lockFile(r.dir)), false);
});

test('a failed look at the branch before the run starts no reviewer', LIMITED, async (t) => {
  const r = autoProject();
  const fake = fakeCodex({ review: {} });
  const { ended } = startCommand(t, r, fake, { preload: failingBranchLookup(1) });
  const { code, stdout, stderr } = await ended;
  assert.deepEqual([code, stdout], [2, '']);
  assert.equal(stderr, 'run-reviewer.cjs: git symbolic-ref -q HEAD failed: fatal: unable to read HEAD\n');
  assert.equal(fake.calls(), 0);
  assert.equal(fs.existsSync(lockFile(r.dir)), false);
  assertRoundOneIsDue(r);
});

test('a lock that cannot be removed does not cost the result', { ...LIMITED, skip: AS_ROOT }, async (t) => {
  const r = autoProject();
  const fake = standIn(t, { review: {}, git: [shell('chmod 555 .git')] });
  t.after(() => fs.chmodSync(inProject(r, '.git'), 0o755));
  const result = await run(r, fake);
  assert.deepEqual([result.outcome, result.clean, result.reasons], ['ended', true, []]);
});

// --- Output and exit codes ---

test('a reviewer that prints 20 MB', LIMITED, async (t) => {
  const r = autoProject();
  const bytes = 20 * 1024 * 1024;
  const stderr = `${'grüße€'.repeat(20000)}the end`;
  assert.ok(stderr.length > 100000);
  const result = await run(r, standIn(t, { review: {}, stdoutBytes: bytes, stderr }));
  assert.deepEqual([result.outcome, result.clean], ['ended', true]);
  assert.equal(fs.statSync(path.join(result.logFolder, 'events.jsonl')).size, bytes);
  assert.equal(result.errorOutput, stderr.slice(-4000));
});

test('the command line exits 2 only before the start', LIMITED, (t) => {
  const r = autoProject();
  const copy = copyOfSkill();
  const broken = path.join(copy, 'reviewer.md');
  fs.rmSync(broken);
  fs.symlinkSync('nowhere', broken);
  const fake = standIn(t, { review: {} });
  const { status, stdout, stderr } = command(r, fake, { script: path.join(copy, 'scripts/run-reviewer.cjs') });
  assert.deepEqual([status, stdout], [2, '']);
  assert.equal(stderr, `run-reviewer.cjs: the skill folder cannot be read: ${broken} (ENOENT)\n`);
  assert.equal(fake.calls(), 0);
  assert.equal(fs.existsSync(lockFile(r.dir)), false);
});
