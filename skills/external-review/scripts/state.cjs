'use strict';
// Prints the state of a feature's external review as JSON.
// usage: node state.cjs --role <role> --phase <phase> --document <path> [--commit <id>]
//   [--base <id> --head <id>] [--skill=<fingerprint>] [--cli claude|codex] [--extra-rounds <n>]
//   [--commits-only] [-C <dir>]
// --skill is for the reviewer: the value after "skill=" in the command, attached with "=" so
// that a malformed one, which may start with "-", is reported and not taken for an option.

const fs = require('node:fs');
const { parseArgs } = require('node:util');

const { computeState, RequestError } = require('./lib/state.cjs');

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
  if (!/^\d+$/.test(extraRounds)) throw new RequestError('--extra-rounds must be a whole number of 0 or more');
  if (!fs.statSync(dir, { throwIfNoEntry: false })?.isDirectory()) {
    throw new RequestError(`-C ${dir} is not a folder`);
  }
  return { dir, request: { ...request, extraRounds: Number(extraRounds), commitsOnly } };
}

try {
  const { dir, request } = readArguments(process.argv.slice(2));
  console.log(JSON.stringify(computeState(dir, request), null, 2));
} catch (error) {
  console.error(`state.cjs: ${error.message.trim().replace(/\s*\n\s*/g, ' ')}`);
  process.exitCode = 2;
}
