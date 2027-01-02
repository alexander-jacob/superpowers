'use strict';
// Checks that the external-review pointers stand in the upstream skill files and
// that the upstream text around them is untouched.
// usage: node check-pointers.cjs [--base <ref>] [-C <dir>]

const fs = require('node:fs');
const path = require('node:path');
const { parseArgs } = require('node:util');

const { git, resolveCommit } = require('../../skills/external-review/scripts/lib/git.cjs');

// One entry per pointer, in the order they have in the file. `before` is the
// upstream line the pointer stands above, `after` the last line of the text it
// stands below, so that it cannot split that text. Both are whole lines.
// ../docs/pointers.md gives the reasons.
const POINTERS = [
  {
    file: 'skills/brainstorming/SKILL.md',
    before: '**Where it goes:** in a software repo,',
    after: 'builder check.',
    approval: 'the design gate',
  },
  {
    file: 'skills/brainstorming/SKILL.md',
    before: '<HARD-GATE>',
    after: 'document as that builder yourself.',
    approval: 'the design gate',
  },
  {
    file: 'skills/writing-plans/SKILL.md',
    before: 'After saving and self-reviewing the plan, link it for your human partner',
    after: '## Execution Handoff',
    approval: 'the wait below for plan approval and an execution method',
  },
  {
    file: 'skills/finishing-a-development-branch/SKILL.md',
    before: '## Step 1: Verify Tests',
    after: 'end your turn with the file list and the question.',
  },
];

const MARKERS = ['.superpowers.review.json', 'superpowers:external-review'];

const isPointer = (line) => MARKERS.every((marker) => line.includes(marker));

function defaultBase(top) {
  return resolveCommit(top, 'refs/heads/main') === null ? 'origin/main' : 'main';
}

function checkPosition(lines, pointer, { before, after }) {
  const failures = [];
  const check = (line, relation, holds) => {
    const at = lines.indexOf(line);
    if (at === -1) failures.push(`the upstream line "${line}" is gone; choose a new position`);
    else if (!holds(at)) failures.push(`the pointer in line ${pointer + 1} must stand ${relation} "${line}"`);
  };
  check(before, 'above', (at) => pointer < at);
  check(after, 'below', (at) => pointer > at);
  return failures;
}

function checkPlaces(text, entries) {
  const lines = text.split(/\r?\n/);
  const pointers = lines.flatMap((line, index) => (isPointer(line) ? [index] : []));
  if (pointers.length !== entries.length) {
    return [`${pointers.length} pointer lines instead of ${entries.length}`];
  }
  return entries.flatMap((entry, index) => {
    const pointer = pointers[index];
    const failures = checkPosition(lines, pointer, entry);
    if (entry.approval) {
      const required = `a delegated approval under that skill satisfies ${entry.approval}`;
      if (!lines[pointer].includes(required)) failures.push(`line ${pointer + 1} must say "${required}"`);
    }
    return failures;
  });
}

// The lines of the base that the working tree no longer has. Only hunks count,
// so that the "---" of the diff's own header is not taken for one.
function removedLines(top, base, file) {
  const diff = git(top, ['diff', '--no-ext-diff', '--no-textconv', '--no-color', '--text', base, '--', file]);
  const lines = diff.split('\n');
  const firstHunk = lines.findIndex((line) => line.startsWith('@@'));
  return firstHunk === -1 ? [] : lines.slice(firstHunk).filter((line) => line.startsWith('-'));
}

function checkFile(top, base, file) {
  let text;
  try {
    text = fs.readFileSync(path.join(top, file), 'utf8');
  } catch (error) {
    return [`cannot be read: ${error.message}`];
  }
  const failures = checkPlaces(text, POINTERS.filter((entry) => entry.file === file));
  const removed = removedLines(top, base, file);
  if (removed.length > 0) {
    failures.push(`${removed.length} upstream lines of ${base} changed or removed, the first is "${removed[0].slice(1)}"`);
  }
  return failures;
}

function main(argv) {
  const { values } = parseArgs({
    args: argv,
    options: { base: { type: 'string' }, dir: { type: 'string', short: 'C' } },
  });
  const top = git(values.dir ?? '.', ['rev-parse', '--show-toplevel']);
  const base = values.base ?? defaultBase(top);
  if (resolveCommit(top, base) === null) throw new Error(`there is no commit "${base}" to compare with`);

  const files = [...new Set(POINTERS.map(({ file }) => file))];
  const failures = files.flatMap((file) => checkFile(top, base, file).map((text) => `${file}: ${text}`));
  for (const failure of failures) console.error(failure);
  if (failures.length > 0) process.exitCode = 1;
  else console.log(`${POINTERS.length} pointers in place, no upstream line of ${base} changed`);
}

try {
  main(process.argv.slice(2));
} catch (error) {
  console.error(`check-pointers.cjs: ${error.message}`);
  process.exitCode = 1;
}
