'use strict';
// A stand-in for the reviewer CLI: an executable `codex` or `claude` in a folder of its own,
// which is the whole PATH of `env`. Each call does what the next behavior of the list says. It
// is told nothing about the round when the test is set up: like a real reviewer it reads the
// command it is called with and asks the state script.

const { execFileSync, spawn } = require('node:child_process');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { setTimeout: sleep } = require('node:timers/promises');

const { checkForPath, notOnPath, reviewText, SKILL_DIR, handedDownGit } = require('./repo.cjs');
const { parseReview } = require(path.join(SKILL_DIR, 'scripts/lib/review-file.cjs'));
const { phaseNames } = require(path.join(SKILL_DIR, 'scripts/lib/state-checks.cjs'));

const POLL_MS = 20;
const DEFAULT_MAX_MS = 30000;
// For the calls the stand-in makes itself: a Git or a state script that hangs is ended, and the
// stand-in fails. Only the process that was called is ended. What a Git has started through a
// shell stays in the stand-in's group, and the harness waits for it until its own timeout: a
// test with such a command sets that one, through the options of `run` in auto-project.cjs.
const DEADLINE = { timeout: DEFAULT_MAX_MS, killSignal: 'SIGKILL' };

const BEHAVIORS = 'behaviors.json';
const COUNTER = 'calls';
const MISSING = 'missing-';

// The files of a call are read while the stand-in runs, so none may be seen empty.
function writeWhole(file, text) {
  fs.writeFileSync(`${file}.new`, text);
  fs.renameSync(`${file}.new`, file);
}

const readNumber = (file) => (fs.existsSync(file) ? Number(fs.readFileSync(file, 'utf8')) : 0);

// Throws when the file is not there in time, so that no test waits for ever.
async function waitForFile(file, maxMs = DEFAULT_MAX_MS) {
  const end = Date.now() + maxMs;
  while (!fs.existsSync(file)) {
    if (Date.now() > end) throw new Error(`${file} is not there after ${maxMs} ms`);
    await sleep(POLL_MS);
  }
}

// --- The test's side ---

const folders = new Set();

// The output of a missing tool can end up in a log that no failure shows, so what was
// missing is said here too, before auto-project.cjs removes the folder that holds the notes.
process.prependListener('exit', () => {
  const missing = new Set();
  for (const dir of folders) {
    if (fs.existsSync(dir)) {
      for (const name of fs.readdirSync(dir)) if (name.startsWith(MISSING)) missing.add(name.slice(MISSING.length));
    }
    fs.rmSync(dir, { recursive: true, force: true });
  }
  for (const tool of missing) fs.writeSync(2, `${notOnPath(tool)}\n`);
});

// Sends SIGKILL to the group. False when it is gone, and for a number that names none: a
// signal to group 0 goes to the caller's own, and one to "group" 1 to every process.
function killGroup(pid) {
  if (!Number.isInteger(pid) || pid <= 1) return false;
  try {
    process.kill(-pid, 'SIGKILL');
    return true;
  } catch (error) {
    if (error.code === 'ESRCH') return false;
    throw error;
  }
}

// What the harness, the scripts and the shell commands of the tests call by name. They get
// links to these and not the caller's PATH, on which there can be a real reviewer: the
// search would go on to it whenever the stand-in cannot be run.
// Git is needed always. One of the others that is missing fails only where it is called.
const TOOLS = ['git', 'sh', 'chmod', 'mkfifo', 'mv', 'touch'];

// The stand-in and the stubs for missing tools start through it, as their first lines have it.
const ENV = '/usr/bin/env';

// Puts a link to the caller's tool in the folder. False when the caller has none.
function linkTool(tool, dir) {
  for (const folder of process.env.PATH.split(path.delimiter).filter(path.isAbsolute)) {
    const file = path.join(folder, tool);
    try {
      fs.accessSync(file, fs.constants.X_OK);
      if (!fs.statSync(file).isFile()) continue;
    } catch {
      continue; // the next folder can have it
    }
    fs.symlinkSync(file, path.join(dir, tool));
    return true;
  }
  return false;
}

// Stands in for a missing tool: a call leaves a note, says what is missing and fails. A
// first line with the path of Node in it would not do for a path with a space.
function replaceTool(tool, dir) {
  fs.writeFileSync(path.join(dir, tool), `#!/usr/bin/env node
    require('node:fs').writeFileSync(${JSON.stringify(path.join(dir, `${MISSING}${tool}`))}, '');
    console.error(${JSON.stringify(notOnPath(tool))});
    process.exitCode = 127;
  `, { mode: 0o755 });
}

// The arguments the harness calls claude with, written out here and not taken from it.
const CLAUDE_SETTINGS = '{"sandbox":{"enabled":true,"allowUnsandboxedCommands":false,"failIfUnavailable":true}}';
const claudeArgs = (prompt, ...settings) => ['-p', prompt, '--setting-sources', 'user', '--settings', CLAUDE_SETTINGS,
  '--permission-mode', 'acceptEdits', '--allowedTools', 'Bash', 'Read', 'Glob', 'Grep',
  '--no-session-persistence', '--output-format', 'stream-json', '--verbose', ...settings];

const fakeCodex = (...behaviors) => fake('codex', behaviors);

// As fakeCodex, for the CLI that prints its last message as result lines. `cwd(n)` is the
// working folder of call n, which is all that tells this CLI where the project is.
function fakeClaude(...behaviors) {
  const made = fake('claude', behaviors);
  return { ...made, cwd: (n) => fs.readFileSync(path.join(made.dir, `cwd-${n}`), 'utf8') };
}

function fake(name, behaviors) {
  if (!fs.existsSync(ENV)) throw new Error(`the tests need ${ENV}, and it is not there`);
  const dir = fs.realpathSync(fs.mkdtempSync(path.join(os.tmpdir(), 'fake-codex-')));
  folders.add(dir);
  checkForPath(dir);
  fs.symlinkSync(process.execPath, path.join(dir, 'node'));
  for (const tool of TOOLS) {
    if (linkTool(tool, dir)) continue;
    if (tool === 'git') throw new Error(notOnPath(tool));
    replaceTool(tool, dir);
  }
  fs.writeFileSync(path.join(dir, BEHAVIORS), JSON.stringify(behaviors));
  // The first line as in replaceTool: it finds Node through the link above.
  fs.writeFileSync(path.join(dir, name),
    `#!/usr/bin/env node\nrequire(${JSON.stringify(__filename)}).standIn();\n`, { mode: 0o755 });

  const numbersIn = (pattern) => fs.readdirSync(dir).filter((name) => pattern.test(name))
    .map((name) => readNumber(path.join(dir, name)));
  return {
    dir,
    env: {
      ...process.env,
      PATH: dir,
      FAKE_CODEX_DIR: dir,
      FAKE_CODEX_STATE: path.join(SKILL_DIR, 'scripts/state.cjs'),
    },
    argv: (n) => JSON.parse(fs.readFileSync(path.join(dir, `argv-${n}.json`), 'utf8')),
    calls: () => readNumber(path.join(dir, COUNTER)),
    pids: () => numbersIn(/^pid-\d+$/),
    // Also ends the detached children, which have groups of their own. It waits without
    // blocking: a killed child of this process keeps its group until Node has reaped it.
    async killAll() {
      const end = Date.now() + 10000;
      while (numbersIn(/^(?:pid|child)-\d+$/).map(killGroup).includes(true)) {
        if (Date.now() > end) throw new Error('a group of the stand-in does not end');
        await sleep(POLL_MS);
      }
    },
    cleanup() {
      fs.rmSync(dir, { recursive: true, force: true });
      folders.delete(dir);
    },
  };
}

// --- The stand-in's side ---

function stop(code, message) {
  fs.writeSync(2, `${message}\n`);
  process.exit(code);
}

function writeAll(fd, bytes) {
  for (let done = 0; done < bytes.length;) done += fs.writeSync(fd, bytes, done);
}

// A stand-in that nobody releases ends here, and does nothing more.
const waitForRelease = (file, maxMs) =>
  waitForFile(file, maxMs).catch((error) => stop(98, error.message));

// Where each CLI is told the project and the command. Claude Code has no option for the
// folder: it works where it is started.
const CALLS = {
  codex: (after, argv) => ({ top: after('--cd'), prefix: '$', command: argv.at(-1) }),
  claude: (after) => ({ top: process.cwd(), prefix: '/', command: after('-p') }),
};

// What the arguments ask for, with the round and the review file from the state script.
function readRequest(kind, argv) {
  const after = (name) => argv[argv.indexOf(name) + 1];
  const { top, prefix, command } = CALLS[kind](after, argv);
  if (!command.startsWith(`${prefix}superpowers:external-review review `)) stop(97, `not a review command: ${command}`);
  const [, phase, document, commits, skill] = /^.superpowers:external-review review (\S+) (.+) (\S+) skill=(\S+)$/.exec(command);
  const [base, commit] = commits.includes('..') ? commits.split('..') : [undefined, commits];
  const named = base === undefined ? ['--commit', commit] : ['--base', base, '--head', commit];
  const state = JSON.parse(execFileSync(process.execPath, [
    process.env.FAKE_CODEX_STATE, '--role', 'reviewer', '--phase', phase, '--document', document,
    ...named, `--skill=${skill}`, '-C', top,
  ], { encoding: 'utf8', ...DEADLINE }));
  const { round, reviewFile, earlierReviews } = state;
  return { top, lastMessageFile: after('--output-last-message'), phase, commit, base, round, reviewFile, earlierReviews };
}

// The recheck of every finding of the previous review. The first of this review's findings
// carries on the first upheld one, and so on.
function recheckOf({ top, phase, round, earlierReviews }, upheld) {
  if (round === 1) return undefined;
  const previous = execFileSync('git', ['cat-file', 'blob', `HEAD:${earlierReviews.at(-1)}`],
    { cwd: top, encoding: 'utf8', ...DEADLINE });
  return parseReview(previous, phaseNames(phase)).findings.map(({ number }) => {
    const id = `${round - 1}.${number}`;
    return { id, status: upheld.includes(id) ? `open: ${upheld.indexOf(id) + 1}` : 'resolved' };
  });
}

function renderReview(request, review) {
  if ('text' in review) return review;
  const { verdict = 'approved', findings = [], upheld = [], response, base = request.base } = review;
  const { phase, round, commit } = request;
  const recheck = recheckOf(request, upheld);
  return {
    path: request.reviewFile,
    text: reviewText({ phase, round, commit, base, verdict, findings, recheck, upheld, response }),
  };
}

function closingLineOf(text, phase) {
  const { header } = parseReview(text, phaseNames(phase));
  if (header === null) return null;
  const counts = Object.entries(header.open).map(([severity, count]) => `${severity}: ${count}`);
  return `Review ${header.round} of the ${header.phase}: ${header.verdict}. ${counts.join(', ')}.`;
}

function writeIn(top, { path: file, text }) {
  fs.mkdirSync(path.dirname(path.join(top, file)), { recursive: true });
  fs.writeFileSync(path.join(top, file), text);
}

function startChild({ delayMs, edit, detached = false }, top, pidFile) {
  const code = `
    const [delay, file, text] = process.argv.slice(1);
    setTimeout(() => { if (file) require('node:fs').writeFileSync(file, text); }, Number(delay));`;
  const change = edit ? [path.join(top, edit.path), edit.text] : [];
  const child = spawn(process.execPath, ['-e', code, String(delayMs), ...change], { detached, stdio: 'ignore' });
  if (detached) writeWhole(pidFile, String(child.pid));
  child.unref();
}

// The result lines of a call as claude: those the behavior names, or one with the last
// message, or none.
function resultLines({ results, lastMessage }, line) {
  const named = results ?? (lastMessage === null ? [] : [{ text: lastMessage }]);
  return named.map(({ text, isError }) => ({
    type: 'result',
    subtype: isError ? 'error_during_execution' : 'success',
    is_error: Boolean(isError),
    ...(text === undefined ? {} : { result: text.replaceAll('{line}', () => line) }),
  }));
}

const printEvent = (event) => writeAll(1, Buffer.from(`${JSON.stringify(event)}\n`));

async function standIn() {
  // A reviewer works with the settings for Git that it was started with. repo.cjs keeps them
  // out of the tests.
  Object.assign(process.env, handedDownGit);
  // The name it was called by says which CLI it stands in for.
  const kind = path.basename(process.argv[1]);
  const argv = process.argv.slice(2);
  const own = (name) => path.join(process.env.FAKE_CODEX_DIR, name);
  const call = readNumber(own(COUNTER)) + 1;
  writeWhole(own(`pid-${call}`), String(process.pid));
  writeWhole(own(`argv-${call}.json`), JSON.stringify(argv));
  writeWhole(own(COUNTER), String(call));
  const behavior = JSON.parse(fs.readFileSync(own(BEHAVIORS), 'utf8'))[call - 1];
  if (behavior === undefined) stop(99, 'no behavior left');

  if (kind === 'claude') writeWhole(own(`cwd-${call}`), process.cwd());
  const request = readRequest(kind, argv);
  const { top, lastMessageFile } = request;
  if (kind === 'claude') printEvent({ type: 'system', subtype: 'init' });
  const git = (...args) => execFileSync('git', args, { cwd: top, stdio: ['ignore', 'ignore', 'inherit'], ...DEADLINE });
  let line = null;

  if (behavior.stdoutBytes) writeAll(1, Buffer.alloc(behavior.stdoutBytes, 'x'));
  if (behavior.ignoreSigterm) process.on('SIGTERM', () => {});
  if (behavior.waitBefore) {
    fs.writeFileSync(own(`ready-${call}`), '');
    await waitForRelease(behavior.waitBefore, behavior.maxMs);
  }
  if (behavior.review) {
    const review = renderReview(request, behavior.review);
    writeIn(top, review);
    line = closingLineOf(review.text, request.phase);
  }
  if (behavior.link) {
    // A review's folder is not there before its first round.
    fs.mkdirSync(path.dirname(path.join(top, behavior.link.path)), { recursive: true });
    fs.symlinkSync(behavior.link.target, path.join(top, behavior.link.path));
  }
  if (behavior.edit) writeIn(top, behavior.edit);
  if (behavior.remove) fs.rmSync(path.join(top, behavior.remove), { recursive: true });
  if (behavior.stage) git('add', '--', ...behavior.stage);
  if (behavior.commit) {
    git('add', '--', ...behavior.commit);
    git('commit', '-q', '-m', 'by the reviewer', '--', ...behavior.commit);
  }
  for (const args of behavior.git ?? []) git(...args);
  if (behavior.breakFile) {
    fs.rmSync(behavior.breakFile);
    fs.symlinkSync('nowhere', behavior.breakFile);
  }
  // These two are about the file with the last message, which only codex writes.
  if (kind === 'codex' && behavior.lastMessageFolder) fs.mkdirSync(lastMessageFile);
  if (kind === 'codex' && behavior.removeLogFolder) fs.rmSync(path.dirname(lastMessageFile), { recursive: true });
  if (behavior.child) startChild(behavior.child, top, own(`child-${call}`));
  if (behavior.waitFor) await waitForRelease(behavior.waitFor, behavior.maxMs);
  if (behavior.sleepMs) await sleep(behavior.sleepMs);

  // JSON has no undefined, so a behavior without the key is one that leaves the default.
  const { lastMessage = line && `{line}\nWritten to ${request.reviewFile}.` } = behavior;
  if (kind === 'claude') {
    resultLines({ ...behavior, lastMessage }, line).forEach(printEvent);
  } else if (lastMessage !== null && !behavior.removeLogFolder) {
    fs.writeFileSync(lastMessageFile, lastMessage.replaceAll('{line}', () => line));
  }
  if (behavior.stderr) writeAll(2, Buffer.from(behavior.stderr));
  if (behavior.signal) {
    process.kill(process.pid, behavior.signal);
    await sleep(DEFAULT_MAX_MS); // until the signal arrives
  }
  process.exit(behavior.exit ?? 0);
}

module.exports = { TOOLS, linkTool, fakeCodex, fakeClaude, claudeArgs, waitForFile, standIn };
