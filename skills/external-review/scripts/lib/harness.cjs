'use strict';
// One run of the reviewer's CLI for one round, from the lock of the working tree to the
// result. The review file is the reviewer's: the harness never writes or repairs one, and
// only moves it out of the project after a run that is not clean.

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
const { isAnswered, parseReview } = require('./review-file.cjs');
const { closingLines } = require('./closing-line.cjs');
const { reviewerCommand, prefixOf } = require('./reviewers.cjs');

const ERROR_OUTPUT_LENGTH = 4000;
// How long a process group has to end after SIGTERM, and then after SIGKILL.
const TERM_LASTS_MS = 5000;
const KILL_LASTS_MS = 10000;
// A timer with a longer time fires at once.
const LONGEST_TIMER_MS = 2 ** 31 - 1;
const END_SIGNALS = ['SIGTERM', 'SIGINT', 'SIGHUP'];
const CUT_WARNING = 'a process outside the reviewer\'s process group may still be running and may still change files';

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

function closeQuietly(file) {
  try {
    fs.closeSync(file);
  } catch {
    // Once the reviewer runs, this must not pass for a failed start. Before, there is an
    // error already.
  }
}

// Starts the reviewer as the leader of a process group of its own. Throws unless it has a
// process id. `exited` is a promise of its exit code and signal.
async function startReviewer(top, round, state, { env, tmpdir, platform }) {
  if (platform === 'win32') throw new Error('the reviewer cannot be started on Windows, which has no process groups');
  const { cli, model, effort } = state.reviewer;
  const prompt = commandLine(top, round, state);
  const logFolder = makeLogFolder(top, tmpdir);
  const logs = logsIn(logFolder);
  const { file, args } = reviewerCommand(cli, { top, model, effort, lastMessageFile: logs.lastMessage, prompt });

  const outputs = [];
  try {
    for (const log of [logs.events, logs.errors]) outputs.push(fs.openSync(log, 'w'));
    const child = spawn(file, args, { cwd: top, env, detached: true, stdio: ['ignore', ...outputs] });
    const failed = new Promise((resolve) => child.on('error', resolve));
    const exited = new Promise((resolve) => child.on('exit', (code, signal) => resolve({ code, signal })));
    if (child.pid === undefined) throw await failed;
    return { child, exited, logFolder };
  } finally {
    for (const output of outputs) closeQuietly(output);
  }
}

// Sends the signal to the process group. False when nothing of the group is left. Any other
// failure shows in the group still being there.
function signalGroup(pid, signal) {
  try {
    process.kill(-pid, signal);
    return true;
  } catch (error) {
    return error.code !== 'ESRCH';
  }
}

const groupExists = (pid) => signalGroup(pid, 0);

// Keeps a signal from ending the harness. `told` is a promise of the first one, as a cut.
function listenForSignals() {
  let listener;
  const told = new Promise((resolve) => {
    listener = (signal) => resolve({
      outcome: 'harness-ended', message: `the harness was told to end by ${signal} while the reviewer ran`,
    });
  });
  for (const signal of END_SIGNALS) process.on(signal, listener);
  const stop = () => {
    for (const signal of END_SIGNALS) process.off(signal, listener);
  };
  return { told, stop };
}

// Waits for the reviewer and for everything it has left running in its process group, and
// ends the group when the time is up or the harness is told to end. `cut` says which of the
// two it was, and is null for a group that ended by itself. `exit` is null and `isGone` is
// false when even SIGKILL did not help.
async function waitForEnd({ child, exited }, { told, timeoutMs, timeoutMinutes, pollMs }) {
  const { pid } = child;
  const timers = new AbortController();
  const pause = (ms, value) => sleep(ms, value, { signal: timers.signal });
  let exit = null;
  const gone = (async () => {
    exit = await exited;
    while (groupExists(pid)) await pause(pollMs);
    return null;
  })();
  gone.catch(() => {}); // its pause is aborted when the wait is given up
  const isGoneWithin = (ms) => Promise.race([gone.then(() => true), pause(ms, false)]);

  try {
    const timeUp = { outcome: 'timed-out', message: `the reviewer had not ended after ${timeoutMinutes} min` };
    const cut = await Promise.race([gone, told, pause(Math.min(timeoutMs, LONGEST_TIMER_MS), timeUp)]);
    // Between two looks at the group it can have ended by itself.
    if (cut === null || !signalGroup(pid, 'SIGTERM')) {
      await gone;
      return { cut: null, exit, isGone: true };
    }
    let isGone = await isGoneWithin(TERM_LASTS_MS);
    if (!isGone) {
      signalGroup(pid, 'SIGKILL');
      isGone = await isGoneWithin(KILL_LASTS_MS);
    }
    if (!isGone) child.unref(); // it would keep this process from ending
    return { cut, exit, isGone };
  } finally {
    timers.abort();
  }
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

// The last characters of a log, without reading the rest of it.
function readEndOfLog(file, length) {
  if (!fs.existsSync(file)) return '';
  const log = fs.openSync(file, 'r');
  try {
    const { size } = fs.fstatSync(log);
    const bytes = Buffer.alloc(Math.min(size, 4 * length)); // a character has at most 4 bytes
    const read = fs.readSync(log, bytes, 0, bytes.length, size - bytes.length);
    return bytes.toString('utf8', 0, read).slice(-length);
  } finally {
    fs.closeSync(log);
  }
}

// --- The review file ---

const statOf = (top, file) => fs.lstatSync(path.join(top, file), { throwIfNoEntry: false });

// Whether the path is a regular file that is not in the index. The query names such a file
// also when an ignore rule covers it. It does not look at the history: a committed file that
// was taken out of the index is named too, and `changed.review` tells it apart.
const isUntrackedFile = (top, file) => statOf(top, file)?.isFile() === true
  && git(top, ['--literal-pathspecs', 'ls-files', '--others', '-z', '--', file]) === `${file}\0`;

// Moves the review into the log folder and returns its new path, or null when there is
// nothing to move: a folder, a link, and a file in the index or in a commit stay where they
// are. Without `changed` the history is asked here, and a failure of that keeps the file.
function moveReview(top, reviewFile, logFolder, changed) {
  if (!statOf(top, reviewFile)?.isFile()) return null;
  const isTracked = changed === null ? addedBy(top, reviewFile) !== null : changed.review !== null;
  if (isTracked || !isUntrackedFile(top, reviewFile)) return null;
  const [from, to] = [path.join(top, reviewFile), path.join(logFolder, path.basename(reviewFile))];
  try {
    fs.renameSync(from, to);
  } catch (error) {
    if (error.code !== 'EXDEV') throw error; // the log folder is on another file system
    fs.copyFileSync(from, to);
    fs.unlinkSync(from);
  }
  return to;
}

// --- The judgment ---

// The reasons why a run is not clean. attempt() returns what the look returns; a look that
// throws gives null and a reason. Two looks can fail for one cause, which is named once.
function reasonList() {
  const reasons = [];
  const report = (code, message) => reasons.push({ code, message });
  const attempt = (look) => {
    try {
      return look();
    } catch (error) {
      const reason = { code: 'check-failed', message: error.message };
      if (!reasons.some((other) => isDeepStrictEqual(other, reason))) reasons.push(reason);
      return null;
    }
  };
  return { reasons, report, attempt };
}

function checkExit({ code, signal }, report) {
  if (signal !== null) report('signal', `the reviewer was ended by the signal ${signal}`);
  else if (code !== 0) report('exit-code', `the reviewer ended with exit code ${code}`);
}

const lineOf = ({ round, phase, verdict, open }) => `Review ${round} of the ${phase}: ${verdict}. `
  + `${Object.entries(open).map(([severity, count]) => `${severity}: ${count}`).join(', ')}.`;

// The last message has to hold one closing line, the one for this round and this review.
// Without a readable header there is no verdict and there are no counts to compare it with.
function checkLastMessage(lastMessage, { phase, round }, header, report) {
  if (lastMessage === null || lastMessage.trim() === '') {
    report('no-last-message', `the reviewer's last message is ${lastMessage === null ? 'missing' : 'empty'}`);
    return;
  }
  const isRefusal = lastMessage.trimStart().startsWith('skill-mismatch:');
  if (isRefusal) report('refused', `the reviewer refused: ${lastMessage.trim()}`);

  const lines = closingLines(lastMessage);
  const wanted = { round, phase, ...(header && { verdict: header.verdict, open: header.open }) };
  const shown = header ? lineOf(wanted) : `Review ${round} of the ${phase}: …`;
  const isWanted = (line) => isDeepStrictEqual(header ? line : { round: line.round, phase: line.phase }, wanted);
  const others = lines.filter((line) => !isWanted(line));
  if (lines.length === 0 && !isRefusal) {
    report('no-closing-line', `the last message has no closing line; expected "${shown}"`);
  }
  if (lines.length > 1) {
    report('closing-line-repeated', `the last message has ${lines.length} closing lines; expected one, "${shown}"`);
  }
  if (others.length > 0) {
    report('closing-line-differs',
      `the closing line is ${others.map((line) => `"${lineOf(line)}"`).join(' and ')}; expected "${shown}"`);
  }
}

// Why the state after the run shows no valid review of the round, or null when it does. A
// link does not count, also when it leads to a valid review. Without a state, only the file
// itself is looked at.
function reviewFault(top, { phase, round, reviewFile }, state) {
  const stat = statOf(top, reviewFile);
  if (stat === undefined) return `there is no file at ${reviewFile}`;
  if (!stat.isFile()) return `${reviewFile} is ${stat.isSymbolicLink() ? 'a link' : 'not a regular file'}`;
  if (state === null) return null;
  if (state.phase !== phase || state.round !== round || state.reviewFile !== reviewFile) {
    const problems = state.problems.map((problem) => `; ${problem.message}`).join('');
    return `the state does not show round ${round} of the ${phase} as the one under review any more${problems}`;
  }
  return state.review.valid ? null : `${reviewFile}: ${state.review.errors.join('; ')}`;
}

const shortBranch = (branch) => branch?.replace(/^refs\/heads\//, '') ?? 'a detached HEAD';

function describeChanges({ status, head, branch, review }) {
  const facts = [];
  if (status.length > 0) facts.push(`${status.length} difference${status.length === 1 ? '' : 's'} in git status`);
  if (head) facts.push(`HEAD from ${head.from} to ${head.to}`);
  if (branch) facts.push(`the branch from ${shortBranch(branch.from)} to ${shortBranch(branch.to)}`);
  if (review) facts.push(`${review.path} is ${review.commit ? `in the commit ${review.commit}` : 'staged'}`);
  return facts.join('; ');
}

// Reports every reason why the run is not clean, so none for a clean one. What could not be
// looked at is null, and has its reason already. `lastMessage` is { text }, where the text
// is null when there is no such file.
function judge(top, due, { exit, lastMessage, text, state, after, changed }, { report, attempt }) {
  const { reviewFile } = due;

  if (exit !== null) checkExit(exit, report);
  const header = text === null ? null : parseReview(text).header;
  if (lastMessage !== null) checkLastMessage(lastMessage.text, due, header, report);
  const fault = attempt(() => reviewFault(top, due, state));
  if (fault !== null) report('no-valid-review', fault);
  if (text !== null && isAnswered(text)) report('review-answered', `${reviewFile} already holds a response of the author`);
  if (changed === null) return;
  // The author could not commit its response to such a review: git add refuses the file.
  const isListed = changed.review !== null || after.status.includes(untrackedRecord(reviewFile));
  if (!isListed && attempt(() => isUntrackedFile(top, reviewFile))) {
    report('review-not-listed', `git status has no entry for the new file ${reviewFile}; an ignore rule is the likely cause`);
  }
  if (!isUnchanged(changed)) report('project-changed', `the project changed during the run: ${describeChanges(changed)}`);
}

// --- The run ---

// Does one run for the author's request. Throws for a wrong call, and then no reviewer was
// started; everything else is in the result.
async function runReviewer(cwd, request, options) {
  const {
    skillDir, env = process.env, tmpdir = os.tmpdir(), timeoutMs, pollMs = 200, platform = process.platform,
  } = options;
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
    if (!claimed) {
      return await runLocked(top, request, () => askState({ ownLockPid: process.pid }),
        { env, tmpdir, timeoutMs, pollMs, platform });
    }
  } finally {
    release(lock);
  }
  return { outcome: 'not-started', reason: 'no-round-due', state: askState() };
}

function release(lock) {
  try {
    releaseLock(lock);
  } catch {
    // No reason to lose the result: the lock is void as soon as this process has ended.
  }
}

async function runLocked(top, request, askState, { timeoutMs, pollMs, ...start }) {
  const state = askState();
  const { phase } = request;
  if (phase === 'implementation' ? request.head === undefined : request.commit === undefined) {
    throw new RequestError(phase === 'implementation' ? 'the base and the head are missing' : 'the commit is missing');
  }
  const inTheWay = obstacle(top, request, state);
  if (inTheWay) return { outcome: 'not-started', reason: 'no-round-due', state, ...inTheWay };

  const { round, reviewFile, documents, config: { timeoutMinutes } } = state;
  const due = { phase, round, reviewFile, document: phase === 'spec' ? documents.spec : documents.plan };
  const before = lookAt(top);
  // From before the start until the result is there: a signal that comes while the run is
  // judged changes nothing any more, and must not cost the result.
  const signals = listenForSignals();
  try {
    let reviewer;
    try {
      reviewer = await startReviewer(top, due, state, start);
    } catch (error) {
      return { outcome: 'start-failed', error: error.message };
    }
    const end = await waitForEnd(reviewer,
      { told: signals.told, timeoutMs: timeoutMs ?? timeoutMinutes * 60000, timeoutMinutes, pollMs });
    const result = conclude(top, due, before, end, reviewer, askState);
    return end.cut?.outcome === 'timed-out' ? { ...result, timeoutMinutes } : result;
  } finally {
    signals.stop();
  }
}

// The result of a run that was started. Nothing that fails here may throw.
function conclude(top, due, before, { cut, exit, isGone }, { child, logFolder }, askState) {
  const { phase, round, reviewFile } = due;
  const logs = logsIn(logFolder);
  const { reasons, report, attempt } = reasonList();
  if (cut) report(cut.outcome, cut.message);
  if (!isGone) {
    report('group-not-ended', `the process group ${child.pid} is still there ${KILL_LASTS_MS / 1000} s after SIGKILL`);
  }

  const lastMessage = attempt(() => ({ text: readLog(logs.lastMessage) }));
  const errorOutput = attempt(() => readEndOfLog(logs.errors, ERROR_OUTPUT_LENGTH)) ?? '';
  const after = attempt(() => lookAt(top));
  const changed = after && attempt(() => changesSince(top, before, after, reviewFile));
  const state = attempt(askState);
  const text = attempt(() => (statOf(top, reviewFile)?.isFile() ? readAt(top, null, reviewFile) : null));
  attempt(() => judge(top, due, { exit, lastMessage, text, state, after, changed }, { report, attempt }));

  const clean = reasons.length === 0;
  let moved = null;
  if (!clean) {
    try {
      moved = moveReview(top, reviewFile, logFolder, changed);
    } catch (error) {
      report('move-failed', `${reviewFile} stays in the project, it could not be moved to ${logFolder}: ${error.message}`);
    }
  }
  return {
    outcome: cut?.outcome ?? 'ended',
    phase,
    round,
    reviewFile,
    clean,
    reasons,
    exit: exit ?? { code: null, signal: null },
    lastMessage: lastMessage?.text ?? null,
    errorOutput,
    logFolder,
    changed,
    moved,
    ...(cut && { warning: CUT_WARNING }),
  };
}

module.exports = { runReviewer, addedBy };
