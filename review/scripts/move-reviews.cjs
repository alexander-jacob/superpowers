'use strict';
// Moves the review files of specs and plans into a folder per document:
//   <document>.review-N.md                -> <document>/review-N.md
//   <document>.plan-review-N.md           -> <document>/plan-review-N.md
//   <document>.implementation-review-N.md -> <document>/implementation-review-N.md
// A file is moved only when <document>.md is tracked too. Relative links that the
// move would break are rewritten, in the moved files and in the files that link to
// them. Afterwards every link that named a tracked file before must name the same
// file at its new place, and every moved file must have as many lines as before:
// the scripts find a moved review's records by their line numbers. Paths in plain
// text or backticks are left as they are.
// usage: node move-reviews.cjs [--dry-run]     (anywhere in the working tree)

const fs = require('node:fs');
const path = require('node:path');
const { execFileSync } = require('node:child_process');

const REVIEW = /^(.+)\.((?:plan-|implementation-)?review-[1-9]\d*\.md)$/;
// The target of an inline link, up to whitespace or a parenthesis.
const LINK = /(\]\()([^()\s<>]+)/g;
const SCHEME = /^[a-z][a-z0-9+.-]*:/i;

const git = (top, ...args) => execFileSync('git', args, { cwd: top, encoding: 'utf8' });

// The tracked file or folder a link in `from` names, or null: a URL, a fragment
// alone, a path out of the repository, or a name that nothing tracked has.
function targetOf(from, target, exists) {
  const file = target.replace(/#.*/, '');
  if (file === '' || file.startsWith('/') || SCHEME.test(file)) return null;
  if (/%[0-9a-f]{2}/i.test(file)) throw new Error(`${from}: the link ${target} is encoded, move it by hand`);
  const resolved = path.posix.normalize(path.posix.join(path.posix.dirname(from), file)).replace(/\/$/, '');
  return exists(resolved) ? resolved : null;
}

function linksOf(file, text, exists) {
  return [...text.matchAll(LINK)].map((match) => targetOf(file, match[2], exists)).filter((found) => found !== null);
}

function main() {
  const dryRun = process.argv.includes('--dry-run');
  const top = git(process.cwd(), 'rev-parse', '--show-toplevel').trimEnd();
  const tracked = new Set(git(top, 'ls-files', '-z').split('\0').filter(Boolean));
  const folders = new Set();
  for (const file of tracked) {
    for (let dir = path.posix.dirname(file); dir !== '.'; dir = path.posix.dirname(dir)) folders.add(dir);
  }
  const isTracked = (file) => tracked.has(file) || folders.has(file);

  const moves = new Map();
  for (const file of tracked) {
    const match = REVIEW.exec(file);
    if (match && tracked.has(`${match[1]}.md`)) moves.set(file, `${match[1]}/${match[2]}`);
  }
  const placeOf = (file) => moves.get(file) ?? file;
  for (const to of moves.values()) {
    if (fs.existsSync(path.join(top, to))) throw new Error(`${to} exists already`);
  }

  const documents = [...tracked].filter((file) => file.endsWith('.md'));
  const expected = new Map();
  const rewritten = new Map();
  let changedLinks = 0;
  for (const file of documents) {
    const text = fs.readFileSync(path.join(top, file), 'utf8');
    expected.set(placeOf(file), linksOf(file, text, isTracked).map(placeOf));
    const result = text.replace(LINK, (whole, open, target) => {
      const found = targetOf(file, target, isTracked);
      if (found === null || (placeOf(file) === file && placeOf(found) === found)) return whole;
      const fragment = /#.*/.exec(target)?.[0] ?? '';
      const relative = path.posix.relative(path.posix.dirname(placeOf(file)), placeOf(found)) || '.';
      if (relative + fragment === target) return whole;
      changedLinks += 1;
      return `${open}${relative}${fragment}`;
    });
    if (result !== text) rewritten.set(file, result);
  }

  console.log(`${moves.size} files to move, ${changedLinks} links to rewrite in ${rewritten.size} files`);
  if (dryRun || (moves.size === 0 && rewritten.size === 0)) return;

  const lineCount = (file) => fs.readFileSync(path.join(top, file), 'utf8').split('\n').length;
  const linesBefore = new Map([...moves].map(([from, to]) => [to, lineCount(from)]));
  for (const [from, to] of moves) {
    fs.mkdirSync(path.join(top, path.posix.dirname(to)), { recursive: true });
    git(top, 'mv', '--', from, to);
  }
  for (const [file, text] of rewritten) fs.writeFileSync(path.join(top, placeOf(file)), text);

  const onDisk = (file) => fs.existsSync(path.join(top, file));
  const faults = [];
  for (const [file, targets] of expected) {
    const now = linksOf(file, fs.readFileSync(path.join(top, file), 'utf8'), onDisk);
    if (JSON.stringify(now) !== JSON.stringify(targets)) {
      faults.push(`${file}: expected ${JSON.stringify(targets)}, found ${JSON.stringify(now)}`);
    }
  }
  if (faults.length > 0) {
    console.error(faults.join('\n'));
    throw new Error(`${faults.length} files have links that name another file than before`);
  }
  const longer = [...linesBefore].filter(([file, count]) => lineCount(file) !== count).map(([file]) => file);
  if (longer.length > 0) {
    console.error(longer.join('\n'));
    throw new Error(`${longer.length} moved files have another number of lines than before`);
  }
  const links = [...expected.values()].reduce((sum, targets) => sum + targets.length, 0);
  console.log(`moved; all ${links} links to tracked files name the same file as before`);
}

try {
  main();
} catch (error) {
  console.error(`move-reviews.cjs: ${error.message}`);
  process.exitCode = 1;
}
