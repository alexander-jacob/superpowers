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

// The file a load failed on, or undefined when the error does not say. For a missing
// module Node gives the text of the require call and the file that call is in.
function failedFile(error) {
  if (error.code !== 'MODULE_NOT_FOUND') return error.path;
  const [, request] = /^Cannot find module '(.+)'/.exec(error.message) ?? [];
  const from = error.requireStack?.[0];
  return request && from ? path.resolve(path.dirname(from), request) : undefined;
}

// Node resolves links before it names a file. This is the same file as a path in the
// called skill, unless a link led to a module elsewhere.
function pathInSkill(file) {
  try {
    if (fs.realpathSync(LIB) === fs.realpathSync(path.dirname(file))) return path.join(LIB, path.basename(file));
  } catch {
    // The folder itself is missing; the path as Node gave it has to do.
  }
  return file;
}

// Only loading is covered here. What the module does later has its own errors.
function load(name) {
  try {
    return require(`./lib/${name}`);
  } catch (error) {
    // Anything else is a bug in a module, also when it has a code, and keeps its message.
    if (error.code !== 'MODULE_NOT_FOUND' && !error.syscall) throw error;
    const file = pathInSkill(failedFile(error) ?? path.join(LIB, name));
    throw new Error(`the skill folder cannot be read: ${file} (${error.code})`, { cause: error });
  }
}

// The modules are loaded here and not at the top, each after the check that comes
// before it: the hash reads every file of the skill, and a reviewer whose copy differs
// is refused without the modules that only a matching request needs.
function run(argv) {
  const { dir, request } = readArguments(argv);
  const own = load('fingerprint.cjs').fingerprint(SKILL_DIR);
  const opened = load('request.cjs').openRequest(dir, request, own);
  return opened.refused ? opened.state : load('state.cjs').completeState(opened, request);
}

try {
  console.log(JSON.stringify(run(process.argv.slice(2)), null, 2));
} catch (error) {
  console.error(`state.cjs: ${error.message.trim().replace(/\s*\n\s*/g, ' ')}`);
  process.exitCode = 2;
}
