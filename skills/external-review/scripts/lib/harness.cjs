'use strict';
// One run of the reviewer's CLI for one round, from the lock of the working tree to the
// result. The review file is the reviewer's: the harness never writes or repairs one.

const { execFileSync, spawn } = require('node:child_process');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { setTimeout: sleep } = require('node:timers/promises');
const { isDeepStrictEqual } = require('node:util');

const { git, tryGit, tops, resolveCommit } = require('./git.cjs');
const { RequestError, outside, relativeTo } = require('./request.cjs');
const { claimFile, takeLock, releaseLock, liveLock } = require('./lock.cjs');
const { computeState } = require('./state.cjs');
const { readAt } = require('./documents.cjs');
const { isAnswered } = require('./review-file.cjs');
const { closingLines } = require('./closing-line.cjs');
const { reviewerCommand, prefixOf } = require('./reviewers.cjs');

const ERROR_OUTPUT_LENGTH = 4000;

// --- Whether a round is due ---

// A commit in the history of HEAD that added the path, or null. It finds an addition on a
// merged branch, and one that a merge commit made itself, whatever the log settings of the
// repository are. Such a merge is listed once per parent.
function addedBy(top, file) {
  const log = git(top, ['--literal-pathspecs', 'log', '--full-history', '--diff-merges=separate', '--root',
    '--no-patch', '--no-follow', '--no-show-signature', '--diff-filter=A', '--format=%H', 'HEAD', '--', file]);
  return log.split('\n').at(-1) || null;
}

const isInIndex = (top, file) => git(top, ['--literal-pathspecs', 'ls-files', '--', file]) !== '';

// Every place where something is at the path. A folder or a link counts too.
function placesOf(top, file) {
  const places = [];
  if (fs.lstatSync(path.join(top, file), { throwIfNoEntry: false })) places.push('working tree');
  if (isInIndex(top, file)) places.push('index');
  const commit = addedBy(top, file);
  if (commit !== null) places.push(`commit ${commit}`);
  return places;
}

// What keeps the requested round from being started, or null when it is due. `headMoved`
// and `reviewPath` are there only when they apply. The state does not show an entry that is
// only in the index, nor an addition that a later commit deleted.
function obstacle(top, { phase }, state) {
  const requested = phase === 'implementation' ? state.request.head : state.request.commit;
  const head = resolveCommit(top, 'HEAD');
  const found = state.phase === phase ? placesOf(top, state.reviewFile) : [];
  const isDue = requested === head
    && state.config.status === 'ok'
    && state.phases[phase].mode === 'auto'
    && state.turn === 'reviewer'
    && state.phase === phase
    && state.problems.length === 0
    && found.length === 0;
  if (isDue) return null;
  return {
    // An id that names no commit is a problem in the state.
    ...(requested !== null && requested !== head && { headMoved: { requested, head } }),
    ...(found.length > 0 && { reviewPath: { path: state.reviewFile, found } }),
  };
}

// --- The project before and after the run ---

// The records of git status as byte strings, one character per byte: a path need not be
// valid UTF-8, and two paths can decode to the same text. A renamed or copied file has its
// second path in the next field; it becomes part of the record.
function statusRecords(top) {
  const output = execFileSync('git', ['status', '--porcelain=v1', '-z', '--untracked-files=all'], {
    cwd: top, encoding: 'buffer', stdio: ['ignore', 'pipe', 'pipe'], maxBuffer: 64 * 1024 * 1024,
  });
  const fields = output.toString('latin1').split('\0').slice(0, -1).values();
  const records = [];
  for (const field of fields) {
    records.push(/^(?:[RC]|.[RC])/.test(field) ? `${field}\0${fields.next().value}` : field);
  }
  return records;
}

// A record as text, for people.
function shownRecord(record) {
  let text;
  try {
    text = new TextDecoder('utf-8', { fatal: true, ignoreBOM: true }).decode(Buffer.from(record, 'latin1'));
  } catch {
    text = record.replace(/[\x80-\xff]/g, (byte) => `\\x${byte.charCodeAt(0).toString(16)}`);
  }
  return text.replace('\0', ' <- ');
}

function lookAt(top) {
  return {
    head: resolveCommit(top, 'HEAD'),
    branch: tryGit(top, ['symbolic-ref', '-q', 'HEAD']),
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
  const moved = (key) => (before[key] === after[key] ? null : { from: before[key], to: after[key] });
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

// --- The reviewer ---

function commandLine(top, { phase, document }, state) {
  const short = (id) => git(top, ['rev-parse', '--short', id]);
  const { commit, base, head } = state.request;
  const commits = phase === 'implementation' ? `${short(base)}..${short(head)}` : short(commit);
  return `${prefixOf(state.reviewer.cli)}superpowers:external-review review ${phase} ${document} ${commits} `
    + `skill=${state.skill.fingerprint}`;
}

// A new folder for the reviewer's output, outside the working tree. The path as it was
// given is used only once: with a link and ".." in it, it can name another folder.
function makeLogFolder(top, tmpdir) {
  const root = fs.realpathSync.native(tmpdir);
  if (!outside(relativeTo(fs.realpathSync.native(top), root))) {
    throw new Error(`the temporary folder ${root} lies inside the project; set TMPDIR to a folder outside it`);
  }
  return fs.mkdtempSync(path.join(root, 'external-review-run-'));
}

const logsIn = (folder) => ({
  events: path.join(folder, 'events.jsonl'),
  errors: path.join(folder, 'stderr.txt'),
  lastMessage: path.join(folder, 'last-message.txt'),
});

// Starts the reviewer as the leader of a process group of its own. Throws unless it has a
// process id. `exited` is a promise of its exit code and signal.
async function startReviewer(top, round, state, { env, tmpdir }) {
  const { cli, model, effort } = state.reviewer;
  const prompt = commandLine(top, round, state);
  const logFolder = makeLogFolder(top, tmpdir);
  const logs = logsIn(logFolder);
  const { file, args } = reviewerCommand(cli, { top, model, effort, lastMessageFile: logs.lastMessage, prompt });

  const outputs = [];
  try {
    for (const log of [logs.events, logs.errors]) outputs.push(fs.openSync(log, 'w'));
    const child = spawn(file, args, { cwd: top, env, detached: true, stdio: ['ignore', ...outputs] });
    const exited = new Promise((resolve, reject) => {
      child.on('error', reject);
      child.on('exit', (code, signal) => resolve({ code, signal }));
    });
    if (child.pid === undefined) await exited; // throws the reason
    return { pid: child.pid, exited, logFolder };
  } finally {
    for (const output of outputs) fs.closeSync(output);
  }
}

function groupExists(pid) {
  try {
    process.kill(-pid, 0);
    return true;
  } catch (error) {
    return error.code !== 'ESRCH';
  }
}

// Waits for the reviewer and for everything it has left running in its process group.
async function waitForEnd({ pid, exited }, pollMs) {
  const exit = await exited;
  while (groupExists(pid)) await sleep(pollMs);
  return exit;
}

// The text of a log, or null when the reviewer has left none.
function readLog(file) {
  try {
    return fs.readFileSync(file, 'utf8');
  } catch (error) {
    if (error.code === 'ENOENT') return null;
    throw error;
  }
}

// --- The judgment ---

// Whether the last message has one closing line, and that line is the one for this review.
const hasClosingLine = (lastMessage, { phase, round }, review) =>
  isDeepStrictEqual(closingLines(lastMessage ?? ''), [{ round, phase, verdict: review?.verdict, open: review?.open }]);

// Whether the state shows a valid review of the round, and its file is a regular file, not a
// link to one, that holds no response.
function hasNewReview(top, { phase, round, reviewFile }, state) {
  if (state.phase !== phase || state.round !== round || state.reviewFile !== reviewFile) return false;
  if (state.turn !== 'author' || !state.review.valid) return false;
  const stat = fs.lstatSync(path.join(top, reviewFile), { throwIfNoEntry: false });
  return stat?.isFile() === true && !isAnswered(readAt(top, null, reviewFile));
}

// --- The run ---

// Does one run for the author's request. Throws for a wrong call, and then no reviewer was
// started; everything else is in the result.
async function runReviewer(cwd, request, options) {
  const { skillDir, env = process.env, tmpdir = os.tmpdir(), pollMs = 200 } = options;
  if (request.cli === undefined) throw new RequestError('the CLI of the author is missing');
  const { top } = tops(cwd);
  const askState = (own) => computeState(top, { ...request, role: 'author', ...own }, skillDir);

  // A claim that a crash left does not keep the lock from being taken, and our own lock
  // would hide it from the state. The author's next look would report it, and the review
  // of this run could not be taken.
  const claimed = liveLock(top)?.file === claimFile(top);
  const lock = takeLock(top);
  if (lock === null) return { outcome: 'not-started', reason: 'run-in-progress', state: askState() };
  try {
    if (!claimed) return await runLocked(top, request, () => askState({ ownLockPid: process.pid }), { env, tmpdir, pollMs });
  } finally {
    releaseLock(lock);
  }
  return { outcome: 'not-started', reason: 'no-round-due', state: askState() };
}

async function runLocked(top, request, askState, { env, tmpdir, pollMs }) {
  const state = askState();
  const { phase } = request;
  if (phase === 'implementation' ? request.head === undefined : request.commit === undefined) {
    throw new RequestError(phase === 'implementation' ? 'the base and the head are missing' : 'the commit is missing');
  }
  const inTheWay = obstacle(top, request, state);
  if (inTheWay) return { outcome: 'not-started', reason: 'no-round-due', state, ...inTheWay };

  const { round, reviewFile, documents } = state;
  const due = { phase, round, reviewFile, document: phase === 'spec' ? documents.spec : documents.plan };
  const before = lookAt(top);
  let reviewer;
  try {
    reviewer = await startReviewer(top, due, state, { env, tmpdir });
  } catch (error) {
    return { outcome: 'start-failed', error: error.message };
  }
  const exit = await waitForEnd(reviewer, pollMs);

  const { logFolder } = reviewer;
  const logs = logsIn(logFolder);
  const lastMessage = readLog(logs.lastMessage);
  const after = lookAt(top);
  const changed = changesSince(top, before, after, reviewFile);
  const stateAfter = askState();
  const clean = exit.code === 0
    && hasClosingLine(lastMessage, due, stateAfter.review)
    && hasNewReview(top, due, stateAfter)
    && isUnchanged(changed)
    && after.status.includes(untrackedRecord(reviewFile)); // not so under an ignore rule
  return {
    outcome: 'ended',
    phase,
    round,
    reviewFile,
    clean,
    reasons: [],
    exit,
    lastMessage,
    errorOutput: (readLog(logs.errors) ?? '').slice(-ERROR_OUTPUT_LENGTH),
    logFolder,
    changed,
    moved: null,
  };
}

module.exports = { runReviewer, addedBy };
