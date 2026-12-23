'use strict';
// Checks one review file against the request it should answer.

const fs = require('node:fs');
const path = require('node:path');
const { parseArgs } = require('node:util');

const { PHASES } = require('./lib/config.cjs');
const { tryGit, resolveCommit } = require('./lib/git.cjs');
const { parseReview, isAnswered, validateReview } = require('./lib/review-file.cjs');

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
  if (!PHASES.includes(phase)) throw new UsageError(`--phase must be one of ${PHASES.join(', ')}`);
  if (!/^[1-9]\d*$/.test(round)) throw new UsageError('--round must be a number from 1');
  if (commit === undefined) throw new UsageError('--commit is missing');
  if ((base !== undefined) !== (phase === 'implementation')) {
    throw new UsageError('--base is required for implementation and allowed only there');
  }
  if (!fs.statSync(dir, { throwIfNoEntry: false })?.isDirectory()) {
    throw new UsageError(`-C ${dir} is not a folder`);
  }

  const fullId = (name, id) => {
    const full = resolveCommit(dir, id);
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
function previousReview(file, round) {
  if (round === 1) return null;
  const name = path.basename(file).replace(/\d+\.md$/, `${round - 1}.md`);
  const text = tryGit(path.dirname(file), ['cat-file', 'blob', `HEAD:./${name}`]);
  return text === null ? null : parseReview(text);
}

function check({ dir, file, expected }) {
  let text;
  try {
    text = fs.readFileSync(file, 'utf8');
  } catch (error) {
    return report([`cannot read the review file: ${error.message}`]);
  }
  const sameCommit = (a, b) => {
    const [first, second] = [a, b].map((id) => resolveCommit(dir, id));
    return first === null || second === null ? null : first === second;
  };
  const parsed = parseReview(text);
  const errors = validateReview(parsed, expected, previousReview(file, expected.round), sameCommit);
  return report(errors, parsed, isAnswered(text));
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

function main(argv) {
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
