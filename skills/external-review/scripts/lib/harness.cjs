'use strict';
// One run of the reviewer's CLI for one round, from the lock of the working tree to the
// result. The review file is the reviewer's: the harness never writes or repairs one, and
// only moves it out of the project after a run that is not clean.

const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');

const { tops, resolveCommit, reviewerGitEnv } = require('./git.cjs');
const { RequestError } = require('./request.cjs');
const { claimFile, takeLock, releaseLock, liveLock } = require('./lock.cjs');
const { computeState } = require('./state.cjs');
const { readAt } = require('./documents.cjs');
const { addedBy, isInIndex, lookAt, changesSince } = require('./project-changes.cjs');
const {
  KILL_LASTS_MS, startReviewer, listenForSignals, waitForEnd, logsIn, readEndOfLog,
} = require('./reviewer-process.cjs');
const { lastMessageOf } = require('./reviewers.cjs');
const { statOf, moveReview, dropEmptyFolder, reasonList, judge } = require('./judgment.cjs');

const ERROR_OUTPUT_LENGTH = 4000;
const CUT_WARNING = 'a process outside the reviewer\'s process group may still be running and may still change files';

// --- Whether a round is due ---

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

// --- The run ---

// Does one run for the author's request. Throws for a wrong call, and then no reviewer was
// started; everything else is in the result.
async function runReviewer(cwd, request, options) {
  const {
    skillDir, env = process.env, tmpdir = os.tmpdir(), timeoutMs, unsandboxedClaudeFor, pollMs = 200,
    platform = process.platform,
  } = options;
  if (request.cli === undefined) throw new RequestError('the CLI of the author is missing');
  const { top } = tops(cwd);
  const askState = (own) => computeState(top, { ...request, role: 'author', ...own }, skillDir);

  // A claim that a crash left does not keep the lock from being taken, and our own lock
  // would hide it from the state. The author's next look would report it, and the review
  // of this run could not be taken.
  const found = liveLock(top);
  const claimed = found?.file === claimFile(top);
  // Even the try to take the lock writes to the Git folder, so a lock that is there already
  // is not tried.
  const lock = found === null || claimed ? takeOwnLock(top) : null;
  if (lock === null) return { outcome: 'not-started', reason: 'run-in-progress', state: askState() };
  try {
    if (!claimed) {
      return await runLocked(top, request, () => askState({ ownLockPid: process.pid }),
        { env: reviewerGitEnv(env), tmpdir, timeoutMs, unsandboxedClaudeFor, pollMs, platform });
    }
  } finally {
    release(lock);
  }
  return { outcome: 'not-started', reason: 'no-round-due', state: askState() };
}

// Takes the lock. An error of the system says only which file it could not write, and the
// caller sees nothing else of the run, so the message also says what did not happen and
// what the cause can be. A sandbox is one cause among others, and nothing here can tell.
function takeOwnLock(top) {
  try {
    return takeLock(top);
  } catch (error) {
    if (error.code === undefined) throw error;
    throw new Error(`the lock could not be written: ${error.message}. No reviewer was started. `
      + 'One possible cause is a sandbox that protects the Git folder; if this command ran inside one, '
      + 'run it outside the sandbox.', { cause: error });
  }
}

function release(lock) {
  try {
    releaseLock(lock);
  } catch {
    // No reason to lose the result: the lock is void as soon as this process has ended.
  }
}

// The file under review, from the state of the round that is due.
function documentOf(phase, documents) {
  if (phase === 'document') return documents.document;
  return phase === 'spec' ? documents.spec : documents.plan;
}

// A feature's spec identifies it even when the file under review is its plan.
function useClaudeException(state, value) {
  if (value === undefined) return false;
  const expected = state.phase === 'document'
    ? 'document:' + state.documents.document
    : 'feature:' + state.documents.spec;
  if (state.reviewer.cli !== 'claude' || value !== expected) {
    throw new RequestError('--unsandboxed-claude-for must match the feature or document due for Claude review');
  }
  return true;
}

async function runLocked(top, request, askState, { timeoutMs, unsandboxedClaudeFor, pollMs, ...start }) {
  const state = askState();
  const { phase } = request;
  if (phase === 'implementation' ? request.head === undefined : request.commit === undefined) {
    throw new RequestError(phase === 'implementation' ? 'the base and the head are missing' : 'the commit is missing');
  }
  const inTheWay = obstacle(top, request, state);
  if (inTheWay) return { outcome: 'not-started', reason: 'no-round-due', state, ...inTheWay };
  const unsandboxedClaude = useClaudeException(state, unsandboxedClaudeFor);

  const { round, reviewFile, documents, config: { timeoutMinutes } } = state;
  const due = {
    phase,
    round,
    reviewFile,
    document: documentOf(phase, documents),
    folderIsNew: nothingAt(top, path.posix.dirname(reviewFile)),
  };
  const before = lookAt(top);
  // From before the start until the result is there: a signal that comes while the run is
  // judged changes nothing any more, and must not cost the result.
  const signals = listenForSignals();
  try {
    let reviewer;
    try {
      reviewer = await startReviewer(top, due, state, { ...start, unsandboxedClaude });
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

// Whether nothing is at the path. A path that cannot be looked at counts as taken.
function nothingAt(top, file) {
  try {
    return statOf(top, file) === undefined;
  } catch {
    return false;
  }
}

// The result of a run that was started. Nothing that fails here may throw.
function conclude(top, due, before, { cut, exit, isGone }, { child, logFolder, cli }, askState) {
  const { phase, round, reviewFile } = due;
  const logs = logsIn(logFolder);
  const { reasons, report, attempt } = reasonList();
  if (cut) report(cut.outcome, cut.message);
  if (!isGone) {
    report('group-not-ended', `the process group ${child.pid} is still there ${KILL_LASTS_MS / 1000} s after SIGKILL`);
  }

  // Each reviewer leaves its last message in its own way, and some say there that the run
  // failed. That counts whatever the last message is.
  const lastMessage = attempt(() => lastMessageOf(cli, logs));
  if (lastMessage?.error) report('reviewer-error', lastMessage.error);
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
    // The first round of a document makes the folder of its reviews. Without a review in it,
    // the run leaves none behind. A folder that was there before the run is not touched.
    if (due.folderIsNew) attempt(() => dropEmptyFolder(top, path.posix.dirname(reviewFile)));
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

module.exports = { runReviewer };
