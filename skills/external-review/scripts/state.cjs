'use strict';
// Prints the state of a feature's external review as JSON.
// usage: node state.cjs --role <role> --phase <phase> --document <path> [--commit <id>]
//   [--base <id> --head <id>] [--skill=<fingerprint>] [--cli claude|codex] [--extra-rounds <n>]
//   [--commits-only] [-C <dir>]
// --skill is for the reviewer: the value after "skill=" in the command, attached with "=" so
// that a malformed one, which may start with "-", is reported and not taken for an option.

const fs = require('node:fs');
const path = require('node:path');
const { parseArgs } = require('node:util');

// The skill this script was called in. process.argv[1] is the path of the call with
// its links intact; __dirname would be the folder that a linked file is really in.
const SKILL_DIR = path.resolve(process.argv[1], '../..');
const LIB = path.join(SKILL_DIR, 'scripts/lib');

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

// Whether this script and the module with the check for all others are where they were
// called, and not links to files outside the skill. That has to be known before anything
// is loaded: what a linked script requires comes from beside its target. After this,
// scriptsInPlace() comes from the called skill and can vouch for the rest. A missing
// module is left to load().
function checkStart() {
  const root = fs.realpathSync(SKILL_DIR);
  const start = { 'state.cjs': process.argv[1], 'lib/fingerprint.cjs': path.join(LIB, 'fingerprint.cjs') };
  for (const [name, file] of Object.entries(start)) {
    const real = fs.existsSync(file) ? fs.realpathSync(file) : null;
    if (real !== null && real !== path.join(root, 'scripts', name)) {
      throw new Error(`the skill folder cannot be used: ${file} is a link to a file outside it (${real})`);
    }
  }
}

// Only loading is covered here. What the module does later has its own errors.
function load(name) {
  try {
    return require(`./lib/${name}`);
  } catch (error) {
    // Anything else is a bug in a module, also when it has a code, and keeps its message.
    if (error.code !== 'MODULE_NOT_FOUND' && !error.syscall) throw error;
    // The file can also be one that this module requires. All of them are in LIB.
    const [, request] = /^Cannot find module '(.+)'/.exec(error.message) ?? [];
    const file = path.join(LIB, path.basename(error.path ?? request ?? name));
    throw new Error(`the skill folder cannot be read: ${file} (${error.code})`, { cause: error });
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
  const opened = load('request.cjs').openRequest(dir, request, fingerprint(SKILL_DIR));
  return opened.refused ? opened.state : load('state.cjs').completeState(opened, request);
}

try {
  console.log(JSON.stringify(run(process.argv.slice(2)), null, 2));
} catch (error) {
  console.error(`state.cjs: ${error.message.trim().replace(/\s*\n\s*/g, ' ')}`);
  process.exitCode = 2;
}
