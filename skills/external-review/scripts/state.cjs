'use strict';
// Prints the state of the external review of a feature or of a single document as JSON.
// usage: node state.cjs --role <role> --phase spec|plan|implementation|document
//   --document <path> [--commit <id>] [--base <id> --head <id>] [--skill=<fingerprint>]
//   [--cli claude|codex] [--extra-rounds <n>] [--commits-only] [-C <dir>]
// --skill is for the reviewer: the value after "skill=" in the command, attached with "=" so
// that a malformed one, which may start with "-", is reported and not taken for an option.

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
      role: { type: 'string' },
      phase: { type: 'string' },
      document: { type: 'string' },
      commit: { type: 'string' },
      base: { type: 'string' },
      head: { type: 'string' },
      skill: { type: 'string' },
      cli: { type: 'string' },
      'extra-rounds': { type: 'string' },
      'commits-only': { type: 'boolean' },
      dir: { type: 'string', short: 'C' },
    },
  });
  const {
    dir = '.', 'extra-rounds': extraRounds = '0', 'commits-only': commitsOnly = false, ...request
  } = values;
  if (!/^\d+$/.test(extraRounds)) throw new Error('--extra-rounds must be a whole number of 0 or more');
  if (!fs.statSync(dir, { throwIfNoEntry: false })?.isDirectory()) {
    throw new Error(`-C ${dir} is not a folder`);
  }
  return { dir, request: { ...request, extraRounds: Number(extraRounds), commitsOnly } };
}

// Whether this script and the module with the check for all others are plain files of the
// called skill, from its folder downwards. That has to be known before anything is loaded:
// what a linked script requires comes from beside its target. After this, scriptsInPlace()
// comes from the called skill and can vouch for the rest.
//
// All paths of the skill are resolved with realpathSync.native, by the operating system,
// as every read of a file is. realpathSync, which Node loads modules with, takes ".." out
// of the target of a link before it follows the links in it. So the two can follow one
// link to two folders, and the fingerprint of one says nothing about the code of the other.
function checkStart() {
  root = fs.realpathSync.native(SKILL_DIR);
  for (const name of ['scripts', 'scripts/lib', 'scripts/state.cjs', 'scripts/lib/fingerprint.cjs']) {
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
  checkRuns('state.cjs', __filename);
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

// The modules are loaded here and not at the top, each after the check that comes
// before it: the hash reads every file of the skill, and a reviewer whose copy differs
// is refused without the modules that only a matching request needs.
function run(argv) {
  checkStart();
  const { fingerprint, scriptsInPlace } = load('fingerprint.cjs');
  scriptsInPlace(SKILL_DIR);
  const { dir, request } = readArguments(argv);
  const own = fingerprint(root);
  const opened = load('request.cjs').openRequest(dir, request, own);
  if (opened.refused) return opened.state;

  // Git ran since the hash was taken, so the skill is checked again before the rest of it is
  // used. After this load every module is loaded. A second hash that equals the first one
  // shows that no change is still there after loading. It does not show what was loaded: a
  // file that was changed and changed back in between goes unnoticed. When loading fails
  // because of a change, the change is the better message.
  let modules;
  try {
    modules = load('state.cjs');
  } finally {
    scriptsInPlace(SKILL_DIR);
    if (modules?.LOADED_FAULT || fs.realpathSync.native(SKILL_DIR) !== root || fingerprint(root) !== own) {
      throw new Error('the skill folder cannot be used: the skill changed while the command ran, run it again');
    }
  }
  return modules.completeState(opened, request);
}

try {
  console.log(JSON.stringify(run(process.argv.slice(2)), null, 2));
} catch (error) {
  console.error(`state.cjs: ${error.message.trim().replace(/\s*\n\s*/g, ' ')}`);
  process.exitCode = 2;
}
