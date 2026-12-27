'use strict';
// The process of the reviewer's CLI: its start in a process group of its own, the wait for
// the group and its end at the timeout or on a signal, and the logs it leaves.

const { spawn } = require('node:child_process');
const fs = require('node:fs');
const path = require('node:path');
const { setTimeout: sleep } = require('node:timers/promises');

const { git } = require('./git.cjs');
const { outside, relativeTo } = require('./request.cjs');
const { reviewerCommand, prefixOf } = require('./reviewers.cjs');

// How long a process group has to end after SIGTERM, and then after SIGKILL.
const TERM_LASTS_MS = 5000;
const KILL_LASTS_MS = 10000;
// A timer with a longer time fires at once, so a longer wait takes several.
const LONGEST_TIMER_MS = 2 ** 31 - 1;
const END_SIGNALS = ['SIGTERM', 'SIGINT', 'SIGHUP'];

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
  const timeUp = async () => {
    for (let left = timeoutMs; left > 0; left -= LONGEST_TIMER_MS) await pause(Math.min(left, LONGEST_TIMER_MS));
    return { outcome: 'timed-out', message: `the reviewer had not ended after ${timeoutMinutes} min` };
  };
  const isGoneWithin = (ms) => Promise.race([gone.then(() => true), pause(ms, false)]);

  try {
    const cut = await Promise.race([gone, told, timeUp()]);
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

module.exports = {
  KILL_LASTS_MS, startReviewer, listenForSignals, waitForEnd, logsIn, readLog, readEndOfLog,
};
