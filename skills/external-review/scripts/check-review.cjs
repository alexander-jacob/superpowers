'use strict';
// Checks one review file against the request it should answer.

const fs = require('node:fs');
const path = require('node:path');
const { parseArgs } = require('node:util');

// The skill this script was called in. process.argv[1] is the path of the call with
// its links intact; __dirname would be the folder that a linked file is really in.
const SKILL_DIR = path.resolve(process.argv[1], '../..');
const LIB = path.join(SKILL_DIR, 'scripts/lib');

// The real path of SKILL_DIR, set by checkStart().
let root;

// The modules of the skill. main() loads them once the scripts are known to be in place.
let config;
let git;
let reviews;

const USAGE = 'usage: node check-review.cjs <review-file> --phase <phase> --round <n> '
  + '--commit <id> [--base <id>] [-C <dir>]';

class UsageError extends Error {}

function readRequest(argv) {
  const { values, positionals } = parseArgs({
    args: argv,
    allowPositionals: true,
    options: {
      phase: { type: 'string' },
      round: { type: 'string' },
      commit: { type: 'string' },
      base: { type: 'string' },
      dir: { type: 'string', short: 'C' },
    },
  });
  const { phase, round = '', commit, base, dir = '.' } = values;
  if (positionals.length !== 1) throw new UsageError('name exactly one review file');
  if (!config.PHASES.includes(phase)) throw new UsageError(`--phase must be one of ${config.PHASES.join(', ')}`);
  if (!/^[1-9]\d*$/.test(round)) throw new UsageError('--round must be a number from 1');
  if (commit === undefined) throw new UsageError('--commit is missing');
  if ((base !== undefined) !== (phase === 'implementation')) {
    throw new UsageError('--base is required for implementation and allowed only there');
  }
  if (!fs.statSync(dir, { throwIfNoEntry: false })?.isDirectory()) {
    throw new UsageError(`-C ${dir} is not a folder`);
  }

  const fullId = (name, id) => {
    const full = git.resolveCommit(dir, id);
    if (full === null) throw new UsageError(`${name} ${id} names no commit`);
    return full;
  };
  const expected = { phase, round: Number(round), commit: fullId('--commit', commit) };
  if (base !== undefined) expected.base = fullId('--base', base);

  const file = path.resolve(dir, positionals[0]);
  if (expected.round > 1 && !file.endsWith(`review-${expected.round}.md`)) {
    throw new UsageError(`the file of round ${round} must end in "review-${round}.md"`);
  }
  return { dir, file, expected };
}

// The previous round as committed; local edits must not change the outcome.
// The phase names a review of the phase may use; undefined takes the feature's three.
const phasesOf = (phase) => (phase === config.DOCUMENT_PHASE ? [config.DOCUMENT_PHASE] : undefined);

function previousReview(file, round, phase) {
  if (round === 1) return null;
  const name = path.basename(file).replace(/\d+\.md$/, `${round - 1}.md`);
  const text = git.tryGit(path.dirname(file), ['cat-file', 'blob', `HEAD:./${name}`]);
  return text === null ? null : reviews.parseReview(text, phasesOf(phase));
}

function check({ dir, file, expected }) {
  let text;
  try {
    text = fs.readFileSync(file, 'utf8');
  } catch (error) {
    return report([`cannot read the review file: ${error.message}`]);
  }
  const sameCommit = (a, b) => {
    const [first, second] = [a, b].map((id) => git.resolveCommit(dir, id));
    return first === null || second === null ? null : first === second;
  };
  const parsed = reviews.parseReview(text, phasesOf(expected.phase));
  const errors = reviews.validateReview(parsed, expected, previousReview(file, expected.round, expected.phase), sameCommit);
  return report(errors, parsed, reviews.isAnswered(text));
}

function report(errors, parsed, answered = false) {
  return {
    valid: errors.length === 0,
    errors,
    verdict: parsed?.header?.verdict ?? null,
    open: parsed?.header?.open ?? null,
    upheld: parsed?.header?.upheld ?? [],
    answered,
    responseErrors: parsed?.responseErrors ?? [],
  };
}

// The same start as in state.cjs, which has the reasons. It cannot be shared, because a
// shared module would be loaded before the check.
function checkStart() {
  root = fs.realpathSync.native(SKILL_DIR);
  for (const name of ['scripts', 'scripts/lib', 'scripts/check-review.cjs', 'scripts/lib/fingerprint.cjs']) {
    const file = path.join(SKILL_DIR, name);
    let real;
    try {
      // An absent module is left to load(). A link that leads nowhere is not absent.
      if (!fs.lstatSync(file, { throwIfNoEntry: false })) continue;
      real = fs.realpathSync.native(file);
    } catch (error) {
      throw unreadable(file, error);
    }
    if (real !== path.join(root, name)) {
      throw new Error(`the skill folder cannot be used: ${file} is a link (${real}), and links below scripts/ are not supported`);
    }
  }
  checkRuns('check-review.cjs', __filename);
}

// Throws unless the file that Node takes for a script is the one that file reads reach.
function checkRuns(name, file) {
  if (fs.realpathSync.native(file) !== path.join(root, 'scripts', name)) {
    throw new Error(`the skill folder cannot be used: ${SKILL_DIR} leads to ${root}, but the script that runs is ${file}`);
  }
}

const unreadable = (file, error) =>
  new Error(`the skill folder cannot be read: ${file} (${error.code})`, { cause: error });

// Only loading is covered here. What the module does later has its own errors.
function load(name) {
  try {
    const file = require.resolve(`./lib/${name}`);
    checkRuns(`lib/${name}`, file);
    return require(file);
  } catch (error) {
    // Anything else is a bug in a module, also when it has a code, and keeps its message.
    if (error.code !== 'MODULE_NOT_FOUND' && !error.syscall) throw error;
    // The file can also be one that this module requires. All of them are in LIB.
    const [, request] = /^Cannot find module '(.+)'/.exec(error.message) ?? [];
    throw unreadable(path.join(LIB, path.basename(error.path ?? request ?? name)), error);
  }
}

function loadModules() {
  checkStart();
  const { scriptsInPlace } = load('fingerprint.cjs');
  scriptsInPlace(SKILL_DIR);
  config = load('config.cjs');
  git = load('git.cjs');
  reviews = load('review-file.cjs');
  // Again, for a link that came while they were loaded.
  scriptsInPlace(SKILL_DIR);
}

function main(argv) {
  try {
    loadModules();
  } catch (error) {
    console.error(`check-review.cjs: ${error.message.trim().replace(/\s*\n\s*/g, ' ')}`);
    process.exitCode = 2;
    return;
  }

  let result;
  let status;
  try {
    result = check(readRequest(argv));
    status = result.valid ? 0 : 1;
  } catch (error) {
    if (!(error instanceof UsageError) && !error.code?.startsWith('ERR_PARSE_ARGS')) throw error;
    console.error(`${error.message}\n${USAGE}`);
    result = report([error.message]);
    status = 2;
  }
  console.log(JSON.stringify(result, null, 2));
  process.exitCode = status;
}

main(process.argv.slice(2));
