'use strict';
// What a reviewer run changed in the project, apart from its review: the comparison of git
// status, HEAD and the history before and after the run.

const { execFileSync } = require('node:child_process');

const { GitError, git, gitEnv, resolveCommit } = require('./git.cjs');

// A commit in the history of HEAD that added the path, or null. It finds an addition on a
// merged branch, and one that a merge commit made itself, whatever the log settings of the
// repository are. Such a merge is listed once per parent.
function addedBy(top, file) {
  const log = git(top, ['--literal-pathspecs', 'log', '--full-history', '--diff-merges=separate', '--root',
    '--no-patch', '--no-follow', '--no-show-signature', '--diff-filter=A', '--format=%H', 'HEAD', '--', file]);
  return log.split('\n').at(-1) || null;
}

const isInIndex = (top, file) => git(top, ['--literal-pathspecs', 'ls-files', '--', file]) !== '';

// The records of git status as byte strings, one character per byte: a path need not be
// valid UTF-8, and two paths can decode to the same text. A renamed or copied file has its
// second path in the next field; it becomes part of the record.
function statusRecords(top) {
  const output = execFileSync('git', ['status', '--porcelain=v1', '-z', '--untracked-files=all'], {
    cwd: top, env: gitEnv(), encoding: 'buffer', stdio: ['ignore', 'pipe', 'pipe'], maxBuffer: 64 * 1024 * 1024,
  });
  const fields = output.toString('latin1').split('\0').slice(0, -1).values();
  const records = [];
  for (const field of fields) {
    records.push(/^(?:[RC]|.[RC])/.test(field) ? `${field}\0${fields.next().value}` : field);
  }
  return records;
}

// A byte string as text, for people.
function shownBytes(bytes) {
  try {
    return new TextDecoder('utf-8', { fatal: true, ignoreBOM: true }).decode(Buffer.from(bytes, 'latin1'));
  } catch {
    return bytes.replace(/[\x80-\xff]/g, (byte) => `\\x${byte.charCodeAt(0).toString(16)}`);
  }
}

const shownRecord = (record) => shownBytes(record).replace('\0', ' <- ');

// The full name of the branch as a byte string like the records, or null when HEAD is
// detached: then Git exits with 1 and says nothing. Any other failure must not pass for that.
function branchOf(top) {
  try {
    return git(top, ['symbolic-ref', '-q', 'HEAD'], 'latin1');
  } catch (error) {
    if (error instanceof GitError && error.status === 1) return null;
    throw error;
  }
}

function lookAt(top) {
  return {
    head: resolveCommit(top, 'HEAD'),
    branch: branchOf(top),
    status: statusRecords(top),
  };
}

const untrackedRecord = (file) => `?? ${Buffer.from(file).toString('latin1')}`;

// What the run changed, apart from the review as an untracked file. The review path was
// free before the run, so what the index or the history has there now came with the run.
function changesSince(top, before, after, reviewFile) {
  const lines = (records, others, change) => {
    const known = new Set(others);
    return records.filter((record) => !known.has(record)).map((record) => ({ line: shownRecord(record), change }));
  };
  const review = untrackedRecord(reviewFile);
  const shown = (value) => (value === null ? null : shownBytes(value));
  const moved = (key) => (before[key] === after[key] ? null : { from: shown(before[key]), to: shown(after[key]) });
  const [index, commit] = [isInIndex(top, reviewFile), addedBy(top, reviewFile)];
  return {
    status: [
      ...lines(before.status, after.status, 'removed'),
      ...lines(after.status.filter((record) => record !== review), before.status, 'added'),
    ],
    head: moved('head'),
    branch: moved('branch'),
    review: index || commit !== null ? { path: reviewFile, index, commit } : null,
  };
}

const isUnchanged = ({ status, head, branch, review }) =>
  status.length === 0 && head === null && branch === null && review === null;

const shortBranch = (branch) => branch?.replace(/^refs\/heads\//, '') ?? 'a detached HEAD';

function describeChanges({ status, head, branch, review }) {
  const facts = [];
  if (status.length > 0) facts.push(`${status.length} difference${status.length === 1 ? '' : 's'} in git status`);
  if (head) facts.push(`HEAD from ${head.from} to ${head.to}`);
  if (branch) facts.push(`the branch from ${shortBranch(branch.from)} to ${shortBranch(branch.to)}`);
  if (review) facts.push(`${review.path} is ${review.commit ? `in the commit ${review.commit}` : 'staged'}`);
  return facts.join('; ');
}

module.exports = { addedBy, isInIndex, lookAt, untrackedRecord, changesSince, isUnchanged, describeChanges };
