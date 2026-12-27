'use strict';
// The lock of a reviewer run: a file in the Git folder of the working tree, so a linked
// worktree has its own. It holds the id of the process that took it and the start time.

const { randomUUID } = require('node:crypto');
const fs = require('node:fs');
const path = require('node:path');

const { git } = require('./git.cjs');

// A claim lasts as long as a few file operations. One that is older was left by a crash.
const CLAIM_LASTS_MS = 10000;

const lockFile = (top) => path.join(git(top, ['rev-parse', '--absolute-git-dir']), 'external-review.lock');
const claimOf = (file) => `${file}.claim`;
const claimFile = (top) => claimOf(lockFile(top));

// Signals to zero and to negative ids go to process groups, and larger ids are no ids.
const isProcessId = (value) => Number.isInteger(value) && value > 0 && value <= 0x7fffffff;

// The lock in the file, or null when there is none. In one that cannot be read as a lock,
// `pid` and `started` are null. A link that leads nowhere is such a lock: it reads as absent,
// but it is in the way of a new one.
function readLock(file) {
  try {
    const { pid, started } = JSON.parse(fs.readFileSync(file, 'utf8'));
    if (isProcessId(pid) && typeof started === 'string') return { file, pid, started };
  } catch (error) {
    if (error.code === 'ENOENT' && !fs.lstatSync(file, { throwIfNoEntry: false })?.isSymbolicLink()) return null;
  }
  return { file, pid: null, started: null };
}

function isRunning(pid) {
  try {
    process.kill(pid, 0);
    return true;
  } catch (error) {
    return error.code === 'EPERM';
  }
}

// Nobody can tell whether the process of an unreadable lock runs, so it counts as live.
const isLive = (lock) => lock !== null && (lock.pid === null || isRunning(lock.pid));

function hasOldClaim(file) {
  const claim = fs.statSync(claimOf(file), { throwIfNoEntry: false });
  return claim !== undefined && Date.now() - claim.mtimeMs > CLAIM_LASTS_MS;
}

function liveLock(top) {
  const file = lockFile(top);
  const lock = readLock(file);
  if (isLive(lock)) return lock;
  return hasOldClaim(file) ? { file: claimOf(file), pid: null, started: null } : null;
}

// Runs an exclusive creation and returns whether it succeeded, false when the file exists.
function created(create) {
  try {
    create();
    return true;
  } catch (error) {
    if (error.code === 'EEXIST') return false;
    throw error;
  }
}

// Puts a lock of this process in place, or returns null when a lock is there. The lock is
// written beside its place and linked into it, so nobody reads one that is half written.
function placeLock(file) {
  const [pid, started] = [process.pid, new Date().toISOString()];
  const whole = `${file}.${randomUUID()}`;
  try {
    fs.writeFileSync(whole, `${JSON.stringify({ pid, started })}\n`);
    return created(() => fs.linkSync(whole, file)) ? { file, pid, started } : null;
  } finally {
    fs.rmSync(whole, { force: true });
  }
}

// Returns null when a live lock is there, or when another caller is replacing a dead one.
// A dead lock is removed only under a claim, and only after a second look: otherwise two
// callers who saw the same dead lock could both remove one, the later of them the lock that
// the earlier has just put in place. Where the second look finds no lock, nothing is
// removed: a caller that finds the place free needs no claim, so a live lock can be there a
// moment later, and then placeLock() returns null. Only its creator removes a claim.
// `beforeReplace` is for the tests: it is called between the first look and the claim.
function takeLock(top, { beforeReplace = () => {} } = {}) {
  const file = lockFile(top);
  const lock = placeLock(file);
  if (lock !== null) return lock;
  if (isLive(readLock(file))) return null;

  beforeReplace();
  const claim = claimOf(file);
  if (!created(() => fs.writeFileSync(claim, '', { flag: 'wx' }))) return null;
  try {
    const found = readLock(file);
    if (isLive(found)) return null;
    if (found !== null) fs.rmSync(file, { force: true });
    return placeLock(file);
  } finally {
    fs.rmSync(claim, { force: true });
  }
}

// Leaves the file alone when it is no longer the lock of this process.
function releaseLock({ file }) {
  if (readLock(file)?.pid === process.pid) fs.rmSync(file, { force: true });
}

module.exports = { lockFile, claimFile, takeLock, releaseLock, liveLock };
