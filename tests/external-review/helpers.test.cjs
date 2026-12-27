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
