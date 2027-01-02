'use strict';
// Runs the reviewer's CLI for one round of a feature's external review, waits for it, and
// prints as JSON how the run ended.
// usage: node run-reviewer.cjs --cli claude|codex --phase <phase> --document <path>
//   (--commit <id> | --base <id> --head <id>) [--extra-rounds <n>] [-C <dir>]
//   [--unsandboxed-claude-for <value>]
// --cli is the author's CLI, as for state.cjs.

const fs = require('node:fs');
const path = require('node:path');
const { parseArgs } = require('node:util');

// The skill this script was called in. process.argv[1] is the path of the call with
// its links intact; __dirname would be the folder that a linked file is really in.
const SKILL_DIR = path.resolve(process.argv[1], '../..');
const LIB = path.join(SKILL_DIR, 'scripts/lib');

// The real path of SKILL_DIR, set by checkStart().
let root;

function readArguments(argv) {
  const { values } = parseArgs({
    args: argv,
    options: {
      cli: { type: 'string' },
      phase: { type: 'string' },
      document: { type: 'string' },
      commit: { type: 'string' },
      base: { type: 'string' },
      head: { type: 'string' },
      'extra-rounds': { type: 'string' },
      'unsandboxed-claude-for': { type: 'string', multiple: true },
      dir: { type: 'string', short: 'C' },
    },
  });
  const { dir = '.', 'extra-rounds': extraRounds = '0', 'unsandboxed-claude-for': scopes = [], ...request } = values;
  const [unsandboxedClaudeFor] = scopes;
  if (scopes.length > 1 || unsandboxedClaudeFor === '') {
    throw new Error('--unsandboxed-claude-for takes one nonempty value');
  }
  if (!/^\d+$/.test(extraRounds)) throw new Error('--extra-rounds must be a whole number of 0 or more');
  if (!fs.statSync(dir, { throwIfNoEntry: false })?.isDirectory()) {
    throw new Error(`-C ${dir} is not a folder`);
  }
  return { dir, request: { ...request, extraRounds: Number(extraRounds) }, unsandboxedClaudeFor };
}

// The same start as in state.cjs, which has the reasons. It cannot be shared, because a
// shared module would be loaded before the check.
function checkStart() {
  root = fs.realpathSync.native(SKILL_DIR);
  for (const name of ['scripts', 'scripts/lib', 'scripts/run-reviewer.cjs', 'scripts/lib/fingerprint.cjs']) {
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
  checkRuns('run-reviewer.cjs', __filename);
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

// The skill is checked before and after its modules are loaded, as in state.cjs. When
// loading fails because of a change, the change is the better message.
function loadHarness() {
  checkStart();
  const { fingerprint, scriptsInPlace } = load('fingerprint.cjs');
  scriptsInPlace(SKILL_DIR);
  const own = fingerprint(root);
  let state;
  try {
    state = load('state.cjs');
    return load('harness.cjs');
  } finally {
    scriptsInPlace(SKILL_DIR);
    if (state?.LOADED_FAULT || fs.realpathSync.native(SKILL_DIR) !== root || fingerprint(root) !== own) {
      throw new Error('the skill folder cannot be used: the skill changed while the command ran, run it again');
    }
  }
}

async function main(argv) {
  try {
    const { runReviewer } = loadHarness();
    const { dir, request, unsandboxedClaudeFor } = readArguments(argv);
    console.log(JSON.stringify(await runReviewer(dir, request, { skillDir: SKILL_DIR, unsandboxedClaudeFor }), null, 2));
  } catch (error) {
    console.error(`run-reviewer.cjs: ${error.message.trim().replace(/\s*\n\s*/g, ' ')}`);
    process.exitCode = 2;
  }
}

main(process.argv.slice(2));
