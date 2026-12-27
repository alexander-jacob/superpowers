'use strict';
// What the helpers of the tests do to the machine they run on.

const test = require('node:test');
const assert = require('node:assert/strict');
const { spawnSync } = require('node:child_process');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');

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
  { env: { ...process.env, TMPDIR: parent }, encoding: 'utf8', timeout: 20000, killSignal: 'SIGKILL' });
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
      { env: { ...env, TMPDIR: own }, encoding: 'utf8', timeout: 20000, killSignal: 'SIGKILL' });
    assert.deepEqual(fs.readdirSync(beside), [], name);
    assert.equal(status, 0, stdout);
    assert.match(stdout, /^# pass 1$/m, name);
  }
});
