'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const { spawn, spawnSync } = require('node:child_process');
const fs = require('node:fs');
const path = require('node:path');
const readline = require('node:readline');
const { makeRepo, SKILL_DIR } = require('./helpers/repo.cjs');

const LOCK_MODULE = path.join(SKILL_DIR, 'scripts/lib/lock.cjs');
const { lockFile, claimFile, takeLock, releaseLock, liveLock } = require(LOCK_MODULE);

const STARTED = '2026-12-26T10:00:00.000Z';

// The id of a process that has ended.
const deadPid = () => spawnSync(process.execPath, ['-e', '']).pid;

const writeLock = (r, pid) => fs.writeFileSync(lockFile(r.dir), JSON.stringify({ pid, started: STARTED }));

// Node with this code. It is killed after the test; if the tests themselves are killed, its
// standard input ends, and code that waits for that ends too.
function startNode(t, code, ...args) {
  const child = spawn(process.execPath, ['-e', code, ...args], { stdio: ['pipe', 'pipe', 'inherit'] });
  t.after(() => child.kill('SIGKILL'));
  return child;
}

const startWaiting = (t) => startNode(t, 'process.stdin.resume()');

// What a lock leaves beside itself in the Git folder.
const lockFiles = (r) =>
  fs.readdirSync(path.join(r.dir, '.git')).filter((name) => name.startsWith('external-review'));

test('take, read and release', () => {
  const r = makeRepo();
  const lock = takeLock(r.dir);
  assert.equal(lock.pid, process.pid);
  assert.equal(new Date(lock.started).toISOString(), lock.started);
  assert.equal(lock.file, path.join(r.dir, '.git/external-review.lock'));
  assert.deepEqual(liveLock(r.dir), lock);
  assert.equal(takeLock(r.dir), null);
  assert.deepEqual(lockFiles(r), ['external-review.lock']);
  releaseLock(lock);
  assert.equal(liveLock(r.dir), null);
  assert.deepEqual(lockFiles(r), []);
  assert.equal(r.git('status', '--porcelain'), '');
});

test('a lock of a dead process is not live and is replaced', () => {
  const r = makeRepo();
  writeLock(r, deadPid());
  assert.equal(liveLock(r.dir), null);
  assert.equal(takeLock(r.dir).pid, process.pid);
  assert.equal(liveLock(r.dir).pid, process.pid);
  assert.deepEqual(lockFiles(r), ['external-review.lock']);
});

test('an empty or broken lock file counts as live and is named', () => {
  const r = makeRepo();
  const broken = [
    '', '{', 'null', '{"pid":"x"}', `{"pid":${process.pid}}`,
    // Signals to these would go to a process group, or to no process at all.
    ...[0, -1, 1.5, 2 ** 40].map((pid) => JSON.stringify({ pid, started: STARTED })),
  ];
  for (const text of broken) {
    fs.writeFileSync(lockFile(r.dir), text);
    assert.deepEqual(liveLock(r.dir), { file: lockFile(r.dir), pid: null, started: null }, text);
    assert.equal(takeLock(r.dir), null, text);
    assert.equal(fs.readFileSync(lockFile(r.dir), 'utf8'), text);
  }
});

test('a lock that is a link leading nowhere counts as live, is named and stays', () => {
  const r = makeRepo();
  const file = lockFile(r.dir);
  fs.symlinkSync('nowhere', file);
  assert.deepEqual(liveLock(r.dir), { file, pid: null, started: null });
  assert.equal(takeLock(r.dir), null);
  releaseLock({ file });
  assert.equal(fs.readlinkSync(file), 'nowhere');
  assert.deepEqual(lockFiles(r), ['external-review.lock']);
});

test('a linked worktree has a lock of its own', () => {
  const r = makeRepo();
  const other = r.addWorktree('side');
  const lock = takeLock(r.dir);
  assert.equal(liveLock(other.dir), null);
  assert.notEqual(lockFile(other.dir), lock.file);
  assert.equal(takeLock(other.dir).file, lockFile(other.dir));
});

test('release leaves a lock that another process took', (t) => {
  const other = startWaiting(t);
  const r = makeRepo();
  const lock = takeLock(r.dir);
  writeLock(r, other.pid);
  releaseLock(lock);
  assert.deepEqual(liveLock(r.dir), { file: lock.file, pid: other.pid, started: STARTED });
});

test('release without a lock file does nothing', () => {
  const r = makeRepo();
  const lock = takeLock(r.dir);
  fs.rmSync(lock.file);
  releaseLock(lock);
  assert.deepEqual(lockFiles(r), []);
});

// Each process stays alive after its answer: the lock of one that had ended would be dead.
const TAKE_AT_BARRIER = `
  const fs = require('node:fs');
  const [module, top, barrier] = process.argv.slice(1);
  const say = (value) => fs.writeSync(1, JSON.stringify(value) + '\\n');
  const beforeReplace = () => {
    say('ready');
    const end = Date.now() + 20000;
    while (!fs.existsSync(barrier)) {
      if (Date.now() > end) process.exit(1);
      Atomics.wait(new Int32Array(new SharedArrayBuffer(4)), 0, 0, 1);
    }
  };
  say(require(module).takeLock(top, { beforeReplace }));
  process.stdin.resume();
`;

test('two processes that saw the same dead lock: one gets the lock', { timeout: 30000 }, async (t) => {
  const r = makeRepo();
  writeLock(r, deadPid());
  const barrier = path.join(r.dir, '.git/barrier');
  const children = [1, 2].map(() => startNode(t, TAKE_AT_BARRIER, LOCK_MODULE, r.dir, barrier));
  const outputs = children.map((child) => readline.createInterface({ input: child.stdout })[Symbol.asyncIterator]());
  const answers = async () => {
    const lines = await Promise.all(outputs.map((output) => output.next()));
    return lines.map(({ value, done }) => {
      assert.ok(!done, 'a process ended without an answer');
      return JSON.parse(value);
    });
  };

  assert.deepEqual(await answers(), ['ready', 'ready']);
  fs.writeFileSync(barrier, '');
  const locks = await answers();
  assert.equal(locks.filter((lock) => lock === null).length, 1);
  const winner = locks.findIndex((lock) => lock !== null);
  assert.equal(locks[winner].pid, children[winner].pid);
  assert.deepEqual(liveLock(r.dir), locks[winner]);
  assert.deepEqual(lockFiles(r), ['external-review.lock']);
});

test('a dead lock that another caller replaced before the claim stays with that caller', (t) => {
  const other = startWaiting(t);
  const r = makeRepo();
  writeLock(r, deadPid());
  assert.equal(takeLock(r.dir, { beforeReplace: () => writeLock(r, other.pid) }), null);
  assert.equal(liveLock(r.dir).pid, other.pid);
  assert.deepEqual(lockFiles(r), ['external-review.lock']);
});

test('a dead lock that is gone before the claim: the lock is taken', () => {
  const r = makeRepo();
  writeLock(r, deadPid());
  const lock = takeLock(r.dir, { beforeReplace: () => fs.rmSync(lockFile(r.dir)) });
  assert.deepEqual(liveLock(r.dir), lock);
  assert.equal(lock.pid, process.pid);
});

// A caller that finds no lock file links its lock without a claim, at any moment.
test('a lock that another caller places after the second look found none stays', (t) => {
  const other = startWaiting(t);
  const r = makeRepo();
  const file = lockFile(r.dir);
  writeLock(r, deadPid());
  const { readFileSync } = fs;
  let placed = false;
  const beforeReplace = () => {
    fs.rmSync(file);
    t.mock.method(fs, 'readFileSync', (target, ...rest) => {
      try {
        return readFileSync(target, ...rest);
      } finally {
        if (target === file && !placed) {
          placed = true;
          writeLock(r, other.pid);
        }
      }
    });
  };
  assert.equal(takeLock(r.dir, { beforeReplace }), null);
  assert.ok(placed);
  assert.equal(liveLock(r.dir).pid, other.pid);
  assert.deepEqual(lockFiles(r), ['external-review.lock']);
});

test('a lock that another caller places right after the dead one is removed stays', (t) => {
  const other = startWaiting(t);
  const r = makeRepo();
  const file = lockFile(r.dir);
  writeLock(r, deadPid());
  const { rmSync } = fs;
  let placed = false;
  t.mock.method(fs, 'rmSync', (target, ...rest) => {
    rmSync(target, ...rest);
    if (target === file && !placed) {
      placed = true;
      writeLock(r, other.pid);
    }
  });
  assert.equal(takeLock(r.dir), null);
  assert.ok(placed);
  assert.equal(liveLock(r.dir).pid, other.pid);
  assert.deepEqual(lockFiles(r), ['external-review.lock']);
});

test('a claim that is in the way: no lock is taken, and an old one is reported', () => {
  const r = makeRepo();
  writeLock(r, deadPid());
  fs.writeFileSync(claimFile(r.dir), '');
  assert.equal(claimFile(r.dir), `${lockFile(r.dir)}.claim`);
  assert.equal(takeLock(r.dir), null);
  assert.equal(liveLock(r.dir), null); // a fresh claim says nothing yet
  const old = new Date(Date.now() - 11000);
  fs.utimesSync(claimFile(r.dir), old, old);
  assert.deepEqual(liveLock(r.dir), { file: claimFile(r.dir), pid: null, started: null });
  assert.equal(takeLock(r.dir), null);
  assert.ok(fs.existsSync(claimFile(r.dir)), 'only its creator removes a claim');
});
