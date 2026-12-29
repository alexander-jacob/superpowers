'use strict';
// What the helpers of the tests do to the machine they run on.

const test = require('node:test');
const assert = require('node:assert/strict');
const { spawnSync } = require('node:child_process');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { checkForPath, runTool } = require('./helpers/repo.cjs');
const { fakeCodex, linkTool, TOOLS } = require('./helpers/fake-codex.cjs');

// The process gets a disposable folder as its TMPDIR, which is what a wrong cleanup removes.
test('the fixture removes its own temporary folder, also when TMPDIR is set back', (t) => {
  const parent = fs.realpathSync(fs.mkdtempSync(path.join(os.tmpdir(), 'helpers-')));
  t.after(() => fs.rmSync(parent, { recursive: true, force: true }));
  const marker = path.join(parent, 'marker');
  fs.writeFileSync(marker, 'was there before\n');

  const { status, stdout, stderr } = spawnSync(process.execPath, ['-e', `
    const saved = process.env.TMPDIR;
    require(process.argv[1]);
    const own = process.env.TMPDIR;
    console.log(JSON.stringify({ own, wasThere: require('node:fs').existsSync(own) }));
    process.env.TMPDIR = saved;
  `, path.join(__dirname, 'helpers/auto-project.cjs')],
  { env: { ...process.env, TMPDIR: parent, TEMP: parent, TMP: parent }, encoding: 'utf8', timeout: 20000, killSignal: 'SIGKILL' });
  assert.deepEqual([status, stderr], [0, '']);
  const { own, wasThere } = JSON.parse(stdout);
  assert.equal(path.dirname(own), parent);
  assert.equal(wasThere, true);
  assert.ok(fs.existsSync(marker), 'the folder that TMPDIR named before is gone');
  assert.equal(fs.readFileSync(marker, 'utf8'), 'was there before\n');
  assert.deepEqual(fs.readdirSync(parent), ['marker']);
});

// A path that a test hands to a shell or to NODE_OPTIONS without quotes ends at the space.
test('with a space in the temporary path nothing is written beside it', (t) => {
  const parent = fs.realpathSync(fs.mkdtempSync(path.join(os.tmpdir(), 'helpers-')));
  t.after(() => fs.rmSync(parent, { recursive: true, force: true }));
  const [beside, own] = ['prefix', 'prefix suffix'].map((name) => path.join(parent, name));
  for (const dir of [beside, own]) fs.mkdirSync(dir);
  const { NODE_TEST_CONTEXT, ...env } = process.env; // with it, the output is not for reading
  const cases = {
    'fake-codex.test.cjs': 'a process id is never seen half written',
    'harness-cut-short.test.cjs': 'a last message that cannot be read is not called missing',
    ...(process.platform !== 'win32' && {
      'fingerprint.test.cjs': 'the documented call passes a value with apostrophes unchanged',
    }),
  };
  for (const [file, name] of Object.entries(cases)) {
    const { status, stdout } = spawnSync(process.execPath,
      ['--test-reporter=tap', `--test-name-pattern=${name}`, path.join(__dirname, file)],
      { env: { ...env, TMPDIR: own, TEMP: own, TMP: own }, encoding: 'utf8', timeout: 20000, killSignal: 'SIGKILL' });
    assert.deepEqual(fs.readdirSync(beside), [], name);
    assert.equal(status, 0, stdout);
    assert.match(stdout, /^# pass 1$/m, name);
  }
});

// --- The caller's own reviewer ---

// A caller with a reviewer: one folder that holds a harmless `codex`, which notes its
// arguments and exits 42, and links to the tools a test needs. It is the whole PATH of the
// processes started here, so whatever goes wrong, the search ends at this `codex` and never
// reaches one that is installed. `tmpdirName` names the folder that is their TMPDIR.
function callerWithReviewer(t, tmpdirName, tools = TOOLS) {
  const parent = fs.realpathSync(fs.mkdtempSync(path.join(os.tmpdir(), 'helpers-')));
  t.after(() => fs.rmSync(parent, { recursive: true, force: true }));
  checkForPath(parent); // in two parts it would not be the whole PATH
  const [bin, tmpdir, calls] = ['bin', tmpdirName, 'calls'].map((name) => path.join(parent, name));
  for (const dir of [bin, tmpdir]) fs.mkdirSync(dir);
  for (const tool of tools) linkTool(tool, bin);
  // Node is found through this link: its own path in the first line would not do for a
  // path with a space.
  fs.symlinkSync(process.execPath, path.join(bin, 'node'));
  fs.writeFileSync(path.join(bin, 'codex'), `#!/usr/bin/env node
    require('node:fs').appendFileSync(${JSON.stringify(calls)}, JSON.stringify(process.argv.slice(2)) + '\\n');
    process.exit(42);
  `, { mode: 0o755 });

  const { NODE_TEST_CONTEXT, ...rest } = process.env;
  const env = { ...rest, PATH: bin, TMPDIR: tmpdir };
  const start = (file, ...args) => spawnSync(file, args,
    { env, encoding: 'utf8', timeout: 20000, killSignal: 'SIGKILL' });
  assert.equal(start('codex', 'control').status, 42);
  return { start, calls: () => fs.readFileSync(calls, 'utf8').trim().split('\n').map((line) => JSON.parse(line)) };
}

const ON_WINDOWS = process.platform === 'win32' && 'the stand-in is a script with a #! line';

test('with the delimiter of PATH in the temporary path no reviewer is called', { skip: ON_WINDOWS }, (t) => {
  const caller = callerWithReviewer(t, 'temp:files');
  const { status, stderr } = caller.start(process.execPath, '--test-reporter=tap', '--test-name-pattern=^a clean run$',
    path.join(__dirname, 'harness-start.test.cjs'));
  assert.deepEqual(caller.calls(), [['control']]);
  assert.notEqual(status, 0);
  assert.match(stderr, /temp:files.* contains ":", which separates the folders of PATH; set TMPDIR to another one/);
});

test('a stand-in that cannot run does not lead to the caller\'s reviewer', { skip: ON_WINDOWS }, (t) => {
  const caller = callerWithReviewer(t, 'files');
  const { status, stdout, stderr } = caller.start(process.execPath, '-e', `
    const fs = require('node:fs');
    const [projects, standIns] = process.argv.slice(1).map((file) => require(file));
    const fake = standIns.fakeCodex({ review: {} });
    fs.chmodSync(fake.dir + '/codex', 0o644);
    projects.run(projects.autoProject(), fake)
      .then(({ outcome, error }) => console.log(JSON.stringify({ outcome, error, calls: fake.calls() })));
  `, path.join(__dirname, 'helpers/auto-project.cjs'), path.join(__dirname, 'helpers/fake-codex.cjs'));
  assert.deepEqual(caller.calls(), [['control']]);
  assert.deepEqual([status, stderr], [0, '']);
  assert.deepEqual(JSON.parse(stdout), { outcome: 'start-failed', error: 'spawn codex EACCES', calls: 0 });
});

// Sets a variable of this process until the test ends.
function setVariable(t, name, value) {
  const { [name]: before } = process.env;
  t.after(() => {
    if (before === undefined) delete process.env[name];
    else process.env[name] = before;
  });
  process.env[name] = value;
}

test('a tool of the system that is missing is named', { skip: ON_WINDOWS }, () => {
  assert.throws(() => runTool('no-such-tool-of-the-tests', ['x']),
    { message: 'the tests need no-such-tool-of-the-tests, and it is not on the PATH' });
  const found = runTool('sh', ['-c', 'echo out; echo err >&2; exit 3']);
  assert.deepEqual([found.status, found.stdout, found.stderr], [3, 'out\n', 'err\n']);
});

test('a system without /usr/bin/env is named before a stand-in is made', { skip: ON_WINDOWS }, (t) => {
  const { existsSync } = fs;
  t.mock.method(fs, 'existsSync', (file) => file !== '/usr/bin/env' && existsSync(file));
  assert.throws(() => fakeCodex(), { message: 'the tests need /usr/bin/env, and it is not there' });
});

// The other tests get there with a TMPDIR that auto-project.cjs has let pass.
test('no PATH is made of a folder with the delimiter in its path', { skip: ON_WINDOWS }, (t) => {
  const parent = fs.realpathSync(fs.mkdtempSync(path.join(os.tmpdir(), 'helpers-')));
  t.after(() => fs.rmSync(parent, { recursive: true, force: true }));
  // The part before the delimiter is a folder with a `codex`, which notes that it was called.
  const [before, whole, called] = ['temp', 'temp:files', 'called'].map((name) => path.join(parent, name));
  for (const dir of [before, whole]) fs.mkdirSync(dir);
  // A script for the shell: it needs neither the path of Node in its first line, which a
  // space would cut, nor a Node on the PATH that the split would leave.
  const quoted = `'${called.replaceAll("'", "'\\''")}'`;
  fs.writeFileSync(path.join(before, 'codex'), `#!/bin/sh\n: > ${quoted}\nexit 42\n`, { mode: 0o755 });
  setVariable(t, 'TMPDIR', whole);
  const refused = /temp:files.* contains ":", which separates the folders of PATH/;
  assert.throws(() => fakeCodex(), refused);
  assert.throws(() => callerWithReviewer(t, 'files'), refused);
  assert.equal(fs.existsSync(called), false);
});

test('a test that calls no other tool than Git needs no other', { skip: ON_WINDOWS }, (t) => {
  const caller = callerWithReviewer(t, 'files', ['git']);
  const { status, stdout, stderr } = caller.start(process.execPath, '--test-reporter=tap',
    '--test-name-pattern=^a clean run$', path.join(__dirname, 'harness-start.test.cjs'));
  assert.deepEqual([status, stderr], [0, ''], stdout);
  assert.match(stdout, /^# pass 1$/m);
  assert.deepEqual(caller.calls(), [['control']]);
});

test('a tool that is missing is named where it is called, and Git at once', { skip: ON_WINDOWS }, (t) => {
  const parent = fs.realpathSync(fs.mkdtempSync(path.join(os.tmpdir(), 'helpers-')));
  t.after(() => fs.rmSync(parent, { recursive: true, force: true }));
  const [empty, onlyGit] = ['empty', 'only git'].map((name) => path.join(parent, name));
  for (const dir of [empty, onlyGit]) fs.mkdirSync(dir);
  linkTool('git', onlyGit);

  setVariable(t, 'PATH', empty);
  assert.throws(() => fakeCodex(), { message: 'the tests need git, and it is not on the PATH' });

  // In a process of its own, because it says at its end what was missing.
  // The two helpers are loaded in the order of the test files.
  const code = `
    const { spawnSync } = require('node:child_process');
    const [, standIns] = process.argv.slice(1).map((file) => require(file));
    const { env } = standIns.fakeCodex();
    for (const [file, ...args] of [['chmod', '000', 'x'], ['git', '-c', 'alias.do=!touch x', 'do']]) {
      const { status, stderr } = spawnSync(file, args, { env, encoding: 'utf8' });
      console.log(JSON.stringify([status, stderr]));
    }`;
  const helpers = ['auto-project', 'fake-codex'].map((name) => path.join(__dirname, `helpers/${name}.cjs`));
  const { stdout, stderr } = spawnSync(process.execPath, ['-e', code, ...helpers],
    { env: { ...process.env, PATH: onlyGit }, cwd: parent, encoding: 'utf8', timeout: 20000, killSignal: 'SIGKILL' });
  const messages = ['chmod', 'touch'].map((tool) => `the tests need ${tool}, and it is not on the PATH\n`);
  assert.deepEqual(stdout.trim().split('\n').map((line) => JSON.parse(line)), messages.map((message) => [127, message]));
  assert.equal(stderr, messages.join(''));
});

// A reviewer that the harness started hands its own settings for Git down to the tests it
// runs. With them Git starts no monitor and rewrites no index for git status, so a fixture
// that has to see Git start a program would see none.
test('the settings for Git that the caller hands down do not reach the fixtures', () => {
  const handedDown = {
    GIT_CONFIG_PARAMETERS: "'core.fsmonitor=false'", GIT_OPTIONAL_LOCKS: '0', GIT_CONFIG: os.devNull,
    GIT_CONFIG_COUNT: '1', GIT_CONFIG_KEY_0: 'core.hooksPath', GIT_CONFIG_VALUE_0: os.devNull,
  };
  const { status, stdout, stderr } = spawnSync(process.execPath, ['-e', `
    require(process.argv[1]);
    const names = [...JSON.parse(process.argv[2]), 'GIT_CONFIG_GLOBAL', 'GIT_CONFIG_NOSYSTEM'];
    console.log(JSON.stringify(Object.fromEntries(names.map((name) => [name, process.env[name] ?? null]))));
  `, path.join(__dirname, 'helpers/repo.cjs'), JSON.stringify(Object.keys(handedDown))],
  { env: { ...process.env, ...handedDown }, encoding: 'utf8', timeout: 20000, killSignal: 'SIGKILL' });
  assert.deepEqual([status, stderr], [0, '']);
  // Only these: another setting of the caller, such as GIT_CONFIG_SYSTEM, is none of the test's business.
  assert.deepEqual(JSON.parse(stdout), {
    ...Object.fromEntries(Object.keys(handedDown).map((name) => [name, null])),
    GIT_CONFIG_GLOBAL: os.devNull, GIT_CONFIG_NOSYSTEM: '1',
  });
});
